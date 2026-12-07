// DRAFT creature for design review. The user has not approved a final creature.
// Native Three.js only; shared engine, assets, and narration are not changed.
//
// Supported fields (all static states work at te = 0):
//   bloom: 0..1, default 1. Closed five-seam bud -> open five-lobed flower.
//   pose: 'neutral' | 'reveal', default 'neutral'. Restrained arm spread.
//   detail: 'full' | 'head', BUILD ONLY, default 'full'. The same head/neck
//     builder, materials, and dimensions are used in both studies.
//   breathing: 0..1 (or true), default 0. Optional small upper-body breath.
// Time uses global t when supplied, otherwise te, otherwise zero. No events,
// random numbers, integration, or accumulated transforms are used.
//
// +Z is forward. Full-body sole height is y = 0, open height about 10.8 studs.
// The engine owns the returned group's position, rotation, and uniform scale.
// Use at: [x,z], hold: false for an actor-sized floor prop.
//
// Actual anatomy references (native parents are preserved):
//   group.userData.staticBloom.head          actual head INCLUDING its neck
//   .headParent / .headRest                  parent and neutral local transform
//   .crown                                  actual flower/skull, excluding neck
//   .joints.shoulders.L/R, .elbows.L/R, .wrists.L/R
//   .joints.fingers.L/R[i]                   { knuckle, distal, tip, claw }
//   .palms.L/R                              native wrist-parented contact sockets
//   .joints.hips.L/R, .knees.L/R, .hocks.L/R, .ankles.L/R
// L is -X and R is +X in the unturned preview. Local joint angles are radians.
// .headRest has cloned position, quaternion, scale, and matrix; it is not a
// replacement/fake focus bound. A head alias can target .head or .crown while
// leaving it attached to its native parent. update() resets the authored joints
// absolutely; any later contact animation should run after it or extend it.

const TAU = Math.PI * 2
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const number = (n, fallback) => typeof n === 'number' && Number.isFinite(n) ? n : fallback
const amount = (n, fallback = 0) => n === true ? 1 : clamp(number(n, fallback), 0, 1)

function applyPose(g, fields = {}) {
  const rig = g.userData.staticBloom
  if (!rig) return
  const bloom = amount(fields.bloom, rig.defaults.bloom)
  const spread = (fields.pose ?? rig.defaults.pose) === 'reveal' ? 1 : 0
  const breath = amount(fields.breathing, rig.defaults.breathing)
  const time = number(fields.t, number(fields.te, 0))
  const inhale = Math.sin(time * 1.13) * breath
  const opened = bloom * bloom * (3 - 2 * bloom)

  // The hips and all foot transforms remain fixed, including during breathing.
  if (rig.upper) rig.upper.scale.set(1 + inhale * 0.004, 1 + inhale * 0.002, 1 + inhale * 0.008)
  rig.head.rotation.set(-spread * 0.018, spread * 0.025, -spread * 0.018)
  rig.crown.rotation.set(-(1 - opened) * 0.28, 0, 0)
  for (const petal of rig.petals) petal.hinge.rotation.set(1.88 * (1 - opened) - 0.07 * opened, 0, 0)
  rig.mouth.visible = bloom > 0.035

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1
    const shoulder = rig.joints.shoulders[side]
    if (!shoulder) continue
    shoulder.rotation.set(-0.025 - spread * 0.05, sign * 0.035, sign * (0.055 + spread * 0.115))
    rig.joints.elbows[side].rotation.set(-0.065 - spread * 0.045, 0, sign * 0.012)
    rig.joints.wrists[side].rotation.set(0.055, sign * 0.065, -sign * 0.025)
    rig.joints.fingers[side].forEach((finger, i) => {
      finger.knuckle.rotation.set(-0.045 - spread * 0.035, 0, (i - 1) * 0.15)
      finger.distal.rotation.set(-0.16 - spread * 0.045, 0, 0)
    })
  }
}

export default {
  kind: 'thing',

  build({ T, bloom = 1, pose = 'neutral', detail = 'full', breathing = 0 }) {
    const g = new T.Group()
    g.name = 'static-bloom-draft'
    const geometry = new Map()
    const skin = new T.MeshStandardMaterial({ color: '#3b4142', roughness: 0.92, metalness: 0, vertexColors: true })
    const tendon = new T.MeshStandardMaterial({ color: '#4c5552', roughness: 0.96, metalness: 0 })
    const shadowSkin = new T.MeshStandardMaterial({ color: '#303737', roughness: 0.95, metalness: 0 })
    const interior = new T.MeshStandardMaterial({ color: '#59232b', roughness: 0.91, metalness: 0, vertexColors: true })
    const innerRidge = new T.MeshStandardMaterial({ color: '#713038', roughness: 0.94, metalness: 0 })
    const edge = new T.MeshStandardMaterial({ color: '#918d7d', roughness: 0.91, metalness: 0, vertexColors: true })
    const horn = new T.MeshStandardMaterial({ color: '#aaa995', roughness: 0.83, metalness: 0 })
    const nail = new T.MeshStandardMaterial({ color: '#74796e', roughness: 0.91, metalness: 0 })
    const cavity = new T.MeshStandardMaterial({ color: '#2b141b', emissive: '#54151e', emissiveIntensity: 0.11, roughness: 0.97, metalness: 0 })
    const rig = {
      draft: true,
      detail: detail === 'head' ? 'head' : 'full',
      defaults: { bloom: amount(bloom, 1), pose: pose === 'reveal' ? 'reveal' : 'neutral', breathing: amount(breathing) },
      upper: null,
      head: null,
      crown: null,
      petals: [],
      mouth: null,
      palms: {},
      joints: { shoulders: {}, elbows: {}, wrists: {}, fingers: {}, hips: {}, knees: {}, hocks: {}, ankles: {} },
    }
    g.userData.staticBloom = rig
    g.userData.joints = rig.joints

    function cached(key, create) {
      if (!geometry.has(key)) geometry.set(key, create())
      return geometry.get(key)
    }

    const ball = cached('ball', () => new T.SphereGeometry(1, 24, 16))
    function mesh(parent, shape, material, name) {
      // Shared spheres, tubes, and the mouth lip need a defined white color
      // when used with a vertex-colored material. Keep authored loft/petal
      // colors; never depend on a previous draw's vertex attribute state.
      if (!shape.getAttribute('color') && [].concat(material).some(m => m.vertexColors)) {
        const white = new Float32Array(shape.getAttribute('position').count * 3).fill(1)
        shape.setAttribute('color', new T.Float32BufferAttribute(white, 3))
      }
      const m = new T.Mesh(shape, material)
      m.name = name
      m.castShadow = true
      m.receiveShadow = true
      m.userData.tex = 'none'
      parent.add(m)
      return m
    }

    function group(parent, name, at = [0, 0, 0]) {
      const node = new T.Group()
      node.name = name
      node.position.set(...at)
      parent.add(node)
      return node
    }

    function ellipsoid(parent, at, size, material = skin, name = 'skin-transition') {
      const m = mesh(parent, ball, material, name)
      m.position.set(...at)
      m.scale.set(...size)
      return m
    }

    // A smooth closed elliptical loft. Rows are [x,y,z,xRadius,zRadius].
    // Flesh swells along a continuous surface instead of separate box bones.
    function loft(rows, sides = 20) {
      const positions = [], colors = [], indices = []
      const ascending = rows[rows.length - 1][1] > rows[0][1]
      for (let i = 0; i < rows.length; i++) {
        const [x, y, z, rx, rz] = rows[i]
        for (let j = 0; j <= sides; j++) {
          const a = j / sides * TAU
          const growth = 1 + 0.016 * Math.cos(a * 5 + i * 0.34)
          positions.push(x + Math.cos(a) * rx * growth, y, z + Math.sin(a) * rz * growth)
          const shade = 0.95 + 0.045 * Math.sin(a * 3 + i * 0.31) + 0.015 * Math.cos(a * 7 - i * 0.44)
          colors.push(shade, shade, shade)
          if (i < rows.length - 1 && j < sides) {
            const a0 = i * (sides + 1) + j, b0 = a0 + sides + 1
            if (ascending) indices.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1)
            else indices.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0)
          }
        }
      }
      for (const i of [0, rows.length - 1]) {
        const row = rows[i], center = positions.length / 3
        positions.push(row[0], row[1], row[2])
        colors.push(1, 1, 1)
        const reverse = (i === 0) !== ascending
        for (let j = 0; j < sides; j++) {
          const a = i * (sides + 1) + j
          if (reverse) indices.push(center, a + 1, a)
          else indices.push(center, a, a + 1)
        }
      }
      const shape = new T.BufferGeometry()
      shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      shape.setIndex(indices)
      shape.computeVertexNormals()
      // Average the duplicated circumference seam so it does not catch a line.
      const normals = shape.getAttribute('normal')
      for (let i = 0; i < rows.length; i++) {
        const a = i * (sides + 1), b = a + sides
        const normal = new T.Vector3().fromBufferAttribute(normals, a).add(new T.Vector3().fromBufferAttribute(normals, b)).normalize()
        normals.setXYZ(a, normal.x, normal.y, normal.z)
        normals.setXYZ(b, normal.x, normal.y, normal.z)
      }
      return shape
    }

    function flesh(parent, key, rows, name = key, material = skin) {
      return mesh(parent, cached(key, () => loft(rows)), material, name)
    }

    function tube(parent, key, points, radius, material = tendon, name = key, segments = 20) {
      return mesh(parent, cached(key, () => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), segments, radius, 7, false)), material, name)
    }

    function buildHead(parent, at) {
      const head = group(parent, 'static-bloom-head-and-neck', at)
      rig.head = head
      flesh(head, 'neck-flesh', [
        [0, -0.65, -0.16, 0.245, 0.24],
        [0, -0.44, -0.23, 0.285, 0.25],
        [0, -0.08, -0.22, 0.30, 0.255],
        [0, 0.27, -0.16, 0.335, 0.29],
        [0, 0.54, -0.08, 0.405, 0.34],
        [0, 0.73, -0.03, 0.37, 0.32],
      ])
      for (const sign of [-1, 1]) {
        tube(head, `neck-root-${sign}`, [[sign * 0.20, -0.59, -0.018], [sign * 0.22, -0.22, -0.04], [sign * 0.26, 0.19, 0.01], [sign * 0.31, 0.51, 0.13]], 0.035)
      }
      tube(head, 'neck-back-root', [[0, -0.58, -0.40], [0, -0.1, -0.49], [0, 0.32, -0.45], [0, 0.65, -0.36]], 0.045)

      const crown = group(head, 'static-bloom-crown', [0, 0.65, 0.18])
      rig.crown = crown
      ellipsoid(crown, [0, 0, -0.16], [0.565, 0.60, 0.46], skin, 'continuous-occipital-shell')

      const length = 1.38
      function width(t) { return 0.275 * (1 - t) + 0.43 * Math.pow(Math.sin(Math.PI * t), 0.9) + 0.018 * t }
      function petalPoint(t, u, outside = false) {
        const wave = Math.sin(Math.PI * t)
        const z = 0.035 + 0.11 * wave - 0.09 * t + 0.11 * u * u * wave + 0.012 * Math.cos(u * Math.PI * 4) * wave
        return [u * width(t), t * length, z - (outside ? 0.095 + 0.025 * wave : 0)]
      }

      // One solid lamina is shared by all five petals: charcoal outside,
      // wine inside, with a narrow bone-gray thickness at its soft edge.
      const petalShape = cached('petal-lamina', () => {
        const rows = 24, cols = 12, positions = [], colors = [], indices = []
        const surfaceCount = (rows + 1) * (cols + 1)
        const shape = new T.BufferGeometry()
        for (let layer = 0; layer < 2; layer++) {
          for (let i = 0; i <= rows; i++) {
            const t = i / rows
            for (let j = 0; j <= cols; j++) {
              const u = j / cols * 2 - 1
              positions.push(...petalPoint(t, u, layer === 0))
              const shade = layer === 0
                ? 0.91 + 0.055 * Math.cos(u * 4 * Math.PI) + 0.035 * Math.sin(t * 7)
                : 0.77 + 0.20 * Math.sin(t * Math.PI) + 0.055 * Math.cos(u * 3 * Math.PI)
              colors.push(shade, shade, shade)
            }
          }
          const start = indices.length
          for (let i = 0; i < rows; i++) {
            for (let j = 0; j < cols; j++) {
              const a = layer * surfaceCount + i * (cols + 1) + j, b = a + cols + 1
              if (layer === 0) indices.push(a, b, a + 1, a + 1, b, b + 1)
              else indices.push(a, a + 1, b, a + 1, b + 1, b)
            }
          }
          shape.addGroup(start, indices.length - start, layer)
        }
        const perimeter = []
        for (let j = 0; j < cols; j++) perimeter.push(j)
        for (let i = 0; i < rows; i++) perimeter.push(i * (cols + 1) + cols)
        for (let j = cols; j > 0; j--) perimeter.push(rows * (cols + 1) + j)
        for (let i = rows; i > 0; i--) perimeter.push(i * (cols + 1))
        const start = indices.length
        for (let i = 0; i < perimeter.length; i++) {
          const a = perimeter[i], b = perimeter[(i + 1) % perimeter.length]
          indices.push(a, b, a + surfaceCount, b, b + surfaceCount, a + surfaceCount)
        }
        shape.addGroup(start, indices.length - start, 2)
        shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
        shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
        shape.setIndex(indices)
        shape.computeVertexNormals()
        return shape
      })

      for (let i = 0; i < 5; i++) {
        const radial = group(crown, `petal-${i + 1}-radial`)
        radial.rotation.z = -i * TAU / 5
        const hinge = group(radial, `petal-${i + 1}-hinge`, [0, 0.44, 0.255])
        mesh(hinge, petalShape, [skin, interior, edge], `petal-${i + 1}-solid-lamina`)
        for (const sign of [-1, 1]) {
          const points = Array.from({ length: 15 }, (_, j) => {
            const p = petalPoint(j / 14, sign)
            p[2] -= 0.028
            return p
          })
          tube(hinge, `petal-edge-${sign}`, points, 0.023, edge, `petal-${i + 1}-soft-edge-${sign}`, 28)
          const vein = Array.from({ length: 8 }, (_, j) => {
            const t = 0.12 + j / 7 * 0.66, u = sign * (0.06 + j / 7 * 0.64)
            const p = petalPoint(t, u)
            p[2] += 0.008
            return p
          })
          tube(hinge, `petal-vein-${sign}`, vein, 0.014, innerRidge, `petal-${i + 1}-inner-root-${sign}`, 18)
        }
        const spine = Array.from({ length: 14 }, (_, j) => {
          const p = petalPoint(0.025 + j / 13 * 0.95, 0, true)
          p[2] -= 0.009
          return p
        })
        tube(hinge, 'petal-outer-midrib', spine, 0.033, tendon, `petal-${i + 1}-outer-growth-ridge`, 26)
        rig.petals.push({ radial, hinge })
      }

      const mouth = group(crown, 'static-bloom-recessed-flower-center')
      rig.mouth = mouth
      const dish = cached('mouth-dish', () => {
        const rings = [[0.001, -0.14], [0.12, -0.12], [0.28, -0.015], [0.43, 0.13], [0.54, 0.225], [0.60, 0.22]]
        const positions = [], indices = [], sides = 48
        rings.forEach(([r, z], i) => {
          for (let j = 0; j <= sides; j++) {
            const a = j / sides * TAU, radius = r * (1 + 0.025 * Math.cos(a * 5))
            positions.push(Math.sin(a) * radius, Math.cos(a) * radius, z + Math.sin(a * 5) * r * 0.018)
            if (i < rings.length - 1 && j < sides) {
              const p = i * (sides + 1) + j, q = p + sides + 1
              indices.push(p, p + 1, q, p + 1, q + 1, q)
            }
          }
        })
        const shape = new T.BufferGeometry()
        shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
        shape.setIndex(indices)
        shape.computeVertexNormals()
        return shape
      })
      mesh(mouth, dish, cavity, 'dark-wine-recess')
      const lipShape = cached('organic-mouth-lip', () => {
        const shape = new T.TorusGeometry(0.545, 0.060, 10, 48)
        const p = shape.getAttribute('position')
        for (let i = 0; i < p.count; i++) {
          const a = Math.atan2(p.getY(i), p.getX(i)), n = 1 + 0.033 * Math.cos(a * 5)
          p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) + Math.sin(a * 5) * 0.012)
        }
        shape.computeVertexNormals()
        return shape
      })
      mesh(mouth, lipShape, interior, 'soft-central-lip').position.z = 0.225

      // Teeth stay within the central 1.2-stud mouth. None are placed on lobes,
      // shoulders, arms, or the outside of the closed bud.
      const toothShape = cached('curved-central-tooth', () => loft([
        [0, 0, 0, 0.054, 0.044],
        [0, 0.055, 0.012, 0.050, 0.040],
        [0, 0.13, 0.035, 0.030, 0.026],
        [0, 0.205, 0.068, 0.004, 0.005],
      ], 10))
      const dummy = new T.Object3D()
      for (const [ring, count, radius, z, size] of [[0, 17, 0.45, 0.16, 1], [1, 12, 0.285, -0.015, 0.64]]) {
        const teeth = new T.InstancedMesh(toothShape, horn, count)
        teeth.name = `central-teeth-ring-${ring + 1}`
        teeth.castShadow = true
        teeth.receiveShadow = true
        teeth.userData.tex = 'none'
        for (let i = 0; i < count; i++) {
          const a = i / count * TAU + ring * 0.17
          dummy.position.set(Math.sin(a) * radius, Math.cos(a) * radius, z)
          dummy.rotation.set(0, 0, Math.PI - a)
          dummy.scale.setScalar(size * (0.92 + 0.08 * Math.cos(i * 2.2)))
          dummy.updateMatrix()
          teeth.setMatrixAt(i, dummy.matrix)
        }
        teeth.instanceMatrix.needsUpdate = true
        mouth.add(teeth)
      }
      return head
    }

    function buildArm(parent, side, sign) {
      const shoulder = group(parent, `shoulder-${side}`, [sign * 0.99, 2.64, -0.22])
      rig.joints.shoulders[side] = shoulder
      ellipsoid(shoulder, [0, -0.10, 0], [0.345, 0.405, 0.325], skin, `deltoid-${side}`)
      flesh(shoulder, 'upper-arm-flesh', [
        [0, -0.05, 0, 0.265, 0.255], [0, -0.33, 0.025, 0.295, 0.26],
        [0, -0.82, 0.025, 0.245, 0.215], [0, -1.35, 0.045, 0.19, 0.175],
        [0, -1.80, 0.06, 0.17, 0.16],
      ], `upper-arm-${side}`)
      tube(shoulder, 'upper-arm-front-tendon', [[0.025, -0.18, 0.255], [0.07, -0.63, 0.255], [0.05, -1.14, 0.22], [0.015, -1.69, 0.19]], 0.029, tendon, `biceps-root-${side}`)

      const elbow = group(shoulder, `elbow-${side}`, [0, -1.80, 0.06])
      rig.joints.elbows[side] = elbow
      ellipsoid(elbow, [0, 0, 0], [0.185, 0.205, 0.18], shadowSkin, `elbow-transition-${side}`)
      flesh(elbow, 'long-forearm-flesh', [
        [0, 0, 0, 0.17, 0.16], [0, -0.32, 0.025, 0.225, 0.20],
        [0, -0.76, 0.045, 0.205, 0.18], [0, -1.28, 0.065, 0.16, 0.145],
        [0, -1.80, 0.075, 0.13, 0.12], [0, -2.20, 0.085, 0.125, 0.115],
      ], `long-forearm-${side}`)
      for (const s of [-1, 1]) tube(elbow, `forearm-tendon-${s}`, [[s * 0.105, -0.12, 0.13], [s * 0.12, -0.56, 0.19], [s * 0.08, -1.25, 0.20], [s * 0.055, -2.15, 0.18]], 0.024, tendon, `forearm-root-${side}-${s}`)

      const wrist = group(elbow, `wrist-${side}`, [0, -2.20, 0.085])
      rig.joints.wrists[side] = wrist
      ellipsoid(wrist, [0, -0.015, 0], [0.14, 0.18, 0.13], skin, `wrist-transition-${side}`)
      flesh(wrist, 'palm-flesh', [
        [0, 0, 0, 0.125, 0.115], [0, -0.21, 0.025, 0.225, 0.145],
        [0, -0.41, 0.045, 0.285, 0.15], [0, -0.60, 0.055, 0.235, 0.13],
      ], `connected-palm-${side}`)
      for (const s of [-1, 1]) tube(wrist, `palm-root-${s}`, [[s * 0.045, -0.05, -0.09], [s * 0.11, -0.29, -0.11], [s * 0.18, -0.52, -0.06]], 0.021, tendon, `hand-growth-root-${side}-${s}`, 12)
      rig.palms[side] = group(wrist, `palm-contact-${side}`, [0, -0.40, 0.205])
      rig.joints.fingers[side] = []
      for (let i = 0; i < 3; i++) {
        const knuckle = group(wrist, `finger-${side}-${i + 1}-knuckle`, [(i - 1) * 0.205, i === 1 ? -0.59 : -0.52, 0.055])
        ellipsoid(knuckle, [0, 0, 0], [0.105, 0.12, 0.105], skin, `knuckle-transition-${side}-${i + 1}`)
        const proximalLength = i === 1 ? 0.44 : 0.38
        const distalLength = i === 1 ? 0.32 : 0.28
        flesh(knuckle, `finger-proximal-${i === 1 ? 'long' : 'short'}`, [
          [0, 0.02, 0, 0.088, 0.085], [0, -proximalLength * 0.44, 0.025, 0.085, 0.080],
          [0, -proximalLength, 0.07, 0.069, 0.065],
        ], `finger-${side}-${i + 1}-proximal`)
        const distal = group(knuckle, `finger-${side}-${i + 1}-distal`, [0, -proximalLength, 0.07])
        flesh(distal, `finger-distal-${i === 1 ? 'long' : 'short'}`, [
          [0, 0.035, 0, 0.076, 0.071], [0, -distalLength * 0.45, 0.035, 0.065, 0.061],
          [0, -distalLength, 0.09, 0.050, 0.048],
        ], `finger-${side}-${i + 1}-distal-flesh`)
        const claw = flesh(distal, 'curved-hand-claw', [
          [0, 0.025, 0, 0.055, 0.051], [0, -0.09, 0.025, 0.048, 0.044],
          [0, -0.19, 0.085, 0.029, 0.028], [0, -0.27, 0.18, 0.004, 0.005],
        ], `claw-${side}-${i + 1}`, horn)
        claw.position.set(0, -distalLength, 0.09)
        const tip = group(distal, `claw-tip-${side}-${i + 1}`, [0, -distalLength - 0.27, 0.27])
        rig.joints.fingers[side].push({ knuckle, distal, tip, claw })
      }
    }

    function buildLeg(parent, side, sign) {
      const hip = group(parent, `hip-${side}`, [sign * 0.57, 4.85, 0])
      rig.joints.hips[side] = hip
      ellipsoid(hip, [0, 0, 0], [0.29, 0.35, 0.30], skin, `hip-transition-${side}`)
      flesh(hip, 'thigh-flesh', [
        [0, 0, 0, 0.265, 0.28], [0, -0.36, 0.04, 0.30, 0.285],
        [0, -0.88, 0.16, 0.245, 0.245], [0, -1.35, 0.25, 0.205, 0.20],
        [0, -1.70, 0.28, 0.185, 0.18],
      ], `thigh-${side}`)
      tube(hip, 'thigh-front-root', [[0.03, -0.1, 0.27], [0.08, -0.62, 0.35], [0.05, -1.14, 0.44], [0, -1.60, 0.43]], 0.036, tendon, `thigh-tendon-${side}`)
      const knee = group(hip, `knee-${side}`, [0, -1.70, 0.28])
      rig.joints.knees[side] = knee
      ellipsoid(knee, [0, 0, 0], [0.205, 0.225, 0.205], shadowSkin, `knee-transition-${side}`)
      flesh(knee, 'digitigrade-shank', [
        [0, 0, 0, 0.175, 0.175], [0, -0.30, -0.11, 0.225, 0.225],
        [0, -0.70, -0.35, 0.19, 0.20], [0, -1.12, -0.55, 0.145, 0.16],
        [0, -1.55, -0.69, 0.13, 0.14],
      ], `sloping-shank-${side}`)
      tube(knee, 'shin-root', [[0, -0.06, 0.16], [0.035, -0.44, 0.03], [0.02, -1.02, -0.38], [0, -1.48, -0.55]], 0.03, tendon, `shin-tendon-${side}`)
      const hock = group(knee, `hock-${side}`, [0, -1.55, -0.69])
      rig.joints.hocks[side] = hock
      ellipsoid(hock, [0, 0, 0], [0.15, 0.19, 0.17], skin, `hock-transition-${side}`)
      flesh(hock, 'pastern-flesh', [
        [0, 0, 0, 0.13, 0.14], [0, -0.32, 0.10, 0.14, 0.15],
        [0, -0.78, 0.39, 0.14, 0.155], [0, -1.24, 0.66, 0.17, 0.19],
      ], `weight-bearing-pastern-${side}`)
      tube(hock, 'achilles-root', [[0, 0.10, -0.14], [0, -0.32, -0.035], [0, -0.82, 0.26], [0, -1.18, 0.48]], 0.035, tendon, `achilles-${side}`)
      const ankle = group(hock, `ankle-${side}`, [0, -1.24, 0.66])
      rig.joints.ankles[side] = ankle
      ellipsoid(ankle, [0, 0, 0], [0.185, 0.18, 0.20], skin, `ankle-transition-${side}`)
      const foot = group(ankle, `planted-foot-${side}`)
      foot.rotation.y = sign * 0.10
      ellipsoid(foot, [0, -0.18, 0.28], [0.275, 0.18, 0.48], skin, `solid-foot-${side}`)
      for (let i = 0; i < 3; i++) {
        ellipsoid(foot, [(i - 1) * 0.18, -0.22, 0.62], [0.115, 0.14, 0.26], skin, `grounded-toe-${side}-${i + 1}`)
        ellipsoid(foot, [(i - 1) * 0.18, -0.20, 0.84], [0.080, 0.055, 0.14], nail, `short-toe-nail-${side}-${i + 1}`)
      }
    }

    if (rig.detail === 'head') {
      // The head is authored once; this changes only its mount and native parent.
      const mount = group(g, 'head-study-mount')
      buildHead(mount, [0, 0.65, 0])
    } else {
      const upper = group(g, 'static-bloom-upper-body', [0, 4.85, 0])
      rig.upper = upper
      const torsoRows = [
        [0, -0.30, 0, 0.43, 0.30], [0, 0, 0, 0.62, 0.36],
        [0, 0.45, 0.015, 0.52, 0.30], [0, 0.87, -0.025, 0.49, 0.29],
        [0, 1.25, -0.08, 0.62, 0.36], [0, 1.73, -0.18, 0.82, 0.44],
        [0, 2.17, -0.25, 0.94, 0.435], [0, 2.56, -0.30, 0.85, 0.43],
        [0, 2.86, -0.27, 0.60, 0.35], [0, 3.06, -0.20, 0.30, 0.255],
      ]
      flesh(upper, 'continuous-torso', torsoRows)
      function torsoBack(y) {
        const i = Math.max(1, torsoRows.findIndex(row => row[1] >= y))
        const a = torsoRows[i - 1], b = torsoRows[i], t = (y - a[1]) / (b[1] - a[1])
        return (a[2] - a[4]) * (1 - t) + (b[2] - b[4]) * t
      }
      for (const sign of [-1, 1]) {
        const scapula = ellipsoid(upper, [sign * 0.45, 2.24, -0.59], [0.34, 0.57, 0.155], shadowSkin, `scapula-${sign}`)
        scapula.rotation.z = sign * 0.12
        const chest = ellipsoid(upper, [sign * 0.38, 2.12, 0.135], [0.385, 0.47, 0.135], skin, `subtle-pectoral-${sign}`)
        chest.rotation.z = -sign * 0.13
        for (let i = 0; i < 4; i++) {
          const y = 2.02 - i * 0.22, r = 0.77 - i * 0.055
          tube(upper, `rib-${sign}-${i}`, [
            [sign * 0.14, y + 0.055, 0.22], [sign * 0.40, y + 0.015, 0.26],
            [sign * r, y - 0.12, 0.05], [sign * (r + 0.015), y - 0.23, -0.16],
          ], 0.033, tendon, `root-rib-${sign}-${i + 1}`, 18)
        }
        tube(upper, `oblique-${sign}`, [[sign * 0.60, 1.48, 0.10], [sign * 0.47, 1.0, 0.115], [sign * 0.36, 0.55, 0.24], [sign * 0.36, 0.10, 0.27]], 0.034)
      }
      tube(upper, 'sternum-root', [[0, 2.67, 0.03], [0, 2.26, 0.20], [0, 1.77, 0.27], [0, 1.22, 0.28]], 0.036)
      tube(upper, 'arched-spine-root', [[0, 0.12, -0.34], [0, 0.92, -0.34], [0, 1.69, -0.63], [0, 2.35, -0.73], [0, 2.96, -0.49]], 0.055)
      for (let i = 0; i < 6; i++) {
        const y = 1.05 + i * 0.265, z = torsoBack(y) - 0.025
        ellipsoid(upper, [0, y, z], [0.11, 0.095, 0.065], tendon, `low-spinal-growth-${i + 1}`)
      }
      for (const [side, sign] of [['L', -1], ['R', 1]]) {
        buildArm(upper, side, sign)
        buildLeg(g, side, sign)
      }
      buildHead(upper, [0, 3.50, 0.05])
    }

    rig.head.updateMatrix()
    rig.headParent = rig.head.parent
    rig.headRest = {
      position: rig.head.position.clone(),
      quaternion: rig.head.quaternion.clone(),
      scale: rig.head.scale.clone(),
      matrix: rig.head.matrix.clone(),
    }
    rig.meshCount = 0
    g.traverse(node => { if (node.isMesh) rig.meshCount++ })
    applyPose(g, { bloom, pose, breathing, t: 0 })
    g.updateMatrixWorld(true)
    return g
  },

  update(g, { te = 0, shotTe = 0, ...fields } = {}) {
    applyPose(g, { te, shotTe, ...fields })
  },
}
