// Real Classic geometry and collision checks, with inert texture canvases; no rendering or downloads.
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
const { Classic, BODIES } = await import('../lib/blocky/classic.js');
const { collisions } = await import('../lib/blocky/check.js');
const { emotePose, smooth } = await import('../lib/blocky/act.js');
const { attachToGrip } = await import('../lib/blocky/hand-grips.js');
setThree(THREE);
const noop = () => {};
const gradient = { addColorStop: noop };
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({ createLinearGradient: () => gradient, createRadialGradient: () => gradient, measureText: text => ({ width: String(text).length * 8 }) }, { get: (target, key) => key in target ? target[key] : noop }) }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const actor = (body = 'normal') => Classic({ name: 'motion-test', body, skin: '#925c3e', skinKeep: true, hair: { style: 'none' }, seed: 42 });
const near = (a, b, label = '') => assert.ok(Math.abs(a - b) < 1e-7, `${label}: ${a} != ${b}`);
function gap(c, side) {
  c.root.updateMatrixWorld(true);
  const a = new THREE.Box3().setFromObject(c.parts[`arm${side}`]);
  const b = new THREE.Box3().setFromObject(c.parts.torso);
  return side === 'L' ? a.min.x - b.max.x : b.min.x - a.max.x;
}

test('outward sweeps retain a tight bounding envelope and collision clearance across body proportions', () => {
  for (const body of Object.keys(BODIES)) {
    const c = actor(body);
    c.pose({ armL: [0, 0], armR: [0, 0], torso: [0, 0, 0] });
    const restGap = Math.max(gap(c, 'L'), gap(c, 'R'));
    for (const forward of [0, 45, 90, 150]) for (let out = 0; out <= 180; out += 5) {
      c.pose({ armL: [forward, out], armR: [forward, out], torso: [0, 0, 0] });
      for (const side of ['L', 'R']) assert.ok(gap(c, side) <= Math.max(0.025, restGap) + 1e-6, `${body} ${side} forward=${forward} out=${out}: shoulder gap ${gap(c, side)}, resting seam ${restGap}`);
      assert.deepEqual(collisions([c], 0), [], `${body} forward=${forward} out=${out}`);
    }
  }
});

test('legacy sideways offset reproduces separation while corrected angles and silhouette at rest remain', () => {
  const c = actor();
  c.pose({ armL: [0, 0], armR: [0, 0] });
  near(c.joints.sh.L.position.x, 1.5); near(c.joints.sh.R.position.x, -1.5);
  c.pose({ armL: [0, 90], armR: [0, 90] });
  const corrected = gap(c, 'L');
  c.joints.sh.L.position.x = 1.5 + 0.56;
  assert.ok(gap(c, 'L') > 0.54, 'negative control reproduces a detached shoulder');
  c.pose({});
  near(gap(c, 'L'), corrected); assert.ok(corrected < 0.025);
  near(c.joints.sh.L.rotation.z, Math.PI / 2); near(c.joints.sh.R.rotation.z, -Math.PI / 2);
});

test('cross-body clearance retains its established collision behavior', () => {
  const c = actor();
  for (const angle of [-5, -15, -45, -90]) {
    c.pose({ armL: [70, angle], armR: [70, angle] });
    const established = 1.5 + 0.56 * Math.abs(Math.sin(angle * Math.PI / 180));
    near(c.joints.sh.L.position.x, established); near(c.joints.sh.R.position.x, -established);
  }
});

test('wave preserves shoulder fit through smoothing and arbitrary seeks', () => {
  const c = actor(), state = {};
  for (let n = 0; n < 90; n++) {
    const t = n / 30, pose = emotePose('wave', t % 2.1).pose;
    c.posed = {}; c.pose({ armL: [0, 5], armR: [0, 5], ...pose, torso: [0, 0, 0] });
    smooth([c], state, t, 30, n === 0);
    for (const side of ['L', 'R']) assert.ok(gap(c, side) < 0.025);
    assert.deepEqual(collisions([c], 0), []);
  }
  for (const t of [1.7, 0.2, 1.1, 0.7]) {
    const pose = emotePose('wave', t).pose;
    c.pose({ ...pose, torso: [0, 0, 0] }); smooth([c], state, t, 30, true);
    assert.ok(gap(c, 'R') < 0.025);
  }
});

test('real hand sockets belong to the actual arm or separate hand', () => {
  for (const body of Object.keys(BODIES)) {
    const c = actor(body);
    for (const side of ['L', 'R']) {
      const socket = c.grips[side];
      assert.equal(socket.name, `grip${side}`);
      if (BODIES[body].hands) {
        assert.equal(socket.parent.parent, c.joints.sh[side]);
        assert.notEqual(socket.parent, c.parts[`arm${side}`]);
        near(socket.parent.rotation.x, 0.25, 'inherit actual hand tilt');
      } else {
        assert.equal(socket.parent, c.parts[`arm${side}`]);
        assert.deepEqual(socket.position.toArray(), [0, -0.85, 0]);
      }
    }
  }
});

test('attachToGrip preserves explicit contact, orientation and scale after later corrections', () => {
  for (const body of ['normal', 'r15', 'girl']) for (const side of ['L', 'R']) {
    const c = actor(body), prop = new THREE.Group(), world = new THREE.Group();
    world.position.set(4, 1, -7); world.rotation.y = 0.4; world.add(c.root, prop);
    c.root.scale.setScalar(0.81);
    prop.scale.set(0.7, 1.3, 0.9);
    const point = [0.23, -0.17, 0.11], rotation = [0.3, -0.2, Math.PI / 2];
    assert.equal(attachToGrip(c, prop, { side, point, rotation }), prop);
    const localQuaternion = prop.quaternion.clone(), localScale = prop.scale.clone();
    for (let n = 0; n <= 60; n++) {
      const t = n / 30;
      c.pose({ armL: [65 + 60 * Math.sin(t) ** 2, 10 + 30 * Math.sin(t) ** 2], armR: [70 + 65 * Math.sin(t) ** 2, 12 + 25 * Math.sin(t) ** 2], torso: [4, 20 * Math.sin(t * Math.PI), 0] });
      c.root.rotation.y = 0.3 * Math.sin(t);
      // The equivalent of a late collision correction, after attachment.
      c.joints.sh[side].rotation.z += (side === 'L' ? 1 : -1) * 0.07;
      c.pose({}); world.updateMatrixWorld(true);
      const socket = c.grips[side];
      near(prop.localToWorld(new THREE.Vector3(...point)).distanceTo(socket.getWorldPosition(new THREE.Vector3())), 0, 'explicit grip point');
      const expectedQuaternion = socket.getWorldQuaternion(new THREE.Quaternion()).multiply(localQuaternion);
      near(1 - Math.abs(prop.getWorldQuaternion(new THREE.Quaternion()).dot(expectedQuaternion)), 0, 'grip orientation');
      near(prop.scale.distanceTo(localScale), 0, 'local scale retained');
      assert.equal(prop.parent, socket, 'working side is stable');
    }
  }
});

test('reattachment chooses an explicit side and native release retains world transform', () => {
  const c = actor('r15'), prop = new THREE.Group(), world = new THREE.Group();
  world.add(c.root, prop); prop.scale.setScalar(0.8); prop.rotation.set(0.1, 0.3, 0.2);
  attachToGrip(c, prop, { point: [0.2, 0.1, 0] });
  const authoredRotation = prop.quaternion.clone();
  c.pose({ armL: [80, 20], armR: [100, 25], torso: [4, 18, 3] });
  attachToGrip(c, prop, { side: 'L', point: [0.2, 0.1, 0] });
  assert.equal(prop.parent, c.grips.L); near(1 - Math.abs(prop.quaternion.dot(authoredRotation)), 0);
  world.updateMatrixWorld(true); const before = prop.matrixWorld.clone();
  world.attach(prop); prop.userData.carried = false; world.updateMatrixWorld(true);
  before.elements.forEach((value, i) => near(prop.matrixWorld.elements[i], value, 'release world transform'));
  c.pose({ armL: [0, 0], armR: [0, 0], torso: [0, 0, 0] }); world.updateMatrixWorld(true);
  before.elements.forEach((value, i) => near(prop.matrixWorld.elements[i], value, 'released prop stays put'));
});

test('invalid attachment requests fail before changing hierarchy or transforms', () => {
  const c = actor(), prop = new THREE.Group(), world = new THREE.Group(); world.add(c.root, prop);
  prop.position.set(1, 2, 3); prop.rotation.set(0.1, 0.2, 0.3);
  const before = [prop.position.toArray(), prop.rotation.toArray()];
  for (const options of [{ side: 'bad' }, { point: [0, NaN, 0] }, { point: [0, 0] }, { rotation: [0, Infinity, 0] }]) {
    assert.throws(() => attachToGrip(c, prop, options));
    assert.equal(prop.parent, world); assert.deepEqual([prop.position.toArray(), prop.rotation.toArray()], before);
  }
  assert.throws(() => attachToGrip(c, world), /ancestor/);
  assert.throws(() => attachToGrip(c, c.root), /separate/);
  prop.matrixAutoUpdate = false;
  assert.throws(() => attachToGrip(c, prop), /automatic local and world transforms/);
  assert.equal(prop.parent, world); assert.deepEqual([prop.position.toArray(), prop.rotation.toArray()], before);
  prop.matrixAutoUpdate = true; prop.matrixWorldAutoUpdate = false;
  assert.throws(() => attachToGrip(c, prop), /automatic local and world transforms/);
  assert.equal(prop.parent, world); assert.deepEqual([prop.position.toArray(), prop.rotation.toArray()], before);
});
