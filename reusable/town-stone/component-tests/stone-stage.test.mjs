// Actual Three geometry + actual Classic/check.js; inert texture canvases only.
// No renderer/browser, network, narration, installation, or global engine patches.
// Normal bootstrap: node --preserve-symlinks --test component-tests/stone-stage.test.mjs
// Before bootstrap, FK_RUNTIME may point to template and FK_BASE to installed
// dependencies. The read-only resolver then uses that exact runtime source.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerHooks } from 'node:module';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runtime = path.resolve(process.env.FK_RUNTIME ?? project);
const dependencies = path.resolve(process.env.FK_BASE ?? project);
registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three' || specifier.startsWith('three/')) return next(specifier, { ...context, parentURL: pathToFileURL(path.join(dependencies, 'package.json')).href });
  if (specifier.startsWith('../lib/') && context.parentURL === pathToFileURL(path.join(project, 'custom/stone-stage.js')).href) return next(pathToFileURL(path.join(runtime, specifier.slice(3))).href, context);
  return next(specifier, context);
} });
const T = await import('three');
const { setThree } = await import(pathToFileURL(path.join(runtime, 'lib/blocky/core.js')).href);
const { Classic } = await import(pathToFileURL(path.join(runtime, 'lib/blocky/classic.js')).href);
const { collisions } = await import(pathToFileURL(path.join(runtime, 'lib/blocky/check.js')).href);
const { default: stage, STONE_STAGE, FOUNDER_LOOK, describeStoneStage, describeOwnedStoneStage, getStoneStageFounder, getStoneStageMilo, assertStoneStage, sampleStoneStage, sampleStoneChannel, stoneStageAlias } = await import('../custom/stone-stage.js');
const { default: cart } = await import('../custom/delivery-cart.js');
const { default: stageMiloAlias } = await import('../custom/stage-milo.js');
const { default: founderAlias } = await import('../custom/stage-founder.js');
const { default: signAlias } = await import('../custom/stage-sign.js');
const { default: brakeAlias } = await import('../custom/stage-brake.js');
const { default: pushBarAlias } = await import('../custom/stage-push-bar.js');
const { default: cartMiloAlias } = await import('../custom/cart-milo.js');
const { default: cartBrakeAlias } = await import('../custom/cart-brake.js');
const { default: shoeAlias } = await import('../custom/stage-shoe.js');
const { default: handAlias } = await import('../custom/stage-hand.js');
const { default: stageMiloFaceAlias } = await import('../custom/stage-milo-face.js');
const { default: founderFaceAlias } = await import('../custom/stage-founder-face.js');
const { default: cartMiloFaceAlias } = await import('../custom/cart-milo-face.js');
const { stoneActor, stoneTipMask, MILO_LOOK, MILO_IDENTITY, MILO_SEED } = await import('../custom/shared/stone-actor.js');

setThree(T); // Standard runtime initialization, done ONLY by this isolated test.
const noop = () => {}, gradient = { addColorStop: noop };
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({ createLinearGradient: () => gradient, createRadialGradient: () => gradient, measureText: text => ({ width: String(text).length * 70 }) }, { get: (target, key) => key in target ? target[key] : noop }) }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const clone = value => JSON.parse(JSON.stringify(value));
const near = (a, b, label = '') => assert.ok(Math.abs(a - b) < 1e-8, `${label}: ${a} != ${b}`);
const savedMilo = JSON.parse(fs.readFileSync(path.join(process.env.USERPROFILE, '.config/roblox-shorts/characters/drawing-town-sol.json'), 'utf8'));
const milo = () => Classic({ ...clone(savedMilo), skinKeep: true, name: 'milo', seed: 42 });
const animated = { clock: 'global', brake: { from: 0, to: 1, at: 0.1, duration: 0.25 }, leafReveal: { from: 0, to: 1, at: 0.1, duration: 0.25 }, travel: { distance: 1.2, at: 0.4, duration: 1.2 }, founderStone: { from: 1, to: 0, at: 0.6, duration: 0.65 }, founderBlink: { at: 1.7, duration: 0.16 }, founderTurn: 8 };
const cornerVariants = [
  { component: stage, variant: 'stage', x: 4.655, z: 2.11, postZ: [1.82, 2.10], label: 'stone stage corner push' },
  { component: cart, variant: 'delivery', x: 5.055, z: 1.81, postZ: [1.52, 1.80], label: 'delivery cart corner push' },
];

// Independent BufferGeometry vertex bounds; never trust descriptor values,
// geometry.parameters, cached bounding boxes, or an aggregate prop envelope.
function vertexBounds(mesh, frame) {
  mesh.updateWorldMatrix(true, false); frame?.updateWorldMatrix(true, false);
  const matrix = frame ? frame.matrixWorld.clone().invert().multiply(mesh.matrixWorld) : mesh.matrixWorld;
  const positions = mesh.geometry.getAttribute('position'), bounds = new T.Box3();
  assert.ok(positions?.count > 0, `${mesh.name} has actual vertices`);
  for (let i = 0; i < positions.count; i++) bounds.expandByPoint(new T.Vector3().fromBufferAttribute(positions, i).applyMatrix4(matrix));
  return bounds;
}

function geometryVectorNear(actual, expected, label) {
  assert.equal(actual.length, expected.length, label);
  actual.forEach((value, i) => assert.ok(Number.isFinite(value) && Math.abs(value - expected[i]) < 1e-6, `${label}[${i}]: ${value} != ${expected[i]}`));
}

function assertMeasuredSurface(surface, bounds, label) {
  assert.equal(surface.measured, true, `${label} is measured`);
  geometryVectorNear(surface.center, bounds.getCenter(new T.Vector3()).toArray(), `${label} center`);
  geometryVectorNear(surface.size, bounds.getSize(new T.Vector3()).toArray(), `${label} size`);
}

function transformSnapshot(group) {
  group.updateWorldMatrix(true, true);
  const result = [];
  group.traverse(o => { result.push([o.name, ...o.matrix.elements]); });
  return result;
}

// Same per-mesh AABB/inset policy as direct.js thingClips, deliberately including
// its omission of arms. This is coverage analysis, not an engine-render pass.
function taggedThingClips(group, cast) {
  group.updateWorldMatrix(true, true);
  const out = [];
  group.traverse(g => {
    if (!g.userData.storyThing || !g.visible) return;
    const bt = new T.Box3().setFromObject(g).expandByScalar(-0.15);
    if (bt.isEmpty()) return;
    for (const c of cast) for (const key of ['torso', 'legL', 'legR']) if (new T.Box3().setFromObject(c.parts[key]).intersectsBox(bt)) { out.push(`${c.name}: ${g.userData.storyThing}`); break; }
  });
  return out;
}

test('default is a low wide stationary native founder, with empty rider space and readable sign geometry', () => {
  const group = stage.build({ T }), report = describeStoneStage(group), founder = getStoneStageFounder(group);
  assert.equal(founder.body, 'normal'); assert.equal(founder.name, 'stone-stage-founder'); assert.equal(report.namedCastIntegrated, false);
  assert.equal(founder.parts.armR.material[3].color.getHexString(), FOUNDER_LOOK.skin.slice(1));
  assert.equal(report.signText, 'DO NOT\nMOVE'); assert.deepEqual(report.errors, []);
  assert.equal(group.userData.carried, false); assert.equal(group.userData.storyThing, undefined);
  assert.ok(STONE_STAGE.deckY < 0.75 && STONE_STAGE.width > 9 && STONE_STAGE.depth > 4);
  assert.equal(report.anchors.riderFeet[0] - report.anchors.founderFeet[0], 4.8);
  for (const delta of report.feetToDeck) near(delta, 0);
  const all = []; group.traverse(o => { if (o.userData.stoneText) all.push(o.userData.stoneText); });
  assert.deepEqual(all.sort(), ['BRAKE', 'DO NOT\nMOVE']);
  assert.equal(founder.root.parent.name, 'level-plinth');
  assert.equal(FOUNDER_LOOK.top.color, '#7850a8'); assert.deepEqual(FOUNDER_LOOK.wear[0], ['tophat', '#17191d', '#299e91']);
});

test('90 frames and 90 permuted arbitrary seeks agree, keep planted feet, stay level, and report no self/floor collision', () => {
  const group = stage.build({ T }), expected = new Map();
  for (let i = 0; i < 90; i++) {
    stage.update(group, { ...animated, t: i / 30 });
    const report = describeStoneStage(group);
    assert.deepEqual(report.errors, [], `frame ${i}`);
    report.feetToDeck.forEach(x => near(x, 0));
    const plinth = group.getObjectByName('level-plinth');
    near(plinth.position.y, 0); near(plinth.position.z, 0); near(plinth.rotation.x, 0); near(plinth.rotation.z, 0);
    group.traverse(o => { if (o.name.startsWith('wheel-')) near(o.rotation.z, report.sample.wheelAngle); });
    // Geometry below the brake cannot make director ground-normalization bob.
    near(new T.Box3().setFromObject(group).min.y, 0, `lowest solid ${i}`);
    expected.set(i, { transforms: transformSnapshot(group), sample: report.sample });
  }
  for (let n = 0; n < 90; n++) {
    const i = n * 37 % 90; stage.update(group, { ...animated, t: i / 30 });
    assert.deepEqual(transformSnapshot(group), expected.get(i).transforms);
    assert.deepEqual(describeStoneStage(group).sample, expected.get(i).sample);
  }
});

test('rotated translated and uniformly scaled parent retains deck contact and correct world rider anchor', () => {
  const world = new T.Group(), group = stage.build({ T }); world.add(group);
  world.position.set(17, 2, -14); world.rotation.y = 0.7; world.scale.setScalar(0.9);
  stage.update(group, { ...animated, t: 1.4 });
  const report = describeStoneStage(group); assert.deepEqual(report.errors, []);
  report.feetToDeck.forEach(x => near(x, 0));
  near(new T.Vector3(...report.anchors.founderFeet).distanceTo(new T.Vector3(...report.anchors.riderFeet)), 4.8 * 0.9);
});

test('pedal visibly lowers, brake shoe retracts, leaves clear the pedal corridor, and only wheels spin', () => {
  const group = stage.build({ T }), before = describeStoneStage(group), pedal = group.getObjectByName('brake-pedal-hinge');
  const beforeAngle = pedal.rotation.x;
  const front = pedal.localToWorld(new T.Vector3(0, 0.05, 0.48));
  stage.update(group, { brake: 1, leafReveal: 1 });
  const afterFront = pedal.localToWorld(new T.Vector3(0, 0.05, 0.48));
  assert.ok(beforeAngle < pedal.rotation.x); assert.ok(front.y - afterFront.y > 0.17);
  const brakeShoe = group.getObjectsByProperty('isMesh', true).find(o => o.userData.storyThing === 'stone stage brake shoe');
  near(brakeShoe.position.y, 0.53);
  for (const leaf of group.getObjectByName('dry-ground-leaves').children) {
    near(leaf.position.y, 0.065);
    if (Number(leaf.name.split('-').at(-1)) % 5 === 0) assert.ok(leaf.position.x > 4.7);
  }
  assert.deepEqual(before.errors, []);
  stage.update(group, { brake: 1, travel: -1.2, leafReveal: 1 });
  const report = describeStoneStage(group); near(report.sample.wheelAngle, 1.2 / 0.22);
  assert.deepEqual(report.errors, []); near(group.rotation.x, 0); near(group.rotation.z, 0);
});

test('collision metadata catches a real intruder, preserves empty rider space, and reports a locked moving brake', () => {
  const group = stage.build({ T }), c = milo(), scene = new T.Group(); scene.add(group, c.root);
  c.root.position.set(2.4, STONE_STAGE.deckY, -0.25); scene.updateMatrixWorld(true);
  assert.deepEqual(taggedThingClips(group, [c]), [], 'reserved rider space is not an aggregate founder box');
  c.root.position.set(-2.4, STONE_STAGE.deckY, -0.25); scene.updateMatrixWorld(true);
  assert.ok(taggedThingClips(group, [c]).some(message => message.includes('founder figure')), 'negative control detects real figure overlap');
  c.root.position.set(0, -0.9, 0); scene.updateMatrixWorld(true);
  assert.ok(taggedThingClips(group, [c]).some(message => message.includes('deck')), 'negative control detects deck penetration');
  assert.throws(() => stage.update(group, { travel: 1, brake: 0 }), /brake was still engaged/);
  assert.ok(describeStoneStage(group).errors.some(message => message.includes('brake')));
  assert.equal(c.touching, undefined); assert.equal(c.riding, undefined); assert.deepEqual(c.allow, []);
  const runtimeSource = fs.readFileSync(path.join(runtime, 'lib/blocky/direct.js'), 'utf8');
  assert.ok(runtimeSource.includes("if (o.userData.storyThing) things.push(o)"));
  assert.ok(runtimeSource.includes("['torso', 'legL', 'legR']"));
});

test('explicit ACTUAL Milo retains identity, original textures, working face changes and isolated materials', () => {
  const c = milo(), other = milo(), original = c.parts.head.material, legOriginals = c.parts.legL.material;
  assert.equal(c.parts.armR.material[3].color.getHexString(), savedMilo.skin.slice(1), 'retain Milo saved skin instead of the automatic peach palette');
  const originals = []; c.root.traverse(o => { if (o.isMesh) originals.push([o, o.material]); });
  // Deliberately share a texture/material to test that originals are not edited.
  other.parts.legL.material = legOriginals;
  const effect = stoneActor(c, { T });
  effect.set({ shoes: 1, hands: 0.5 });
  assert.equal(effect.character, c); assert.notEqual(c.parts.head.material, original);
  assert.notEqual(c.parts.legL.material, legOriginals); assert.equal(other.parts.legL.material, legOriginals);
  c.parts.legL.material.forEach((m, i) => { assert.equal(m.map, legOriginals[i].map); assert.deepEqual(m.color.toArray(), legOriginals[i].color.toArray()); });
  c.setFace('worried'); c.blink(true); effect.set({ all: 0.5 }); assert.equal(c.parts.head.material.map, original.map);
  c.blink(false); c.setFace('smile'); effect.set(0); assert.equal(c.parts.head.material.map, original.map);
  assert.deepEqual(collisions([c], 0), []);
  effect.restore(); for (const [mesh, material] of originals) assert.equal(mesh.material, material);
  effect.set(1); effect.dispose(); assert.equal(c.parts.head.material, original);
  assert.throws(() => effect.set(1), /disposed/);
});

test('injected shader keeps maps and alpha, uses progressive local shoe/fist bands, and is compatible with actual Three chunks', () => {
  const c = milo(), effect = stoneActor(c, { T }); effect.set({ shoes: 0.4, hands: 0.7, head: 0.2 });
  for (const [part, tip, whole] of [['legL', 0.4, 0], ['armR', 0.7, 0], ['head', 0, 0.2]]) {
    const mat = Array.isArray(c.parts[part].material) ? c.parts[part].material[0] : c.parts[part].material;
    const shader = { vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader, uniforms: {} };
    mat.onBeforeCompile(shader, {});
    assert.ok(shader.fragmentShader.includes('#include <map_fragment>')); assert.ok(shader.fragmentShader.includes('#include <alphatest_fragment>'));
    assert.ok(shader.fragmentShader.indexOf('float stoneAmount') < shader.fragmentShader.indexOf('roughnessFactor = mix'));
    near(shader.uniforms.uStoneTip.value, tip); near(shader.uniforms.uStoneWhole.value, whole);
    assert.ok(shader.fragmentShader.includes('material.clearcoat = mix')); assert.ok(mat.customProgramCacheKey().includes('stone-normal-v1'));
  }
  near(stoneTipMask(-0.99, 0, -1, -0.7734375), 0);
  assert.ok(stoneTipMask(-0.98, 0.5, -1, -0.7734375) > 0.95);
  near(stoneTipMask(0, 1, -1, -0.7734375), 0, 'trousers unchanged by shoe channel');
  near(stoneTipMask(0, 1, -1, -0.7), 0, 'upper arm unchanged by hand channel');
  effect.dispose();
});

test('complete option states are deterministic across clocks, reject unsafe travel and fail without a real cast rig', () => {
  near(sampleStoneChannel({ from: 0, to: 1, at: 1, duration: 1 }, 1.5), 0.5);
  const a = sampleStoneStage({ clock: 'global', travel: { distance: 1, at: 1, duration: 1 } }, { t: 1.5, shotTe: 70 });
  const b = sampleStoneStage({ clock: 'shot', travel: { distance: 1, at: 1, duration: 1 } }, { shotTe: 1.5, t: 70 });
  near(a.distance, b.distance); near(a.distance, 0.5);
  assert.throws(() => sampleStoneStage({ travel: 2 }), /travel/);
  assert.throws(() => sampleStoneStage({ speed: 'roll' }), /internal travel/);
  assert.throws(() => sampleStoneStage({ from: [0, 0], to: [1, 0] }), /internal travel/);
  assert.throws(() => sampleStoneStage({ hold: true }), /unheld floor/);
  assert.throws(() => sampleStoneStage({ travel: { distance: 1, at: 0, duration: 0 } }), /duration/);
  assert.throws(() => sampleStoneStage({ founderStone: { typo: 1 } }), /channel/);
  assert.throws(() => stoneActor({ name: 'milo' }, { T }), /explicit real Classic/);
  const c = milo(), effect = stoneActor(c, { T }); assert.throws(() => stoneActor(c, { T }), /active/);
  effect.restore(); const replacement = stoneActor(c, { T }); assert.throws(() => effect.set(1), /another/);
  effect.dispose(); replacement.dispose();
});

test('component does not mutate engine registries or randomness and keeps checks enabled', () => {
  const keys = Object.keys(globalThis).filter(key => key.startsWith('FK_'));
  const before = Object.fromEntries(keys.map(key => [key, globalThis[key]]));
  const oldRandom = Math.random;
  // Native Classic/Three may allocate UUIDs using Math.random; component motion
  // must be deterministic despite those allocations and must never replace it.
  const a = stage.build({ T }), b = stage.build({ T });
  stage.update(a, { ...animated, t: 1.1 }); stage.update(b, { ...animated, t: 1.1 });
  assert.deepEqual(transformSnapshot(a), transformSnapshot(b)); assert.equal(Math.random, oldRandom);
  assert.deepEqual(Object.keys(globalThis).filter(key => key.startsWith('FK_')), keys);
  for (const key of keys) assert.equal(globalThis[key], before[key]);
  assert.deepEqual(getStoneStageFounder(a).allow, []);
});

test('owned Milo uses the COMPLETE saved look, pinned native identity/seed, and same rig through climb and cart', () => {
  assert.deepEqual(MILO_LOOK, savedMilo);
  const square = stage.build({ T, milo: true }), delivery = cart.build({ T });
  const a = getStoneStageMilo(square), b = getStoneStageMilo(delivery);
  for (const c of [a, b]) {
    assert.deepEqual(c.look, savedMilo); assert.equal(c.seed, MILO_SEED); assert.equal(c.identity, MILO_IDENTITY);
    assert.equal(c.parts.armR.material[3].color.getHexString(), '925c3e');
    assert.equal(c.body, 'normal'); assert.equal(c.root.scale.x, 1); assert.deepEqual(c.allow, []);
    assert.equal(c.airborne, false); assert.equal(c.touching, undefined); assert.equal(c.riding, undefined);
  }
  assert.equal(a.face, b.face); assert.notEqual(a.root, b.root);
  stage.update(square, { milo: { arrival: 0 } }); assert.equal(getStoneStageMilo(square), a);
  stage.update(square, { milo: { arrival: 1 } }); assert.equal(getStoneStageMilo(square), a);
});

test('full 301-sample approach and split-level climb clear actual solids and keep a sole supported', () => {
  for (const component of [stage, cart]) {
    const group = component.build({ T, milo: { arrival: 0 } }), actor = getStoneStageMilo(group);
    const phases = new Set(), samples = new Map();
    for (let i = 0; i <= 300; i++) {
      const arrival = i / 300;
      assert.doesNotThrow(() => component.update(group, { milo: { arrival } }), `arrival ${arrival}`);
      const report = assertStoneStage(group); phases.add(report.arrival.phase);
      assert.ok(report.miloSupport.some(foot => foot.support !== 'swing' && Math.abs(foot.delta) < 0.025));
      assert.deepEqual(report.errors, []); assert.equal(actor, getStoneStageMilo(group));
      near(new T.Box3().setFromObject(group).min.y, 0, `stable native director floor bounds ${arrival}`);
      if (arrival >= 0.72) assert.deepEqual(collisions([actor, getStoneStageFounder(group)].filter(Boolean), STONE_STAGE.deckY), []);
      samples.set(i, transformSnapshot(group));
    }
    for (const phase of ['approach', 'lead-step', 'transfer', 'deck-settle', 'turn', 'photo']) assert.ok(phases.has(phase));
    for (let n = 0; n <= 300; n++) {
      const i = n * 107 % 301; component.update(group, { milo: { arrival: i / 300 } });
      assert.deepEqual(transformSnapshot(group), samples.get(i), `seek ${i}`);
    }
  }
});

test('Milo genuinely rides under the platform parent with planted soles and restores shoe/hand colours', () => {
  const group = stage.build({ T, milo: true }), actor = getStoneStageMilo(group), root = actor.root;
  for (let i = 0; i <= 90; i++) {
    const progress = i / 90;
    stage.update(group, { brake: 1, travel: progress * 1.2, milo: { arrival: 1, stone: { shoes: 1 - progress, hands: 1 - progress }, wake: progress, blink: i === 40 } });
    const report = assertStoneStage(group); assert.equal(root.parent, group.getObjectByName('level-plinth'));
    report.miloSupport.forEach(foot => near(foot.delta, 0)); near(root.position.x, 2.4); near(root.position.y, 0.68);
    near(report.miloStone.shoes, 1 - progress); near(report.miloStone.hands, 1 - progress);
    near(root.getWorldPosition(new T.Vector3()).x, 2.4 + progress * 1.2);
  }
  assert.equal(root, getStoneStageMilo(group).root);
  assert.equal(actor.parts.armR.material[3].color.getHexString(), '925c3e');
});

test('delivery cart contains real handle and Milo, with no founder, sign or leaf geometry', () => {
  const group = cart.build({ T }), report = describeStoneStage(group);
  assert.equal(report.variant, 'delivery'); assert.equal(getStoneStageFounder(group), null); assert.equal(report.signText, null);
  assert.equal(group.getObjectByName('dry-ground-leaves').children.length, 0);
  let signs = 0, handle = 0; group.traverse(o => { if (o.userData.stoneText) signs++; if (o.userData.storyThing === 'delivery cart push handle') handle++; });
  assert.equal(signs, 0); assert.equal(handle, 1); assert.equal(report.miloStone.all, 1);
  cart.update(group, { brake: 1, travel: 1, milo: { stone: 0, wake: 1, blink: true } }); assert.deepEqual(assertStoneStage(group).errors, []);
});

test('owned safety checks retain native negative controls and reject a real unsupported/penetrating pose', () => {
  const group = stage.build({ T, milo: true }), actor = getStoneStageMilo(group), founder = getStoneStageFounder(group);
  actor.root.position.x = founder.root.position.x;
  assert.ok(collisions([actor, founder], 0.68).length > 0);
  assert.throws(() => assertStoneStage(group), /stone-stage-founder.*in milo/);
  stage.update(group, { milo: true }); actor.root.position.y -= 0.15;
  assert.throws(() => assertStoneStage(group), /under the floor|intersects owned|misses deck/);
  stage.update(group, { milo: true }); actor.root.position.x = 5.4;
  assert.throws(() => assertStoneStage(group), /off the deck edge/);
  assert.throws(() => stage.update(group, { brake: 1, travel: 0.5, milo: { arrival: 0.5 } }), /cannot roll/);
  assert.deepEqual(actor.allow, []); assert.equal(actor.airborne, false); assert.equal(actor.touching, undefined);
});

test('actual-object aliases restore native parents, identity, visibility and world transforms after director placement', () => {
  const scene = new T.Group(), group = stage.build({ T, key: 'alias-square', milo: true }); scene.add(group);
  group.position.set(7, 0, -9); group.rotation.y = 0.4;
  const c = getStoneStageMilo(group), founder = getStoneStageFounder(group);
  const sign = group.getObjectsByProperty('isMesh', true).find(o => o.userData.stoneText === 'DO NOT\nMOVE');
  const aliases = [[stageMiloAlias, c.root], [founderAlias, founder.root], [signAlias, sign], [brakeAlias, group.getObjectByName('brake-pedal-hinge')]];
  for (const [alias, root] of aliases) assert.equal(alias.build({ T, key: 'alias-square' }), root, 'returns the SAME rendered object');
  const frames = new Map();
  const run = i => {
    // Mirror director THINGS visibility reset and its later alias placement.
    for (const [, root] of aliases) root.visible = false;
    const opts = { ...animated, key: 'alias-square', t: i / 30, milo: { arrival: 1, stone: { shoes: 0.6, hands: 0.4 }, blink: i === 30 } };
    stage.update(group, opts);
    const before = transformSnapshot(group);
    for (const [alias, root] of aliases) {
      scene.add(root); root.position.set(40, 8, -30); root.rotation.set(0.5, 1.2, 0.8); root.scale.setScalar(0.3); root.visible = true; root.userData.carried = true;
      alias.update(root, { T, key: 'alias-square', t: i / 30 });
      assert.equal(root.parent, group.getObjectByName('level-plinth'));
      assert.deepEqual(transformSnapshot(group), before, 'no leftover engine transform or geometry duplication');
      assert.equal(root.boundingBox, undefined, 'no custom bounding-box override');
    }
    assert.equal(getStoneStageMilo(group), c); assert.equal(getStoneStageFounder(group), founder);
    assert.equal(c.identity, MILO_IDENTITY); assert.deepEqual(assertStoneStage(group).errors, []);
    return transformSnapshot(group);
  };
  for (let i = 0; i < 60; i++) frames.set(i, run(i));
  for (let n = 0; n < 60; n++) { const i = n * 37 % 60; assert.deepEqual(run(i), frames.get(i)); }
  assert.throws(() => stageMiloAlias.update(c.root, { key: 'missing', t: 0 }), /explicit stage key/);
  assert.throws(() => stageMiloAlias.update(c.root, { key: 'alias-square', t: 100 }), /owning stage first/);
  assert.throws(() => stageMiloAlias.update(c.root, { key: 'alias-square', t: 0, gone: true }), /unheld, present/);
});

test('aliases preserve a split-level climbing Milo and reject mismatched stage/cart ownership', () => {
  const group = stage.build({ T, key: 'alias-climb', milo: { arrival: 0 } }), scene = new T.Group(); scene.add(group);
  const root = stageMiloAlias.build({ key: 'alias-climb', T }), frames = new Map();
  for (let i = 0; i <= 60; i++) {
    stage.update(group, { t: i / 30, key: 'alias-climb', milo: { arrival: i / 60 } });
    const before = transformSnapshot(group);
    scene.add(root); root.position.set(20, 30, -10); root.scale.setScalar(0.2); root.rotation.set(0, 0.8, 0);
    stageMiloAlias.update(root, { key: 'alias-climb', t: i / 30 });
    assert.deepEqual(transformSnapshot(group), before); frames.set(i, before);
    assert.equal(root.parent.name, i / 60 < 0.72 ? 'ground-owned-actors' : 'level-plinth');
  }
  for (let n = 0; n <= 60; n++) {
    const i = n * 17 % 61; stage.update(group, { t: i / 30, milo: { arrival: i / 60 } });
    scene.add(root); root.position.set(-80, 10, 40); stageMiloAlias.update(root, { key: 'alias-climb', t: i / 30 });
    assert.deepEqual(transformSnapshot(group), frames.get(i));
  }
  const delivery = cart.build({ T, key: 'alias-delivery' }); scene.add(delivery);
  const cartRoot = cartMiloAlias.build({ key: 'alias-delivery' }), pedal = cartBrakeAlias.build({ key: 'alias-delivery' });
  assert.equal(cartRoot, getStoneStageMilo(delivery).root);
  cart.update(delivery, { key: 'alias-delivery', t: 1, brake: 1, travel: 0.8 });
  const before = transformSnapshot(delivery);
  for (const [alias, target] of [[cartMiloAlias, cartRoot], [cartBrakeAlias, pedal]]) {
    scene.add(target); target.position.set(80, 40, -90); target.scale.setScalar(2); alias.update(target, { key: 'alias-delivery', t: 1 });
    assert.deepEqual(transformSnapshot(delivery), before);
  }
  assert.throws(() => stageMiloAlias.build({ key: 'alias-delivery' }), /variant mismatch/);
  assert.throws(() => cartMiloAlias.update(cartRoot, { key: 'alias-climb', t: 1 }), /variant mismatch/);
  assert.throws(() => stageMiloAlias.update(root, { key: 'alias-square', t: 1 }), /key\/root mismatch/);
});

test('reach/wake remain connected, transformed supports stay valid, and keyed diagnostics expose real contact surfaces', () => {
  const group = stage.build({ T, key: 'contact-api', milo: true }), world = new T.Group(); world.add(group);
  world.position.set(20, 2, -10); world.rotation.y = 0.7; world.scale.setScalar(0.9);
  for (const arrival of [0, 0.33, 0.46, 0.6, 0.72, 1]) assert.doesNotThrow(() => stage.update(group, { milo: { arrival } }));
  for (let i = 0; i <= 30; i++) assert.doesNotThrow(() => stage.update(group, { brake: i / 30, milo: { arrival: 1, reach: i / 30, wake: 1 } }));
  const report = describeOwnedStoneStage('contact-api');
  const hinge = group.getObjectByName('brake-pedal-hinge');
  const expected = hinge.localToWorld(new T.Vector3(0, 0.05, 0.23));
  near(new T.Vector3(...report.anchors.pedalTop).distanceTo(expected), 0);
  assert.notDeepEqual(report.anchors.pedalTop, report.anchors.pedalCentre);
  report.sample.milo.arrival = 0; report.arrival.supports[0] = 'ground';
  assert.equal(describeOwnedStoneStage('contact-api').sample.milo.arrival, 1);
  assert.equal(describeOwnedStoneStage('contact-api').arrival.supports[0], 'deck');
});

test('shoe/hand aliases are actual native parts restored to the SAME rig with no disconnected limb or grip', () => {
  const group = stage.build({ T, key: 'limb-inserts', milo: true }), scene = new T.Group(); scene.add(group);
  const actor = getStoneStageMilo(group), leg = actor.parts.legL, arm = actor.parts.armL, socket = actor.grips.L;
  const aliases = [[shoeAlias, leg], [handAlias, arm]];
  for (const [alias, mesh] of aliases) assert.equal(alias.build({ key: 'limb-inserts' }), mesh);
  const expected = new Map();
  const run = i => {
    const t = i / 30, arrival = Math.min(1, t / 2.6);
    leg.visible = false; arm.visible = false;
    stage.update(group, { key: 'limb-inserts', t, milo: { arrival, reach: arrival === 1 ? 0.7 : 0, stone: { shoes: 0.7, hands: 0.5 } } });
    assert.equal(leg.visible, true); assert.equal(arm.visible, true);
    const before = transformSnapshot(group), socketWorld = socket.getWorldPosition(new T.Vector3()).clone();
    for (const [alias, mesh] of aliases) {
      scene.add(mesh); mesh.position.set(70, -8, -40); mesh.rotation.set(0.5, 0.9, 0.4); mesh.scale.setScalar(3); mesh.userData.carried = true;
      alias.update(mesh, { key: 'limb-inserts', t });
      assert.deepEqual(transformSnapshot(group), before);
      assert.equal(mesh, mesh === leg ? actor.parts.legL : actor.parts.armL);
      assert.equal(leg.parent, actor.joints.hip.L); assert.equal(arm.parent, actor.joints.sh.L); assert.equal(socket.parent, arm);
      near(socket.getWorldPosition(new T.Vector3()).distanceTo(socketWorld), 0);
      assert.equal(mesh.boundingBox, undefined); assert.equal(mesh.userData.carried, false);
      assert.deepEqual(assertStoneStage(group).errors, []);
    }
    return before;
  };
  for (let i = 0; i < 100; i++) expected.set(i, run(i));
  for (let n = 0; n < 100; n++) { const i = n * 37 % 100; assert.deepEqual(run(i), expected.get(i)); }
});

for (const { component, variant, x, z, postZ, label } of cornerVariants) {
  test(`${variant} push-bar alias preserves actual identity, geometry and canonical transforms through native placement and arbitrary seeks`, () => {
    const key = `push-alias-${variant}`, alias = variant === 'stage' ? pushBarAlias : stoneStageAlias('push-bar', variant);
    const group = component.build({ T, key, milo: true }), reference = component.build({ T, milo: true });
    const scene = new T.Group(), referenceScene = new T.Group(); scene.add(group); referenceScene.add(reference);
    for (const parent of [scene, referenceScene]) { parent.position.set(17, 2, -14); parent.rotation.y = 0.7; parent.scale.setScalar(0.9); }
    for (const root of [group, reference]) { root.position.set(-3, 0.4, 5); root.rotation.y = -0.25; root.scale.setScalar(1.1); }
    const platform = group.getObjectByName('level-plinth'), bar = group.getObjectByName('corner-push-bar');
    const position = bar.position.toArray(), quaternion = bar.quaternion.toArray(), scale = bar.scale.toArray();
    const geometry = bar.geometry, vertices = geometry.getAttribute('position').array, material = bar.material, children = [...bar.children];
    const objects = new Set(); scene.traverse(object => objects.add(object));
    const meshes = new Set(group.getObjectsByProperty('isMesh', true));
    assert.equal(alias.build({ T, key }), bar, 'returns the actual supported bar, without requiring a separate actor');
    assert.equal(alias.build({ T, key }), bar, 'repeated resolution preserves the same mesh');
    const disturb = () => {
      // Native custom build reparents to the scene; placement then changes the
      // local transform and carried flag, and THINGS can hide it next frame.
      scene.add(bar); bar.position.set(50, -8, 40); bar.rotation.order = 'YXZ'; bar.rotation.set(0.5, 0.9, 0.4);
      bar.scale.set(0.3, 2.7, 1.8); bar.visible = false; bar.userData.carried = true;
    };
    const assertRestored = () => {
      assert.equal(bar.parent, platform); assert.deepEqual(bar.position.toArray(), position);
      assert.deepEqual(bar.quaternion.toArray(), quaternion); assert.deepEqual(bar.scale.toArray(), scale);
      assert.equal(bar.visible, true); assert.equal(bar.userData.carried, false);
      assert.equal(bar.geometry, geometry); assert.equal(geometry.getAttribute('position').array, vertices);
      assert.equal(bar.material, material); assert.deepEqual(bar.children, children); assert.equal(bar.boundingBox, undefined);
      assert.equal(group.getObjectByName('corner-push-bar'), bar);
      assert.deepEqual(new Set(group.getObjectsByProperty('isMesh', true)), meshes, 'no solid or actor meshes copied or removed');
      const currentObjects = new Set(); scene.traverse(object => currentObjects.add(object));
      assert.deepEqual(currentObjects, objects, 'no proxy group or detached replacement introduced');
      geometryVectorNear(vertexBounds(bar, platform).getCenter(new T.Vector3()).toArray(), [x, 2.20, z], 'unchanged physical bar position');
      geometryVectorNear(vertexBounds(bar, platform).getSize(new T.Vector3()).toArray(), [0.16, 0.20, 0.70], 'unchanged physical bar size');
      assert.deepEqual(assertStoneStage(group).errors, []);
    };
    const frames = new Map();
    const run = i => {
      const t = i / 30, options = { ...animated, t, milo: { arrival: 1, stone: { shoes: 0.6, hands: 0.4 }, reach: 0.6 } };
      component.update(reference, options);
      const expected = transformSnapshot(reference);
      disturb(); component.update(group, { ...options, key });
      assertRestored(); assert.deepEqual(transformSnapshot(group), expected, 'owner alone restores a previously reparented alias');
      disturb(); assert.equal(alias.build({ key }), bar, 'resolution remains stable while detached');
      alias.update(bar, { T, key, t });
      assertRestored(); assert.deepEqual(transformSnapshot(group), expected, 'alias placement cannot alter the owned pose');
      bar.visible = false; component.update(group, { ...options, key });
      assertRestored(); assert.deepEqual(transformSnapshot(group), expected, 'later owner-only shot and same-time second pass restore visibility');
      const report = describeStoneStage(group), referenceReport = describeStoneStage(reference);
      assert.deepEqual(report.handSurface, referenceReport.handSurface);
      geometryVectorNear(report.pushBar.worldCenter, referenceReport.pushBar.worldCenter, 'unchanged animated world center');
      return expected;
    };
    for (let i = 0; i < 60; i++) frames.set(i, run(i));
    for (let n = 0; n < 60; n++) { const i = n * 37 % 60; assert.deepEqual(run(i), frames.get(i), `push-bar seek ${i}`); }
  });

  test(`${variant} corner rail descriptors identify actual meshes and both posts continuously join deck to bar`, () => {
    const key = `rail-geometry-${variant}`, group = component.build({ T, key, milo: true });
    const platform = group.getObjectByName('level-plinth'), report = describeStoneStage(group);
    const rail = group.getObjectsByProperty('isMesh', true).filter(mesh => mesh.name.startsWith('corner-push-'));
    assert.equal(rail.length, 3, 'one actual bar and exactly two actual posts');
    const bar = group.getObjectByName('corner-push-bar'), barBounds = vertexBounds(bar, platform);
    assert.equal(bar.parent, platform); assert.equal(bar.geometry.type, 'BoxGeometry');
    assert.equal(bar.userData.storyThing, `${label} bar`); assert.equal(bar.boundingBox, undefined);
    geometryVectorNear(barBounds.getCenter(new T.Vector3()).toArray(), [x, 2.20, z], 'bar location');
    geometryVectorNear(barBounds.getSize(new T.Vector3()).toArray(), [0.16, 0.20, 0.70], 'bar dimensions');
    assertMeasuredSurface(report.handSurface, barBounds, 'handSurface');
    assertMeasuredSurface(report.pushBar, barBounds, 'pushBar');
    assert.equal(report.pushBar.name, bar.name); assert.equal(report.pushBar.uuid, bar.uuid);
    assert.equal(report.pushBar.storyThing, bar.userData.storyThing);
    assert.equal(report.pushBar.frame, 'platform-local rest; travel excluded');
    assert.equal(report.pushBar.posts.length, 2);
    const deck = platform.children.find(mesh => mesh.userData.storyThing === 'stone stage top trim');
    const deckBounds = vertexBounds(deck, platform);
    report.pushBar.posts.forEach((surface, i) => {
      const post = group.getObjectByName(`corner-push-post-${i + 1}`), bounds = vertexBounds(post, platform);
      assert.equal(post.parent, platform); assert.equal(post.geometry.type, 'BoxGeometry');
      assert.equal(post.userData.storyThing, `${label} post`); assert.equal(post.boundingBox, undefined);
      assert.equal(surface.name, post.name); assert.equal(surface.uuid, post.uuid); assert.equal(surface.storyThing, post.userData.storyThing);
      geometryVectorNear(bounds.getCenter(new T.Vector3()).toArray(), [x, 1.39, postZ[i]], 'post location');
      geometryVectorNear(bounds.getSize(new T.Vector3()).toArray(), [0.08, 1.42, 0.08], 'post dimensions');
      assertMeasuredSurface(surface, bounds, post.name);
      geometryVectorNear([bounds.min.y, bounds.max.y], [0.68, 2.10], 'post bottom/top');
      geometryVectorNear([bounds.min.y, bounds.max.y], [deckBounds.max.y, barBounds.min.y], 'post joins actual deck top and bar underside');
      for (const axis of ['x', 'z']) {
        assert.ok(bounds.min[axis] >= deckBounds.min[axis] && bounds.max[axis] <= deckBounds.max[axis], `${post.name} foot fully supported on ${axis}`);
        assert.ok(bounds.min[axis] >= barBounds.min[axis] && bounds.max[axis] <= barBounds.max[axis], `${post.name} top fully under bar on ${axis}`);
      }
      assert.equal(post.visible, true); assert.equal(post.castShadow, true); assert.equal(post.receiveShadow, true);
    });
    assert.equal(bar.visible, true); assert.equal(bar.castShadow, true); assert.equal(bar.receiveShadow, true);
    assert.deepEqual(report.errors, []); assert.deepEqual(describeOwnedStoneStage(key), report);
  });

  test(`${variant} rail measurements exclude travel and parent transforms while world anchors follow the real bar`, () => {
    const key = `rail-transforms-${variant}`, group = component.build({ T, key, milo: true });
    const world = new T.Group(); world.add(group);
    world.position.set(17, 2, -14); world.rotation.y = 0.7; world.scale.setScalar(0.9);
    group.position.set(-3, 0.4, 5); group.rotation.y = -0.25; group.scale.setScalar(1.1);
    const platform = group.getObjectByName('level-plinth'), bar = group.getObjectByName('corner-push-bar');
    const meshCount = group.getObjectsByProperty('isMesh', true).length, frames = new Map();
    const distances = [-1.2, -0.37, 0, 0.8, 1.2];
    const run = distance => {
      component.update(group, { key, brake: 1, travel: distance, milo: true });
      const report = describeOwnedStoneStage(key), bounds = vertexBounds(bar, platform);
      assertMeasuredSurface(report.handSurface, bounds, 'transformed handSurface');
      geometryVectorNear(report.handSurface.center, [x, 2.20, z], 'untravelled local center');
      geometryVectorNear(report.handSurface.size, [0.16, 0.20, 0.70], 'unscaled local size');
      const worldCenter = vertexBounds(bar).getCenter(new T.Vector3()).toArray();
      geometryVectorNear(report.pushBar.worldCenter, worldCenter, 'actual world center');
      geometryVectorNear(report.anchors.cornerPushBar, worldCenter, 'actual world anchor');
      geometryVectorNear(worldCenter, group.localToWorld(new T.Vector3(x + distance, 2.20, z)).toArray(), 'travel applied once');
      report.pushBar.posts.forEach((surface, i) => {
        assertMeasuredSurface(surface, vertexBounds(group.getObjectByName(surface.name), platform), surface.name);
        geometryVectorNear(surface.center, [x, 1.39, postZ[i]], 'untravelled post center');
        geometryVectorNear(surface.size, [0.08, 1.42, 0.08], 'unscaled post size');
      });
      near(new T.Box3().setFromObject(group).min.y, group.localToWorld(new T.Vector3()).y, 'unchanged floor support');
      assert.equal(group.getObjectsByProperty('isMesh', true).length, meshCount);
      assert.deepEqual(report.errors, []);
      return { handSurface: report.handSurface, pushBar: report.pushBar, anchor: report.anchors.cornerPushBar };
    };
    for (const distance of distances) frames.set(distance, run(distance));
    for (const i of [4, 1, 3, 0, 2]) assert.deepEqual(run(distances[i]), frames.get(distances[i]), 'arbitrary travel seek');
  });

  test(`${variant} rail diagnostics are isolated snapshots and measure changed mesh vertices rather than declared dimensions`, () => {
    const key = `rail-snapshots-${variant}`, group = component.build({ T, key, milo: true });
    const platform = group.getObjectByName('level-plinth'), snapshot = describeOwnedStoneStage(key), originalReport = structuredClone(snapshot);
    snapshot.handSurface.center[0] += 100; snapshot.handSurface.size[0] = 0;
    snapshot.pushBar.center[1] += 100; snapshot.pushBar.size[1] = 0; snapshot.pushBar.worldCenter[2] -= 100;
    snapshot.pushBar.posts[0].center[2] += 100; snapshot.pushBar.posts[0].size[2] = 0;
    snapshot.pushBar.posts[1].name = 'changed-snapshot'; snapshot.pushBar.posts.pop();
    assert.deepEqual(describeStoneStage(group), originalReport, 'callers cannot edit the owner through diagnostic arrays');
    for (const name of ['corner-push-bar', 'corner-push-post-1', 'corner-push-post-2']) {
      const mesh = group.getObjectByName(name), original = mesh.geometry;
      const changed = original.clone().scale(0.75, 1.25, 0.8).translate(0.025, 0.015, -0.03);
      try {
        mesh.geometry = changed;
        const report = describeOwnedStoneStage(key), bounds = vertexBounds(mesh, platform);
        const surface = name === 'corner-push-bar' ? report.handSurface : report.pushBar.posts.find(post => post.uuid === mesh.uuid);
        assertMeasuredSurface(surface, bounds, `changed ${name}`);
        const before = name === 'corner-push-bar' ? originalReport.handSurface : originalReport.pushBar.posts.find(post => post.uuid === mesh.uuid);
        assert.notDeepEqual(surface.center, before.center); assert.notDeepEqual(surface.size, before.size);
        if (name === 'corner-push-bar') assertMeasuredSurface(report.pushBar, bounds, 'changed pushBar');
      } finally { mesh.geometry = original; changed.dispose(); }
      assert.deepEqual(describeOwnedStoneStage(key), originalReport, 'restoring geometry restores the original measured report');
    }
  });

  test(`${variant} owned solid checks detect each thin rail mesh penetrating the actual arm and clear after separation`, () => {
    const group = component.build({ T, milo: true }), platform = group.getObjectByName('level-plinth');
    const actor = getStoneStageMilo(group), arm = actor.parts.armL, actorBefore = transformSnapshot(actor.root);
    assert.deepEqual(assertStoneStage(group).errors, []);
    for (const name of ['corner-push-bar', 'corner-push-post-1', 'corner-push-post-2']) {
      const mesh = group.getObjectByName(name), originalPosition = mesh.position.clone();
      assert.ok(new T.Box3().setFromObject(mesh).expandByScalar(-0.15).isEmpty(), `${name} is too thin for director's inset AABB check`);
      try {
        // Move one REAL solid, not the character or a proxy, into the untouched
        // native arm. This also proves each post was collected as an owned solid.
        mesh.position.copy(platform.worldToLocal(arm.getWorldPosition(new T.Vector3())));
        const expected = `${actor.name}: armL intersects owned ${mesh.userData.storyThing}`;
        assert.ok(describeStoneStage(group).errors.includes(expected), `${name} negative control detects arm penetration`);
        assert.throws(() => assertStoneStage(group), /milo: armL intersects owned/);
        mesh.position.y += 8;
        assert.deepEqual(assertStoneStage(group).errors, [], `${name} separated control clears`);
      } finally { mesh.position.copy(originalPosition); }
      assert.deepEqual(assertStoneStage(group).errors, [], `${name} restored geometry clears`);
      assert.deepEqual(transformSnapshot(actor.root), actorBefore, 'no actor pose or contact exemption was used');
    }
    assert.deepEqual(actor.allow, []); assert.equal(actor.airborne, false); assert.equal(actor.touching, undefined); assert.equal(actor.riding, undefined);
  });
}

test('push-bar alias retains key, variant, update-order and ownership safeguards without needing Milo', () => {
  const group = stage.build({ T, key: 'push-errors-square' }), delivery = cart.build({ T, key: 'push-errors-cart' });
  const bar = pushBarAlias.build({ key: 'push-errors-square' });
  assert.equal(getStoneStageMilo(group), null); assert.equal(bar, group.getObjectByName('corner-push-bar'));
  assert.throws(() => pushBarAlias.build({ key: 'push-errors-missing' }), /existing explicit stage key/);
  assert.throws(() => pushBarAlias.build({ key: 'push-errors-cart' }), /variant mismatch/);
  assert.throws(() => pushBarAlias.update(delivery.getObjectByName('corner-push-bar'), { key: 'push-errors-square', t: 0 }), /key\/root mismatch/);
  assert.throws(() => pushBarAlias.update(bar, { key: 'push-errors-square', t: 1 }), /owning stage first/);
  for (const invalid of [{ gone: true }, { hold: true }, { from: [0, 0] }, { to: [1, 0] }]) {
    assert.throws(() => pushBarAlias.update(bar, { key: 'push-errors-square', t: 0, ...invalid }), /unheld, present/);
  }
});

for (const { component, alias, rootAlias, getActor, name } of [
  { component: stage, alias: stageMiloFaceAlias, rootAlias: stageMiloAlias, getActor: getStoneStageMilo, name: 'stage-milo-face' },
  { component: stage, alias: founderFaceAlias, rootAlias: founderAlias, getActor: getStoneStageFounder, name: 'stage-founder-face' },
  { component: cart, alias: cartMiloFaceAlias, rootAlias: cartMiloAlias, getActor: getStoneStageMilo, name: 'cart-milo-face' },
]) {
  test(`${name} is the existing native head pivot, faces the normal object camera and restores before pose through arbitrary seeks`, () => {
    const key = `test-${name}`, group = component.build({ T, key, milo: true }), scene = new T.Group(); scene.add(group);
    scene.position.set(7, 2, -8); scene.rotation.y = 0.4; scene.scale.setScalar(0.9);
    const actor = getActor(group), head = actor.parts.head, pivot = head.parent, pivotParent = pivot.parent;
    const nativePosition = head.position.toArray(), nativeQuaternion = head.quaternion.toArray(), nativeScale = head.scale.toArray();
    const pivotPosition = pivot.position.toArray(), pivotQuaternion = pivot.quaternion.toArray(), pivotScale = pivot.scale.toArray();
    const geometry = head.geometry, material = head.material, children = [...head.children];
    const siblings = pivot.children.filter(object => object !== head).map(object => ({ object, parent: object.parent, visible: object.visible }));
    const grips = ['L', 'R'].map(side => ({ grip: actor.grips[side], parent: actor.grips[side].parent }));
    const meshCount = group.getObjectsByProperty('isMesh', true).length;
    assert.equal(alias.build({ T, key }), pivot); assert.equal(rootAlias.build({ T, key }), actor.root);
    assert.ok(pivot.isGroup); assert.ok(head.isMesh); assert.ok(siblings.length > 0, 'native hair/hat children exist');
    assert.equal(pivotParent, actor.parts.torso.parent, 'the focus is the original neck pivot under the body');
    assert.ok(new T.Box3().setFromObject(pivot).getSize(new T.Vector3()).y < new T.Box3().setFromObject(actor.root).getSize(new T.Vector3()).y / 2, 'native focus bounds cover head/hat rather than whole body');
    // Classic's face texture is centered at U=.5 on the real lathed head.
    // Use that UV patch's ACTUAL vertex normal, not the aliased object's +Z.
    const uv = geometry.getAttribute('uv'), normals = geometry.getAttribute('normal');
    let faceVertex = -1;
    for (let i = 0; i < uv.count; i++) if (Math.abs(uv.getX(i) - 0.5) < 1e-7 && Math.hypot(normals.getX(i), normals.getZ(i)) > 0.9 && (faceVertex < 0 || Math.abs(normals.getY(i)) < Math.abs(normals.getY(faceVertex)))) faceVertex = i;
    assert.ok(faceVertex >= 0, 'actual face UV vertices exist');
    const assertFrontCamera = () => {
      // Exactly director.js normal/front object-camera forward calculation.
      const forward = new T.Vector3(0, 0, 1).applyQuaternion(pivot.getWorldQuaternion(new T.Quaternion())).setY(0).normalize();
      const faceNormal = new T.Vector3().fromBufferAttribute(normals, faceVertex).applyQuaternion(head.getWorldQuaternion(new T.Quaternion())).setY(0).normalize();
      // Triangulated LatheGeometry normals differ from ideal radial normals by
      // about one degree; this threshold still rejects the 180-degree defect.
      assert.ok(forward.dot(faceNormal) > 0.999, `normal object camera faces actual face UV patch: dot ${forward.dot(faceNormal)}`);
      const wrongForward = new T.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new T.Quaternion())).setY(0).normalize();
      assert.ok(wrongForward.dot(faceNormal) < -0.999, 'negative control reproduces the backwards head-mesh camera');
      const center = vertexBounds(head).getCenter(new T.Vector3());
      const hit = new T.Raycaster(center.clone().addScaledVector(forward, 5), forward.clone().negate()).intersectObject(head, false)[0];
      assert.ok(hit, 'normal camera ray hits actual head geometry');
      assert.ok(Math.abs(hit.uv.x - 0.5) < 0.01, 'normal camera ray reaches the middle of the face texture despite head pitch');
    };
    const assertNativeHead = () => {
      assert.equal(pivot.parent, pivotParent); assert.deepEqual(pivot.position.toArray(), pivotPosition); assert.deepEqual(pivot.scale.toArray(), pivotScale);
      assert.equal(pivot.visible, true); assert.equal(pivot.userData.carried, false);
      assert.equal(head.parent, pivot); assert.deepEqual(head.position.toArray(), nativePosition);
      assert.deepEqual(head.quaternion.toArray(), nativeQuaternion); assert.deepEqual(head.scale.toArray(), nativeScale);
      assert.equal(head.visible, true); assert.equal(head.userData.carried, false);
    };
    const pose = actor.pose; let poseChecks = 0;
    actor.pose = function (...args) { assertNativeHead(); near(pivot.quaternion.angleTo(new T.Quaternion(...pivotQuaternion)), 0, 'native pivot rotation restored BEFORE pose'); poseChecks++; return pose.apply(this, args); };
    const disturb = object => {
      scene.add(object); object.position.set(50, -8, 40); object.rotation.set(0.5, 0.9, 0.4); object.scale.set(0.3, 2.7, 1.8); object.visible = false; object.userData.carried = true;
    };
    const frames = new Map(), maps = new Set();
    const run = i => {
      const t = i / 30, arrival = Math.min(1, i / 40);
      const options = { key, t, brake: 1, travel: arrival === 1 ? (i - 40) / 19 * 0.6 : 0,
        founderStone: 1 - i / 59, founderTurn: Math.sin(i / 59 * Math.PI) * 8, founderFace: i < 30 ? 'worried' : 'smile', founderBlink: i % 11 === 0,
        milo: { arrival, stone: { shoes: 1 - i / 59, hands: i / 59 }, face: i < 30 ? 'worried' : 'smile', blink: i % 13 === 0, reach: arrival === 1 ? 0.6 : 0, wake: arrival === 1 ? 1 : 0 } };
      head.visible = false; pivot.visible = false;
      component.update(group, options);
      const before = transformSnapshot(group), headWorld = head.matrixWorld.toArray(), faceMap = head.material.map;
      maps.add(faceMap);
      // Existing root aliases must remain compatible with the narrower head alias.
      disturb(actor.root); rootAlias.update(actor.root, { key, t });
      disturb(pivot); assert.equal(alias.build({ key }), pivot, 'stable stored pivot while reparented'); alias.update(pivot, { key, t });
      assertNativeHead(); assert.deepEqual(transformSnapshot(group), before); assert.deepEqual(head.matrixWorld.toArray(), headWorld);
      // The owning update itself must restore the pivot before calling pose,
      // including a frame on which the face alias is no longer listed.
      disturb(pivot); component.update(group, options);
      assertNativeHead(); assert.deepEqual(transformSnapshot(group), before);
      assert.equal(head.geometry, geometry); assert.equal(head.material, material); assert.equal(head.material.map, faceMap);
      assert.deepEqual(head.children, children); assert.equal(head.boundingBox, undefined);
      for (const sibling of siblings) { assert.equal(sibling.object.parent, sibling.parent); assert.equal(sibling.object.visible, sibling.visible); }
      for (const grip of grips) assert.equal(grip.grip.parent, grip.parent);
      assertFrontCamera(); assert.equal(pivot.boundingBox, undefined);
      assert.equal(group.getObjectsByProperty('isMesh', true).length, meshCount);
      assert.deepEqual(assertStoneStage(group).errors, []); assert.deepEqual(actor.allow, []);
      assert.equal(actor.airborne, false); assert.equal(actor.touching, undefined); assert.equal(actor.riding, undefined);
      return { transforms: before, headWorld, faceMap };
    };
    try {
      for (let i = 0; i < 60; i++) frames.set(i, run(i));
      for (let n = 0; n < 60; n++) { const i = n * 37 % 60; assert.deepEqual(run(i), frames.get(i), `head seek ${i}`); }
      assert.ok(maps.size >= 3, 'original face texture still changes with expression and blink');
      assert.equal(poseChecks, 480, 'every owner/root-alias/head-alias update restores the head before native pose');
    } finally { actor.pose = pose; }
  });
}

test('native head-pivot aliases retain actor-presence, key, variant, update-order and ownership safeguards', () => {
  const empty = stage.build({ T, key: 'face-errors-empty' });
  assert.equal(founderFaceAlias.build({ key: 'face-errors-empty' }), getStoneStageFounder(empty).parts.head.parent);
  assert.throws(() => stageMiloFaceAlias.build({ key: 'face-errors-empty' }), /actual milo-face is absent/);
  assert.throws(() => stageMiloFaceAlias.build({ key: 'face-errors-missing' }), /existing explicit stage key/);
  const square = stage.build({ T, key: 'face-errors-square', milo: true }), delivery = cart.build({ T, key: 'face-errors-cart' });
  const head = stageMiloFaceAlias.build({ key: 'face-errors-square' }), cartHead = cartMiloFaceAlias.build({ key: 'face-errors-cart' });
  assert.equal(head, getStoneStageMilo(square).parts.head.parent); assert.equal(cartHead, getStoneStageMilo(delivery).parts.head.parent);
  assert.throws(() => stageMiloFaceAlias.build({ key: 'face-errors-cart' }), /variant mismatch/);
  assert.throws(() => founderFaceAlias.build({ key: 'face-errors-cart' }), /variant mismatch/);
  assert.throws(() => cartMiloFaceAlias.build({ key: 'face-errors-square' }), /variant mismatch/);
  assert.throws(() => stageMiloFaceAlias.update(head, { key: 'face-errors-empty', t: 0 }), /key\/root mismatch/);
  assert.throws(() => stageMiloFaceAlias.update(head, { key: 'face-errors-square', t: 1 }), /owning stage first/);
  for (const invalid of [{ gone: true }, { hold: true }, { from: [0, 0] }, { to: [1, 0] }]) {
    assert.throws(() => stageMiloFaceAlias.update(head, { key: 'face-errors-square', t: 0, ...invalid }), /unheld, present/);
  }
});
