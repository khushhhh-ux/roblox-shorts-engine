// Story motion for the approved Static Bloom. No geometry/material edits.
// Call staticBloom.update(root, { t, bloom, breathing }) FIRST, then:
//   applyCreatureStoryPose(root, { T, t, cues, targets: { A, B } })
// Times are absolute story seconds. A/B are [x,y,z] or Vector3 grip centers
// in root.parent's coordinates (the schoolyard hub). Defaults are below.
// Returned diagnostics are also on root.userData.creatureStoryMotion.
// All transforms come from the requested time; no previous frame is read.
// The creature backs through the opening, then turns toward the darkness only
// after reaching the far side. Two lifted pivot steps finish with planted feet.

const PI = Math.PI
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
const finite = (v, fallback) => typeof v === 'number' && Number.isFinite(v) ? v : fallback
const smooth = v => { const x = clamp(v); return x * x * x * (x * (x * 6 - 15) + 10) }
const mix = (a, b, u) => a + (b - a) * u
const ramp = (t, a, b) => smooth((t - a) / Math.max(0.001, b - a))
const lerp3 = (a, b, u) => a.map((v, i) => mix(v, b[i], u))
const cache = new WeakMap()

export const DEFAULT_CREATURE_CUES = Object.freeze({
  emergeStart: 16.9,
  emergeEnd: 19.8,
  lampAStart: 20.35,
  lampAHit: 21.70,
  lampBStart: 23.1,
  lampBHit: 24.415,
  retreatStart: 29.244,
  retreatEnd: 31.85,
})

export const DEFAULT_CREATURE_TARGETS = Object.freeze({
  A: Object.freeze([-5, 6.3, -1]),
  B: Object.freeze([0, 6.3, -1]),
})

function readCues(input = {}) {
  const c = {}
  for (const key of Object.keys(DEFAULT_CREATURE_CUES)) c[key] = finite(input[key], DEFAULT_CREATURE_CUES[key])
  c.emergeEnd = Math.max(c.emergeStart + 0.1, c.emergeEnd)
  c.lampAHit = Math.max(c.lampAStart + 0.1, c.lampAHit)
  c.lampBHit = Math.max(c.lampBStart + 0.1, c.lampBHit)
  c.retreatStart = Math.max(c.emergeEnd, c.retreatStart)
  c.retreatEnd = Math.max(c.retreatStart + 0.1, c.retreatEnd)
  return c
}

function armBeat(t, start, hit) {
  const release = 1 - ramp(t, hit + 0.45, hit + 1.0)
  return {
    reach: ramp(t, start, hit) * release,
    grip: ramp(t, hit - 0.23, hit) * release,
    contact: t >= hit && t <= hit + 0.45,
    release,
  }
}

const BEGIN = [0, 0, -10.5]
const STANCE = [-2.5, 0, -3]
const END = [0, 0, -11]
const FOOT_X = { L: -0.57, R: 0.57 }

function walkSample(t, start, end, from, to, lead, centerFirst = false) {
  const raw = clamp((t - start) / Math.max(0.1, end - start))
  const distance = Math.hypot(to[0] - from[0], to[2] - from[2])
  // Extra gathering steps let both feet finish at the same canonical stance.
  const count = Math.ceil(distance / 1.1) + 2
  const pointAt = phase => {
    const point = lerp3(from, to, smooth(phase))
    // Align to the narrow portal before the shoulders cross the wall plane.
    if (centerFirst) point[0] = mix(from[0], to[0], smooth(phase / 0.72))
    return point
  }
  const root = pointAt(raw)
  const feet = {}
  const current = Math.min(count - 1, Math.floor(raw * count))
  const local = raw === 1 ? 1 : raw * count - current
  for (const side of ['L', 'R']) {
    const sideIndex = side === lead ? 0 : 1
    let previous = from.slice(), next = from.slice(), active = false
    for (let step = sideIndex; step < count; step += 2) {
      const landing = pointAt(Math.min(1, (step + 2) / count))
      if (step < current || raw === 1) previous = landing
      else if (step === current) { next = landing; active = true; break }
      else break
    }
    const u = active ? smooth(local) : 0
    const position = active ? lerp3(previous, next, u) : previous.slice()
    position[0] += FOOT_X[side]
    position[1] = 0.36 + (active ? Math.sin(PI * u) * 0.42 : 0)
    position[2] += 0.25
    const pitch = active ? 0.20 * Math.sin(PI * 2 * local) * Math.sin(PI * local) ** 2 : 0
    feet[side] = { ankle: position, pitch, yaw: 0, planted: !active || local <= 0.000001 || local >= 0.999999, swing: active ? local : 0 }
  }
  return { root, feet, raw, count, active: raw > 0 && raw < 1 }
}

function turnSample(t, start, end) {
  const raw = clamp((t - start) / Math.max(0.001, end - start))
  const feet = {}
  for (const [side, index] of [['L', 0], ['R', 1]]) {
    const u = clamp(raw * 2 - index), progress = smooth(u), angle = PI * progress
    const x = FOOT_X[side], z = 0.25
    feet[side] = {
      ankle: [END[0] + x * Math.cos(angle) + z * Math.sin(angle), 0.36 + (u > 0 && u < 1 ? 0.50 * Math.sin(PI * progress) : 0), END[2] - x * Math.sin(angle) + z * Math.cos(angle)],
      pitch: 0.12 * Math.sin(PI * 2 * u) * Math.sin(PI * u) ** 2,
      yaw: angle,
      planted: u <= 0.000001 || u >= 0.999999,
      swing: u > 0 && u < 1 ? u : 0,
    }
  }
  return { raw, yaw: PI * smooth(raw), feet }
}

/** Pure numeric sampler; useful for staging without constructing the model. */
export function sampleCreatureStoryMotion(t = 0, cues = {}) {
  t = finite(t, 0)
  const c = readCues(cues)
  const retreat = t >= c.retreatStart
  const turnStart = c.retreatEnd - Math.min(0.55, (c.retreatEnd - c.retreatStart) * 0.22)
  const walk = retreat
    ? walkSample(t, c.retreatStart, turnStart, STANCE, END, 'R', true)
    : walkSample(t, c.emergeStart, c.emergeEnd, BEGIN, STANCE, 'L')
  const turn = retreat && t >= turnStart ? turnSample(t, turnStart, c.retreatEnd) : null
  if (turn) walk.feet = turn.feet
  const A = armBeat(t, c.lampAStart, c.lampAHit)
  const B = armBeat(t, c.lampBStart, c.lampBHit)
  const walking = walk.active ? Math.sin(PI * walk.raw) : 0
  const sway = walk.active ? Math.sin(PI * 2 * walk.raw * walk.count / 2) * walking : 0
  // Weight lowers the pelvis; there is no vertical root hop or foot skating.
  const dip = 0.065 * walking + 0.035 * Math.max(A.grip, B.grip) + (turn && turn.raw > 0 && turn.raw < 1 ? 0.035 * Math.sin(PI * turn.raw) : 0)
  walk.root[1] = dip === 0 ? 0 : -dip
  const phase = t < c.emergeStart ? 'hidden'
    : t < c.emergeEnd ? 'emerge'
      : t >= c.retreatEnd ? 'returned'
        : retreat ? 'retreat'
          : A.reach > 0 ? 'lampA'
            : B.reach > 0 ? 'lampB' : 'watch'
  return { t, phase, position: walk.root, yaw: turn?.yaw ?? 0, feet: walk.feet, walking, sway, A, B }
}

function vector(T, value, fallback) {
  if (Array.isArray(value) && value.length >= 3 && value.slice(0, 3).every(Number.isFinite)) return new T.Vector3(...value.slice(0, 3))
  if (value?.isVector3) return value.clone()
  return new T.Vector3(...fallback)
}

function prepare(root, T) {
  if (cache.has(root)) return cache.get(root)
  const rig = root.userData.staticBloom
  if (!rig?.upper || !rig.joints?.hips.L || !rig.palms?.R) throw new Error('Creature story motion requires the full approved Static Bloom root.')
  const state = { rig, legs: {}, arms: {}, identity: new T.Quaternion() }
  for (const side of ['L', 'R']) {
    const hip = rig.joints.hips[side], knee = rig.joints.knees[side], hock = rig.joints.hocks[side], ankle = rig.joints.ankles[side]
    const foot = root.getObjectByName(`planted-foot-${side}`)
    state.legs[side] = { nodes: [hip, knee, hock], ankle, foot, vectors: [knee.position.clone(), hock.position.clone(), ankle.position.clone()] }
    const shoulder = rig.joints.shoulders[side], elbow = rig.joints.elbows[side], wrist = rig.joints.wrists[side]
    state.arms[side] = { shoulder, elbow, wrist, palm: rig.palms[side], upper: elbow.position.clone(), lower: wrist.position.clone() }
  }
  cache.set(root, state)
  return state
}

function twoBone(T, start, target, first, second, pole) {
  const a = first.length(), b = second.length(), delta = target.clone().sub(start)
  const requested = delta.length()
  const d = clamp(requested, Math.abs(a - b) + 0.000001, a + b - 0.000001)
  const axis = requested > 1e-9 ? delta.divideScalar(requested) : new T.Vector3(0, -1, 0)
  const bend = pole.clone().sub(start).addScaledVector(axis, -pole.clone().sub(start).dot(axis))
  if (bend.lengthSq() < 1e-12) {
    bend.set(0, 0, 1).addScaledVector(axis, -axis.z)
    if (bend.lengthSq() < 1e-12) bend.set(1, 0, 0).addScaledVector(axis, -axis.x)
  }
  bend.normalize()
  const along = (a * a - b * b + d * d) / (2 * d)
  const joint = start.clone().addScaledVector(axis, along).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)))
  const end = start.clone().addScaledVector(axis, d)
  const q1 = new T.Quaternion().setFromUnitVectors(first.clone().normalize(), joint.clone().sub(start).normalize())
  const q2 = new T.Quaternion().setFromUnitVectors(second.clone().normalize(), end.clone().sub(joint).normalize().applyQuaternion(q1.clone().invert()))
  return { q1, q2, reachable: Math.abs(d - requested) < 0.0001 }
}

function aimLeg(T, leg, target, ankleOrientation) {
  const { nodes, vectors, ankle } = leg
  const anchor = nodes[0].position.clone()
  const points = [anchor.clone()]
  for (const v of vectors) points.push(points[points.length - 1].clone().add(v))
  const lengths = vectors.map(v => v.length())
  const total = lengths.reduce((a, b) => a + b, 0)
  const distance = target.distanceTo(anchor)
  if (distance >= total - 0.00001) {
    const direction = target.clone().sub(anchor).normalize()
    for (let i = 0; i < 3; i++) points[i + 1].copy(points[i]).addScaledVector(direction, lengths[i])
  } else {
    // Start from the same anatomical bend on every seek, never the last pose.
    for (let iteration = 0; iteration < 72; iteration++) {
      points[3].copy(target)
      for (let i = 2; i >= 0; i--) points[i].sub(points[i + 1]).normalize().multiplyScalar(lengths[i]).add(points[i + 1])
      points[0].copy(anchor)
      for (let i = 0; i < 3; i++) points[i + 1].sub(points[i]).normalize().multiplyScalar(lengths[i]).add(points[i])
      if (points[3].distanceToSquared(target) < 1e-14) break
    }
  }
  const parent = new T.Quaternion()
  for (let i = 0; i < 3; i++) {
    const direction = points[i + 1].clone().sub(points[i]).normalize().applyQuaternion(parent.clone().invert())
    nodes[i].quaternion.setFromUnitVectors(vectors[i].clone().normalize(), direction)
    parent.multiply(nodes[i].quaternion)
  }
  ankle.quaternion.copy(parent.invert().multiply(ankleOrientation))
  return distance <= total + 0.0001
}

function poseFingers(T, rig, side, reach, grip, radius) {
  for (let i = 0; i < 3; i++) {
    const { knuckle, distal, tip } = rig.joints.fingers[side][i]
    knuckle.rotation.set(-0.045 + 0.10 * reach * (1 - grip), 0, (i - 1) * (0.15 + 0.06 * reach * (1 - grip)))
    distal.rotation.set(-0.16 + 0.09 * reach * (1 - grip), 0, 0)
    if (grip <= 0) continue
    const q = knuckle.quaternion.clone(), qEnd = q.clone().multiply(distal.quaternion)
    const bend = distal.position.clone().applyQuaternion(q).add(knuckle.position)
    const restTip = tip.position.clone().applyQuaternion(qEnd).add(bend)
    // Three fingertips wrap the far/front surface, with the middle claw high.
    const x = (i - 1) * radius * 0.56, y = Math.min(radius * 0.40, i === 1 ? 0.17 : 0.055)
    const z = Math.sqrt(Math.max(0.001, radius * radius - x * x - y * y))
    const goal = rig.palms[side].position.clone().add(new T.Vector3(x, y, z))
    const desired = restTip.lerp(goal, grip)
    const pole = bend.lerp(knuckle.position.clone().add(new T.Vector3(0, -0.67, 0.08)), grip)
    const solved = twoBone(T, knuckle.position, desired, distal.position, tip.position, pole)
    knuckle.quaternion.copy(solved.q1)
    distal.quaternion.copy(solved.q2)
  }
}

function poseArm(T, state, side, beat, targetHub, radius, toWorld, sway) {
  const { rig } = state
  const arm = state.arms[side], { shoulder, elbow, wrist, palm } = arm
  const sign = side === 'L' ? -1 : 1
  // Recreate the approved neutral arm absolutely, even if called twice.
  shoulder.rotation.set(-0.025 - sign * 0.08 * sway, sign * 0.035, sign * 0.055)
  elbow.rotation.set(-0.065 - 0.04 * Math.abs(sway), 0, sign * 0.012)
  wrist.rotation.set(0.055, sign * 0.065, -sign * 0.025)
  const restingElbow = arm.upper.clone().applyQuaternion(shoulder.quaternion).add(shoulder.position)
  const restingWrist = arm.lower.clone().applyQuaternion(shoulder.quaternion.clone().multiply(elbow.quaternion)).add(restingElbow)
  const restingOrientation = shoulder.quaternion.clone().multiply(elbow.quaternion).multiply(wrist.quaternion)
  const restingPalm = palm.position.clone().applyQuaternion(restingOrientation).add(restingWrist)
  let reachable = true
  if (beat.reach > 0) {
    rig.upper.updateWorldMatrix(true, false)
    const target = rig.upper.worldToLocal(toWorld(targetHub.clone()))
    const contactHub = new T.Quaternion().setFromEuler(new T.Euler(-0.10, -sign * 0.12, sign * 0.05))
    const upperInHub = state.root.quaternion.clone().multiply(rig.upper.quaternion)
    const desiredOrientation = restingOrientation.clone().slerp(upperInHub.invert().multiply(contactHub), beat.reach)
    const desiredPalm = restingPalm.clone().lerp(target, beat.reach)
    desiredPalm.y += 0.30 * Math.sin(PI * beat.reach)
    const wristTarget = desiredPalm.sub(palm.position.clone().applyQuaternion(desiredOrientation))
    const pole = restingElbow.clone().lerp(shoulder.position.clone().add(new T.Vector3(sign * 2.1, -0.45, -1.3)), beat.reach)
    const solved = twoBone(T, shoulder.position, wristTarget, arm.upper, arm.lower, pole)
    shoulder.quaternion.copy(solved.q1)
    elbow.quaternion.copy(solved.q2)
    wrist.quaternion.copy(shoulder.quaternion.clone().multiply(elbow.quaternion).invert().multiply(desiredOrientation))
    reachable = solved.reachable
  }
  poseFingers(T, rig, side, beat.reach, beat.grip, radius)
  return reachable
}

/** Mutates only approved-root transforms; returns measured contact diagnostics. */
export function applyCreatureStoryPose(root, { T, t = 0, cues = {}, targets = {} } = {}) {
  if (!T?.Vector3) throw new Error('applyCreatureStoryPose requires the engine Three.js namespace as T.')
  const state = prepare(root, T), rig = state.rig
  state.root = root
  const sampled = sampleCreatureStoryMotion(t, cues)
  root.position.set(...sampled.position)
  root.rotation.set(0, sampled.yaw, 0)
  const sideWeight = sampled.B.reach - sampled.A.reach
  rig.upper.rotation.set(0.018 * Math.max(sampled.A.reach, sampled.B.reach), 0.035 * sideWeight, -0.014 * sampled.sway)
  rig.head.rotation.set(0.055 + 0.065 * Math.max(sampled.A.reach, sampled.B.reach), 0.16 * sideWeight, -0.012 * sampled.sway)
  root.updateWorldMatrix(true, true)
  const hub = root.parent
  const toWorld = p => hub ? hub.localToWorld(p) : p
  const toHub = p => hub ? hub.worldToLocal(p) : p
  const targetA = vector(T, targets.A, DEFAULT_CREATURE_TARGETS.A)
  const targetB = vector(T, targets.B, DEFAULT_CREATURE_TARGETS.B)
  const radiusA = clamp(finite(targets.gripRadius?.A, finite(targets.gripRadius, 0.43)), 0.18, 0.7)
  const radiusB = clamp(finite(targets.gripRadius?.B, finite(targets.gripRadius, 0.43)), 0.18, 0.7)
  const legReachable = {}
  for (const side of ['L', 'R']) {
    const foot = sampled.feet[side]
    const ankle = root.worldToLocal(toWorld(new T.Vector3(...foot.ankle)))
    const orientation = root.quaternion.clone().invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(foot.pitch, foot.yaw, 0, 'YXZ')))
    legReachable[side] = aimLeg(T, state.legs[side], ankle, orientation)
  }
  const armA = poseArm(T, state, 'L', sampled.A, targetA, radiusA, toWorld, sampled.sway)
  const armB = poseArm(T, state, 'R', sampled.B, targetB, radiusB, toWorld, sampled.sway)
  root.updateWorldMatrix(true, true)
  const feet = {}
  for (const side of ['L', 'R']) {
    const planned = sampled.feet[side], leg = state.legs[side]
    const actualAnkle = toHub(leg.ankle.getWorldPosition(new T.Vector3()))
    const actualContact = toHub(leg.foot.localToWorld(new T.Vector3(0, -0.36, 0.28)))
    const footOrientation = new T.Quaternion().setFromEuler(new T.Euler(planned.pitch, planned.yaw, 0, 'YXZ')).multiply(leg.foot.quaternion)
    const expectedContact = new T.Vector3(0, -0.36, 0.28).applyQuaternion(footOrientation).add(new T.Vector3(...planned.ankle))
    let groundClearance = Infinity
    const inverseHub = hub ? hub.matrixWorld.clone().invert() : new T.Matrix4()
    for (const m of leg.foot.children) {
      if (!m.isMesh) continue
      const matrix = new T.Matrix4().multiplyMatrices(inverseHub, m.matrixWorld), e = matrix.elements
      // Analytic support of the actual scaled unit-sphere foot/toe meshes.
      groundClearance = Math.min(groundClearance, e[13] - Math.hypot(e[1], e[5], e[9]))
    }
    feet[side] = {
      planted: planned.planted,
      swing: planned.swing,
      reachable: legReachable[side],
      plannedAnkle: planned.ankle.slice(),
      actualAnkle: actualAnkle.toArray(),
      actualContact: actualContact.toArray(),
      contactError: actualContact.distanceTo(expectedContact),
      groundClearance,
    }
  }
  const grips = {}
  for (const [key, side, beat, target, reachable] of [['A', 'L', sampled.A, targetA, armA], ['B', 'R', sampled.B, targetB, armB]]) {
    const palm = toHub(rig.palms[side].getWorldPosition(new T.Vector3()))
    grips[key] = {
      side, reach: beat.reach, closed: beat.grip, contact: beat.contact, reachable,
      target: target.toArray(), actual: palm.toArray(), error: palm.distanceTo(target),
      fingertips: rig.joints.fingers[side].map(f => toHub(f.tip.getWorldPosition(new T.Vector3())).toArray()),
    }
  }
  const diagnostics = { t: sampled.t, phase: sampled.phase, position: sampled.position.slice(), yaw: sampled.yaw, grips, feet }
  root.userData.creatureStoryMotion = diagnostics
  return diagnostics
}
