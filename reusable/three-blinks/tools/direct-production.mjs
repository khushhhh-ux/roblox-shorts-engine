// The approved script stays verbatim. Shots and mechanics use the actual final
// voice timeline, with every component sampling a shared absolute story clock.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const story = JSON.parse(fs.readFileSync('story.json', 'utf8'));
const voice = JSON.parse(fs.readFileSync('voice/timing.json', 'utf8'));
const script = fs.readFileSync('approved-script.txt', 'utf8').trim().split(/\r?\n/);
assert.deepEqual(story.beats.map(b => b.line), script);
assert.equal(voice.lines.length, 16);
assert(voice.lines.every(l => l.timingSource === 'forced-alignment'));
story.caption = { ...story.caption, style: 'low', words: 2, color: '#ffffff', keyColors: ['#ffd568'], keyCase: 'lower', y: 0.76 };
story.taste.look.blur = 0;
const normal = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');
const word = (line, text) => {
  const hit = voice.lines[line - 1].words.find(w => normal(w.word) === normal(text));
  assert(hit, `Missing voice word ${line}: ${text}`); return hit.start;
};
const cues = {
  warningStart: word(1, 'lights') - 0.06,
  hideStart: word(1, 'everybody'), hideEnd: voice.lines[1].start,
  radioBlinkStart: word(4, 'broken'), radioWarnStart: word(5, 'it'),
  redStart: word(6, 'burned'),
  portalOpenStart: word(7, 'stretched'), portalOpenEnd: voice.lines[6].end + 0.024,
  emergeStart: voice.lines[6].end - 0.176, emergeEnd: voice.lines[8].start - 0.177,
  jaxBackStart: word(9, 'Jax'), jaxBackEnd: word(9, 'Its') - 0.167,
  lampAStart: word(9, 'backed') + 0.013, lampAHit: word(9, 'crushed') + 0.103,
  lampBStart: word(10, 'shrank') + 0.025, lampBHit: word(10, 'broke'),
  traceStart: word(11, 'Jax'), traceEnd: voice.lines[10].end - 0.094,
  retreatStart: word(12, 'creature'), retreatEnd: voice.lines[11].end - 0.029,
  jaxRunStart: voice.lines[11].end + 0.021, jaxRunEnd: word(13, 'lever') - 0.119,
  graspStart: word(13, 'lever') - 0.089, graspEnd: word(13, 'and') + 0.011,
  pullStart: word(13, 'and') + 0.041, pullEnd: voice.lines[12].end + 0.397,
  sealStart: word(14, 'died') + 0.217, sealEnd: voice.lines[13].end - 0.086,
};
for (const key of Object.keys(cues)) cues[key] = Math.round(cues[key] * 1000) / 1000;

const warningCues = {
  warningStart: cues.warningStart,
  lockStart: word(2, 'Doors'), lockEnd: word(2, 'lock') + 0.26,
  shutterStart: word(2, 'Shutters'), shutterEnd: word(2, 'slam') + 0.26,
  duckStart: word(2, 'Shopkeepers'), duckEnd: word(2, 'duck') + 0.18,
};
for (const key of Object.keys(warningCues)) warningCues[key] = Math.round(warningCues[key] * 1000) / 1000;
const hubKey = 'three-blinks-yard';
const warningKey = 'three-blinks-warning';
const hub = () => ({ thing: 'schoolyard hub', key: hubKey, owner: 'jax', at: [0, 0], facing: 0, hold: false, cues });
const warning = () => ({ thing: 'town warning', key: warningKey, owner: 'jax', at: [23, 7.5], facing: 0, hold: false, cues: warningCues });
const subjectEntry = name => ({ thing: name, key: name.startsWith('warning ') ? warningKey : hubKey, owner: 'jax', at: [0, 0], facing: 0, hold: false });
let ownersIntroduced = false;
function shot(on, subject, camera, frame, does, extra = {}) {
  // The planner carries physical things forward in their original order. The
  // complete owners therefore update first on EVERY frame; later shots name
  // the actual performed detail they film, which keeps its framing meaningful.
  const has = [...(ownersIntroduced ? [] : [hub(), warning()]), subjectEntry(subject)];
  ownersIntroduced = true;
  if (extra.hook) has.push({ thing: 'rule hook', owner: 'jax', at: 'wall' });
  const { hook, ...fields } = extra;
  return { on, who: [], subject, camera, frame, does, has, ...fields };
}
const planned = [
  [
    shot(0, 'hub yard', 'top', 'wide', 'The inhabited street, shops and school sit around the connected road.', { hook: true }),
    shot('blink', 'hub lamps', 'front', 'medium', 'The yard lights blink three times while the town takes cover.', { hook: true }),
  ],
  [
    shot(0, 'warning door', 'front', 'medium', 'The actual door bolt slides firmly into its keeper.'),
    shot('Shutters', 'warning shutter', 'front', 'face', 'The actual shop shutters close on their hinges.'),
    shot('Shopkeepers', 'warning shopkeeper', 'front', 'medium', 'Baker Sam ducks down behind the counter.'),
  ],
  [
    shot(0, 'hub jax face', 'front', 'face', 'Jax stays beside his repair bench while the town hides.'),
    shot('repairs', 'hub radio action', 'right', 'medium', 'His connected hand tunes the radio control on the bench.'),
    shot('school', 'hub yard', 'top', 'wide', 'The school gate, three lamps and labeled cutoff establish the yard geography.'),
  ],
  [
    shot(0, 'hub radio', 'front', 'medium', 'The old radio indicator powers up only during the warning pulses.'),
    shot('works', 'hub jax face', 'left', 'face', 'Jax spots the connection and looks toward the flickering lamps.'),
  ],
  [
    shot(0, 'hub jax face', 'left', 'face', 'Jax hears the radio and holds still with a closed, worried mouth.'),
    shot('whispered', 'hub radio', 'front', 'medium', 'The radio indicator glows while its speaker warns Turn them OFF.'),
  ],
  [shot(0, 'hub lamps', 'front', 'medium', 'All three schoolyard lamps burn red above their real connected cable.')],
  [
    shot(0, 'hub lamp b', 'left', 'medium', 'Red light reaches from the yard lamps toward the school wall.'),
    shot('doorway', 'hub lamps', 'front', 'wide', 'The same school wall splits into a tall red edged opening.'),
  ],
  [
    shot(0, 'hub creature', 'low', 'medium', 'The approved creature steps completely through the school opening with planted feet.'),
  ],
  [
    shot(0, 'hub radio action', 'right', 'medium', 'Jax releases the radio, recoils and takes two grounded backward steps away from the creature.'),
    shot('Its', 'hub lamp a', 'left', 'face', 'The connected left arm anticipates the reach, wraps three claws around lamp A and crushes its housing.'),
  ],
  [
    shot(0, 'hub lamps', 'front', 'medium', 'The doorway shrinks as the first broken lamp stays dark.'),
    shot('Another', 'hub lamp b', 'right', 'face', 'The connected right arm reaches for lamp B, grips it and crushes its housing.'),
    shot('Smaller', 'hub lamps', 'front', 'medium', 'The same opening shrinks a second time while both crushed lamps remain broken.'),
  ],
  [
    shot(0, 'hub jax', 'profile-left', 'medium', 'Jax looks down the connected cable, turns with his feet and follows it toward the cutoff.'),
    shot('beside', 'hub cutoff', 'front', 'face', 'The YARD LIGHTS label and connected cutoff lever fill the picture.'),
  ],
  [
    // The real lamp cluster stays in the yard: its sight line never starts
    // inside the school, so native wall safety cannot snap through the portal.
    shot(0, 'hub lamps', 'front', 'medium', 'The creature backs through the same real opening, folding its petals to clear the sides.'),
    shot('facing', 'hub lamps', 'front', 'face', 'Once inside, the creature turns toward the dark room beyond the doorway.'),
  ],
  [
    shot(0, 'hub jax', 'profile-left', 'medium', 'Jax runs to the cutoff with a forward weight shift, brakes and plants his feet before reaching.'),
    shot('lever', 'hub lever action', 'right', 'face', 'His actual hand stays against the handle through the complete downward lever arc.'),
  ],
  [
    shot(0, 'hub lamp c', 'left', 'medium', 'The last unbroken red lamp goes dark after the cutoff is pulled.'),
    shot('wall', 'hub lamps', 'front', 'wide', 'The wall closes only after the whole creature has returned inside.'),
  ],
  [
    shot(0, 'hub jax face', 'left', 'face', 'Jax has released the lever; his gaze leads from the broken lamps to the sealed wall as he understands the warning.'),
    shot('monster', 'hub lamps', 'front', 'medium', 'Two crushed housings and the dark third bulb remain as physical evidence.'),
  ],
  [shot(0, 'hub lamps', 'front', 'medium', 'The same school wall is sealed; two broken lamps remain in the foreground and Jax is safe beside the cutoff.')],
];
assert.equal(planned.length, story.beats.length);
// Use supported beat sound events on the physical contact times. The automatic
// cut-to-SFX pass interprets this set's long lenses as place changes; explicit
// sounds keep those cuts silent and put restrained foley on the real action.
story.sfx = false;
const soundEvents = [
  { line: 2, at: warningCues.lockEnd, sound: 'click', gain: -3, what: 'door bolt seats in keeper' },
  { line: 2, at: warningCues.shutterEnd, sound: 'door', gain: -4, what: 'hinged shutters meet their stops' },
  { line: 5, at: cues.radioWarnStart, sound: 'static', gain: -13, what: 'radio warning crackle' },
  { line: 9, at: cues.lampAHit, sound: 'thud', gain: -1, what: 'claws crush lamp A' },
  { line: 10, at: cues.lampBHit, sound: 'thud', gain: -1, what: 'claws crush lamp B' },
  { line: 13, at: cues.pullEnd, sound: 'click', gain: -3, what: 'cutoff reaches OFF stop' },
  { line: 14, at: cues.sealEnd, sound: 'thud', gain: -5, what: 'school wall finishes closing' },
];
story.beats.forEach((beat, i) => {
  beat.shots = planned[i]; beat.take = false;
  delete beat.sfx;
  const effects = soundEvents.filter(e => e.line === i + 1);
  if (effects.length) beat.sfx = effects.map(e => ({ sound: e.sound, at: +(e.at - voice.lines[i].start).toFixed(3), gain: e.gain }));
  if ([5, 15].includes(i)) { beat.holds = 1; beat.how = ['hold']; }
  if (i === 7) { beat.holds = 1; beat.how = ['reveal', 'hold']; }
});
story.production = { creatureApproved: true, ownedNativeActors: ['jax', 'baker sam'], timingSource: 'forced-alignment', eventCues: cues, warningCues };
fs.writeFileSync('story.json', JSON.stringify(story, null, 2) + '\n');
fs.writeFileSync('out/directed-cues.json', JSON.stringify({ duration: voice.duration, cues, warningCues, shots: planned.map((shots, i) => ({ line: i + 1, start: voice.lines[i].start, subjects: shots.map(s => s.subject) })) }, null, 2) + '\n');
fs.writeFileSync('out/sfx-plan.json', JSON.stringify({ pipeline: 'supported soundtrack beat events', automaticCutSounds: false, events: soundEvents }, null, 2) + '\n');
console.log(JSON.stringify({ duration: voice.duration, shots: planned.flat().length, words: script.join(' ').split(/\s+/).length, cues, narrationRegenerated: false }, null, 2));
