// Supplemental upload captions; the production's burnt-in captions stay intact.
// Read the approved words and current forced-alignment clock, without re-voicing.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const readUtf8 = file => new TextDecoder('utf-8', { fatal: true })
  .decode(fs.readFileSync(file)).replace(/^\uFEFF/, '');
const tokens = text => text.trim().split(/\s+/u);
const ms = seconds => Math.round(seconds * 1000);
const scriptLines = readUtf8(path.join(root, 'approved-script.txt'))
  .trim().split(/\r?\n/u).map(line => line.trim());
const timing = JSON.parse(readUtf8(path.join(root, 'voice/timing.json')));
const expectedWords = tokens(scriptLines.join(' '));
const totalMs = ms(timing.duration);

// Counts select complete phrases from the approved lines, never replacement text.
// Keep sentences and clauses together, with 2-5 original words in every cue.
const phraseSizes = [
  [3, 3, 3, 2], // In this town, / when the lights / blink 3 times, / everybody hides.
  [2, 2, 2],    // Doors lock. / Shutters slam. / Shopkeepers duck.
  [2, 3, 4],    // Except Jax. / He repairs radios / beside the school gate.
  [3, 2, 3],    // His broken one / only works / during the blinks.
  [3, 2, 3],    // But one night, / it whispered, / "Turn them OFF."
  [3, 2],       // The schoolyard lamps / burned red.
  [3, 3, 3],    // Their light stretched / into a doorway / splitting the wall.
  [5],          // A tall creature stepped through.
  [3, 5],       // Jax backed away. / Its claws crushed a lamp.
  [3, 3, 2],    // The doorway shrank. / Another lamp broke. / Smaller again.
  [4, 3, 3],    // Jax traced their cable / to the cutoff / beside the gate.
  [3, 3, 4],    // The creature backed / through the opening, / facing the darkness inside.
  [5, 2],       // Jax ran to the lever / and pulled.
  [3, 3],       // The lamps died. / The wall sealed.
  [2, 4],       // Those blinks / weren't the monster arriving.
  [4, 5],       // They were the monster / trying to keep something out.
];

assert.equal(expectedWords.length, 125, 'Approved script must contain exactly 125 words.');
assert.equal(scriptLines.length, phraseSizes.length, 'Approved line count changed; review phrase breaks.');
assert.equal(timing.lines?.length, scriptLines.length, 'Timing and script line counts differ.');
assert(Number.isSafeInteger(totalMs) && totalMs > 0, 'Invalid narration duration.');
const sourceWords = [];
const cues = [];
let previousEnd = 0;
let previousLineEnd = 0;

function wrapPhrase(words) {
  const text = words.join(' ');
  if (text.length <= 36) return text;
  const options = words.slice(1).map((_, index) => {
    const lines = [words.slice(0, index + 1).join(' '), words.slice(index + 1).join(' ')];
    return { lines, width: Math.max(...lines.map(line => line.length)) };
  }).sort((a, b) => a.width - b.width);
  assert(options[0]?.width <= 36, 'Phrase needs a manual line break review.');
  return options[0].lines.join('\n');
}

for (const [lineIndex, approved] of scriptLines.entries()) {
  const line = timing.lines[lineIndex];
  assert.equal(line.index, lineIndex, `Timing index is out of order at line ${lineIndex + 1}.`);
  assert.equal(line.text, approved, `Timing text differs from approved line ${lineIndex + 1}.`);
  assert.equal(line.timingSource, 'forced-alignment', `Line ${lineIndex + 1} lacks aligned word timings.`);
  assert(Number.isFinite(line.start) && Number.isFinite(line.end) && line.start >= 0 && line.end > line.start);
  assert(ms(line.start) >= previousLineEnd && ms(line.end) <= totalMs, 'Timing lines overlap or exceed narration.');
  previousLineEnd = ms(line.end);
  const words = tokens(approved);
  assert.deepEqual(line.words?.map(word => word.word), words, `Aligned words differ at line ${lineIndex + 1}.`);
  assert.equal(phraseSizes[lineIndex].reduce((sum, size) => sum + size, 0), words.length,
    `Phrase partition does not cover line ${lineIndex + 1}.`);

  for (const word of line.words) {
    assert(Number.isFinite(word.start) && Number.isFinite(word.end) && word.start >= 0 && word.end > word.start);
    const start = ms(word.start), end = ms(word.end);
    assert(start >= previousEnd, 'Aligned words overlap or are out of order.');
    assert(start >= ms(line.start) && end <= ms(line.end), 'Aligned word lies outside its line.');
    previousEnd = end;
    sourceWords.push(word);
  }

  let offset = 0;
  for (const size of phraseSizes[lineIndex]) {
    assert(size >= 2 && size <= 5, 'Every phrase must contain 2-5 words.');
    const phrase = line.words.slice(offset, offset + size);
    cues.push({
      start: ms(phrase[0].start),
      spokenEnd: ms(phrase.at(-1).end),
      text: wrapPhrase(phrase.map(word => word.word)),
    });
    offset += size;
  }
}
assert.deepEqual(sourceWords.map(word => word.word), expectedWords, 'Source word order differs from script.');

// A short reading tail uses only available silence. Never cross the next phrase.
for (const [index, cue] of cues.entries()) {
  const nextStart = cues[index + 1]?.start ?? totalMs;
  cue.end = Math.min(cue.spokenEnd + 120, nextStart - 20, totalMs);
  assert(cue.start >= 0 && cue.end > cue.start && cue.end >= cue.spokenEnd,
    `Cue ${index + 1} has an invalid duration or would truncate speech.`);
  assert(cue.end <= nextStart, `Cue ${index + 1} overlaps the next cue.`);
  const lines = cue.text.split('\n');
  assert(lines.length <= 2 && lines.every(line => line.length <= 36), 'Caption exceeds layout limits.');
}
assert.deepEqual(cues.flatMap(cue => tokens(cue.text)), expectedWords, 'Caption wording or order changed.');

function timestamp(value, separator) {
  const hours = Math.floor(value / 3600000);
  const minutes = Math.floor(value / 60000) % 60;
  const seconds = Math.floor(value / 1000) % 60;
  return [hours, minutes, seconds].map(number => String(number).padStart(2, '0')).join(':')
    + separator + String(value % 1000).padStart(3, '0');
}

function serialize(separator, header = '') {
  return header + cues.map((cue, index) => `${index + 1}\n`
    + `${timestamp(cue.start, separator)} --> ${timestamp(cue.end, separator)}\n${cue.text}\n`).join('\n') + '\n';
}

function verifyFile(file, format) {
  let text = readUtf8(file).replace(/\r\n/gu, '\n');
  if (format === 'vtt') {
    assert(text.startsWith('WEBVTT\n\n'), 'Missing WebVTT header.');
    text = text.slice('WEBVTT\n\n'.length);
  }
  const blocks = text.trim().split(/\n\n/u);
  assert.equal(blocks.length, cues.length, 'Serialized cue count differs.');
  const parsedWords = [];
  const separator = format === 'srt' ? ',' : '.';
  for (const [index, block] of blocks.entries()) {
    const [id, clock, ...lines] = block.split('\n');
    const cue = cues[index];
    assert.equal(id, String(index + 1), 'Serialized cue sequence differs.');
    assert.equal(clock, `${timestamp(cue.start, separator)} --> ${timestamp(cue.end, separator)}`);
    assert.equal(lines.join('\n'), cue.text, 'Serialized caption differs.');
    parsedWords.push(...tokens(lines.join(' ')));
  }
  assert.deepEqual(parsedWords, expectedWords, 'Serialized words differ from the approved script.');
  return { path: file, bytes: fs.statSync(file).size, words: parsedWords.length, cues: blocks.length };
}

const out = path.join(root, 'out');
assert(!fs.lstatSync(root).isSymbolicLink(), 'Project root must be local.');
if (fs.existsSync(out)) {
  const stat = fs.lstatSync(out);
  assert(stat.isDirectory() && !stat.isSymbolicLink(), 'Subtitle output must be a local directory.');
} else fs.mkdirSync(out);
const outputs = [
  { format: 'srt', file: path.join(out, 'three-blinks.srt'), content: serialize(',') },
  { format: 'vtt', file: path.join(out, 'three-blinks.vtt'), content: serialize('.', 'WEBVTT\n\n') },
];
for (const { file } of outputs) {
  if (fs.existsSync(file)) {
    const stat = fs.lstatSync(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), 'Refusing to overwrite a linked subtitle path.');
  }
}
for (const { file, content } of outputs) fs.writeFileSync(file, content, 'utf8');
console.log(JSON.stringify({
  status: 'verified',
  timingSource: 'forced-alignment',
  scriptWords: expectedWords.length,
  cues: cues.length,
  phraseWordRange: [Math.min(...cues.map(cue => tokens(cue.text).length)),
    Math.max(...cues.map(cue => tokens(cue.text).length))],
  maximumLines: Math.max(...cues.map(cue => cue.text.split('\n').length)),
  maximumLineCharacters: Math.max(...cues.flatMap(cue => cue.text.split('\n').map(line => line.length))),
  firstCueStart: cues[0].start / 1000,
  lastCueEnd: cues.at(-1).end / 1000,
  narrationDuration: timing.duration,
  overlaps: 0,
  files: outputs.map(({ file, format }) => verifyFile(file, format)),
}, null, 2));
