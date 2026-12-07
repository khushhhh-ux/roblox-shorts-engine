/**
 * Three Blinks: one physical, ceilinged bakery and its native Classic baker.
 * has owner FIRST: {thing:'town warning',key:'town-warning',at:[23,7.5],
 *   hold:false,size:1,cues:{warningStart:1,lockStart:3,lockEnd:3.6,
 *   shutterStart:3.8,shutterEnd:4.46,duckStart:4.7,duckEnd:5.4}}
 * Then the actual alias with the SAME key/at/owner/size. who:[]; no talk.
 * Placement footprint x17..29,z3..12; native floor at local Y=0.
 * No assets, narration, renderer, engine, cast registry or scene search.
 */
import { Classic } from '../lib/blocky/classic.js';
import { collisions } from '../lib/blocky/check.js';
import { OBB } from 'three/addons/math/OBB.js';

export const WARNING_LAYOUT = Object.freeze({
  at: Object.freeze([23, 7.5]),
  localBounds: Object.freeze({ x: [-6, 6], y: [-0.22, 8.25], z: [-4.5, 4.5] }),
  townBounds: Object.freeze({ x: [17, 29], y: [0, 8.25], z: [3, 12] }),
  door: Object.freeze([-3.35, 3.15, -1.65]),
  shutter: Object.freeze([2.9, 4.4, -1.61]),
  bakerFeet: Object.freeze([1.6, 0, 1.55]),
  counter: Object.freeze([2.2, 2, 3.72]),
});
export const WARNING_CUES = Object.freeze({ warningStart: 1, lockStart: 3, lockEnd: 3.6, shutterStart: 3.8, shutterEnd: 4.46, duckStart: 4.7, duckEnd: 5.4 });

// Exact saved native look, drawing-town-baker-sam.json. Classic generates the
// existing textured shirt/overalls, trousers, hair, chef hat and bow tie.
export const BAKER_SAM_LOOK = Object.freeze({
  skin: '#f2d2b5', body: 'normal', scale: 1,
  hair: { style: 'buzz', color: '#525257' },
  top: { kind: 'overalls', color: '#ffffff', inner: '#79bbe5', sleeve: 0.35, print: 'none' },
  pants: { kind: 'plain', color: '#21232b', shoes: '#191a1f', sole: '#111216' },
  wear: [['chefhat', '#ffffff'], ['bowtie', '#559fda']],
});
const states = new WeakMap(), keyed = new Map();
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const rad = x => x * Math.PI / 180;
const finite = (x, label) => { if (!Number.isFinite(x)) throw new Error(`warning ${label} must be finite`); return x; };
function validateCues(input = {}) {
  const c = { ...WARNING_CUES, ...input };
  for (const k of Object.keys(WARNING_CUES)) finite(c[k], k);
  for (const [a, b] of [['lockStart', 'lockEnd'], ['shutterStart', 'shutterEnd'], ['duckStart', 'duckEnd']]) if (c[b] <= c[a]) throw new Error(`warning ${b} must follow ${a}`);
  const times = c.pulseTimes ?? [c.warningStart, c.warningStart + 0.62, c.warningStart + 1.24];
  if (!Array.isArray(times) || times.length !== 3 || !times.every(Number.isFinite) || times.some((x, i) => i && x < times[i - 1] + 0.28)) throw new Error('warning pulseTimes must contain exactly three separated absolute pulse starts');
  c.pulseTimes = [...times]; return c;
}
export function sampleWarning(t = 0, input = {}) {
  finite(t, 'time'); const cues = validateCues(input);
  const ramp = (a, b) => ease((t - cues[a]) / (cues[b] - cues[a]));
  // Each pulse is a single bounded dim-and-return of already occupied lights.
  let pulse = 0;
  for (const start of cues.pulseTimes) {
    const q = (t - start) / 0.25;
    if (q > 0 && q < 1) pulse = Math.max(pulse, Math.sin(Math.PI * q) ** 0.35);
  }
  return { t, cues, pulse, lock: ramp('lockStart', 'lockEnd'), shutter: ramp('shutterStart', 'shutterEnd'), duck: ramp('duckStart', 'duckEnd') };
}
function group(T, parent, name, at = [0, 0, 0]) {
  const g = new T.Group(); g.name = name; g.position.set(...at); parent.add(g); return g;
}
function box(T, parent, size, at, color, name, extra = {}) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), new T.MeshStandardMaterial({ color, roughness: 0.82, ...extra }));
  mesh.name = name; mesh.position.set(...at); mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.storyThing = `warning ${name}`; mesh.userData.tex = 'none'; parent.add(mesh); return mesh;
}
function native(g) { return { g, parent: g.parent, position: g.position.clone(), quaternion: g.quaternion.clone(), scale: g.scale.clone(), visible: g.visible }; }
function restore(n) {
  n.parent.add(n.g); n.g.position.copy(n.position); n.g.quaternion.copy(n.quaternion); n.g.scale.copy(n.scale); n.g.visible = n.visible; n.g.userData.carried = false;
}
function label(T, parent, text, width, height, at) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192;
  const p = c.getContext('2d'); p.fillStyle = '#243c44'; p.fillRect(0, 0, c.width, c.height);
  p.strokeStyle = '#c5b891'; p.lineWidth = 10; p.strokeRect(9, 9, c.width - 18, c.height - 18);
  p.font = '700 105px Montserrat, sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = '#f3e8c9'; p.fillText(text, 512, 101);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  m.name = 'bakery-sign-lettering'; m.position.set(...at); m.userData.text = true; parent.add(m); return m;
}

const component = {
  kind: 'thing',
  build({ T, key = 'town-warning', ...options } = {}) {
    if (!T?.Group) throw new Error('town-warning requires T');
    if (typeof key !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(key)) throw new Error('warning key must be a short lowercase identifier');
    if (keyed.has(key)) throw new Error(`duplicate warning owner key: ${key}`);
    const root = new T.Group(); root.name = 'town-warning-owner';
    const town = group(T, root, 'warning-town-complete-bakery');
    const building = group(T, town, 'complete-ceilinged-bakery');
    // A complete enclosed back shop and a roofed outdoor sales threshold. The
    // counter stays camera-side of the closed shop window and the actual door.
    box(T, building, [12, 0.22, 9], [0, -0.11, 0], '#626b70', 'floor');
    box(T, building, [0.26, 7.45, 8.8], [-5.85, 3.725, -0.1], '#a2a7a0', 'left-side-wall');
    box(T, building, [0.26, 7.45, 8.8], [5.85, 3.725, -0.1], '#a2a7a0', 'right-side-wall');
    box(T, building, [11.7, 7.45, 0.25], [0, 3.725, -4.36], '#899694', 'back-wall');
    box(T, building, [12, 0.32, 9], [0, 7.61, 0], '#d1cdbb', 'real-ceiling');
    box(T, building, [12, 0.3, 9], [0, 7.92, 0], '#31434d', 'flat-roof');
    box(T, building, [12, 0.18, 0.18], [0, 8.16, 4.36], '#9ba5a8', 'roof-front-cap');
    for (const x of [-5.7, 5.7]) box(T, building, [0.22, 7.5, 0.22], [x, 3.75, 4.28], '#334951', 'front-awning-post');
    // Solid facade with genuine door/window openings, never a wall behind them.
    box(T, building, [0.54, 7.4, 0.28], [-5.57, 3.7, -1.83], '#a2a7a0', 'facade-left');
    box(T, building, [0.64, 7.4, 0.28], [-0.72, 3.7, -1.83], '#a2a7a0', 'facade-centre');
    box(T, building, [0.48, 7.4, 0.28], [5.49, 3.7, -1.83], '#a2a7a0', 'facade-right');
    box(T, building, [4.34, 1.05, 0.28], [-3.35, 6.875, -1.83], '#a2a7a0', 'door-lintel-wall');
    box(T, building, [5.2, 1.0, 0.28], [2.75, 6.9, -1.83], '#a2a7a0', 'window-lintel-wall');
    box(T, building, [5.2, 2.2, 0.28], [2.75, 1.1, -1.83], '#a2a7a0', 'window-sill-wall');
    label(T, building, 'SAM\u2019S BAKERY', 8.3, 1.14, [0, 6.95, 4.4]);
    const door = group(T, town, 'warning-door-complete-locking-threshold', [-3.35, 0, -1.65]);
    for (const x of [-2.15, 2.15]) box(T, door, [0.17, 6.48, 0.32], [x, 3.24, 0], '#d7d2b9', 'door-jamb');
    box(T, door, [4.48, 0.18, 0.32], [0, 6.4, 0], '#d7d2b9', 'door-header');
    box(T, door, [4.44, 0.08, 0.5], [0, 0.04, 0], '#999a91', 'door-threshold');
    const doorLeaf = group(T, door, 'real-hinged-door', [-2.04, 0, 0]);
    box(T, doorLeaf, [4.06, 6.24, 0.2], [2.03, 3.17, 0], '#365b60', 'solid-door-leaf');
    for (const y of [1.4, 4.7]) box(T, doorLeaf, [3.35, 1.85, 0.055], [2.03, y, 0.13], '#2c4a51', 'recessed-door-panel');
    for (const y of [0.85, 3.15, 5.6]) box(T, door, [0.15, 0.4, 0.22], [-2.17, y, 0.2], '#8a979c', 'working-door-hinge');
    box(T, doorLeaf, [0.13, 0.5, 0.18], [3.68, 2.75, 0.22], '#c1a56a', 'door-pull');
    // Real metal bolt rides two brackets and enters a jamb-mounted keeper.
    box(T, doorLeaf, [1.38, 0.5, 0.08], [3.02, 3.6, 0.19], '#343d44', 'bolt-mounting-plate');
    for (const x of [2.5, 3.22]) box(T, doorLeaf, [0.14, 0.3, 0.2], [x, 3.6, 0.3], '#99a8ae', 'bolt-guide');
    box(T, door, [0.27, 0.46, 0.3], [2.12, 3.6, 0.25], '#aab8ba', 'bolt-keeper');
    const bolt = group(T, doorLeaf, 'actual-sliding-door-bolt', [2.62, 3.6, 0.34]);
    box(T, bolt, [1.48, 0.14, 0.14], [0, 0, 0], '#ccd5d6', 'sliding-metal-bolt');
    box(T, bolt, [0.12, 0.32, 0.16], [-0.36, 0.2, 0], '#c1a56a', 'bolt-handle');

    const shutter = group(T, town, 'warning-shutter-complete-window', [2.9, 0, -1.61]);
    for (const x of [-2.32, 2.32]) box(T, shutter, [0.18, 4.25, 0.28], [x, 4.3, 0], '#d7d2b9', 'window-jamb');
    for (const y of [2.2, 6.4]) box(T, shutter, [4.8, 0.16, 0.3], [0, y, 0], '#d7d2b9', 'window-rail');
    const glass = box(T, shutter, [4.4, 4.0, 0.035], [0, 4.3, -0.075], '#a6c4c5', 'window-glass', { transparent: true, opacity: 0.16, roughness: 0.3 });
    box(T, shutter, [0.08, 4, 0.09], [0, 4.3, -0.04], '#dbc9a2', 'window-mullion');
    const shutters = [-1, 1].map(side => {
      const h = group(T, shutter, `real-shutter-${side < 0 ? 'left' : 'right'}-hinge`, [side * 2.25, 4.3, 0.2]);
      const cx = -side * 1.12;
      box(T, h, [2.22, 4.02, 0.14], [cx, 0, 0], '#425f64', 'shutter-solid-leaf');
      for (let i = 0; i < 13; i++) box(T, h, [2.02, 0.075, 0.07], [cx, -1.78 + i * 0.29, 0.1], '#638187', 'shutter-louvre');
      for (const y of [-1.7, 1.7]) box(T, h, [2.08, 0.12, 0.08], [cx, y, 0.12], '#adb5ac', 'shutter-strap');
      for (const y of [-1.6, 1.6]) box(T, shutter, [0.15, 0.32, 0.22], [side * 2.34, 4.3 + y, 0.2], '#aab8ba', 'shutter-hinge-pin');
      return { h, side };
    });

    const shopkeeper = group(T, town, 'warning-shopkeeper-actual-baker-and-counter');
    const counter = box(T, shopkeeper, [6.2, 3.92, 1.12], [2.2, 1.96, 3.72], '#426064', 'bakery-counter-body');
    box(T, shopkeeper, [6.44, 0.17, 1.3], [2.2, 4.005, 3.72], '#c8baa0', 'counter-worktop');
    for (const x of [0.05, 2.2, 4.35]) box(T, shopkeeper, [1.75, 2.75, 0.06], [x, 1.95, 4.31], '#344e56', 'counter-panel');
    box(T, shopkeeper, [1.1, 0.16, 0.7], [4.1, 4.18, 3.6], '#8b6c4d', 'loaf-tray');
    for (const x of [3.8, 4.15, 4.5]) {
      const loaf = new T.Mesh(new T.CapsuleGeometry(0.15, 0.32, 3, 8), new T.MeshStandardMaterial({ color: '#bd8f52', roughness: 0.97 }));
      loaf.name = 'baked-loaf'; loaf.rotation.x = Math.PI / 2; loaf.position.set(x, 4.38, 3.62); loaf.castShadow = true; shopkeeper.add(loaf);
    }
    // The real counter is an essential story prop: Sam hides behind its solid
    // front. Retain it under the engine's normal prop convention; all meshes
    // remain in the component's physical/OBB checks below.
    for (const mesh of shopkeeper.children) mesh.userData.prop = 'bakery counter';
    const baker = Classic({ ...JSON.parse(JSON.stringify(BAKER_SAM_LOOK)), skinKeep: true, name: 'BakerSam', seed: 67, identity: 'classic', face: 'concerned+sadclosed' });
    baker.identity = 'classic'; baker.root.name = 'native-classic-baker-sam'; shopkeeper.add(baker.root);
    const warm = new T.PointLight('#ffcc87', 40, 14, 2); warm.position.set(1.4, 6.7, 2.2); warm.userData.dramaRig = true; town.add(warm);
    const cool = new T.PointLight('#b4d6ee', 18, 13, 2); cool.position.set(-3.2, 5.8, 3.5); cool.userData.dramaRig = true; town.add(cool);
    box(T, building, [0.9, 0.14, 0.65], [1.4, 7.32, 2.2], '#394850', 'practical-light-fixture');
    const bulb = box(T, building, [0.65, 0.07, 0.45], [1.4, 7.22, 2.2], '#fff0d0', 'warm-practical-diffuser', { emissive: '#ffc278', emissiveIntensity: 0.9 });
    const insideLamp = new T.PointLight('#ffcc87', 21, 12, 2); insideLamp.position.set(0, 5.8, -2.2); insideLamp.userData.dramaRig = true; town.add(insideLamp);
    box(T, building, [8.8, 0.18, 0.8], [0, 2.3, -3.5], '#654d41', 'back-shelf');
    box(T, building, [8.8, 0.18, 0.8], [0, 4.3, -3.5], '#654d41', 'back-upper-shelf');
    for (let i = 0; i < 7; i++) box(T, building, [0.7, 0.75, 0.55], [-3.6 + i * 1.2, 2.76, -3.5], i % 2 ? '#b2aa89' : '#78918c', 'flour-and-stock-canister');
    const solids = []; town.traverse(mesh => { if (mesh.isMesh && mesh.userData.storyThing && mesh.name !== 'floor' && !mesh.material.transparent) solids.push(mesh); });
    const state = { T, root, town, building, door, doorLeaf, bolt, shutter, shutters, glass, shopkeeper, counter, baker, warm, cool, bulb, insideLamp, key, solids,
      natives: [town, door, shutter, shopkeeper, baker.root].map(native), lastOptions: null, sample: null };
    states.set(root, state); keyed.set(key, state);
    try { component.update(root, { ...options, key, t: 0 }); } catch (e) { keyed.delete(key); throw e; }
    return root;
  },
  update(root, options = {}) {
    const s = states.get(root); if (!s) throw new Error('not a town-warning owner');
    if (options.key !== undefined && options.key !== s.key) throw new Error('warning owner key mismatch');
    for (const k of ['from', 'to', 'speed', 'arc']) if (options[k] !== undefined) throw new Error(`warning uses global cues; ${k} would move the complete building`);
    if (options.hold || options.gone) throw new Error('town-warning must remain an unheld physical building');
    const q = sampleWarning(options.t ?? 0, options.cues ?? options);
    root.userData.carried = false;
    for (const n of s.natives) restore(n);
    s.doorLeaf.rotation.set(0, 0, 0); // already shut: the physical bolt locks it.
    s.bolt.position.set(2.62 + 0.86 * q.lock, 3.6, 0.34);
    for (const { h, side } of s.shutters) h.rotation.set(0, -side * Math.PI * 0.5 * (1 - q.shutter), 0);
    // Fixed shoulders and native rigid legs keep all six body parts connected.
    // Sole-supported drop is measured from the posed, actual native sole meshes.
    const a = 73 * q.duck;
    s.baker.pose({ armL: [10 + 20 * q.duck, 5], armR: [12 + 18 * q.duck, 5], legL: [a, 0], legR: [a, 0], torso: [65 * q.duck, 0, 0], head: [-12 * q.duck, 0, 0] });
    s.baker.root.position.set(...WARNING_LAYOUT.bakerFeet); s.baker.root.rotation.set(0, 0, 0); s.baker.root.scale.setScalar(1);
    // Keep each actual supporting sole corner at its original ground point.
    // Hip, torso and shoulders move together; there is no floating hand or scale.
    s.baker.root.position.z -= 2 * Math.sin(rad(a)) + 0.45 * (1 - Math.cos(rad(a)));
    root.updateWorldMatrix(true, true);
    const supportY = Math.min(new s.T.Box3().setFromObject(s.baker.parts.soleL).min.y, new s.T.Box3().setFromObject(s.baker.parts.soleR).min.y);
    const floorY = root.localToWorld(new s.T.Vector3(0, 0, 0)).y;
    s.baker.root.position.y += (floorY - supportY) / root.getWorldScale(new s.T.Vector3()).y;
    s.baker.setFace(q.duck > 0.05 || q.pulse > 0.1 ? 'concerned+sadclosed' : 'neutral');
    s.baker.speak(null); s.baker.blink(false);
    s.warm.intensity = 40 * (1 - 0.94 * q.pulse); s.insideLamp.intensity = 21 * (1 - 0.94 * q.pulse);
    s.bulb.material.emissiveIntensity = 0.9 * (1 - 0.98 * q.pulse); s.cool.intensity = 18;
    s.sample = q; s.lastOptions = { ...options };
    root.updateWorldMatrix(true, true);
    const physical = describeWarning(root); root.userData.warningDiagnostics = physical;
    if (physical.errors.length) throw new Error(`warning physical check: ${physical.errors.join('; ')}`);
  },
};
export default component;

export function getWarningActor(root) { const s = states.get(root); if (!s) throw new Error('not a warning owner'); return s.baker; }
export function describeWarning(root) {
  const s = states.get(root); if (!s) throw new Error('not a warning owner'); root.updateWorldMatrix(true, true);
  const floorY = root.localToWorld(new s.T.Vector3()).y;
  const soles = ['L', 'R'].map(side => new s.T.Box3().setFromObject(s.baker.parts[`sole${side}`]).min.y - floorY);
  const errors = collisions([s.baker], floorY);
  const obb = (m, inset) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return new OBB().fromBox3(m.geometry.boundingBox.clone().expandByScalar(-inset)).applyMatrix4(m.matrixWorld); };
  for (const part of ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) for (const solid of s.solids) {
    const size = new s.T.Box3().setFromObject(solid).getSize(new s.T.Vector3());
    if (Math.min(size.x, size.y, size.z) <= 0.035) continue;
    if (obb(s.baker.parts[part], 0.035).intersectsOBB(obb(solid, 0.012))) errors.push(`BakerSam: ${part} in ${solid.name}`);
  }
  for (const [i, delta] of soles.entries()) if (Math.abs(delta) > 0.025) errors.push(`BakerSam: sole${i ? 'R' : 'L'} misses floor by ${delta}`);
  return { key: s.key, sample: s.sample, layout: WARNING_LAYOUT, floorY, soleErrors: soles,
    headTop: new s.T.Box3().setFromObject(s.baker.root).max.y - floorY,
    counterTop: new s.T.Box3().setFromObject(s.counter).max.y - floorY,
    errors: [...new Set(errors)], aliasObjects: Object.fromEntries(['town', 'door', 'shutter', 'shopkeeper'].map(k => [k, { uuid: s[k].uuid, name: s[k].name }])),
    actor: { name: s.baker.name, native: true, identity: s.baker.identity, emotion: s.baker.emotion, face: s.baker.face, look: BAKER_SAM_LOOK },
  };
}

/** Return the actual existing group. Restore its canonical parent/transforms
 * before the director evaluates the camera; no proxy meshes or focus bounds. */
export function warningAlias(part) {
  if (!['town', 'door', 'shutter', 'shopkeeper'].includes(part)) throw new Error('unknown warning alias');
  const owners = new WeakMap();
  const resolve = options => { const s = keyed.get(options.key); if (!s) throw new Error('warning alias requires an already-built explicit owner key'); return s; };
  return { kind: 'thing',
    build(options) { const s = resolve(options), actual = s[part]; owners.set(actual, s); return actual; },
    update(actual, options) {
      const s = resolve(options); if (owners.get(actual) !== s || actual !== s[part]) throw new Error('warning alias owner/root mismatch');
      if (options.gone || options.hold || options.from !== undefined || options.to !== undefined) throw new Error('animate aliases through their physical warning owner');
      if (!s.lastOptions || (s.lastOptions.t ?? 0) !== (options.t ?? 0)) throw new Error('list warning owner first, then actual alias, every active shot');
      component.update(s.root, s.lastOptions);
    },
  };
}
