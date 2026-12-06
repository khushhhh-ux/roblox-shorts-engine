// Offline fallback-seat visibility regressions. No renderer, browser, planner, network or story writes.
// node --test tests/seat-visibility.test.mjs; templates without dependencies can set FK_BASE to an installed workspace.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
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
const T = await import('three')
const { setThree } = await import('../lib/blocky/core.js')
const { seatTop } = await import('../lib/blocky/seating.js')
setThree(T)

const read = (name) => fs.readFileSync(path.join(ROOT, 'lib', 'blocky', name), 'utf8').replace(/\r\n/g, '\n')
const buildingSource = read('building.js'), cameraSource = read('camera.js'), directorSource = read('director.js')
const coreStart = buildingSource.indexOf('  B.use = (d, c, room, act, o = {}) => {')
const coreEnd = buildingSource.indexOf('  // set dressing:', coreStart)
assert.ok(coreStart > 0 && coreEnd > coreStart)
const currentCore = buildingSource.slice(coreStart, coreEnd)
const registration = 'let sc = root; while (sc.parent) sc = sc.parent; (sc.userData.autoSeats ??= new Set()).add(ch); '
assert.equal(currentCore.split(registration).length - 1, 1, 'actual fallback seats register with the scene')
assert.equal(currentCore.split('      it.chair.visible = true\n').length - 1, 1, 'actual use restores a cached seat')
// Negative control reverses only the approved building anchors in memory; all geometry and placement stay real.
const negativeCore = currentCore.replace(registration, '').replace('      it.chair.visible = true\n', '')
const resetSeats = directorSource.match(/^      for \(const chair of env\.scene\.userData\.autoSeats .*$/m)?.[0]
assert.ok(resetSeats, 'actual director has the generated-seat reset')
const reset = new Function('env', `${resetSeats}\n`)
const lensStart = cameraSource.indexOf('function fadeLifted('), lensEnd = cameraSource.indexOf('/** Light probes', lensStart), holdStart = cameraSource.indexOf('function holdShot(')
assert.ok(lensStart > 0 && lensEnd > lensStart && holdStart > lensEnd)
const createLens = () => new Function('T', `${cameraSource.slice(lensStart, lensEnd)}\n${cameraSource.slice(holdStart)}\nreturn (scene, camera) => { worldCut(scene, camera); cutaway(scene, camera); holdShot(scene) }`)(T)

function mesh(parent, w, h, d, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: '#c9a26a' }))
  m.position.set(x, y, z); parent.add(m); return m
}
function fixture({ negative = false, translated = false } = {}) {
  const scene = new T.Scene(), environment = new T.Group(), root = new T.Group(), table = new T.Group(), core = new T.Group()
  scene.add(environment); environment.add(root); root.add(table); table.add(core)
  if (translated) { environment.position.set(-4000, 0, 0); root.position.set(-3000, 0, 0) }
  mesh(core, 7, 0.3, 4, 0, 2.65, 0)
  for (const x of [-3, 3]) for (const z of [-1.5, 1.5]) mesh(core, 0.3, 2.5, 0.3, x, 1.25, z)
  const item = { name: 'dining', obj: table }, room = { name: 'kitchen', x0: -12, x1: 12, z0: -10, z1: 12, y: 0, items: [item] }
  mesh(root, 24, 12, 0.2, 0, 6, -10).userData.cut = true
  root.userData.building = { root, rooms: [room] }
  const c = { name: 'dog', root: new T.Group(), pose() {} }; scene.add(c.root)
  const sitOn = (_d, person, seat) => { person.seat = seat; person.root.position.set(seat.x, seat.seatY, seat.z) }
  // Execute the actual B.use body with a minimal seating recipient; no world or character drawing is needed.
  const use = new Function('T', 'root', 'byName', 'sitOn', 'seatTop', `const B = {}; ${negative ? negativeCore : currentCore}; return B.use`)(T, root, () => room, sitOn, seatTop)
  scene.updateMatrixWorld(true)
  const origin = root.getWorldPosition(new T.Vector3()), camera = new T.PerspectiveCamera(56, 9 / 16, 0.1, 900)
  camera.position.copy(origin).add(new T.Vector3(0, 4.5, 10)); camera.lookAt(origin.clone().add(new T.Vector3(0, 4.1, 0))); camera.updateMatrixWorld(true)
  scene.userData.roomBoxes = [new T.Box3(new T.Vector3(origin.x - 12, 0, -10), new T.Vector3(origin.x + 12, 12, 12))]
  const lens = createLens()
  function update(t, { eat = false, drawLens = false, still = false } = {}) {
    globalThis.FK_LOOK = origin.clone().add(new T.Vector3(0, 4.1, 0)).toArray()
    globalThis.FK_SHOT = t < 1.4 ? '0:0:' : eat ? '2:0:' : '5:0:'
    globalThis.FK_CUT = true; globalThis.FK_STILLS = still; globalThis.FK_WORLDCUT = true
    scene.userData.frameT = t
    if (!negative) reset({ scene })
    c.seat = null
    for (const name of eat ? (Array.isArray(eat) ? eat : ['dog']) : []) { c.name = name; use({ u: 0.2 }, c, 'kitchen', 'eat') }
    scene.updateMatrixWorld(true)
    if (drawLens) lens(scene, camera)
  }
  function hit(height = 4.1) {
    const target = origin.clone().add(new T.Vector3(0, height, 0)), dir = target.clone().sub(camera.position), ray = new T.Raycaster(camera.position.clone(), dir.clone().normalize(), 0, dir.length())
    return ray.intersectObject(environment, true).filter(({ object }) => { for (let p = object; p; p = p.parent) if (!p.visible) return false; return true }).filter(({ object }) => { for (let p = object; p; p = p.parent) if (p === item.chair) return true; return false })
  }
  return { scene, environment, root, table, item, c, update, hit }
}

test('negative control reproduces a clear cold still and an obscured opening after preflight creates a future seat', () => {
  const direct = fixture({ negative: true }); direct.update(0.7, { drawLens: true, still: true })
  assert.equal(direct.item.chair, undefined); assert.equal(direct.hit().length, 0)
  const warmed = fixture({ negative: true })
  warmed.update(0, { drawLens: true }); warmed.update(3, { eat: true }); warmed.update(4, { eat: true }); warmed.update(8); warmed.update(0.7, { drawLens: true })
  assert.equal(warmed.item.chair.visible, true)
  assert.equal(warmed.item.chair.userData.carried, true)
  assert.equal(warmed.item.chair.parent, warmed.environment)
  assert.ok(warmed.hit().length > 0, 'backrest blocks the subject head ray')
  assert.ok(warmed.hit(2.8).length > 0, 'backrest also blocks the body ray')
})

test('existing lens rules cannot cull this carried seat outside the building', () => {
  const f = fixture({ negative: true }); f.update(0, { drawLens: true }); f.update(3, { eat: true }); const chair = f.item.chair
  f.update(0.7, { drawLens: true }); assert.equal(chair.visible, true)
  const belongs = ({ o }) => { for (let p = o; p; p = p.parent) if (p === chair) return true; return false }
  assert.equal((f.scene.userData.nearList ?? []).some(belongs), false)
  assert.equal((f.scene.userData.worldCutList ?? []).some(belongs), false)
})

test('actual director reset makes the preflight-warmed opening agree with a cold still', () => {
  const direct = fixture(); direct.update(0.7, { drawLens: true, still: true })
  const warmed = fixture(); warmed.update(0, { drawLens: true }); warmed.update(3, { eat: true }); const chair = warmed.item.chair
  warmed.update(4, { eat: true }); warmed.update(8); warmed.update(0.7, { drawLens: true })
  assert.equal(warmed.scene.userData.autoSeats.size, 1); assert.equal(chair.visible, false)
  assert.equal(warmed.hit().length, direct.hit().length); assert.equal(warmed.hit(2.8).length, 0)
})

test('an active cached seat is shown again and reused, then hidden on a non-eating update', () => {
  const f = fixture(); f.update(3, { eat: true }); const first = f.item.chair
  f.update(0.7); assert.equal(first.visible, false)
  f.update(3, { eat: true }); assert.equal(f.item.chair, first); assert.equal(first.visible, true); assert.equal(f.c.seat.chair, first)
  f.update(8); assert.equal(first.visible, false); assert.equal(f.scene.userData.autoSeats.size, 1)
})

test('translated town/building parenting registers with the real scene and remains clear after rewind', () => {
  const f = fixture({ translated: true }); f.update(3, { eat: true })
  assert.equal(f.scene.userData.autoSeats.has(f.item.chair), true)
  assert.equal(f.item.chair.getWorldPosition(new T.Vector3()).x, -7000)
  assert.ok(f.hit().length > 0)
  f.update(0.7, { drawLens: true }); assert.equal(f.hit().length, 0)
})

test('prebuilt furniture and unrelated carried props remain visible', () => {
  const f = fixture(), explicit = new T.Group(), prop = new T.Group()
  prop.userData.carried = true; f.environment.add(explicit, prop)
  f.update(3, { eat: true }); f.update(0.7)
  assert.equal(explicit.visible, true); assert.equal(prop.visible, true); assert.equal(f.table.visible, true); assert.equal(f.item.chair.visible, false)
})

test('multiple current sitters retain their own seats while an unused generated seat is hidden', () => {
  const f = fixture(); f.update(3, { eat: ['dog', 'bro'] })
  const dog = f.item.chairs.dog, bro = f.item.chairs.bro
  assert.notEqual(dog, bro); assert.equal(dog.visible, true); assert.equal(bro.visible, true)
  f.update(4, { eat: ['bro'] }); assert.equal(dog.visible, false); assert.equal(bro.visible, true); assert.equal(f.item.chair, bro)
  f.update(8); assert.equal(dog.visible, false); assert.equal(bro.visible, false); assert.equal(f.scene.userData.autoSeats.size, 2)
})

test('the reset runs before cast placement, safely handles an empty registry and is isolated per scene', () => {
  const updateStart = directorSource.indexOf('    updateOnce(env) {'), resetAt = directorSource.indexOf(resetSeats, updateStart), placementAt = directorSource.indexOf('const { state: S, index: k, raw } = env', updateStart)
  assert.ok(updateStart > 0 && resetAt > updateStart && placementAt > resetAt)
  const empty = fixture(); empty.update(0); assert.equal(empty.scene.userData.autoSeats, undefined)
  const other = fixture(); other.update(3, { eat: true }); const active = other.item.chair
  empty.update(0.7); assert.equal(active.visible, true, 'another scene cannot hide the active seat')
})
