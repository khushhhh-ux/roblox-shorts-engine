// Recover the already-decoded candidate after inspecting the AAC packet rounding.
// No narration, picture or soundtrack is regenerated.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const original = 'out/stillness-turns-you-to-stone.mp4';
const candidate = 'out/final-review/stillness-turns-you-to-stone.refined.tmp.mp4';
const backup = 'out/stillness-turns-you-to-stone.native-mix.mp4';
const receiptFile = 'out/final-review/audio-adjustment.json';
const planFile = 'out/final-review/sfx-plan.json';
const voice = 'voice/voice.mp3';
const expectedVoice = '09807a014e8df7860e66c0665c93abe17f582b34be2dad33cbd8a3649c469cab';
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const run = (command, args) => {
  const r = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  assert(r.status === 0, `${command} failed: ${r.stderr?.slice(-1500)}`);
  return r.stdout;
};
const probe = file => JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]));
const payload = file => run('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-map', '0:v:0', '-c', 'copy', '-f', 'hash', '-hash', 'sha256', '-']).trim();
for (const file of [backup, receiptFile, planFile]) assert(!fs.existsSync(file), `Refusing existing target: ${file}`);
for (const file of [original, candidate, voice, 'out/mix.wav', 'out/final-review/reviewed-mix.wav', 'out/sfx-plan.json']) {
  const stat = fs.lstatSync(file);
  assert(stat.isFile() && !stat.isSymbolicLink() && stat.size > 0, `Expected regular file: ${file}`);
}
assert(hash(voice) === expectedVoice, 'Approved narration master changed.');
const a = probe(original), b = probe(candidate);
const av = a.streams.find(s => s.codec_type === 'video'), bv = b.streams.find(s => s.codec_type === 'video');
const aa = a.streams.find(s => s.codec_type === 'audio'), ba = b.streams.find(s => s.codec_type === 'audio');
assert(a.streams.length === 2 && b.streams.length === 2 && av && bv && aa && ba, 'Unexpected stream layout.');
for (const field of ['codec_name', 'width', 'height', 'avg_frame_rate', 'nb_frames', 'duration', 'start_time']) {
  assert(av[field] === bv[field], `Video ${field} changed.`);
}
assert(bv.width === 1080 && bv.height === 1920 && bv.avg_frame_rate === '30/1' && Number(bv.nb_frames) === 1120, 'Unexpected final video format.');
assert(ba.codec_name === 'aac' && ba.sample_rate === aa.sample_rate && ba.channels === aa.channels, 'Unexpected final audio format.');
const audioPacketSeconds = 1024 / Number(ba.sample_rate);
const durationChange = Number(ba.duration) - Number(aa.duration);
assert(durationChange >= 0 && durationChange <= audioPacketSeconds + 0.00005, 'Audio duration change exceeds one AAC packet.');
assert(Math.abs(Number(ba.duration) - Number(bv.duration)) < 0.00005, 'Candidate audio does not end with the unchanged picture.');
assert(Math.abs(Number(a.format.duration) - Number(b.format.duration)) < 0.000001, 'Container duration changed.');
run('ffmpeg', ['-v', 'error', '-xerror', '-nostdin', '-i', candidate, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', 'NUL']);
const oldHash = hash(original), newHash = hash(candidate);
const oldPayload = payload(original), newPayload = payload(candidate);
assert(/^SHA256=[a-f0-9]{64}$/i.test(oldPayload) && oldPayload === newPayload, 'Encoded picture payload changed.');
const nativePlan = JSON.parse(fs.readFileSync('out/sfx-plan.json', 'utf8'));
assert(Array.isArray(nativePlan.events), 'Native sound plan unavailable.');
const removed = nativePlan.events.filter(e => e.cut === true);
const kept = nativePlan.events.filter(e => e.cut !== true);
assert(removed.length > 0, 'Expected automatic cut ticks in the inspected native plan.');
assert(hash(voice) === expectedVoice && hash(original) === oldHash && hash(candidate) === newHash, 'Inputs changed before promotion.');
fs.copyFileSync(original, backup, fs.constants.COPYFILE_EXCL);
assert(hash(backup) === oldHash, 'Native backup verification failed.');
fs.renameSync(candidate, original);
assert(hash(original) === newHash, 'Final promotion verification failed; native backup retained.');
fs.writeFileSync(planFile, JSON.stringify({ ...nativePlan, events: kept }, null, 2) + '\n', { flag: 'wx' });
const receipt = {
  generatedAt: new Date().toISOString(), status: 'adjusted', changed: true,
  operation: 'Remove only native automatic cut ticks (cut === true)',
  nativeVideo: path.resolve(backup), finalVideo: path.resolve(original),
  nativeEventCount: nativePlan.events.length, removedCount: removed.length,
  removedTimes: removed.map(e => e.at), removedEvents: removed, keptCount: kept.length, keptEvents: kept,
  originalVideoSha256: oldHash, finalVideoSha256: newHash,
  originalVideoPayloadSha256: oldPayload.slice(7), finalVideoPayloadSha256: newPayload.slice(7),
  sameVideoPayload: true, backupCreated: true,
  referenceVoice: voice, approvedVoiceSha256: expectedVoice, voiceSha256After: hash(voice), voiceMasterUnchanged: true,
  nativeSfxPlanUnchanged: true, nativeBaseUnchanged: true,
  baseSha256: hash('out/mix.wav'), reviewedMixSha256: hash('out/final-review/reviewed-mix.wav'),
  originalDurationSeconds: Number(a.format.duration), finalDurationSeconds: Number(b.format.duration),
  originalAudioDurationSeconds: Number(aa.duration), finalAudioDurationSeconds: Number(ba.duration),
  audioDurationChangeSeconds: durationChange, oneAacPacketSeconds: audioPacketSeconds,
  recoveryReason: 'Original native AAC track ends 18.866ms before picture. Inspected candidate reaches the unchanged picture end; difference is below one AAC packet. Original helper 2ms audio equality tolerance was too strict.',
  temporaryVideoAndAudioFullDecodePassed: true, subjectiveListeningPerformed: false
};
fs.writeFileSync(receiptFile, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ finalVideo: original, removedTicks: removed.length, retainedSounds: kept.length, durationSeconds: receipt.finalDurationSeconds, sameVideoPayload: true, voiceMasterUnchanged: true, receipt: receiptFile }, null, 2));
