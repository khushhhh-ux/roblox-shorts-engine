// Compare actual decoded delivery audio with the saved narration, one line at
// a time. This catches a truncated/replaced master or missing late narration;
// it is signal evidence, not a subjective intelligibility/listening review.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const delivered = path.resolve(process.argv[2] ?? 'out/three-blinks.mp4');
const receipt = process.argv[3] ?? 'out/audio-coverage-verification.json';
const timing = JSON.parse(fs.readFileSync('voice/timing.json', 'utf8'));
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const SR = 8000;
function decode(file) {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 16 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr?.toString());
  return new Float32Array(result.stdout.buffer, result.stdout.byteOffset, result.stdout.length / 4);
}
const voice = decode('voice/voice.mp3'), output = decode(delivered);
assert(Math.abs(voice.length / SR - timing.duration) < 0.05, 'Decoded narration does not match story duration');
assert(Math.abs(output.length / SR - timing.duration) < 0.15, 'Decoded delivery audio does not match story duration');
function compare(start, end, label, minimumSamples) {
  const first = Math.max(12, Math.round(start * SR));
  const last = Math.min(voice.length - 12, Math.round(end * SR));
  let peak = 0;
  for (let i = first; i < last; i++) peak = Math.max(peak, Math.abs(voice[i]));
  assert(peak > 0.001, `${label}: narration reference is silent`);
  let best = { correlation: -1, lagSamples: null, gain: null, samples: 0 };
  for (let lag = -12; lag <= 12; lag++) {
    let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
    for (let i = first; i < last; i++) {
      const x = voice[i], y = output[i + lag];
      if (Math.abs(x) < peak * 0.02 || !Number.isFinite(y)) continue;
      n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y;
    }
    const vx = xx - sx * sx / n, vy = yy - sy * sy / n, cov = xy - sx * sy / n;
    const correlation = cov / Math.sqrt(vx * vy);
    if (correlation > best.correlation) best = { correlation, lagSamples: lag, gain: cov / vx, samples: n };
  }
  const gainDB = 20 * Math.log10(best.gain);
  assert(best.samples > minimumSamples, `${label}: insufficient voiced samples`);
  assert(best.correlation > 0.9, `${label}: delivered narration correlation ${best.correlation}`);
  assert(Number.isFinite(gainDB) && gainDB > -6 && gainDB < 15, `${label}: unexpected narration gain ${gainDB} dB`);
  return { correlation: +best.correlation.toFixed(6), lagMilliseconds: best.lagSamples / SR * 1000, relativeGainDB: +gainDB.toFixed(3), voicedSamples: best.samples };
}
const lines = timing.lines.map((line, index) => {
  const evidence = compare(line.words[0]?.start ?? line.start, line.words.at(-1)?.end ?? line.end, `Line ${index + 1}`, 100);
  const words = line.words.map((word, wordIndex) => ({ word: word.word, start: word.start, end: word.end, ...compare(word.start, word.end, `Line ${index + 1}, word ${wordIndex + 1} (${word.word})`, 20) }));
  return { line: index + 1, start: line.start, end: line.end, text: line.text ?? line.line, ...evidence, words };
});
const words = lines.flatMap(line => line.words);
assert.equal(lines.length, 16, 'All sixteen approved narration lines are required');
assert.equal(words.length, 125, 'All approved word intervals are required');
const result = { status: 'passed', verifiedAt: new Date().toISOString(), file: delivered, sha256: hash(delivered), narrationSha256: hash('voice/voice.mp3'), timingSha256: hash('voice/timing.json'), sampleRate: SR, masterDecodedSeconds: voice.length / SR, deliveryDecodedSeconds: output.length / SR, linesVerified: lines.length, wordsVerified: words.length, minimumCorrelation: Math.min(...lines.map(l => l.correlation)), minimumWordCorrelation: Math.min(...words.map(word => word.correlation)), minimumWordGainDB: Math.min(...words.map(word => word.relativeGainDB)), maximumWordGainDB: Math.max(...words.map(word => word.relativeGainDB)), lines, subjectiveListening: 'unavailable; waveform comparisons and gain bounds do not establish intelligibility' };
fs.writeFileSync(receipt, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ ...result, lines: `${lines.length} line records and ${words.length} word records saved in ${receipt}` }, null, 2));
