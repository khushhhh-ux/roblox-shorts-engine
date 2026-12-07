// Focused native-model motion checks. No rendering, audio, or file writes.
// Run from the project: node custom/shared/creature-story-motion.test.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import creature from '../static-bloom.js'
import { applyCreatureStoryPose, sampleCreatureStoryMotion, DEFAULT_CREATURE_CUES as cues } from './creature-story-motion.js'

const hub = new T.Group()
const root = creature.build({ T })
hub.add(root)
const stats = { maxGripError: 0, maxPlantedFootError: 0, minFloorClearance: Infinity, maxPlantedSpeed: 0, maxClawRadiusError: 0 }
let last = null

function drawState(t, targets) {
  creature.update(root, { t, bloom: 1, breathing: 0.7 })
  return applyCreatureStoryPose(root, { T, t, cues, targets })
}

for (let frame = 0; frame <= 42 * 30; frame++) {
  const d = drawState(frame / 30)
  for (const key of ['A', 'B']) {
    const grip = d.grips[key]
    if (!grip.contact) continue
    assert(grip.reachable, `${key} unreachable at ${d.t}`)
    assert(grip.closed > 0.999, `${key} fingers not closed at contact`)
    stats.maxGripError = Math.max(stats.maxGripError, grip.error)
    for (const point of grip.fingertips) stats.maxClawRadiusError = Math.max(stats.maxClawRadiusError, Math.abs(new T.Vector3(...point).distanceTo(new T.Vector3(...grip.target)) - 0.43))
  }
  for (const side of ['L', 'R']) {
    const foot = d.feet[side]
    assert(foot.reachable, `${side} leg unreachable at ${d.t}`)
    stats.minFloorClearance = Math.min(stats.minFloorClearance, foot.groundClearance)
    if (foot.planted) {
      stats.maxPlantedFootError = Math.max(stats.maxPlantedFootError, foot.contactError)
      if (last?.feet[side].planted) {
        const speed = new T.Vector3(...foot.actualContact).distanceTo(new T.Vector3(...last.feet[side].actualContact)) * 30
        stats.maxPlantedSpeed = Math.max(stats.maxPlantedSpeed, speed)
      }
    }
  }
  last = d
}
assert(stats.maxGripError < 1e-5, `palm missed lamp: ${stats.maxGripError}`)
assert(stats.maxPlantedFootError < 0.001, `foot plant error: ${stats.maxPlantedFootError}`)
assert(stats.maxPlantedSpeed < 0.02, `foot sliding: ${stats.maxPlantedSpeed}`)
assert(stats.minFloorClearance > -0.00001, `foot penetrated ground: ${stats.minFloorClearance}`)
assert(stats.maxClawRadiusError < 0.01, `claws missed housing: ${stats.maxClawRadiusError}`)

function capture(t, targets) {
  const diagnostic = drawState(t, targets)
  const nodes = []
  root.traverse(node => {
    for (const n of node.matrixWorld.elements) assert(Number.isFinite(n), `${node.name}: invalid transform`)
    nodes.push([node.name, ...node.matrixWorld.elements])
  })
  return JSON.stringify({ diagnostic, nodes })
}
const times = [0, 16.9, 18, 19.8, 20.6, 21.70, 22, 24.415, 24.8, 29.244, 30.5, 31.3, 31.35, 31.575, 31.8, 31.85, 33]
const sequential = times.map(t => capture(t))
for (const i of [16, 3, 8, 0, 14, 1, 11, 4, 6, 2, 9, 5, 10, 15, 7, 12, 13]) assert.equal(capture(times[i]), sequential[i], `seek changed pose at ${times[i]}`)

// Targets remain in hub coordinates through a transformed scene parent.
hub.position.set(30, 1.2, -11)
hub.rotation.y = 0.48
hub.scale.setScalar(1.15)
const calibrated = { A: [-5.12, 6.38, -0.88], B: [0.14, 6.24, -1.06] }
for (const [key, t] of [['A', cues.lampAHit], ['B', cues.lampBHit]]) {
  const d = drawState(t, calibrated)
  assert(d.grips[key].error < 1e-5, `calibrated ${key} contact missed`)
  assert(d.grips[key].reachable)
  assert(d.feet.L.contactError < 1e-5 && d.feet.R.contactError < 1e-5)
}
assert.deepEqual(sampleCreatureStoryMotion(0, cues).position, [0, 0, -10.5])
assert.deepEqual(sampleCreatureStoryMotion(cues.emergeEnd, cues).position, [-2.5, 0, -3])
assert.deepEqual(sampleCreatureStoryMotion(cues.retreatEnd, cues).position, [0, 0, -11])
assert.equal(sampleCreatureStoryMotion(cues.retreatEnd, cues).yaw, Math.PI)
for (let t = cues.retreatStart; t <= cues.retreatEnd + 0.1; t += 1 / 60) {
  const sample = sampleCreatureStoryMotion(t, cues)
  if (sample.yaw > 0) assert(sample.position[2] < -8.5, 'turned toward the darkness before crossing the facade')
}
const returned = drawState(cues.retreatEnd)
assert(returned.feet.L.planted && returned.feet.R.planted)
assert(root.getWorldDirection(new T.Vector3()).dot(hub.localToWorld(new T.Vector3(0, 0, -1)).sub(hub.getWorldPosition(new T.Vector3())).normalize()) > 0.99999)
console.log(JSON.stringify({ result: 'PASS', checkedFrames: 1261, arbitrarySeeks: times.length, calibratedContacts: 2, ...stats }, null, 2))
