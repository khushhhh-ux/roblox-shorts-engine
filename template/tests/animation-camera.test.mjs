// Offline runtime regressions. No browser, renderer, voice, network, or story writes.
// node --test tests/animation-camera.test.mjs
// A template without node_modules can use FK_BASE=<workspace with dependencies> on Node 22.15+.
import assert from 'node:assert/strict'
import { test, beforeEach } from 'node:test'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
if (process.env.FK_BASE && path.resolve(process.env.FK_BASE) !== ROOT) {
  const dependencyBase = pathToFileURL(path.join(path.resolve(process.env.FK_BASE), 'package.json')).href
  registerHooks({ resolve(specifier, context, next) {
    if (specifier === 'three' || specifier.startsWith('three/')) return next(specifier, { ...context, parentURL: dependencyBase })
    return next(specifier, context)
  } })
}
const THREE = await import('three')
const { setThree, D } = await import('../lib/blocky/core.js')
const { REST, playAuthored } = await import('../lib/blocky/anim.js')
const { act, smooth, addMoves, emotePose, EMOTES } = await import('../lib/blocky/act.js')
const { direct, captions } = await import('../lib/blocky/direct.js')
const { directedCam } = await import('../lib/blocky/directing.js')
const { director } = await import('../lib/blocky/director.js')
setThree(THREE)

beforeEach(() => {
  for (const key of Object.keys(globalThis)) if (key.startsWith('FK_')) delete globalThis[key]
  globalThis.window = globalThis
  globalThis.FPS = globalThis.FK_FPS = 30
  // These probes exercise update/math only; retain real collision reporting but isolate camera auto-repairs.
  globalThis.FK_AUTOFIX = false
  globalThis.FK_READ = false
  globalThis.FK_SOFTBG = false
})

const near = (a, b, message = '') => assert.ok(Math.abs(a - b) < 1e-8, `${message}: ${a} != ${b}`)
const angles = (g) => [g.rotation.x, g.rotation.y, g.rotation.z]
function actor(name = 'kid') {
  const root = new THREE.Group(), body = new THREE.Group(), neck = new THREE.Group(), sh = {}, hip = {}, parts = {}
  root.userData.castRoot = true; root.userData.person = true; body.position.y = 2; root.add(body); neck.position.y = 2; body.add(neck)
  const mesh = (parent, key, size, at) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); m.position.set(...at); parent.add(m); parts[key] = m; return m }
  mesh(body, 'torso', [2, 2, 1], [0, 1, 0]); mesh(neck, 'head', [1.2, 1.2, 1.2], [0, 0.56, 0])
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    sh[side] = new THREE.Group(); sh[side].position.set(sign * 1.5, 1.5, 0); body.add(sh[side]); mesh(sh[side], `arm${side}`, [0.99, 2, 0.99], [0, -0.5, 0])
    hip[side] = new THREE.Group(); hip[side].position.set(sign * 0.5, 2, 0); root.add(hip[side]); mesh(hip[side], `leg${side}`, [0.99, 2, 0.99], [0, -1, 0]); mesh(hip[side], `sole${side}`, [0.9, 0.06, 0.9], [0, -1.97, 0]).visible = false
  }
  const c = { name, seed: 1, root, parts, joints: { sh, hip, neck, body }, posed: {}, allow: [], face: 'neutral', standing: true, authored: false,
    setFace(f) { this.face = f }, speak(m) { this.mouth = m }, blink(on) { this.blinking = on },
    pose(p = {}) {
      for (const ch of Object.keys(p)) if (p[ch]) this.posed[ch] = 1
      for (const [ch, group, sign] of [['armL', sh.L, 1], ['armR', sh.R, -1], ['legL', hip.L, 1], ['legR', hip.R, -1]]) if (p[ch]) group.rotation.set(-D(p[ch][0] ?? 0), 0, sign * D(p[ch][1] ?? 0))
      for (const [ch, group] of [['head', neck], ['torso', body]]) if (p[ch]) group.rotation.set(...[0, 1, 2].map((i) => D(p[ch][i] ?? 0)))
    },
    idle(t) { this.pose({ armL: [Math.sin(t) * 1.4], armR: [-Math.sin(t) * 1.4], head: [0, Math.sin(t) * 4, 0] }) },
    walk(phase) { this.walking = true; const a = Math.sin(phase) * 20; this.pose({ legL: [a], legR: [-a], armL: [-a], armR: [a], head: [0, 4, 0], torso: [3, 2, 0] }) },
  }
  c.pose(REST); c.posed = {}; return c
}
const play = (c, keys, raw = 0.6) => playAuthored(c, keys, { raw, words: [], shotStart: 0 })
const rotations = (c) => Object.fromEntries(Object.entries({ armL: c.joints.sh.L, armR: c.joints.sh.R, legL: c.joints.hip.L, legR: c.joints.hip.R, head: c.joints.neck, torso: c.joints.body }).map(([ch, g]) => [ch, angles(g)]))
function stage(c = actor()) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 900), state = {}
  scene.add(c.root, new THREE.AmbientLight('#ffffff', 1)); camera.position.set(0, 4.2, 14); camera.lookAt(0, 3.4, 0)
  globalThis.FK_CAMERA = camera
  return { c, scene, camera, state }
}
const environment = (s, t = 0.6, words = []) => ({ ...s, globalT: t, raw: t, words, index: 0, dur: 2, story: { kind: 'chant' } })

test('face-only keys preserve every walking channel and claim no body ownership', () => {
  const c = actor(); c.walk(0.7); const before = rotations(c)
  assert.equal(play(c, [{ on: 0, face: 'shock' }]), true)
  assert.equal(c.face, 'shock'); assert.deepEqual(rotations(c), before)
  assert.equal(c.authored, false); assert.equal(c.authoredChannels.size, 0)
})

test('one-arm authored poses preserve the remaining gait channels', () => {
  const c = actor(); c.walk(0.7); const before = rotations(c)
  play(c, [{ on: 0, pose: { armR: [90, 10] }, ease: 'cut' }])
  near(c.joints.sh.R.rotation.x, -Math.PI / 2)
  for (const ch of ['armL', 'legL', 'legR', 'head', 'torso']) assert.deepEqual(rotations(c)[ch], before[ch], ch)
  assert.deepEqual([...c.authoredChannels], ['armR'])
})

test('partial standing poses keep their authored joints while free joints retain style idle', () => {
  globalThis.FK_DIRECTED = true
  const c = actor(); c.style = { idle: { armL: [35, 12], head: [7, 0, 0], torso: [4, 0, 0] } }; c.talking = true
  play(c, [{ on: 0, pose: { armR: [90, 10] }, ease: 'cut' }]); const right = angles(c.joints.sh.R)
  act({ globalT: 0.6, raw: 0.6, words: [], index: 0 }, [c], {})
  assert.deepEqual(angles(c.joints.sh.R), right)
  assert.ok(Math.abs(c.joints.sh.L.rotation.x) > D(30)); assert.ok(c.joints.neck.rotation.x > D(4))
})

test('explicit rest and complete poses still hold every body channel', () => {
  globalThis.FK_DIRECTED = true
  for (const pose of ['rest', { ...REST, armL: [110, 25], torso: [8, 0, 0] }]) {
    const c = actor(); c.talking = true; play(c, [{ on: 0, pose, ease: 'cut' }]); const before = rotations(c)
    act({ globalT: 0.6, raw: 0.6, words: [], index: 0 }, [c], {})
    assert.deepEqual(rotations(c), before); assert.equal(c.authoredChannels.size, 6)
  }
})

test('look, loop and sequence keys claim only their channels, with locomotion retaining legs', () => {
  const c = actor(); c.walk(0.7); const before = rotations(c)
  play(c, [{ on: 0, look: 35 }]); assert.deepEqual([...c.authoredChannels], ['head'])
  for (const ch of ['armL', 'armR', 'legL', 'legR', 'torso']) assert.deepEqual(rotations(c)[ch], before[ch])
  const loop = actor(); play(loop, [{ on: 0, loop: 'wave' }]); assert.deepEqual([...loop.authoredChannels], ['armR'])
  const legs = actor(); legs.walk(0.7); const stride = angles(legs.joints.hip.L)
  play(legs, [{ on: 0, loop: { ch: 'legL', axis: 0, amp: 30, hz: 3 } }]); assert.deepEqual(angles(legs.joints.hip.L), stride); assert.equal(legs.authored, false)
  const seq = actor(); play(seq, [{ on: 0, seq: 'slap' }]); assert.deepEqual([...seq.authoredChannels].sort(), ['armR', 'torso'])
})

test('inertial smoothing preserves authored timing and still smooths unowned channels', () => {
  const c = actor(), state = {}; c.authored = true; c.authoredChannels = new Set(['armR'])
  c.pose({ armL: [0, 5], armR: [20, 10] }); smooth([c], state, 0, 30, false)
  c.pose({ armL: [90, 5], armR: [90, 10] }); smooth([c], state, 1 / 30, 30, false)
  near(c.joints.sh.R.rotation.x, -Math.PI / 2); near(c.joints.sh.L.rotation.x, 0)
})

test('direct resets authored ownership between frames', () => {
  const s = stage(); play(s.c, [{ on: 0, pose: 'shock', rise: 1, ease: 'cut' }])
  assert.equal(s.c.authoredBody, true)
  direct(environment(s), [s.c])
  assert.equal(s.c.authored, false); assert.equal(s.c.authoredBody, false); assert.equal(s.c.authoredChannels, null)
})

test('directed speech and narration cannot start word-triggered emotes; legacy speech still can', () => {
  const words = [{ word: 'hi', start: 0, end: 1 }]
  for (const talking of [true, false]) {
    globalThis.FK_DIRECTED = true
    const s = stage(); s.c.talking = talking
    act(environment(s, 0.4, words), [s.c], {})
    assert.equal(s.c.emoting, undefined)
  }
  globalThis.FK_DIRECTED = false
  const s = stage(); s.c.talking = true; act(environment(s, 0.4, words), [s.c], {})
  assert.equal(s.c.emoting, 'wave')
})

test('directed silence survives quoted-speaker inference and explicit talk still lip-syncs', () => {
  const words = [{ word: 'dad', start: 0, end: 0.2 }, { word: 'said', start: 0.2, end: 0.4 }, { word: 'hello', start: 0.4, end: 1 }]
  for (const [directed, explicit, expected] of [[true, false, false], [true, true, true], [false, false, true]]) {
    globalThis.FK_DIRECTED = directed
    const s = stage(actor('dad')); s.state.mouth = { fps: 30, frames: Array.from({ length: 60 }, () => [0.8, 0.6, 0]) }
    const d = direct(environment(s, 0.6, words), [s.c]); d.show(s.c, 0, 0, 0, 0, 'neutral'); d.subject = s.c
    d.camFree([0, 4.2, 14], [0, 3.4, 0], 42); if (explicit) d.talk(s.c); d.done()
    assert.equal(s.c.talking, expected, `directed=${directed}, explicit=${explicit}`)
    assert.equal(s.c.mouth != null, expected)
  }
})

test('custom loops repeat beyond their default duration and respect an explicit stop', () => {
  addMoves({ regression_loop: { loop: true, dur: 1, keys: [{ t: 0.25, armR: [90, 0] }, { t: 0.5, armR: [0, 0] }] }, regression_once: { dur: 1, keys: [{ t: 0.25, armR: [90, 0] }] } })
  try {
    near(emotePose('regression_loop', 1.1).pose.armR[0], emotePose('regression_loop', 0.1).pose.armR[0])
    assert.equal(emotePose('regression_loop', -0.1), null); assert.equal(emotePose('regression_loop', 1.1, 1), null); assert.equal(emotePose('regression_once', 1.1), null)
  } finally { delete EMOTES.regression_loop; delete EMOTES.regression_once }
})

test('directed continuous-take camera does not reset zoom, position or roll at inner boundaries', () => {
  const s = stage(), samples = []
  for (const [t, raw, index] of [[10, 0.97, 0], [10 + 1 / 30, 0, 1], [10 + 2 / 30, 0.1, 1]]) {
    globalThis.FK_T = t; globalThis.FK_TAKE = true; globalThis.FK_TAKENAME = 'regression'
    const d = direct({ ...environment(s, t), raw, index }, [])
    directedCam(d, s.scene, s.c, { camera: 'front', frame: 'wide', take: 'regression' })
    assert.equal(d.drift, undefined); samples.push({ pos: s.camera.position.toArray(), quat: s.camera.quaternion.toArray(), fov: s.camera.fov })
  }
  for (const value of samples.slice(1)) { value.pos.forEach((v, i) => near(v, samples[0].pos[i])); value.quat.forEach((v, i) => near(v, samples[0].quat[i])); near(value.fov, 42) }
})

test('directed push-in remains active and legacy cameras retain their general drift', () => {
  const s = stage(); globalThis.FK_STILLS = true
  const sample = (t) => { globalThis.FK_T = t; const d = direct(environment(s, t), []); directedCam(d, s.scene, s.c, { frame: 'wide' }); return s.camera.position.distanceTo(new THREE.Vector3(...s.state.look)) }
  const start = sample(0), later = sample(1); assert.ok(later < start - 0.4)
  const d = direct(environment(s, 1), []); directedCam(d, s.scene, s.c, { frame: 'wide' }); d.camFree([0, 4, 17], [0, 4, 0], 42)
  assert.notEqual(s.camera.fov, 42)
})

test('directed camera restores the caller drift setting even when placement throws', () => {
  const s = stage(), d = { u: 0.5, drift: true, camFree() { assert.equal(this.drift, false); throw new Error('probe camera failure') } }
  assert.throws(() => directedCam(d, s.scene, s.c, { frame: 'wide' }), /probe camera failure/); assert.equal(d.drift, true)
})

function plannedStage(withProp = false) {
  const s = stage(), person = { name: 'kid', slot: 0, n: 1, planned: true, face: 'neutral' }
  const moving = { kid: { from: [0, 0], at: [10, 0], speed: 4, pose: 'stand' } }, standing = { kid: { at: [10, 0], speed: 4, pose: 'stand' } }
  const shot = (blocking) => ({ people: [{ ...person }], blocking, cam: { type: 'directed', who: 'kid', camera: 'front', frame: 'wide' }, named: [], things: [] })
  const first = shot(moving)
  if (withProp) { first.named = ['probe cube']; first.things = [{ word: 'probe cube', kind: 'parts', parts: [{ shape: 'box', size: 0.4 }], opts: { at: [5, 0] } }] }
  const plan = { spot: { stage: { x: 0, y: 0, z: 0 } }, cast: [{ name: 'kid' }], lines: [{ place: 'stage', cut: ['next'], shots: [first, shot(standing)] }] }
  s.state = { people: { kid: s.c }, cast: [s.c], extras: [], B: {}, W: [] }
  globalThis.FK_DIRECTED = true
  globalThis.BEATS = [{ start: 5, words: [{ word: 'next', start: 1 }] }]
  s.words = [{ word: 'next', start: 1, end: 1.5 }]; s.director = director(plan); return s
}
function plannedFrame(s, raw) { s.director.updateOnce({ ...environment(s, 5 + raw, s.words), raw, dur: 3 }) }

test('continued walking uses the current clock on a cold seek and matches sequential placement', () => {
  const cold = plannedStage(); globalThis.FK_T = 100; plannedFrame(cold, 1.2)
  near(globalThis.FK_T, 6.2); near(cold.c.root.position.x, 4.8)
  const sequential = plannedStage(); plannedFrame(sequential, 0.2); plannedFrame(sequential, 1.2)
  near(sequential.c.root.position.x, cold.c.root.position.x)
})

test('post-prop camera solving keeps the same walking path and whole-route framing', () => {
  const plain = plannedStage(); plannedFrame(plain, 0.2); const before = plain.camera.position.toArray()
  const prop = plannedStage(true); plannedFrame(prop, 0.2)
  near(prop.state.look[0], 5, 'camera aims at route midpoint')
  prop.camera.position.toArray().forEach((v, i) => near(v, before[i], `camera axis ${i}`))
})

test('actual low-caption drawing scales font, outline, shadow and placement at 540 and 720', () => {
  const probe = (W, color) => {
    const strokes = [], fills = [], ctx = {
      save() {}, restore() {},
      measureText(text) { return { width: Number(/([\d.]+)px/.exec(this.font)[1]) * String(text).length * 0.6 } },
      strokeText(text, x, y) { strokes.push({ text, x, y, font: this.font, lineWidth: this.lineWidth, shadowBlur: this.shadowBlur, shadowOffsetY: this.shadowOffsetY }) },
      fillText(text, x, y) { fills.push({ text, x, y, color: this.fillStyle }) },
    }
    captions({ ctx, W, H: W * 16 / 9, raw: 0.4, index: 0, words: [{ word: 'Hello', start: 0, end: 0.5 }, { word: 'world!', start: 0.5, end: 1 }], story: { keys: ['world'], caption: { style: 'low', words: 2, y: 0.74, color, keyColors: ['#ffd400'] } }, state: { issues: [] } })
    return { strokes, fills }
  }
  const full = probe(1080)
  assert.deepEqual(full.fills.map((q) => q.color), ['#fff', '#ffd400'])
  assert.deepEqual(probe(1080, '#ffe928').fills.map((q) => q.color), ['#ffe928', '#ffd400'])
  assert.equal(full.strokes[0].font, '700 84px Montserrat'); near(full.strokes[0].lineWidth, 12)
  near(full.strokes[0].shadowBlur, 13.44); near(full.strokes[0].shadowOffsetY, 3.36)
  for (const width of [540, 720]) {
    const small = probe(width), ratio = width / 1080
    assert.equal(small.strokes.length, 2); assert.equal(small.strokes[0].font, `700 ${84 * ratio}px Montserrat`)
    small.strokes.forEach((stroke, i) => { assert.equal(stroke.text, full.strokes[i].text); for (const key of ['x', 'y', 'lineWidth', 'shadowBlur', 'shadowOffsetY']) near(stroke[key], full.strokes[i][key] * ratio, key) })
    assert.deepEqual(small.fills.map((q) => [q.text, q.color]), full.fills.map((q) => [q.text, q.color]))
  }
})
