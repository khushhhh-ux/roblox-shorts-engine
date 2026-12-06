import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { cacheFingerprint, sharedVisualStory, renderCacheSettings, lineVisualFingerprint, pieceVisualFingerprint } from '../render-cache.mjs'

const story = () => ({ title: 'Cache fixture', seed: 71, format: 'vertical', fps: 30, captions: false, keys: ['star'], beats: [
  { line: 'First proof.', scene: 'story', style: 'town', keys: ['first'] },
  { line: 'Second proof.', scene: 'story', style: 'town', keys: ['second'] },
] })
const plan = () => ({ seed: 71, lines: [
  { place: 'square', shots: [{ people: [{ name: 'kid', author: [{ pose: 'point' }] }] }] },
  { place: 'square', shots: [{ people: [{ name: 'kid' }] }] },
], anim: { gestures: { point: { armR: [90, 0] }, unused: { armL: [30, 0] } } } })
const timing = [{ start: 0, end: 1.9, words: [{ word: 'First', start: 0, end: 0.5 }] }, { start: 2, end: 3.9, words: [{ word: 'Second', start: 2, end: 2.5 }] }]
const options = () => ({ size: [1080, 1920], fps: 30, query: '?', quality: { full: false, draft: false, software: false } })
const shared = (s, p, opts = options()) => cacheFingerprint({ render: renderCacheSettings(s, opts), plan: { ...p, lines: undefined, anim: undefined } })
const pieces = (s, p, opts = options()) => [0, 1].map((i) => pieceVisualFingerprint(shared(s, p, opts), s, p, timing, { start: i * 2, end: (i + 1) * 2, margin: -0.01 }))

test('natural mode, numeric look, caption controls and output format invalidate pictures with an unchanged director plan', () => {
  const baseline = pieces(story(), plan())
  const changes = [
    { look: 'natural' }, { look: { saturation: 1.2 } }, { captions: true }, { caption: { words: 1, y: 0.74 } },
    { keys: ['moon'] }, { captionKeys: ['kid'] }, { captionSize: 0.09 }, { captionWords: 1 }, { captionCase: 'upper' },
    { captionKeyColor: '#ff0000' }, { captionColor: '#00ff00' }, { captionY: 0.8 }, { captionStroke: 0.1 },
    { captionShadow: 0.4 }, { captionActive: false }, { captionPunct: false }, { format: 'wide' },
  ]
  for (const change of changes) {
    const changed = pieces({ ...story(), ...change }, plan())
    assert.notEqual(changed[0], baseline[0], JSON.stringify(change))
    assert.notEqual(changed[1], baseline[1], JSON.stringify(change))
  }
})

test('FK_Q, actual dimensions, frame rate and quality all participate in shared cache settings', () => {
  const s = story(), p = plan(), baseline = pieces(s, p)
  const changes = [
    { query: '?fk_ao=0' }, { query: '?fk_bloom=0' }, { query: '?fk_exposure=0.7' }, { query: '?shadow=512' },
    { query: '?lite=0.6' }, { query: '?fps=30&fk_grade=custom' }, { size: [1920, 1080] }, { size: [1080, 1080] },
    { size: [720, 1280] }, { size: [540, 960] }, { fps: 60 },
    { quality: { full: true } }, { quality: { draft: true } }, { quality: { software: true } }, { quality: { crf: 22 } },
  ]
  for (const change of changes) assert.notDeepEqual(pieces(s, p, { ...options(), ...change }), baseline, JSON.stringify(change))
})

test('drawing dimensions follow the effective engine query, including clamping and first-value precedence', () => {
  const settings = renderCacheSettings(story(), { size: [540, 960], fps: 30, query: '?lite=0.6&lite=1' })
  assert.deepEqual(settings.output, { width: 540, height: 960, drawWidth: 324, drawHeight: 576, lite: 0.6, fps: 30 })
  assert.equal(renderCacheSettings(story(), { size: [1080, 1920], fps: 30, query: '?lite=0.1' }).output.lite, 0.3)
  assert.equal(renderCacheSettings(story(), { size: [1080, 1920], fps: 30, query: '?lite=2' }).output.lite, 1)
  for (const size of [undefined, [], [1080], [0, 1920], [1080, NaN]]) assert.throws(() => renderCacheSettings(story(), { size, fps: 30 }), /actual window.SIZE/)
})

test('a line-local engine field changes only its own fingerprint and picture piece', () => {
  const s = story(), p = plan(), baseline = pieces(s, p), beforeShared = shared(s, p)
  const first = lineVisualFingerprint(s, p, timing[0], 0), second = lineVisualFingerprint(s, p, timing[1], 1)
  s.beats[1].keys = ['different']
  s.beats[1].captionColor = '#ff0000'
  assert.equal(shared(s, p), beforeShared)
  assert.equal(lineVisualFingerprint(s, p, timing[0], 0), first)
  assert.notEqual(lineVisualFingerprint(s, p, timing[1], 1), second)
  assert.equal(pieces(s, p)[0], baseline[0])
  assert.notEqual(pieces(s, p)[1], baseline[1])
})

test('editing one compiled shot preserves all unrelated line pieces', () => {
  const s = story(), p = plan(), baseline = pieces(s, p)
  p.lines[1].shots[0].people[0].face = 'shock'
  assert.equal(pieces(s, p)[0], baseline[0])
  assert.notEqual(pieces(s, p)[1], baseline[1])
})

test('only lines using an edited animation definition change', () => {
  const s = story(), p = plan(), baseline = pieces(s, p)
  s.gestures = { unused: { armL: [120, 0] } }
  p.anim.gestures.unused = s.gestures.unused
  assert.deepEqual(pieces(s, p), baseline)
  p.anim.gestures.point.armR = [120, 0]
  assert.notEqual(pieces(s, p)[0], baseline[0])
  assert.equal(pieces(s, p)[1], baseline[1])
})

test('changing a shared setting invalidates even a piece outside a requested partial redraw', () => {
  // The renderer now always uses the expected piece fingerprint; --only can force a redraw but cannot select arbitrary old pieces.
  const s = story(), p = plan(), oldOutsidePiece = pieces(s, p)[1]
  s.look = 'natural'
  assert.notEqual(pieces(s, p)[1], oldOutsidePiece)
  assert.notEqual(pieces(s, p, { ...options(), query: '?fk_bloom=0' })[1], oldOutsidePiece)
})

test('implicit character seeds remain global while an explicit seed permits first-line-only edits', () => {
  const implicit = story(); delete implicit.seed
  const before = sharedVisualStory(implicit)
  implicit.beats[0].line = 'A new opening.'
  assert.notDeepEqual(sharedVisualStory(implicit), before)
  const explicit = story(), beforeExplicit = sharedVisualStory(explicit)
  explicit.beats[0].line = 'A new opening.'
  assert.deepEqual(sharedVisualStory(explicit), beforeExplicit)
})

test('soundtrack-only changes do not discard rendered pictures', () => {
  const s = story(), p = plan(), before = pieces(s, p)
  Object.assign(s, { voice: { provider: 'free' }, music: 'audio/another.mp3', musicVolume: 0.2, sound: { music: false }, sfx: false })
  assert.deepEqual(pieces(s, p), before)
})

test('cache serialization is stable, leaves inputs untouched and retains future global visual fields', () => {
  assert.equal(cacheFingerprint({ a: 1, nested: { c: 3, b: 2 } }), cacheFingerprint({ nested: { b: 2, c: 3 }, a: 1 }))
  const s = story(), before = JSON.stringify(s)
  renderCacheSettings(s, options())
  assert.equal(JSON.stringify(s), before)
  assert.notEqual(shared(s, plan()), shared({ ...s, customOverlayTheme: 'blue' }, plan()))
})

test('the real renderer hooks propagate visual changes into check keys and expected piece names without starting it', () => {
  const source = fs.readFileSync(new URL('../render.mjs', import.meta.url), 'utf8')
  const keyHook = source.match(/^  const visualKey = .*\n  const checkKey = .*/m)?.[0]
  const pieceHook = source.match(/^      const pieceFile = [\s\S]*?(?=\n      fs\.mkdirSync\(segDir)/m)?.[0]
  assert.ok(keyHook, 'renderer builds visual and check keys')
  assert.ok(pieceHook, 'renderer chooses pieces by their expected fingerprint')
  const keys = new Function('story', 'SIZE', 'FPS', 'QUERY', 'draftFps', 'softGL', 'process', 'cacheFingerprint', 'renderCacheSettings', `${keyHook}; return { visualKey, checkKey }`)
  const resolve = (s = story(), query = '?', size = [1080, 1920], argv = []) => keys(s, size, 30, query, 0, false, { argv }, cacheFingerprint, renderCacheSettings)
  const baseline = resolve()
  for (const changed of [resolve({ ...story(), look: 'natural' }), resolve(story(), '?fk_ao=0'), resolve(story(), '?', [720, 1280]), resolve(story(), '?', [1080, 1920], ['--full'])]) {
    assert.notEqual(changed.visualKey, baseline.visualKey)
    assert.notEqual(changed.checkKey, baseline.checkKey)
  }
  const strict = resolve(story(), '?', [1080, 1920], ['--strict'])
  assert.equal(strict.visualKey, baseline.visualKey)
  assert.notEqual(strict.checkKey, baseline.checkKey, 'a permissive check cannot satisfy strict mode')
  assert.equal(source.match(/\.update\(checkKey\)/g)?.length, 3, 'line preview, full check, and shared check all include the new key')
  assert.match(source, /h\.update\(visualKey\)\.update\(JSON\.stringify\(args\.slice\(0, -1\)\)\)/, 'pictures also fingerprint the actual encoder arguments')
  const choosePiece = new Function('PLANJ', 'TL', 'print', 'FPS', 'lineAligned', 'segDir', 'story', 'path', 'pieceVisualFingerprint', `${pieceHook}; return pieceFile(1, 60, 120)`)
  const filename = (s) => choosePiece(plan(), timing, resolve(s).visualKey, 30, true, 'cache', s, path, pieceVisualFingerprint)
  assert.notEqual(filename({ ...story(), look: 'natural' }), filename(story()))
  assert.doesNotMatch(source, /keptAny|pieceFile0/, 'partial redraws cannot bypass the expected fingerprint')
})
