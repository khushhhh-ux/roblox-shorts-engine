// Independent real-surface regression. Inert texture canvases; no renderer, network, or file writes.
// Intersection gives distance zero, not a signed penetration certificate: retain the native OBB checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerHooks } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (process.env.FK_BASE && path.resolve(process.env.FK_BASE) !== root) {
  const parentURL = pathToFileURL(path.join(path.resolve(process.env.FK_BASE), 'package.json')).href;
  registerHooks({ resolve(specifier, context, next) { return specifier === 'three' || specifier.startsWith('three/') ? next(specifier, { ...context, parentURL }) : next(specifier, context); } });
}
const THREE = await import('three');
const { setThree } = await import('../lib/blocky/core.js');
const { Classic } = await import('../lib/blocky/classic.js');
const { collisions } = await import('../lib/blocky/check.js');
setThree(THREE);

const noop = () => {};
const gradient = { addColorStop: noop };
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({ createLinearGradient: () => gradient, createRadialGradient: () => gradient, measureText: text => ({ width: String(text).length * 8 }) }, { get: (target, key) => key in target ? target[key] : noop }) }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };

const MAX_SURFACE_GAP = 0.006;
const FORWARD_DEGREES = [0, 45, 90, 150];
// Endpoints, near-rest transitions, broad sweeps, and both sides of the 90-degree corner switch.
const OUT_DEGREES = [0, 1, 5, 10, 14, 15, 16, 20, 30, 45, 60, 75, 89, 90, 91, 105, 120, 135, 150, 160, 164, 165, 166, 170, 175, 179, 180];
const SIDES = ['L', 'R'];
const actor = () => Classic({ name: 'surface-test', body: 'normal', skin: '#925c3e', skinKeep: true, hair: { style: 'none' }, seed: 42 });
const round = value => Number(value.toFixed(9));

function triangleRecord(vertices) {
  return {
    triangle: new THREE.Triangle(...vertices),
    vertices,
    edges: vertices.map((start, index) => {
      const direction = vertices[(index + 1) % 3].clone().sub(start);
      return { start, direction, lengthSquared: direction.lengthSq() };
    }),
    min: [0, 1, 2].map(axis => Math.min(...vertices.map(vertex => vertex.getComponent(axis)))),
    max: [0, 1, 2].map(axis => Math.max(...vertices.map(vertex => vertex.getComponent(axis)))),
  };
}

function transformedTriangles(mesh) {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const indices = geometry.getIndex();
  const count = indices ? indices.count : positions.count;
  assert.equal(count % 3, 0, 'expected triangle geometry');
  const triangles = [];
  for (let offset = 0; offset < count; offset += 3) {
    const vertices = [0, 1, 2].map(corner => {
      const index = indices ? indices.getX(offset + corner) : offset + corner;
      return new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld);
    });
    triangles.push(triangleRecord(vertices));
  }
  return triangles;
}

const closestPoint = new THREE.Vector3();
const ray = new THREE.Ray();
const intersection = new THREE.Vector3();
const difference = new THREE.Vector3();
const segmentPoint = new THREE.Vector3();
const clamp01 = value => Math.max(0, Math.min(1, value));

function segmentIntersectsTriangle(edge, triangle) {
  // Ray.intersectTriangle also accepts this unnormalized segment direction.
  ray.set(edge.start, edge.direction);
  return ray.intersectTriangle(triangle.a, triangle.b, triangle.c, false, intersection) !== null
    && intersection.distanceToSquared(edge.start) <= edge.lengthSquared + 1e-14;
}

function edgeDistanceSquared(first, second) {
  difference.subVectors(first.start, second.start);
  const a = first.lengthSquared;
  const e = second.lengthSquared;
  const b = first.direction.dot(second.direction);
  const c = first.direction.dot(difference);
  const f = second.direction.dot(difference);
  let s, t;
  if (a < 1e-20 && e < 1e-20) return first.start.distanceToSquared(second.start);
  if (a < 1e-20) {
    s = 0; t = clamp01(f / e);
  } else if (e < 1e-20) {
    t = 0; s = clamp01(-c / a);
  } else {
    const denominator = a * e - b * b;
    s = denominator > 1e-20 ? clamp01((b * f - c * e) / denominator) : 0;
    t = (b * s + f) / e;
    if (t < 0) { t = 0; s = clamp01(-c / a); }
    else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
  }
  return segmentPoint.copy(difference).addScaledVector(first.direction, s).addScaledVector(second.direction, -t).lengthSq();
}

function triangleDistanceSquared(first, second, best) {
  for (const edge of first.edges) if (segmentIntersectsTriangle(edge, second.triangle)) return 0;
  for (const edge of second.edges) if (segmentIntersectsTriangle(edge, first.triangle)) return 0;
  for (const vertex of first.vertices) {
    second.triangle.closestPointToPoint(vertex, closestPoint);
    best = Math.min(best, vertex.distanceToSquared(closestPoint));
  }
  for (const vertex of second.vertices) {
    first.triangle.closestPointToPoint(vertex, closestPoint);
    best = Math.min(best, vertex.distanceToSquared(closestPoint));
  }
  for (const firstEdge of first.edges) for (const secondEdge of second.edges) {
    best = Math.min(best, edgeDistanceSquared(firstEdge, secondEdge));
  }
  return best;
}

function minimumSurfaceDistance(first, second) {
  assert.ok(first.length && second.length, 'both surfaces must contain triangles');
  let best = Infinity;
  // This actual vertex-to-surface distance is an upper bound, not a fitted box or hull.
  let seed = first[0].vertices[0];
  for (const triangle of first) for (const vertex of triangle.vertices) if (vertex.x < seed.x) seed = vertex;
  for (const triangle of second) {
    triangle.triangle.closestPointToPoint(seed, closestPoint);
    best = Math.min(best, seed.distanceToSquared(closestPoint));
  }
  for (const firstTriangle of first) for (const secondTriangle of second) {
    let lowerBound = 0;
    for (let axis = 0; axis < 3; axis++) {
      const separation = Math.max(firstTriangle.min[axis] - secondTriangle.max[axis], secondTriangle.min[axis] - firstTriangle.max[axis], 0);
      lowerBound += separation * separation;
    }
    // Individual triangle AABBs only prune pairs that cannot improve the known distance.
    if (lowerBound >= best) continue;
    best = triangleDistanceSquared(firstTriangle, secondTriangle, best);
    if (best < 1e-18) return 0;
  }
  return Math.sqrt(best);
}

function assertSurfaceGap(character, side, torso, label) {
  const distance = minimumSurfaceDistance(transformedTriangles(character.parts[`arm${side}`]), torso);
  assert.ok(Number.isFinite(distance) && distance <= MAX_SURFACE_GAP, `${label} ${side}: actual surface gap ${distance} exceeds ${MAX_SURFACE_GAP} studs`);
  return distance;
}

test('surface measurement detects separated triangles with overlapping bounds and piercing edges', () => {
  const record = points => triangleRecord(points.map(point => new THREE.Vector3(...point)));
  const base = [record([[0, 0, 0], [1, 0, 0], [0, 1, 0]])];
  const parallel = [record([[0, 0, 0.125], [1, 0, 0.125], [0, 1, 0.125]])];
  assert.ok(Math.abs(minimumSurfaceDistance(base, parallel) - 0.125) < 1e-10);
  const disjoint = [record([[1, 1, 0], [1, 0.6, 0], [0.6, 1, 0]])];
  assert.ok(Math.abs(minimumSurfaceDistance(base, disjoint) - 0.6 / Math.sqrt(2)) < 1e-10, 'overlapping triangle bounds must not imply surface contact');
  const piercing = [record([[0.2, 0.2, -0.5], [0.2, 0.2, 0.5], [0.8, 0.2, 0.5]])];
  assert.equal(minimumSurfaceDistance(base, piercing), 0, 'an edge piercing a face must count as intersection');
});

test('normal shoulders retain real-surface proximity and native OBB clearance across a bounded angle grid', t => {
  const character = actor();
  let maximumGap = 0, maximumAt = null, comparisons = 0, obbChecks = 0;
  for (const forward of FORWARD_DEGREES) for (const out of OUT_DEGREES) {
    character.pose({ armL: [forward, out], armR: [forward, out], torso: [0, 0, 0] });
    character.root.updateMatrixWorld(true);
    const torso = transformedTriangles(character.parts.torso);
    for (const side of SIDES) {
      const distance = assertSurfaceGap(character, side, torso, `forward=${forward} out=${out}`);
      if (distance > maximumGap) { maximumGap = distance; maximumAt = { forward, out, side }; }
      comparisons++;
    }
    assert.deepEqual(collisions([character], 0), [], `native OBB clearance forward=${forward} out=${out}`);
    obbChecks++;
  }
  t.diagnostic(JSON.stringify({ kind: 'normal-surface-grid', forwardDegrees: FORWARD_DEGREES, outwardDegrees: OUT_DEGREES, armSurfaceComparisons: comparisons, obbChecks, maximumGapStuds: round(maximumGap), maximumAt, toleranceStuds: MAX_SURFACE_GAP }));
});

test('legacy shoulder translation fails real-surface proximity while still passing native OBB clearance', t => {
  const character = actor();
  let minimumLegacyGap = Infinity, maximumLegacyGap = 0, legacyComparisons = 0, recoveryComparisons = 0, obbChecks = 0;
  for (const forward of [0, 90]) for (const out of [45, 90]) {
    character.pose({ armL: [forward, out], armR: [forward, out], torso: [0, 0, 0] });
    const legacyOffset = 1.5 + 0.56 * Math.abs(Math.sin(out * Math.PI / 180));
    character.joints.sh.L.position.x = legacyOffset;
    character.joints.sh.R.position.x = -legacyOffset;
    character.root.updateMatrixWorld(true);
    let torso = transformedTriangles(character.parts.torso);
    for (const side of SIDES) {
      const distance = minimumSurfaceDistance(transformedTriangles(character.parts[`arm${side}`]), torso);
      assert.ok(distance > 0.1 && distance > MAX_SURFACE_GAP, `negative control ${side} forward=${forward} out=${out}: gap ${distance}`);
      minimumLegacyGap = Math.min(minimumLegacyGap, distance);
      maximumLegacyGap = Math.max(maximumLegacyGap, distance);
      legacyComparisons++;
    }
    assert.deepEqual(collisions([character], 0), [], 'collision clearance alone must not certify connected shoulders');
    obbChecks++;
    character.pose({});
    character.root.updateMatrixWorld(true);
    torso = transformedTriangles(character.parts.torso);
    for (const side of SIDES) {
      assertSurfaceGap(character, side, torso, `restored forward=${forward} out=${out}`);
      recoveryComparisons++;
    }
    assert.deepEqual(collisions([character], 0), [], 'restored contact must retain native OBB clearance');
    obbChecks++;
  }
  t.diagnostic(JSON.stringify({ kind: 'legacy-negative-control', forwardDegrees: [0, 90], outwardDegrees: [45, 90], legacyArmSurfaceComparisons: legacyComparisons, restoredArmSurfaceComparisons: recoveryComparisons, obbChecks, minimumLegacyGapStuds: round(minimumLegacyGap), maximumLegacyGapStuds: round(maximumLegacyGap) }));
});
