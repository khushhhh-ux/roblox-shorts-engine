// Run ONLY after the main session confirms the native render has completed:
// node --preserve-symlinks .runtime-checks/refine-final-sfx.mjs
// Shared audio/library junctions are input-only. No soundtrack or voice generation.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mixSfx } from '../audio/sfx-mix.mjs';
import { ffmpegPath } from '../lib/ffmpeg.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'out');
const review = path.join(out, 'final-review');
const nativeVideo = path.join(out, 'stillness-turns-you-to-stone.mp4');
const backupVideo = path.join(out, 'stillness-turns-you-to-stone.native-mix.mp4');
const temporaryVideo = path.join(review, 'stillness-turns-you-to-stone.refined.tmp.mp4');
const base = path.join(out, 'mix.wav');
const voice = path.join(root, 'voice', 'voice.mp3');
const nativePlan = path.join(out, 'sfx-plan.json');
const kit = path.join(root, 'audio', 'sfx-kit');
const reviewedMix = path.join(review, 'reviewed-mix.wav');
const filteredPlan = path.join(review, 'sfx-plan.json');
const receiptFile = path.join(review, 'audio-adjustment.json');
// Approved value recorded in verify-approved-masters.mjs; do not import/run it.
const approvedVoiceSha256 = '09807a014e8df7860e66c0665c93abe17f582b34be2dad33cbd8a3649c469cab';
const durationToleranceSeconds = 0.002;
const validRoles = new Set(['impact', 'transition', 'soft', 'kit', 'subtle']);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function exists(file) {
  try { fs.lstatSync(file); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

function absent(file) {
  assert(!exists(file), `Refusing to overwrite existing target: ${file}`);
}

function regularFile(file) {
  const stat = fs.lstatSync(file);
  assert(stat.isFile() && !stat.isSymbolicLink() && stat.size > 0,
    `Expected a nonempty regular file: ${file}`);
}

function localDirectory(directory) {
  const stat = fs.lstatSync(directory);
  assert(stat.isDirectory() && !stat.isSymbolicLink(),
    `Output directory must be a real local directory: ${directory}`);
}

async function hash(file) {
  const digest = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) digest.update(chunk);
  return digest.digest('hex');
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error || result.signal || result.status !== 0) {
    throw new Error(`${path.basename(command)} failed (${result.status ?? result.signal ?? 'spawn'}): ${result.error?.message ?? result.stderr?.slice(-3000) ?? 'unknown error'}`);
  }
  return result.stdout;
}

function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
}

async function main() {
  assert(process.argv.length === 2, 'This helper accepts no arguments. Run only after native render completion.');
  assert(process.execArgv.includes('--preserve-symlinks'),
    'Run with: node --preserve-symlinks .runtime-checks/refine-final-sfx.mjs');
  localDirectory(out);
  if (exists(review)) localDirectory(review);
  for (const file of [backupVideo, temporaryVideo, reviewedMix, filteredPlan, receiptFile]) absent(file);
  for (const file of [nativeVideo, base, voice, nativePlan]) regularFile(file);

  const planDocument = JSON.parse(fs.readFileSync(nativePlan, 'utf8').replace(/^\uFEFF/, ''));
  assert(planDocument && typeof planDocument === 'object' && !Array.isArray(planDocument)
    && Array.isArray(planDocument.events), 'Native SFX plan must be an object containing an events array.');
  assert(planDocument.events.every(event => event && typeof event === 'object' && !Array.isArray(event)),
    'Every native SFX event must be an object.');
  const removedEvents = planDocument.events.filter(event => event.cut === true);
  const keptEvents = planDocument.events.filter(event => event.cut !== true);
  const playableEvents = keptEvents.map(event => {
    assert(typeof event.file === 'string' && event.file.length > 0
      && event.file !== '.' && event.file !== '..' && !/[\\/:\0]/.test(event.file)
      && path.win32.basename(event.file) === event.file
      && path.posix.basename(event.file) === event.file,
    'Each kept SFX file must be a safe native kit basename.');
    assert(Number.isFinite(event.at) && event.at >= 0 && validRoles.has(event.role),
      `Invalid native SFX time or role: ${event.file}`);
    for (const field of ['offset', 'pitch']) {
      assert(event[field] == null || Number.isFinite(event[field]), `Invalid ${field}: ${event.file}`);
    }
    const file = path.join(kit, event.file);
    regularFile(file);
    return { ...event, file };
  });

  const FF = await ffmpegPath();
  const probeCommand = path.isAbsolute(FF)
    ? path.join(path.dirname(FF), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe')
    : 'ffprobe';
  const probe = file => JSON.parse(run(probeCommand, [
    '-v', 'error', '-show_streams', '-show_format', '-of', 'json', file,
  ]));
  const fullDecode = (file, maps) => run(FF, [
    '-v', 'error', '-xerror', '-nostdin', '-i', file,
    ...maps.flatMap(map => ['-map', map]), '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null',
  ]);
  const videoPayloadHash = file => {
    const result = run(FF, [
      '-v', 'error', '-xerror', '-nostdin', '-i', file, '-map', '0:v:0',
      '-c', 'copy', '-f', 'hash', '-hash', 'sha256', '-',
    ]).trim();
    const match = /^SHA256=([a-f0-9]{64})$/i.exec(result);
    assert(match, 'FFmpeg did not return an encoded video payload SHA256.');
    return match[1].toLowerCase();
  };
  const original = probe(nativeVideo);
  const originalVideos = original.streams?.filter(stream => stream.codec_type === 'video') ?? [];
  const originalAudios = original.streams?.filter(stream => stream.codec_type === 'audio') ?? [];
  assert(originalVideos.length === 1 && originalAudios.length === 1,
    'Expected exactly one native video stream and one native audio stream.');
  const originalDuration = Number(original.format?.duration);
  assert(Number.isFinite(originalDuration) && originalDuration > 0, 'Invalid native video duration.');
  const originalVideoDuration = Number(originalVideos[0].duration);
  const originalAudioDuration = Number(originalAudios[0].duration);
  assert(Number.isFinite(originalVideoDuration) && Number.isFinite(originalAudioDuration),
    'Native video and audio stream durations are required.');
  const originalVideoSha256 = await hash(nativeVideo);
  const originalVideoPayloadSha256 = videoPayloadHash(nativeVideo);
  const voiceBefore = await hash(voice);
  assert(voiceBefore === approvedVoiceSha256, 'Voice master does not match its existing approved SHA256.');
  const nativePlanSha256 = await hash(nativePlan);
  const baseSha256 = await hash(base);
  const assertInputsUnchanged = async () => {
    assert(await hash(nativeVideo) === originalVideoSha256, 'Native MP4 changed during refinement.');
    assert(await hash(voice) === voiceBefore, 'Approved voice master changed during refinement.');
    assert(await hash(nativePlan) === nativePlanSha256, 'Root native SFX plan changed during refinement.');
    assert(await hash(base) === baseSha256, 'Native soundtrack base changed during refinement.');
  };
  const commonReceipt = {
    generatedAt: new Date().toISOString(),
    operation: 'Remove only native automatic cut ticks (cut === true)',
    nativeVideo, backupVideo, base, referenceVoice: voice, nativePlan,
    nativeEventCount: planDocument.events.length,
    removedCount: removedEvents.length,
    removedTimes: removedEvents.map(event => event.at),
    removedEvents,
    keptCount: keptEvents.length,
    keptEvents,
    originalVideoSha256,
    originalVideoPayloadSha256,
    approvedVoiceSha256,
    voiceSha256Before: voiceBefore,
    nativePlanSha256,
    baseSha256,
    originalDurationSeconds: originalDuration,
    durationToleranceSeconds,
    subjectiveListeningPerformed: false,
  };

  fs.mkdirSync(review, { recursive: true });
  localDirectory(review);
  if (removedEvents.length === 0) {
    await assertInputsUnchanged();
    absent(backupVideo);
    writeJson(filteredPlan, { ...planDocument, events: keptEvents });
    writeJson(receiptFile, {
      ...commonReceipt, status: 'no-change', changed: false,
      reason: 'No native automatic cut tick entries were present; video left intact.',
      backupCreated: false,
      finalVideoSha256: originalVideoSha256,
      finalVideoPayloadSha256: originalVideoPayloadSha256,
      finalDurationSeconds: originalDuration,
      sameVideoPayload: true,
      voiceSha256After: voiceBefore,
      voiceMasterUnchanged: true,
      nativeSfxPlanUnchanged: true,
      nativeBaseUnchanged: true,
      temporaryVideoAndAudioFullDecodePassed: null,
    });
    console.log(JSON.stringify({ status: 'no-change', removedCount: 0, video: nativeVideo, receipt: receiptFile }));
    return;
  }

  // Reserve the output exclusively; mixSfx may overwrite only this helper-owned file.
  fs.closeSync(fs.openSync(reviewedMix, 'wx'));
  const mixedFile = mixSfx(base, voice, playableEvents, reviewedMix);
  assert(path.resolve(mixedFile) === reviewedMix, 'Native mixer returned an unexpected output path.');
  regularFile(reviewedMix);
  fullDecode(reviewedMix, ['0:a:0']);
  const mixProbe = probe(reviewedMix);
  assert(Math.abs(Number(mixProbe.format?.duration) - originalDuration) <= durationToleranceSeconds,
    'Reviewed mix duration differs from the complete native MP4.');
  absent(temporaryVideo);
  run(FF, [
    '-v', 'error', '-xerror', '-nostdin', '-n', '-i', nativeVideo, '-i', reviewedMix,
    '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '0', '-map_chapters', '0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(originalDuration),
    '-movflags', '+faststart', temporaryVideo,
  ]);
  regularFile(temporaryVideo);
  fullDecode(temporaryVideo, ['0:v:0', '0:a:0']);
  const candidate = probe(temporaryVideo);
  const candidateVideos = candidate.streams?.filter(stream => stream.codec_type === 'video') ?? [];
  const candidateAudios = candidate.streams?.filter(stream => stream.codec_type === 'audio') ?? [];
  const finalDuration = Number(candidate.format?.duration);
  assert(candidateVideos.length === 1 && candidateAudios.length === 1 && candidateAudios[0].codec_name === 'aac',
    'Remux must contain exactly one video stream and one AAC audio stream.');
  assert(Number.isFinite(finalDuration) && Math.abs(finalDuration - originalDuration) <= durationToleranceSeconds,
    'Remux duration differs from the native MP4.');
  assert(Math.abs(Number(candidateVideos[0].duration) - originalVideoDuration) <= 0.000001,
    'Copied video stream duration changed.');
  assert(Math.abs(Number(candidateAudios[0].duration) - originalAudioDuration) <= durationToleranceSeconds,
    'Remux audio stream duration changed.');
  for (const field of ['codec_name', 'width', 'height', 'avg_frame_rate', 'nb_frames']) {
    assert(candidateVideos[0][field] === originalVideos[0][field], `Copied video ${field} changed.`);
  }
  const finalVideoPayloadSha256 = videoPayloadHash(temporaryVideo);
  assert(finalVideoPayloadSha256 === originalVideoPayloadSha256, 'Encoded video stream payload changed.');
  const finalVideoSha256 = await hash(temporaryVideo);
  const reviewedMixSha256 = await hash(reviewedMix);
  await assertInputsUnchanged();
  for (const file of [backupVideo, filteredPlan, receiptFile]) absent(file);
  writeJson(filteredPlan, { ...planDocument, events: keptEvents });

  // Exclusive backup creation cannot overwrite an existing approved native mix.
  // The original stays in place until the verified candidate is atomically renamed.
  fs.copyFileSync(nativeVideo, backupVideo, fs.constants.COPYFILE_EXCL);
  assert(await hash(backupVideo) === originalVideoSha256, 'Native MP4 backup hash verification failed.');
  await assertInputsUnchanged();
  assert(await hash(temporaryVideo) === finalVideoSha256, 'Verified temporary MP4 changed before promotion.');
  fs.renameSync(temporaryVideo, nativeVideo);
  const promotedVideoSha256 = await hash(nativeVideo);
  const voiceAfter = await hash(voice);
  assert(promotedVideoSha256 === finalVideoSha256, 'Promoted MP4 differs from the verified candidate; native backup retained.');
  assert(voiceAfter === approvedVoiceSha256, 'Voice master changed before receipt; native backup retained.');
  writeJson(receiptFile, {
    ...commonReceipt, status: 'adjusted', changed: true,
    backupCreated: true,
    backupVideoSha256: originalVideoSha256,
    finalVideo: nativeVideo,
    finalVideoSha256: promotedVideoSha256,
    finalVideoPayloadSha256,
    reviewedMix, reviewedMixSha256,
    finalDurationSeconds: finalDuration,
    sameVideoPayload: true,
    voiceSha256After: voiceAfter,
    voiceMasterUnchanged: true,
    nativeSfxPlanUnchanged: true,
    nativeBaseUnchanged: true,
    temporaryVideoAndAudioFullDecodePassed: true,
    audioEncoding: { codec: 'aac', requestedBitrate: '192k' },
  });
  console.log(JSON.stringify({
    status: 'adjusted', removedCount: removedEvents.length, keptCount: keptEvents.length,
    video: nativeVideo, backup: backupVideo, sameVideoPayload: true,
    voiceMasterUnchanged: true, receipt: receiptFile,
  }));
}

main().catch(error => {
  console.error(`SFX refinement stopped: ${error.message}`);
  console.error('No automatic retry or cleanup was attempted. Inspect retained helper outputs and any native backup before recovery.');
  process.exitCode = 1;
});
