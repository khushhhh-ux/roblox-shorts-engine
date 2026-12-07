// Offline recovery from the already trimmed, speed-.95, forced-aligned WAVs.
// Does not import the voice generator, contact a provider, or change timing/mouth.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SR = 44100;
const r3 = value => Math.round(value * 1000) / 1000;
const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));

function runFfmpeg(args, input) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-xerror', ...args],
    { input, maxBuffer: 32 * 1024 * 1024, timeout: 60000 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr?.toString() || 'FFmpeg failed');
  return result.stdout;
}

export function decodeNarration(file) {
  const pcm = runFfmpeg(['-i', file, '-map', '0:a:0', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-f', 's16le', 'pipe:1']);
  assert.equal(pcm.length % 2, 0, 'Incomplete decoded PCM sample');
  return { pcm, sampleRate: SR, samples: pcm.length / 2, duration: pcm.length / (2 * SR) };
}

export function verifyNarrationDuration(file, expectedDuration, tolerance = 0.05) {
  assert(Number.isFinite(expectedDuration) && expectedDuration > 0, 'Invalid narration timeline duration');
  const { pcm, ...measured } = decodeNarration(file);
  assert(Math.abs(measured.duration - expectedDuration) <= tolerance,
    `Narration master decodes to ${measured.duration.toFixed(6)}s; timing requires ${expectedDuration.toFixed(3)}s (tolerance ${tolerance}s). Reassemble from cached takes before delivery.`);
  return measured;
}

function readCachedPcm(file) {
  const buffer = fs.readFileSync(file);
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF', `Not RIFF: ${file}`);
  assert.equal(buffer.toString('ascii', 8, 12), 'WAVE', `Not WAVE: ${file}`);
  let format, pcm;
  for (let offset = 12; offset + 8 <= buffer.length;) {
    const kind = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4), start = offset + 8;
    assert(start + size <= buffer.length, `Incomplete ${kind} chunk: ${file}`);
    if (kind === 'fmt ') {
      assert(size >= 16, `Incomplete WAV format: ${file}`);
      format = { codec: buffer.readUInt16LE(start), channels: buffer.readUInt16LE(start + 2),
        sampleRate: buffer.readUInt32LE(start + 4), bits: buffer.readUInt16LE(start + 14) };
    }
    if (kind === 'data') { assert(!pcm, `Multiple WAV data chunks: ${file}`); pcm = buffer.subarray(start, start + size); }
    offset = start + size + (size % 2);
  }
  assert.deepEqual(format, { codec: 1, channels: 1, sampleRate: SR, bits: 16 }, `Unexpected cached format: ${file}`);
  assert(pcm?.length > 0 && pcm.length % 2 === 0, `Missing complete PCM: ${file}`);
  return pcm;
}

function comparePcm(reference, actual, start = 0) {
  const count = reference.length / 2;
  assert(start >= 0 && start + count <= actual.length / 2, 'Take extends past decoded master');
  let signal = 0, decoded = 0, product = 0, error = 0;
  for (let i = 0; i < count; i++) {
    const a = reference.readInt16LE(i * 2), b = actual.readInt16LE((start + i) * 2);
    signal += a * a; decoded += b * b; product += a * b; error += (a - b) ** 2;
  }
  assert(signal > 0 && decoded > 0, 'Take contains no measured signal');
  return { correlation: product / Math.sqrt(signal * decoded), snrDB: error ? 10 * Math.log10(signal / error) : null };
}

function reassemble() {
  const voiceDir = path.join(ROOT, 'voice'), cacheDir = path.join(voiceDir, 'cache');
  assert.equal(fs.realpathSync(voiceDir).toLowerCase(), voiceDir.toLowerCase(), 'Voice directory must be project-local');
  assert.equal(fs.realpathSync(cacheDir).toLowerCase(), cacheDir.toLowerCase(), 'Cache directory must be project-local');
  const timingFile = path.join(voiceDir, 'timing.json'), mouthFile = path.join(voiceDir, 'mouth.json');
  const approvedFile = path.join(ROOT, 'approved-script.txt'), masterFile = path.join(voiceDir, 'voice.mp3');
  const protectedFiles = [timingFile, mouthFile, approvedFile,
    ...fs.readdirSync(cacheDir).filter(name => /\.(wav|json)$/.test(name)).map(name => path.join(cacheDir, name))];
  const protectedHashes = new Map(protectedFiles.map(file => [file, sha256(file)]));
  const assertProtected = () => { for (const [file, hash] of protectedHashes) assert.equal(sha256(file), hash, `Protected file changed: ${file}`); };
  const timing = json(timingFile), mouth = json(mouthFile);
  const approved = fs.readFileSync(approvedFile, 'utf8').trim().split(/\r?\n/);
  assert.equal(timing.duration, 41.77);
  assert.deepEqual(timing.lines.map(line => line.text), approved);
  assert.equal(timing.lines.length, 16);
  assert.equal(timing.lines.reduce((sum, line) => sum + line.words.length, 0), 125);
  const caches = fs.readdirSync(cacheDir).filter(name => /^[a-f0-9]+\.json$/.test(name))
    .map(name => ({ metadataFile: path.join(cacheDir, name), metadata: json(path.join(cacheDir, name)), file: path.join(cacheDir, name.replace(/\.json$/, '.wav')) }));
  const targetSamples = Math.round(timing.duration * SR), assembled = Buffer.alloc(targetSamples * 2);
  const takes = [], used = new Set();
  let cursor = 0, speechSamples = 0, maxWordTimeError = 0;
  for (const [index, line] of timing.lines.entries()) {
    assert.equal(line.index, index);
    const matches = caches.filter(({ metadata }) => metadata.words?.length === line.words.length &&
      metadata.words.every((word, i) => word[0] === line.words[i].word));
    assert.equal(matches.length, 1, `Line ${index + 1} needs exactly one matching cached take`);
    const take = matches[0];
    assert(!used.has(take.file), `Repeated take: ${take.file}`); used.add(take.file);
    for (const key of ['provider', 'voice', 'model', 'speed', 'postSpeed', 'processingVersion', 'timingSource']) {
      assert.deepEqual(take.metadata[key], line[key], `Line ${index + 1}: mismatched ${key}`);
    }
    assert.equal(take.metadata.speed, 0.95); assert.equal(take.metadata.postSpeed, 0.95);
    assert.equal(take.metadata.timingSource, 'forced-alignment');
    const pcm = readCachedPcm(take.file), samples = pcm.length / 2;
    const start = cursor / SR, end = (cursor + samples) / SR;
    // Recreate the original unrounded sample clock, then verify the saved
    // millisecond rounding for EVERY boundary and word before touching the master.
    assert.equal(r3(start), line.start, `Line ${index + 1}: source start cannot reproduce timing`);
    assert.equal(r3(end), line.end, `Line ${index + 1}: source duration cannot reproduce timing`);
    let lineWordTimeError = 0;
    for (const [i, [word, localStart, localEnd]] of take.metadata.words.entries()) {
      assert(localStart >= 0 && localEnd >= localStart && localEnd <= samples / SR, `Line ${index + 1}: word outside cached take`);
      assert.equal(r3(start + localStart), line.words[i].start, `Line ${index + 1}: ${word} start cannot reproduce timing`);
      assert.equal(r3(start + localEnd), line.words[i].end, `Line ${index + 1}: ${word} end cannot reproduce timing`);
      lineWordTimeError = Math.max(lineWordTimeError, Math.abs(start + localStart - line.words[i].start), Math.abs(start + localEnd - line.words[i].end));
    }
    maxWordTimeError = Math.max(maxWordTimeError, lineWordTimeError);
    assert(cursor + samples <= targetSamples, `Line ${index + 1} exceeds master duration`);
    pcm.copy(assembled, cursor * 2); // Copy every source sample; never trim or time-stretch.
    const nextStart = timing.lines[index + 1]?.start ?? timing.duration;
    const gap = r3(nextStart - line.end);
    assert(gap >= 0, `Line ${index + 1} overlaps the following line`);
    takes.push({ line: index + 1, text: line.text, file: path.relative(ROOT, take.file),
      sha256: sha256(take.file), metadataSha256: sha256(take.metadataFile), samples,
      duration: samples / SR, startSample: cursor, start, end, savedStart: line.start, savedEnd: line.end,
      pauseAfter: gap, wordTimesReproduceSavedMilliseconds: true, maxWordTimeErrorSeconds: lineWordTimeError });
    cursor += samples + Math.round(gap * SR); speechSamples += samples;
  }
  assert(Math.abs(cursor - targetSamples) <= SR * 0.001, 'Source duration and saved pauses do not reproduce the timeline');
  // Only the final silent tail needs six extra samples to reach exactly 41.770s.
  assert(cursor <= targetSamples, 'Reconstructed assembly is longer than the target');
  assertProtected();
  const previousHash = sha256(masterFile), previous = decodeNarration(masterFile);
  const candidateFile = path.join(voiceDir, 'voice.reassembly-candidate.mp3');
  assert(!fs.existsSync(candidateFile), `Review existing candidate before overwriting: ${candidateFile}`);
  runFfmpeg(['-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0',
    '-c:a', 'libmp3lame', '-q:a', '2', '-write_xing', '1', '-n', candidateFile], assembled);
  const candidate = decodeNarration(candidateFile);
  assert.equal(candidate.samples, targetSamples, 'Candidate decoded length differs from exact target');
  const prefix = previous.samples <= candidate.samples ? comparePcm(previous.pcm, candidate.pcm) : null;
  for (const take of takes) {
    take.decodedVerification = comparePcm(readCachedPcm(path.join(ROOT, take.file)), candidate.pcm, take.startSample);
    assert(take.decodedVerification.correlation >= 0.98, `Candidate does not reproduce line ${take.line} at its intended time`);
    assert(take.decodedVerification.snrDB === null || take.decodedVerification.snrDB >= 15, `Candidate has excessive error in line ${take.line}`);
  }
  // Existing mouth data came from the short master. Confirm its surviving audio
  // prefix still aligns before preserving the file, and disclose missing coverage.
  if (Math.abs(previous.duration - timing.lines[8].end) < 0.001) {
    assert(prefix?.correlation >= 0.999, 'Existing mouth/audio prefix no longer agrees');
  }
  assertProtected();
  assert.equal(sha256(masterFile), previousHash, 'Narration master changed during candidate verification');
  const backupFile = path.join(voiceDir, 'voice.interrupted-assembly.mp3');
  if (!fs.existsSync(backupFile)) fs.copyFileSync(masterFile, backupFile, fs.constants.COPYFILE_EXCL);
  else assert.equal(sha256(backupFile), previousHash, 'Existing interrupted-master backup differs; review before replacing anything');
  assert.equal(sha256(backupFile), previousHash, 'Backup did not preserve previous master');
  const candidateHash = sha256(candidateFile);
  fs.renameSync(candidateFile, masterFile);
  assert.equal(sha256(masterFile), candidateHash, 'Installed master differs from verified candidate');
  const installed = verifyNarrationDuration(masterFile, timing.duration);
  assertProtected();
  const receipt = {
    status: 'verified-and-installed', verifiedAt: new Date().toISOString(),
    master: { file: masterFile, sha256: candidateHash, ...installed },
    previous: { file: backupFile, sha256: previousHash, duration: previous.duration, samples: previous.samples },
    speech: { takes: takes.length, words: 125, duration: speechSamples / SR, samples: speechSamples,
      cachedSpeedAlreadyApplied: 0.95, additionalSpeedAdjustment: false, samplesTrimmed: 0 },
    assembly: { sampleRate: SR, durationBeforeFinalSilentPadding: cursor / SR,
      finalSilentPaddingSamples: targetSamples - cursor, totalSilenceSeconds: (targetSamples - speechSamples) / SR,
      allLineAndWordTimesReproduceSavedMilliseconds: true, maxWordTimeErrorSeconds: maxWordTimeError,
      previousDecodedPrefixComparison: prefix },
    preserved: { timingSha256: sha256(timingFile), mouthSha256: sha256(mouthFile), approvedScriptSha256: sha256(approvedFile),
      cacheFilesUnchanged: protectedFiles.length - 3 },
    mouth: { unchanged: true, fps: mouth.fps, frames: mouth.frames.length, coverageSeconds: mouth.frames.length / mouth.fps,
      fullTimelineCoverage: mouth.frames.length / mouth.fps >= timing.duration,
      note: 'Existing mouth data stops at 22.3s; preserved byte-for-byte as requested. Later mouth data was not reconstructed.' },
    takes,
    subjectiveListening: 'unavailable; verified cached source identity, saved alignment, decoded signal and duration numerically',
  };
  const receiptFile = path.join(ROOT, 'out', 'narration-reassembly.json');
  fs.writeFileSync(receiptFile, JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify({ ...receipt, takes: `${takes.length} per-line records in ${receiptFile}` }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { reassemble(); } catch (error) { console.error(`NARRATION REASSEMBLY STOPPED: ${error.message}`); process.exitCode = 1; }
}
