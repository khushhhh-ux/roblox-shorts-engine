// Local geometry tests only. No planner, browser, renderer, voice, or network.
// node --preserve-symlinks --test component-tests/jax-contact.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { setThree } from '../lib/blocky/core.js';
import { Classic } from '../lib/blocky/classic.js';
import { collisions } from '../lib/blocky/check.js';
import { playAuthored, keyPose, BODY_LIMITS } from '../lib/blocky/anim.js';
import { direct } from '../lib/blocky/direct.js';
import { placeBlocked } from '../lib/blocky/directing.js';
import stage, { sampleStoneStage, describeStoneStage, describeOwnedStoneStage, getStoneStageFounder, getStoneStageMilo } from '../custom/stone-stage.js';
import { contactPlan, contactKeys, contactComponentOptions, heelContactAngle, JAX_CONTACT_VERSION, CONTACT_CUES, CONTACT_LAYOUT } from '../.runtime-checks/jax-contact.mjs';

setThree(T);
const noop = () => {}, gradient = { addColorStop: noop };
// Inert texture canvases: actual meshes, transforms, grips, and collision code.
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({ createLinearGradient: () => gradient, createRadialGradient: () => gradient, measureText: text => ({ width: String(text).length * 70 }) }, { get: (target, key) => key in target ? target[key] : noop }) }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const savedPath = path.join(process.env.USERPROFILE, '.config/roblox-shorts/characters/drawing-town-jax.json');
const saved = JSON.parse(fs.readFileSync(savedPath, 'utf8'));
const clone = value => JSON.parse(JSON.stringify(value));
const makeJax = () => Classic({ ...clone(saved), skinKeep: true, name: 'jax', seed: 42 });
const near = (a, b, tolerance = 1e-7, label = '') => assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} != ${b}`);

function clip(poly, distance) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = distance(a), db = distance(b);
    if (da >= -1e-10) out.push(a);
    if ((da < 0) !== (db < 0)) {
      const f = da / (da - db);
      out.push({ p: a.p.clone().lerp(b.p, f), local: a.local.clone().lerp(b.local, f) });
    }
  }
  return out;
}

// Exact triangle/rectangle clipping in the actual target mesh's frame. This
// includes contact inside triangle edges, which vertex-only gap tests miss.
function faceGap(mesh, target, axis, sign, band) {
  mesh.updateWorldMatrix(true, false); target.updateWorldMatrix(true, false);
  target.geometry.computeBoundingBox();
  const bounds = target.geometry.boundingBox, axes = ['x', 'y', 'z'].filter(x => x !== axis);
  const matrix = target.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
  const count = index?.count ?? position.count;
  let best = { gap: Infinity, target, point: null, local: null };
  for (let i = 0; i < count; i += 3) {
    let poly = [0, 1, 2].map(k => {
      const local = new T.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k);
      return { local, p: local.clone().applyMatrix4(matrix) };
    });
    if (band) { poly = clip(poly, v => v.local.y - band[0]); if (poly.length) poly = clip(poly, v => band[1] - v.local.y); }
    for (const key of axes) {
      if (poly.length) poly = clip(poly, v => v.p[key] - bounds.min[key]);
      if (poly.length) poly = clip(poly, v => bounds.max[key] - v.p[key]);
    }
    for (const v of poly) {
      const gap = sign * (v.p[axis] - (sign > 0 ? bounds.max[axis] : bounds.min[axis]));
      if (gap < best.gap) best = { gap, target, point: v.p.clone(), local: v.local.clone() };
    }
  }
  if (best.point) best.world = target.localToWorld(best.point.clone());
  return best;
}

function pedalGap(jax, group) {
  const hinge = group.getObjectByName('brake-pedal-hinge');
  assert.ok(hinge, 'actual pedal hinge exists');
  return hinge.children.filter(x => x.isMesh).map(mesh => faceGap(jax.parts.legR, mesh, 'y', 1)).sort((a, b) => a.gap - b.gap)[0];
}

function place(jax, at, facing, pose) {
  jax.root.position.set(at[0], 0, at[1]); jax.root.rotation.set(0, facing * Math.PI / 180, 0);
  jax.pose({ armL: [0, 5], armR: [0, 0], legL: [0, 0], legR: [0, 0], torso: [0, 0, 0], head: [0, 0, 0], ...pose });
  jax.root.updateMatrixWorld(true);
}

function solve(fn, low, high) {
  const a = fn(low), b = fn(high);
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && a * b <= 0, `contact not bracketed: ${low}:${a}, ${high}:${b}`);
  for (let i = 0; i < 45; i++) { const mid = (low + high) / 2; if (fn(mid) * a > 0) low = mid; else high = mid; }
  return (low + high) / 2;
}

function apply(jax, sample) {
  place(jax, sample.blocking.at, sample.facing, {});
  // Run the actual supported act path. No manual flags, collision allowances,
  // rig mutations, grip moves, registration hooks, or substitute hands.
  playAuthored(jax, [{ on: 0, ...sample.act }], { raw: 0, shotStart: 0 });
  jax.root.updateMatrixWorld(true);
}

function supportSnapshot(jax) {
  return { position: jax.parts.soleL.getWorldPosition(new T.Vector3()).toArray(), low: new T.Box3().setFromObject(jax.parts.soleL).min.y };
}

// Native direct.js thingClips policy, including its arms omission. Thin contact
// objects are additionally measured by faceGap above; this is not a renderer pass.
function nativeThingClips(group, jax) {
  const errors = []; group.updateWorldMatrix(true, true);
  group.traverse(mesh => {
    if (!mesh.visible || !mesh.userData.storyThing) return;
    const bounds = new T.Box3().setFromObject(mesh).expandByScalar(-0.15);
    if (bounds.isEmpty()) return;
    for (const key of ['torso', 'legL', 'legR']) if (new T.Box3().setFromObject(jax.parts[key]).intersectsBox(bounds)) { errors.push(`${key}: ${mesh.userData.storyThing}`); break; }
  });
  return errors;
}

function localMeshBox(mesh, group) {
  group.updateWorldMatrix(true, true); mesh.geometry.computeBoundingBox();
  const matrix = group.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const box = mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
  return { measured: true, center: box.getCenter(new T.Vector3()).toArray(), size: box.getSize(new T.Vector3()).toArray() };
}

function actualCornerBar(group, variant) {
  const expected = CONTACT_LAYOUT[variant].requestedBar;
  const report = describeStoneStage(group), mesh = group.getObjectByName('corner-push-bar');
  assert.ok(mesh?.isMesh, 'real corner-push-bar is required now that the component implements it');
  assert.equal(mesh.uuid, report.pushBar.uuid);
  const measured = report.handSurface;
  const independent = localMeshBox(mesh, group.getObjectByName('level-plinth'));
  assert.equal(measured.measured, true);
  for (let i = 0; i < 3; i++) {
    near(measured.center[i], independent.center[i]); near(measured.size[i], independent.size[i]);
    near(measured.center[i], expected.center[i]); near(measured.size[i], expected.size[i]);
  }
  return { mesh, measured, posts: report.pushBar.posts.map(p => group.getObjectByProperty('uuid', p.uuid)) };
}

const stageFixture = stage.build({ T, leaves: 0 });
const cartFixture = stage.build({ T, leaves: 0, variant: 'delivery' });
const stageBar = actualCornerBar(stageFixture, 'stage');
const cartBar = actualCornerBar(cartFixture, 'delivery');

function withNativeTestGlobals(fn) {
  const keep = new Map(Object.getOwnPropertyNames(globalThis).filter(k => k.startsWith('FK_') || k === 'window').map(k => [k, globalThis[k]]));
  globalThis.window = { FPS: 30 };
  globalThis.FK_DIRECTED = true; // The actual approved story mode; checks stay on.
  assert.notEqual(globalThis.FK_AUTOFIX, false); assert.notEqual(globalThis.FK_READ, false);
  try { return fn(); }
  finally {
    for (const k of Object.getOwnPropertyNames(globalThis)) if ((k.startsWith('FK_') || k === 'window') && !keep.has(k)) delete globalThis[k];
    for (const [k, value] of keep) globalThis[k] = value;
  }
}

function nativeHarness(sequence, cameraDegrees = 0, { placeAt = [0, 0], placeTurn = 0, headTurn = 0 } = {}) {
  const variant = sequence === 'cart' ? 'delivery' : 'stage', cues = CONTACT_CUES[sequence];
  const group = stage.build({ T, variant, leaves: 0 }), jax = makeJax(), scene = new T.Scene();
  group.position.set(placeAt[0], 0, placeAt[1]); group.rotation.y = placeTurn * Math.PI / 180;
  scene.add(group, jax.root, new T.AmbientLight('#ffffff', 1));
  const bar = actualCornerBar(group, variant), options = { sequence, handSurface: bar.measured };
  // Head look is a binding-only override, just as main compiles it. Do not
  // change the sampler's neutral head or any contact/body channel.
  const keys = contactKeys(cues.start, cues.travelEnd, options).map(({ t, ...key }) => ({ on: t, ...key, pose: { ...key.pose, head: [0, headTurn, 0] } }));
  const camera = new T.PerspectiveCamera(34, 9 / 16, 0.1, 2000), state = {};
  const env = { scene, camera, state, story: { kind: 'town' }, words: [], index: sequence === 'cart' ? 3 : 16, dur: cues.travelEnd - cues.start };
  const SPOT = { contact: { x: placeAt[0], y: 0, z: placeAt[1], turn: placeTurn, wi: 0 } };
  function frame(t, { intrude = false } = {}) {
    env.globalT = t; env.raw = t - cues.start;
    const sample = contactPlan(t, options), d = direct(env, [jax]);
    const error = placeBlocked(d, jax, sample.blocking, { S: {}, SPOT, place: 'contact', people: { jax }, face: 'focused-plain', chairs: new Map(), scene, all: { jax: sample.blocking } });
    assert.equal(error, null);
    playAuthored(jax, keys, { raw: env.raw, shotStart: 0 });
    stage.update(group, { ...contactComponentOptions(t, { sequence }), t });
    const angle = (cameraDegrees + placeTurn) * Math.PI / 180;
    const look = new T.Vector3(3.6, 2.5, 1.3).applyAxisAngle(new T.Vector3(0, 1, 0), placeTurn * Math.PI / 180).add(new T.Vector3(placeAt[0], 0, placeAt[1])).toArray();
    // Native object-shot path: allowEmpty/camFree is what director.js uses for
    // subject:'stone stage'/'delivery cart'. No physics or readability switches.
    d.allowEmpty(); d.hold(); d.camFree([look[0] + 22 * Math.sin(angle), 7, look[2] + 22 * Math.cos(angle)], look, 34);
    if (intrude) { jax.root.position.copy(group.localToWorld(new T.Vector3())); jax.root.updateMatrixWorld(true); }
    const before = { root: jax.root.position.toArray(), support: supportSnapshot(jax), grip: jax.grips.R.getWorldPosition(new T.Vector3()).toArray(), head: jax.joints.neck.rotation.toArray() };
    d.done(0); scene.updateMatrixWorld(true);
    const after = { root: jax.root.position.toArray(), support: supportSnapshot(jax), grip: jax.grips.R.getWorldPosition(new T.Vector3()).toArray(), head: jax.joints.neck.rotation.toArray() };
    const hand = faceGap(jax.parts.armR, bar.mesh, 'x', 1, [-1, -0.7]);
    const heel = pedalGap(jax, group);
    const poseMatrices = [jax.root, jax.parts.armR, jax.parts.legR, jax.parts.soleL, bar.mesh].map(o => [...o.matrixWorld.elements]);
    return { sample, before, after, hand: hand.gap, heel: heel.gap, issues: [...state.issues], poseMatrices, jax, bar, group };
  }
  return { cues, frame };
}

test('real corner rails and tagged posts are measured in rest frame and supported continuously from deck to rail', () => {
  for (const variant of ['stage', 'delivery']) {
    const key = `jax-rail-test-${variant}`, group = stage.build({ T, leaves: 0, variant, key });
    const bar = actualCornerBar(group, variant), baseline = describeOwnedStoneStage(key);
    const platform = group.getObjectByName('level-plinth');
    const deck = platform.children.find(x => x.userData.storyThing === 'stone stage top trim');
    const deckBox = new T.Box3().setFromObject(deck), railBox = new T.Box3().setFromObject(bar.mesh);
    near(deckBox.max.y, 0.68); near(railBox.min.y, 2.1);
    assert.equal(bar.posts.length, 2);
    for (const post of bar.posts) {
      assert.ok(post?.isMesh && /corner push post/.test(post.userData.storyThing));
      assert.equal(post.parent, platform);
      const box = new T.Box3().setFromObject(post);
      near(box.min.y, deckBox.max.y); near(box.max.y, railBox.min.y);
      assert.ok(box.min.x >= deckBox.min.x && box.max.x <= deckBox.max.x);
      assert.ok(box.min.z >= deckBox.min.z && box.max.z <= deckBox.max.z);
      assert.ok(box.min.x >= railBox.min.x && box.max.x <= railBox.max.x);
      assert.ok(box.min.z >= railBox.min.z && box.max.z <= railBox.max.z);
      assert.equal(post.userData.carried, undefined); assert.equal(post.visible, true);
    }
    stage.update(group, { key, brake: 1, travel: -0.8 });
    const moved = describeOwnedStoneStage(key);
    assert.deepEqual(moved.errors, []);
    assert.deepEqual(moved.handSurface, baseline.handSurface, 'travel must not be baked into the handSurface center');
    near(moved.pushBar.worldCenter[0], baseline.pushBar.worldCenter[0] - 0.8);
    assert.deepEqual(moved.pushBar.posts.map(p => p.uuid), baseline.pushBar.posts.map(p => p.uuid));
    group.position.set(20, 0, -14); group.rotation.y = 0.4; group.updateMatrixWorld(true);
    const transformed = describeOwnedStoneStage(key).handSurface;
    for (const field of ['center', 'size']) transformed[field].forEach((x, i) => near(x, baseline.handSurface[field][i], 1e-7, 'parent transform cancels from rest measurement'));
    // Real negative control: these meshes must participate in the component's
    // owned-solid checks, not only appear in its diagnostic description.
    const actor = variant === 'stage' ? getStoneStageFounder(group) : getStoneStageMilo(group);
    actor.root.position.set(baseline.handSurface.center[0] + 0.5, 0.68, baseline.handSurface.center[2]);
    actor.root.updateWorldMatrix(true, true);
    const intrusion = describeStoneStage(group).errors;
    assert.ok(intrusion.some(x => x.includes('intersects owned') && x.includes('corner push bar')), 'actual rail is in state.solids');
    assert.ok(intrusion.some(x => x.includes('intersects owned') && x.includes('corner push post')), 'actual posts are in state.solids');
  }
});

test('actual native direct.done still reports a real deck intruder with all checks enabled', () => withNativeTestGlobals(() => {
  const result = nativeHarness('square', 0).frame(25.1, { intrude: true });
  assert.ok(result.issues.some(x => x.includes('CLIP:') && x.includes('deck')), 'native thingClips must detect the actual intruder');
}));

test('native place blocking applies translated square and cart origins exactly once at supported zero rotation', () => withNativeTestGlobals(() => {
  for (const [sequence, variant, placeAt, placeTurn] of [['square', 'stage', [300, 0], 0], ['cart', 'delivery', [15, -8], 0]]) {
    const harness = nativeHarness(sequence, -35, { placeAt, placeTurn }), { cues } = harness;
    const expected = new T.Vector3(CONTACT_LAYOUT[variant].at[0], 0, CONTACT_LAYOUT[variant].at[1]).applyAxisAngle(new T.Vector3(0, 1, 0), placeTurn * Math.PI / 180).add(new T.Vector3(placeAt[0], 0, placeAt[1]));
    for (const t of [cues.handContact, (Math.ceil(cues.push * 30) + 2) / 30, cues.handRelease]) {
      const result = harness.frame(t);
      result.after.root.forEach((x, i) => near(x, expected.toArray()[i], 1e-7, 'place transform is applied once'));
      assert.deepEqual(result.issues, []); near(result.after.support.low, 0);
      assert.ok(result.hand >= -0.0002 && result.hand < 0.006, `transformed real fist gap: ${result.hand}`);
    }
  }
}));

test('nonzero rotations fail closed and the undeclared 20-degree cart still reports its native deck collision', () => withNativeTestGlobals(() => {
  for (const sequence of ['heel', 'square', 'cart']) {
    const options = { sequence, ...(sequence === 'heel' ? {} : { handSurface: sequence === 'cart' ? cartBar.measured : stageBar.measured }) };
    for (const field of ['facing', 'placeTurn']) for (const angle of [-20, 20, 360]) {
      assert.throws(() => contactPlan(23, { ...options, [field]: angle }), /only component facing:0 and placeTurn:0/);
      assert.throws(() => contactKeys(23, 23.2, { ...options, [field]: angle }), /only component facing:0 and placeTurn:0/);
    }
  }
  // Deliberately omit the actual place turn from sampler options to prove that
  // an integration bypass still fails native checks. This is NOT a supported
  // rotation pass, an expected-failure wrapper, or a disabled collision check.
  const harness = nativeHarness('cart', -35, { placeAt: [15, -8], placeTurn: 20 });
  const result = harness.frame(harness.cues.handContact);
  assert.deepEqual(result.issues, ['CLIP: jax passes through the stone stage deck']);
  assert.ok(nativeThingClips(result.group, result.jax).some(x => x.includes('deck')));
}));

test('saved actual Jax is registered, skin kept, normal body scale 1, real grips unchanged', () => {
  const story = JSON.parse(fs.readFileSync(path.join(project, 'fixtures/cast.json'), 'utf8'));
  assert.ok(story.cast.some(c => c.name === 'jax' && c.character === 'drawing-town-jax'));
  const jax = makeJax();
  assert.equal(jax.body, 'normal'); assert.deepEqual(jax.root.scale.toArray(), [1, 1, 1]);
  assert.equal(jax.parts.armR.material[3].color.getHexString(), saved.skin.slice(1));
  assert.equal(jax.grips.R.parent, jax.parts.armR);
  assert.deepEqual(jax.grips.R.position.toArray(), [0, -0.85, 0]);
  assert.equal(jax.parts.legR.geometry.attributes.position.count, 1764, 'recalibrate if native geometry changes');
  assert.deepEqual(jax.allow, []); assert.equal(jax.touching, undefined); assert.equal(jax.riding, undefined);
});

test('calibration uses actual current hinge and tread geometry, not pedal diagnostic center', () => {
  for (const [variant, group] of [['stage', stageFixture], ['delivery', cartFixture]]) {
    const hinge = group.getObjectByName('brake-pedal-hinge');
    const actual = hinge.position.toArray();
    actual.forEach((x, i) => near(x, CONTACT_LAYOUT[variant].pedal[i]));
    const treads = hinge.children.filter(x => x.userData.storyThing === 'stone stage pedal tread');
    assert.equal(treads.length, 3);
    assert.deepEqual(treads.map(x => x.position.z), [0.08, 0.22, 0.36]);
    for (const tread of treads) {
      near(tread.geometry.parameters.width, 0.52); near(tread.geometry.parameters.height, 0.025); near(tread.geometry.parameters.depth, 0.035);
      near(tread.position.y + 0.025 / 2, 0.0755);
    }
    const jax = makeJax();
    const sample = contactPlan(22.5, { sequence: 'heel' });
    sample.blocking.at = [...CONTACT_LAYOUT[variant].at];
    apply(jax, sample); stage.update(group, { brake: sample.thing.brake });
    const gap = pedalGap(jax, group);
    assert.equal(gap.target.userData.storyThing, 'stone stage pedal tread');
    assert.ok(gap.local.z < -0.30 && gap.local.y < -0.85, 'contact is the actual rear shoe/heel surface');
    assert.ok(gap.gap >= -0.0001 && gap.gap < 0.004);
    const center = hinge.children[0].getWorldPosition(new T.Vector3());
    assert.ok(gap.world.distanceTo(center) > 0.1, 'the diagnostic center is not the contact surface');
  }
});

test('101 actual rotating-pedal samples stay within 0.004 studs of the rear heel and keep the other sole planted', () => {
  const jax = makeJax(), group = stageFixture, at = CONTACT_LAYOUT.stage.at;
  let fixed = null, worst = 0;
  for (let i = 0; i <= 100; i++) {
    const brake = i / 100;
    const sample = contactPlan(23, { sequence: 'heel' });
    sample.pose.legR[0] = heelContactAngle(brake); sample.act.pose.legR[0] = heelContactAngle(brake);
    apply(jax, sample); stage.update(group, { brake });
    const contact = pedalGap(jax, group), support = supportSnapshot(jax);
    assert.ok(contact.local.z < -0.30 && contact.local.y < -0.85, `brake ${brake} is heel, not toe`);
    assert.ok(contact.gap >= -0.0002 && contact.gap < 0.004, `brake ${brake}: ${contact.gap}`);
    worst = Math.max(worst, contact.gap);
    near(support.low, 0, 1e-7); if (fixed) assert.deepEqual(support.position, fixed); else fixed = support.position;
    assert.deepEqual(jax.root.position.toArray(), [at[0], 0, at[1]]);
    assert.deepEqual(nativeThingClips(group, jax), []);
    // Discard native authored self allowances for this independent check.
    assert.deepEqual(collisions([{ ...jax, allow: [] }], 0), []);
  }
  assert.ok(worst > 0 && worst < 0.004);
});

test('heel catch lands on measured pedal word, ramps partially, and holds continuously through same-brake insert', () => {
  const jax = makeJax(), group = stageFixture;
  const cues = CONTACT_CUES.square;
  const before = contactPlan(cues.heelContact - 0.15), contact = contactPlan(cues.heelContact), after = contactPlan(cues.tapEnd), hold = contactPlan(24.166);
  apply(jax, before); stage.update(group, { brake: before.thing.brake }); assert.ok(pedalGap(jax, group).gap > 0.02);
  apply(jax, contact); stage.update(group, { brake: contact.thing.brake }); assert.ok(pedalGap(jax, group).gap < 0.004);
  assert.equal(contact.contacts.heel, true); near(contact.thing.brake, 0); near(after.thing.brake, 0.12);
  assert.deepEqual(hold.pose, after.pose); assert.deepEqual(hold.blocking, after.blocking);
  near(hold.thing.travel, 0); near(hold.thing.leafReveal, 1);
});

test('numeric raw poses and sampled keys fit supported native keyPose and body limits', () => {
  const keys = contactKeys(21.294, 23.347);
  near(keys[0].t, 0); near(keys.at(-1).t, 2.053);
  for (const key of keys) {
    assert.deepEqual(keyPose(key).pose, key.pose);
    assert.ok(key.drop >= BODY_LIMITS.drop[0] && key.drop <= BODY_LIMITS.drop[1]);
    assert.ok(Math.hypot(...key.slide) <= BODY_LIMITS.slide);
    assert.equal(key.ease, 'cut');
    assert.deepEqual(Object.keys(key).sort(), ['drop', 'ease', 'pose', 'slide', 't']);
    assert.ok(Object.values(key.pose).flat().every(Number.isFinite));
  }
  assert.throws(() => contactKeys(0, 9), /interval/);
  assert.throws(() => contactKeys(1, 1), /interval/);
  assert.throws(() => contactKeys(1, 2, { fps: 60 }), /30 fps/);
  const cartKeys = contactKeys(7.018, 8.266, { sequence: 'cart', handSurface: cartBar.measured });
  assert.ok(cartKeys.some(k => Math.abs(7.018 + k.t - 7.033333333333333) < 1e-10), 'first rendered frame uses global clock, not shot start + 1/30');
  assert.ok(cartKeys.some(k => Math.abs(7.018 + k.t - CONTACT_CUES.cart.push) < 1e-10), 'exact push cue is included');
  for (let i = 1; i < cartKeys.length; i++) assert.ok(cartKeys[i].t > cartKeys[i - 1].t && cartKeys[i].t - cartKeys[i - 1].t <= 1 / 30 + 1e-9);
});

test('component options use actual supported global-clock ramps and match the measured cue sheet', () => {
  const cueSheet = JSON.parse(fs.readFileSync(path.join(project, 'fixtures/contact-cues.json'), 'utf8'));
  const row = beat => cueSheet.rows.find(x => x.beat === beat);
  near(row(4).start, CONTACT_CUES.cart.start); near(row(4).words.nudged.start, CONTACT_CUES.cart.push);
  near(row(15).words.pedal.start, CONTACT_CUES.square.heelContact); near(row(17).words.pressed.start, CONTACT_CUES.square.press);
  near(row(17).words.pushed.start, CONTACT_CUES.square.push); near(row(18).end, CONTACT_CUES.square.travelEnd);
  for (let i = 0; i <= 60; i++) {
    const t = 21.294 + i / 30, expected = contactPlan(t);
    const actual = sampleStoneStage(contactComponentOptions(21.294), { t });
    near(actual.brake, expected.thing.brake); near(actual.leafReveal, expected.thing.leafReveal); near(actual.distance, 0);
  }
  for (const sequence of ['square', 'cart']) {
    const cues = CONTACT_CUES[sequence], options = contactComponentOptions(sequence === 'square' ? cues.pressBeat : cues.start, { sequence });
    const end = sampleStoneStage(options, { t: cues.travelEnd }, sequence === 'cart' ? 'delivery' : 'stage');
    near(end.brake, 1); near(end.distance, -1.2);
  }
});

test('the restrained arm range retains actual upper-arm/torso surface connection', () => {
  const jax = makeJax(), target = jax.parts.torso;
  const points = target.geometry.attributes.position, indices = target.geometry.index;
  const triangle = new T.Triangle(), nearest = new T.Vector3();
  for (const [forward, out] of [[-12, 6], [0, 0], [6, 0], [12, 0], [18, 0]]) {
    place(jax, CONTACT_LAYOUT.stage.at, -90, { armR: [forward, out] });
    const arm = jax.parts.armR, vertices = arm.geometry.attributes.position;
    const transform = target.matrixWorld.clone().invert().multiply(arm.matrixWorld);
    let smallest = Infinity;
    const candidates = [];
    for (let n = 0; n < vertices.count; n += 3) {
      const a = new T.Vector3().fromBufferAttribute(vertices, n), b = new T.Vector3().fromBufferAttribute(vertices, n + 1), c = new T.Vector3().fromBufferAttribute(vertices, n + 2);
      candidates.push(a, b, c, a.clone().add(b).add(c).multiplyScalar(1 / 3));
    }
    for (const p of candidates) {
      if (p.y < -0.50) continue;
      p.applyMatrix4(transform);
      for (let i = 0; i < (indices?.count ?? points.count); i += 3) {
        const v = k => new T.Vector3().fromBufferAttribute(points, indices ? indices.getX(i + k) : i + k);
        triangle.set(v(0), v(1), v(2)); triangle.closestPointToPoint(p, nearest);
        smallest = Math.min(smallest, p.distanceTo(nearest));
      }
    }
    assert.ok(smallest < 0.012, `upper-arm/torso seam ${smallest} at ${forward},${out}`);
    assert.deepEqual(collisions([{ ...jax, allow: [] }], 0), []);
    assert.equal(jax.grips.R.parent, arm);
  }
});

test('arbitrary seeking is pure, bounded, independent, and does not mutate caller options', () => {
  const options = { sequence: 'heel', at: [0.4, -0.3], facing: 0, placeTurn: 0 };
  const original = clone(options), sequential = new Map();
  for (let i = 0; i < 90; i++) sequential.set(i, contactPlan(21.294 + i / 30, options));
  for (let n = 0; n < 90; n++) { const i = n * 37 % 90; assert.deepEqual(contactPlan(21.294 + i / 30, options), sequential.get(i)); }
  assert.deepEqual(options, original);
  const a = contactPlan(23), b = contactPlan(23); a.pose.legR[0] = -100; a.act.pose.armR[0] = -100;
  assert.notDeepEqual(a, b); assert.deepEqual(contactPlan(23), b);
  assert.throws(() => contactPlan(NaN), /finite/);
  assert.throws(() => contactPlan(0, { sequence: 'invented' }), /sequence/);
  assert.throws(() => contactPlan(0, { travelDistance: 1.2 }), /-1.2/);
  assert.throws(() => heelContactAngle(1.01), /brake/);
});

test('low stage edge and remote delivery handle fail closed rather than manufacturing a hand anchor', () => {
  const jax = makeJax();
  place(jax, CONTACT_LAYOUT.stage.at, -90, {});
  near(jax.grips.R.getWorldPosition(new T.Vector3()).y, 2.15);
  assert.ok(jax.grips.R.getWorldPosition(new T.Vector3()).y - 0.68 > 1.4);
  // Conservative proof for THIS bounded standing plan, for every arm rotation:
  // actual arm surface radius about its native shoulder cannot reach the deck
  // even with +/-18 degrees torso lean. This is not a deep-kneeling proof.
  const arm = jax.parts.armR, vertices = arm.geometry.attributes.position;
  let radius = 0;
  for (let i = 0; i < vertices.count; i++) radius = Math.max(radius, new T.Vector3().fromBufferAttribute(vertices, i).add(arm.position).length());
  const lowestPossible = 2 + 1.5 * Math.cos(18 * Math.PI / 180) - radius;
  assert.ok(lowestPossible > 1.7 && lowestPossible - 0.68 > 1.0, `bounded standing surface lower bound: ${lowestPossible}`);
  const deck = stageFixture.getObjectsByProperty('isMesh', true).find(x => x.userData.storyThing === 'stone stage deck');
  assert.throws(() => contactPlan(25, { sequence: 'square' }), /actual corner push-bar/);
  assert.throws(() => contactPlan(25, { sequence: 'square', handSurface: localMeshBox(deck, stageFixture) }), /recalibrate/);
  const remote = cartFixture.getObjectsByProperty('isMesh', true).find(x => x.userData.storyThing === 'delivery cart push handle');
  assert.ok(remote?.isMesh, 'actual remote handle remains a negative-control target');
  assert.throws(() => contactPlan(8, { sequence: 'cart', handSurface: localMeshBox(remote, cartFixture) }), /recalibrate/);
});

test('real negative controls detect floor/deck intrusion and distinguish toes from the measured heel', () => {
  const jax = makeJax(), sample = contactPlan(23), group = stageFixture;
  apply(jax, sample); stage.update(group, { brake: sample.thing.brake });
  const correct = pedalGap(jax, group); assert.ok(correct.local.z < 0);
  jax.root.position.y -= 0.20; jax.root.updateMatrixWorld(true);
  assert.ok(collisions([{ ...jax, allow: [] }], 0).some(x => x.includes('soleL under the floor')));
  assert.ok(pedalGap(jax, group).gap < -0.1, 'sunk heel is correctly rejected');
  place(jax, [0, 0], 0, {});
  assert.ok(nativeThingClips(group, jax).some(x => x.includes('deck')), 'actual mesh tags catch a real intruder');
  place(jax, sample.blocking.at, sample.facing, {}); jax.root.position.y = 0.5; jax.root.updateMatrixWorld(true);
  assert.ok(supportSnapshot(jax).low > 0.49, 'support-foot metric catches whole-body floating even when native act has set airborne');
});

for (const [sequence, variant, group, bar] of [['square', 'stage', stageFixture, stageBar], ['cart', 'delivery', cartFixture, cartBar]]) {
  test(`${sequence}: sustained real right-fist contact, heel release, planted support, short push, release and 1.2-stud coast`, () => {
    const jax = makeJax(), cues = CONTACT_CUES[sequence], options = { sequence, handSurface: bar.measured };
    const first = contactPlan(cues.start, options); apply(jax, first); const support = supportSnapshot(jax);
    let handFrames = 0, largestHandGap = 0, smallestHeelRelease = Infinity;
    const times = new Set([cues.start, cues.press, cues.pressEnd, cues.heelClear, cues.handContact, cues.push, cues.handRelease, cues.handClear, cues.travelEnd]);
    for (let t = cues.start; t < cues.travelEnd + 0.001; t += 1 / 30) times.add(t);
    for (const t of [...times].sort((a, b) => a - b)) {
      const sample = contactPlan(t, options); apply(jax, sample);
      stage.update(group, { brake: sample.thing.brake, travel: sample.thing.travel, leafReveal: sample.thing.leafReveal });
      assert.deepEqual(supportSnapshot(jax).position, support.position); near(supportSnapshot(jax).low, 0);
      assert.deepEqual(collisions([{ ...jax, allow: [] }], 0), [], `native collision at ${t}`);
      assert.deepEqual(nativeThingClips(group, jax), [], `native prop collision at ${t}`);
      if (sample.contacts.heel) assert.ok(pedalGap(jax, group).gap >= -0.0002 && pedalGap(jax, group).gap < 0.004);
      if (t >= cues.heelClear && t <= cues.handRelease) smallestHeelRelease = Math.min(smallestHeelRelease, pedalGap(jax, group).gap);
      if (sample.contacts.hand) {
        const actual = faceGap(jax.parts.armR, bar.mesh, 'x', 1, [-1, -0.7]);
        assert.ok(actual.gap >= -0.0002 && actual.gap < 0.006, `${t}: real fist gap ${actual.gap}`);
        assert.ok(actual.local.y <= -0.7 && actual.local.y >= -1.001);
        assert.ok(Math.abs(actual.local.x) < 0.36);
        assert.equal(jax.grips.R.parent, jax.parts.armR);
        for (const post of bar.posts) assert.ok(faceGap(jax.parts.armR, post, 'x', 1).gap >= -0.0002, 'actual arm clears the rail posts');
        largestHandGap = Math.max(largestHandGap, actual.gap); handFrames++;
      }
      if (t >= cues.handClear) assert.ok(faceGap(jax.parts.armR, bar.mesh, 'x', 1, [-1, -0.7]).gap > 0.10, 'right fist genuinely released');
      if (Math.abs(sample.thing.travel) > 0.001) near(sample.thing.brake, 1);
    }
    assert.ok(handFrames >= (sequence === 'cart' ? 8 : 12), `sustained contact: ${handFrames} frames`);
    assert.ok(largestHandGap < 0.006); assert.ok(smallestHeelRelease > 0.10);
    const final = contactPlan(cues.travelEnd, options); near(final.thing.travel, -1.2); near(final.pose.legR[0], 26);
    apply(jax, final); const poisedSole = new T.Box3().setFromObject(jax.parts.soleR).min.y;
    assert.ok(poisedSole >= 0 && poisedSole < 0.02, 'working heel remains poised near the floor; support sole stays planted');
    // A displaced real actor breaks the contact measurement (negative control).
    const mid = contactPlan((cues.push + cues.handRelease) / 2, options); apply(jax, mid); stage.update(group, { brake: 1, travel: mid.thing.travel });
    jax.root.position.x += 0.2; jax.root.updateMatrixWorld(true);
    assert.ok(faceGap(jax.parts.armR, bar.mesh, 'x', 1, [-1, -0.7]).gap > 0.15);
  });

  test(`${sequence}: compiled raw keys survive actual native direct.done correction at -35/0/+35 degree object cameras`, () => withNativeTestGlobals(() => {
    for (const angle of [-35, 0, 35]) {
      const harness = nativeHarness(sequence, angle), { cues } = harness;
      const times = [cues.start, ...Array.from({ length: Math.floor(cues.travelEnd * 30) - Math.ceil(cues.start * 30) + 1 }, (_, i) => (Math.ceil(cues.start * 30) + i) / 30), cues.travelEnd];
      for (const t of times) {
        const result = harness.frame(t);
        assert.deepEqual(result.issues, [], `${sequence} native issues at ${t}, angle ${angle}`);
        result.after.root.forEach((x, i) => near(x, result.before.root[i], 1e-7, `root correction ${t}`));
        result.after.support.position.forEach((x, i) => near(x, result.before.support.position[i], 1e-7, `sole correction ${t}`));
        near(result.after.support.low, 0, 1e-7, `planted support after native correction ${t}`);
        if (result.sample.contacts.hand) assert.ok(result.hand >= -0.0002 && result.hand < 0.006, `compiled/native hand gap ${result.hand} at ${t}`);
        if (result.sample.contacts.heel) assert.ok(result.heel >= -0.0002 && result.heel < 0.004, `compiled/native heel gap ${result.heel} at ${t}`);
        assert.deepEqual(collisions([{ ...result.jax, allow: [] }], 0), [], `independent full-body collision ${t}`);
      }
    }
  }));

  test(`${sequence}: actual full-push transforms remain identical across sequential frames and permuted seeks`, () => withNativeTestGlobals(() => {
    const harness = nativeHarness(sequence, 0), { cues } = harness;
    const first = Math.ceil(cues.start * 30), count = Math.floor(cues.travelEnd * 30) - first + 1;
    const snapshots = [];
    for (let i = 0; i < count; i++) { const result = harness.frame((first + i) / 30); snapshots.push({ matrices: result.poseMatrices, hand: result.hand, heel: result.heel, issues: result.issues }); }
    // Reversal is a deterministic permutation for every count, including a
    // count not relatively prime to the earlier pure sampler's stride 37.
    for (let i = count - 1; i >= 0; i--) {
      const result = harness.frame((first + i) / 30);
      assert.deepEqual({ matrices: result.poseMatrices, hand: result.hand, heel: result.heel, issues: result.issues }, snapshots[i], `seek frame ${first + i}`);
    }
  }));

  test(`${sequence}: binding-only 50-degree head look survives native correction at -35/0/+35 degree object cameras`, () => withNativeTestGlobals(() => {
    for (const angle of [-35, 0, 35]) {
      const neutral = nativeHarness(sequence, angle), turned = nativeHarness(sequence, angle, { headTurn: 50 }), { cues } = turned;
      const times = new Set([cues.start, cues.travelEnd, ...Object.values(cues).filter(t => t >= cues.start && t <= cues.travelEnd)]);
      for (let frame = Math.ceil(cues.start * 30); frame <= Math.floor(cues.travelEnd * 30); frame++) times.add(frame / 30);
      for (const t of [...times].sort((a, b) => a - b)) {
        const baseline = neutral.frame(t), result = turned.frame(t);
        assert.deepEqual(result.issues, [], `${sequence} head-look native issues at ${t}, camera ${angle}`);
        assert.deepEqual(result.poseMatrices, baseline.poseMatrices, 'head look leaves root, working limbs, support sole and bar transforms unchanged');
        assert.deepEqual(result.before.head, result.after.head, 'native correction preserves the compiled head look');
        near(result.after.head[1], 50 * Math.PI / 180, 1e-7, 'actual native neck yaw');
        assert.deepEqual(result.sample.pose.head, [0, 0, 0], 'sampler head remains neutral');
        near(result.after.support.low, 0);
        assert.deepEqual(result.after.support, baseline.after.support);
        assert.deepEqual(collisions([{ ...result.jax, allow: [] }], 0), [], `head-look independent collision at ${t}`);
        if (result.sample.contacts.hand) assert.ok(result.hand >= -0.0002 && result.hand < 0.006, `head-look fist gap ${result.hand} at ${t}`);
        if (result.sample.contacts.heel) assert.ok(result.heel >= -0.0002 && result.heel < 0.004, `head-look heel gap ${result.heel} at ${t}`);
      }
    }
  }));
}

test('published v3 contact contract matches sampler cues, geometry, orientation bounds and poised-heel settle', () => {
  const contract = JSON.parse(fs.readFileSync(path.join(project, 'jax-contact-contract.json'), 'utf8'));
  assert.equal(contract.version, JAX_CONTACT_VERSION);
  assert.deepEqual(contract.cues, CONTACT_CUES);
  for (const variant of ['stage', 'delivery']) {
    assert.deepEqual(contract[variant].pedalHinge, CONTACT_LAYOUT[variant].pedal);
    assert.deepEqual(contract[variant].requiredRealPushBar, CONTACT_LAYOUT[variant].requestedBar);
    assert.equal(contract[variant].realPushBarStatus, 'present and independently measured');
  }
  assert.equal(contract.physicalLimits.workingHeelSettleDegrees, 26);
  assert.equal(contract.integration.componentFacingDegrees, 0);
  assert.equal(contract.integration.placeTurnDegrees, 0);
  assert.equal(contract.verification.headLookDegrees, 50);
  assert.equal(contract.verification.skipped, 0);
});

// Explicit calibration mode prints measurements only. It never changes files.
if (process.env.JAX_CONTACT_CALIBRATE === '1') {
  const jax = makeJax(), group = stage.build({ T, leaves: 0 });
  for (const [at, facing] of [[CONTACT_LAYOUT.stage.at, -90]]) {
    const rows = [];
    for (let n = 0; n <= 64; n++) {
      const brake = n / 64; stage.update(group, { brake });
      const scans = [];
      for (let a = 28; a <= 56; a += 2) { place(jax, at, facing, { legR: [a, 0] }); scans.push([a, pedalGap(jax, group).gap]); }
      const pair = scans.slice(1).map((b, i) => [scans[i], b]).find(([a, b]) => Number.isFinite(a[1]) && Number.isFinite(b[1]) && a[1] * b[1] <= 0);
      if (!pair) { rows.push({ brake, scans }); continue; }
      const angle = solve(a => { place(jax, at, facing, { legR: [a, 0] }); return pedalGap(jax, group).gap; }, pair[0][0], pair[1][0]);
      place(jax, at, facing, { legR: [angle, 0] });
      const gap = pedalGap(jax, group);
      rows.push({ brake, angle, point: gap.world.toArray(), local: gap.local.toArray(), pedal: gap.target.userData.storyThing, errors: nativeThingClips(group,jax), sole: new T.Box3().setFromObject(jax.parts.soleR).min.y });
    }
    console.log(JSON.stringify({ at, facing, angles: rows.map(r=>r.angle), examples: rows.filter((r,i)=>i%16===0), nativeErrors: rows.filter(r=>r.errors?.length) }));
  }
}
