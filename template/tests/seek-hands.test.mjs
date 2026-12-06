// Offline actor regressions. No renderer, browser, network, project data or source rewrites.
// node --test tests/seek-hands.test.mjs; templates without dependencies can set FK_BASE to an installed workspace.
import test from 'node:test'
import assert from 'node:assert/strict'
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
const { setThree } = await import('../lib/blocky/core.js')
const { Classic } = await import('../lib/blocky/classic.js')
const { director } = await import('../lib/blocky/director.js')
const { emotePose } = await import('../lib/blocky/act.js')
setThree(THREE)

// Classic still builds its real geometry and runs all its real methods. Its texture painters
// receive an inert canvas context: no DOM, graphics backend or source transformation is needed.
const noop = () => {}
function canvas() {
  const gradient = { addColorStop: noop }
  const context = new Proxy({ createLinearGradient: () => gradient, createRadialGradient: () => gradient, measureText: text => ({ width: String(text).length * 8 }) }, {
    get: (target, key) => key in target ? target[key] : noop,
  })
  return { width: 1, height: 1, getContext: () => context }
}
const FPS = 30, START = 6.028, TARGET = 6.8
const BEATS = [
  { start: 0, words: [] },
  { start: START, words: [{ word: 'next', start: 0.98, end: 1.2 }] },
]
const radians = degrees => degrees * Math.PI / 180
const near = (a, b, label = '') => assert.ok(Math.abs(a - b) < 1e-9, `${label}: ${a} != ${b}`)
const rotation = g => [g.rotation.x, g.rotation.y, g.rotation.z]

function stage({ stills = false, originalSetup = false } = {}) {
  for (const key of Object.keys(globalThis)) if (key.startsWith('FK_')) delete globalThis[key]
  globalThis.window = globalThis
  globalThis.document = { createElement: name => { assert.equal(name, 'canvas'); return canvas() } }
  globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }) } }
  globalThis.FPS = globalThis.FK_FPS = FPS
  globalThis.FK_STILLS = stills
  globalThis.FK_DIRECTED = false
  globalThis.FK_AUTOFIX = globalThis.FK_READ = globalThis.FK_SOFTBG = false
  globalThis.BEATS = BEATS
  const c = Classic({ name: 'worker', seed: 443, hair: { style: 'none' } })
  c.identity = 'classic'; c.acting = { energy: 1.05 }; c.style = { name: 'normal' }
  const person = (act, face) => ({ name: c.name, slot: 0, n: 1, planned: true, act, face })
  const shot = (act, face, side) => ({ people: [person(act, face)], cam: { type: 'directed', who: c.name, camera: side, frame: 'medium' }, named: [], things: [] })
  const plan = { spot: { stage: { x: 0, y: 0, z: 0 } }, cast: [{ name: c.name }], lines: [
    { place: 'stage', cut: [], shots: [shot(null, 'neutral', 'right')] },
    { place: 'stage', cut: ['next'], shots: [shot('give', 'happy', 'left'), shot('point', 'determined', 'left')] },
  ] }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.3, 600)
  scene.add(c.root, new THREE.AmbientLight('#ffffff', 1)); camera.position.set(0, 2, 8); camera.lookAt(0, 1, 0)
  globalThis.FK_CAMERA = camera
  const state = { cast: [c], people: { [c.name]: c }, extras: [], B: {}, W: [] }, d = director(plan)
  function update(t) {
    const index = t >= START ? 1 : 0, beat = BEATS[index]
    const env = { scene, camera, state, globalT: t, raw: t - beat.start, words: beat.words, index, dur: index ? 2.3 : START, story: { kind: 'comedy' } }
    if (!originalSetup) { d.update(env); return }
    // Control keeps the former setup schedule while invoking the current updateOnce and all
    // current actor/animation methods. No animation or directing implementation is copied.
    d.updateOnce(env)
    if ((globalThis.FK_SHOTU ?? 1) < 1.5 / FPS) {
      globalThis.FK_SECOND = true
      try { globalThis.FK_CAMT = t - 1e-4; d.updateOnce(env) } finally { globalThis.FK_SECOND = false }
    }
  }
  function snapshot() {
    return { mirror: c.mirror, face: c.face, emotion: c.emotion, emote: c.emoting, shotU: globalThis.FK_SHOTU,
      armL: rotation(c.joints.sh.L), armR: rotation(c.joints.sh.R), head: rotation(c.joints.neck), torso: rotation(c.joints.body),
      offsets: state.inertia[c.name].off.slice() }
  }
  return { c, state, update, snapshot }
}
function sequence(s, end = TARGET) { for (let n = 0; n <= Math.round(end * FPS); n++) s.update(n / FPS); return s.snapshot() }
function samePose(a, b) {
  for (const key of ['mirror', 'face', 'emotion', 'emote']) assert.equal(a[key], b[key], key)
  near(a.shotU, b.shotU, 'shot clock')
  for (const channel of ['armL', 'armR', 'head', 'torso']) a[channel].forEach((v, i) => near(v, b[channel][i], `${channel} ${i}`))
}

test('late seeks and still seeks choose the same acting hand and settled pose as sequential playback', () => {
  const sequential = sequence(stage())
  assert.equal(sequential.mirror, true); assert.equal(sequential.emote, 'give')
  near(sequential.shotU, TARGET - START)
  const cold = stage(); cold.update(TARGET); samePose(cold.snapshot(), sequential)
  const still = stage({ stills: true }); for (const t of [0, 0.7, 2.9, TARGET]) still.update(t)
  samePose(still.snapshot(), sequential)
  assert.ok(sequential.offsets.every(v => v === 0), 'settled comparison excludes intentional inertia')
})

test('preflight, arbitrary benchmark seeks and export retain the sequential hand and mood', () => {
  const expected = sequence(stage()), warmed = stage()
  warmed.update(0); globalThis.FK_CHECK_ONLY = true
  try { for (let n = 0; n < 247; n++) warmed.update(n / FPS) } finally { globalThis.FK_CHECK_ONLY = false }
  for (const t of [0, 0.43, 2.6, 5.9]) warmed.update(t)
  samePose(sequence(warmed), expected)
})

test('the former setup schedule reproduces late-seek hand mismatch and sequential output stays unchanged', () => {
  const formerCold = stage({ originalSetup: true }); formerCold.update(TARGET)
  const cold = formerCold.snapshot(), formerSequential = sequence(stage({ originalSetup: true }))
  assert.equal(cold.mirror, false); assert.equal(formerSequential.mirror, true)
  assert.ok(Math.abs(cold.armR[0] - formerSequential.armR[0]) > radians(70), 'negative control exposes the wrong working hand')
  samePose(sequence(stage()), formerSequential)
  const give = emotePose('give', TARGET - START).pose
  near(formerSequential.armL[0], -radians(give.armR[0] * 1.05), 'settled real give animation')
})

test('a cold near-cut seek snaps while sequential playback retains its intentional inertial offset', () => {
  const t = 6.1, sequential = sequence(stage(), t), cold = stage({ stills: true })
  cold.update(t); const sought = cold.snapshot()
  assert.equal(sought.mirror, sequential.mirror); assert.equal(sought.face, sequential.face)
  assert.ok(sought.offsets.every(v => v === 0), 'nonconsecutive seeks intentionally snap')
  assert.ok(Math.abs(sequential.offsets[0]) > radians(1), 'sequential gesture onset still eases')
  for (const [j, channel] of ['armL', 'armR', 'head', 'torso'].entries()) for (let i = 0; i < 3; i++) {
    near(sequential[channel][i] - sought[channel][i], sequential.offsets[j * 3 + i], `${channel} difference is only inertia`)
  }
})
