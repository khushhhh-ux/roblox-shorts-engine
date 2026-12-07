/**
 * CPU-only revision gate. Run from the project (Node >= 22.15):
 *   node animation-revision/verify-motion.mjs
 * Optional: --write-report writes animation-revision/motion-verification.json.
 *
 * Both versions use their OWN saved source modules, the SAME current native
 * Three/Classic/check code, and the actual production cues. Uncopied shared
 * support modules fall back to the project; no baseline directory is modified.
 * Text canvases are inert. No browser, rendering, downloads, or audio playback.
 * Baseline failures are evidence, never the acceptance limits for the revision.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import * as T from 'three';
import { OBB } from 'three/addons/math/OBB.js';

const revision = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(revision, '..');
const before = path.join(revision, 'before');
const packageURL = pathToFileURL(path.join(project, 'package.json')).href;
const receipt = JSON.parse(fs.readFileSync(path.join(revision, 'baseline.json'), 'utf8'));
const directed = JSON.parse(fs.readFileSync(path.join(project, 'out/directed-cues.json'), 'utf8'));
const hash = value => createHash('sha256').update(value).digest('hex');
const fileHash = file => hash(fs.readFileSync(file));
const isWithin = (file, directory) => file === directory || file.startsWith(directory + path.sep);

registerHooks({
  resolve(specifier, context, next) {
    // Shared dependency junctions must resolve the same Three instance as us.
    if (specifier === 'three' || specifier.startsWith('three/')) return next(specifier, { ...context, parentURL: packageURL });
    if (context.parentURL?.startsWith('file:') && specifier.startsWith('.')) {
      const parent = fileURLToPath(context.parentURL);
      if (isWithin(parent, before)) {
        const candidate = fileURLToPath(new URL(specifier, context.parentURL));
        if (isWithin(candidate, before) && !fs.existsSync(candidate)) {
          return next(pathToFileURL(path.join(project, path.relative(before, candidate))).href, context);
        }
      }
    }
    return next(specifier, context);
  },
});

const noop = () => {}, gradient = { addColorStop: noop };
globalThis.window = globalThis;
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({
  createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  measureText: text => ({ width: String(text).length * 70 }),
}, { get: (object, key) => key in object ? object[key] : noop }) }) };
globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };

// Limits are in native studs / seconds / radians. Sole proxies are actual
// Classic check meshes; creature clearance uses the approved ellipsoid geometry.
const limits = Object.freeze({
  sampleHz: 60, nativeCheckHz: 30, seekMatrixError: 1e-10,
  floorPenetration: 0.00001, supportHeight: 0.008,
  supportSpeed: 0.20, supportDrift: 0.035, minimumStanceSeconds: 0.05,
  minimumSwingLift: 0.04, minimumSwingSamplesPerSide: 2,
  maximumBothGroundFraction: 0.85, maximumUnsupportedFraction: 0.05,
  continuityProbeSeconds: 0.00001, maximumBoundaryTranslation: 0.003,
  maximumBoundaryRotation: 0.003, suspiciousLinearSpeed: 80,
  suspiciousAngularSpeed: 35,
  radioGrip: 0.044, leverGrip: 0.008, creatureGrip: 0.005,
  creatureStanceSpeed: 0.02, creatureContactError: 0.001,
});
const failures = [];
function requireThat(condition, label, detail) { if (!condition) failures.push({ check: label, ...detail }); }
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const horizontal = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const maxBy = (old, value, detail) => !old || value > old.value ? { value, ...detail } : old;
const position = object => object.getWorldPosition(new T.Vector3()).toArray();
const quaternion = object => object.getWorldQuaternion(new T.Quaternion()).toArray();
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((sum, x, i) => sum + x * b[i], 0))));
const worldOBB = mesh => {
  mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
  return new OBB().fromBox3(mesh.geometry.boundingBox.clone().expandByScalar(-0.018)).applyMatrix4(mesh.matrixWorld);
};
const uniqueTimes = values => [...new Set(values.filter(Number.isFinite).filter(t => t >= 0 && t <= directed.duration).map(t => +t.toFixed(9)))].sort((a, b) => a - b);
const cueTimes = Object.values(directed.cues);
const warningCues = directed.warningCues;
if (!Number.isFinite(directed.duration) || !warningCues) throw new Error('Actual out/directed-cues.json duration and warningCues are required.');

// Check immutable evidence before importing either version. The old output may
// be replaced by a new render; its explicitly preserved copy is checked instead.
const preservation = [];
for (const [relative, expected] of Object.entries(receipt.sources)) {
  const file = path.join(before, relative);
  const actual = fs.existsSync(file) ? fileHash(file) : null;
  requireThat(actual === expected, 'baseline source integrity', { file: relative, actual, expected });
}
for (const [relative, expected] of Object.entries(receipt.preserved)) {
  const actualFile = relative === 'out/three-blinks.mp4' ? 'out/three-blinks-before-animation.mp4' : relative;
  const file = path.join(project, actualFile);
  const actual = fs.existsSync(file) ? fileHash(file) : null;
  preservation.push({ file: actualFile, unchanged: actual === expected.sha256, sha256: actual });
  requireThat(actual === expected.sha256, 'approved content preserved', { file: actualFile, actual, expected: expected.sha256 });
}
if (failures.length) throw new Error(`Baseline/approved evidence is invalid:\n${JSON.stringify(failures, null, 2)}`);

const watched = ['custom/schoolyard-hub.js', 'custom/town-warning.js', 'custom/shared/creature-story-motion.js',
  'custom/shared/hub-timeline.js', 'custom/shared/hub-geometry.js', 'custom/shared/portal-light.js',
  'custom/static-bloom.js', 'out/directed-cues.json', 'lib/blocky/classic.js', 'lib/blocky/check.js'];
const sourceHashes = Object.fromEntries(watched.map(file => [file, fileHash(path.join(project, file))]));
const { setThree } = await import('../lib/blocky/core.js');
setThree(T);

function soleState(actor, floorY) {
  return Object.fromEntries(['L', 'R'].map(side => {
    const sole = actor.parts[`sole${side}`];
    sole.geometry.boundingBox ?? sole.geometry.computeBoundingBox();
    const { min, max } = sole.geometry.boundingBox;
    // Track the SAME material corners across time. Re-selecting an AABB center
    // would hide skating and confuse a legitimate heel/toe support transition.
    const corners = [];
    for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) {
      const p = sole.localToWorld(new T.Vector3(x, min.y, z));
      corners.push([p.x, p.y - floorY, p.z]);
    }
    return [side, { clearance: new T.Box3().setFromObject(sole).min.y - floorY, corners }];
  }));
}

function snapshot(nodes, ids) {
  const values = new Float64Array(nodes.length * 34);
  let i = 0;
  for (const node of nodes) {
    values[i++] = ids.get(node.parent) ?? -1; values[i++] = node.visible ? 1 : 0;
    for (const n of node.matrix.elements) values[i++] = n;
    for (const n of node.matrixWorld.elements) values[i++] = n;
  }
  if (!values.every(Number.isFinite)) throw new Error('Nonfinite actual native transform.');
  return values;
}
function snapshotError(a, b) {
  if (a.length !== b.length) return Infinity;
  let delta = 0;
  for (let i = 0; i < a.length; i++) delta = Math.max(delta, Math.abs(a[i] - b[i]));
  return delta;
}

function anatomicalState(actor, creature) {
  const rig = creature?.userData.staticBloom;
  const nodes = [...new Set([actor.root, ...Object.values(actor.parts), actor.joints.body,
    actor.joints.neck, ...Object.values(actor.joints.sh), ...Object.values(actor.joints.hip), ...Object.values(actor.grips),
    ...(rig ? [creature, rig.upper, rig.head, ...Object.values(rig.joints).flatMap(value => Object.values(value).flatMap(x => Array.isArray(x) ? x.flatMap(f => Object.values(f)) : [x]))] : []),
  ].filter(x => x?.isObject3D))];
  return nodes.map(node => ({ name: node.name || `native-${node.id}`, position: position(node), quaternion: quaternion(node) }));
}

function discontinuity(left, right) {
  let translation = { value: 0 }, rotation = { value: 0 };
  for (let i = 0; i < left.length; i++) {
    translation = maxBy(translation, dist(left[i].position, right[i].position), { node: left[i].name });
    rotation = maxBy(rotation, angle(left[i].quaternion, right[i].quaternion), { node: left[i].name });
  }
  return { translation, rotation };
}

function geometryDigest(root) {
  const h = createHash('sha256'), seen = new Set();
  root.traverse(node => {
    if (!node.isMesh) return;
    h.update(JSON.stringify({ name: node.name, parent: node.parent.name, scale: node.scale.toArray(),
      materials: [].concat(node.material).map(m => ({ type: m.type, color: m.color?.toArray(), emissive: m.emissive?.toArray(),
        emissiveIntensity: m.emissiveIntensity, roughness: m.roughness, metalness: m.metalness, vertexColors: m.vertexColors })) }));
    if (seen.has(node.geometry)) return;
    seen.add(node.geometry);
    for (const [name, attribute] of Object.entries(node.geometry.attributes).sort()) {
      h.update(name); h.update(Buffer.from(attribute.array.buffer, attribute.array.byteOffset, attribute.array.byteLength));
    }
    if (node.geometry.index) h.update(Buffer.from(node.geometry.index.array.buffer));
  });
  return h.digest('hex');
}

function stanceStats(frames, who) {
  let worstSpeed = { value: 0 }, worstDrift = { value: 0 }, streaks = 0;
  const live = new Map();
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i], dt = b.t - a.t;
    for (const side of ['L', 'R']) for (let corner = 0; corner < 4; corner++) {
      const id = `${side}-${corner}`, p = a.feet[side].corners[corner], q = b.feet[side].corners[corner];
      if (Math.abs(p[1]) > limits.supportHeight || Math.abs(q[1]) > limits.supportHeight) { live.delete(id); continue; }
      let streak = live.get(id);
      if (!streak) { streak = { start: a.t, anchor: p, speed: 0, drift: 0 }; live.set(id, streak); }
      streak.speed = Math.max(streak.speed, horizontal(p, q) / dt);
      streak.drift = Math.max(streak.drift, horizontal(streak.anchor, q));
      if (b.t - streak.start + 1e-9 < limits.minimumStanceSeconds) continue;
      streaks++;
      worstSpeed = maxBy(worstSpeed, streak.speed, { who, side, corner, t: b.t, since: streak.start });
      worstDrift = maxBy(worstDrift, streak.drift, { who, side, corner, t: b.t, since: streak.start });
    }
  }
  return { qualifiedSupportSamples: streaks, worstSpeed, worstDrift };
}

function gaitStats(frames, intervals, selector = x => x) {
  return intervals.map(([name, start, end]) => {
    const chosen = frames.filter(x => x.t >= start && x.t <= end).map(selector);
    const moving = chosen.filter((x, i) => i && horizontal(x.root, chosen[i - 1].root) / (x.t - chosen[i - 1].t) > 0.15);
    const maxLift = Object.fromEntries(['L', 'R'].map(side => [side, Math.max(0, ...moving.map(x => x.feet[side].clearance))]));
    const swingSamples = Object.fromEntries(['L', 'R'].map(side => [side, moving.filter(x => x.feet[side].clearance > limits.minimumSwingLift).length]));
    const bothGround = moving.filter(x => ['L', 'R'].every(side => x.feet[side].clearance < limits.supportHeight)).length;
    const unsupported = moving.filter(x => ['L', 'R'].every(side => x.feet[side].clearance > 0.025)).length;
    return { name, start, end, movingSamples: moving.length, rootTravel: chosen.slice(1).reduce((sum, x, i) => sum + horizontal(x.root, chosen[i].root), 0),
      maxLift, swingSamples, bothGroundFraction: moving.length ? bothGround / moving.length : 1,
      unsupportedFraction: moving.length ? unsupported / moving.length : 1 };
  });
}

async function inspectVersion(label, base) {
  const hubAPI = await import(pathToFileURL(path.join(base, 'custom/schoolyard-hub.js')).href);
  const warningAPI = await import(pathToFileURL(path.join(base, 'custom/town-warning.js')).href);
  const hub = hubAPI.default, warning = warningAPI.default;
  const cues = { ...hubAPI.HUB_CUES, ...directed.cues };
  const key = `motion-${label}`, warningKey = `motion-${label}-bakery`;
  const scene = new T.Scene(), group = hub.build({ T, key, cues }); scene.add(group);
  const actor = hubAPI.getHubJax(group), creature = group.getObjectByName('hub-approved-static-bloom');
  if (!creature?.userData.staticBloom) throw new Error(`${label}: approved creature anatomy missing`);
  const bakerGroup = warning.build({ T, key: warningKey, cues: warningCues }); scene.add(bakerGroup);
  bakerGroup.position.set(23, 0.52, 7.5);
  const baker = warningAPI.getWarningActor(bakerGroup);
  const nativeNodes = []; group.traverse(node => nativeNodes.push(node)); bakerGroup.traverse(node => nativeNodes.push(node));
  const ids = new Map(nativeNodes.map((node, i) => [node, i]));
  const creatureNodes = []; creature.traverse(node => { if (node !== creature) creatureNodes.push({ node, parent: node.parent, position: node.position.clone(), scale: node.scale.clone() }); });
  const creatureGeometry = geometryDigest(creature);
  const frames = [], bakerFrames = [], expectedSeeks = [], physicalIssues = new Map();
  let minimumFloor = Infinity, maximumSupportHeight = 0, maxRadio = 0, maxLever = 0, maxCreatureGrip = 0;
  let maxCreaturePlantError = 0, maxCreaturePlantSpeed = 0, nativeFrames = 0, wallHits = 0, anatomyErrors = 0;
  let lastCreature = null;
  const morphologyIssues = new Set();
  const allTimes = uniqueTimes([
    ...Array.from({ length: Math.ceil(directed.duration * limits.sampleHz) + 1 }, (_, i) => Math.min(directed.duration, i / limits.sampleHz)),
    ...cueTimes, ...Object.values(warningCues), ...directed.shots.map(x => x.start),
    ...Array.from({ length: 97 }, (_, i) => ((i * 0.6180339887498949 + 0.1732050807) % 1) * directed.duration),
  ]);
  function update(t) {
    hub.update(group, { T, key, cues, t });
    warning.update(bakerGroup, { T, key: warningKey, cues: warningCues, t });
    group.updateWorldMatrix(true, true); bakerGroup.updateWorldMatrix(true, true);
  }
  function pose(t) { update(t); return anatomicalState(actor, creature).concat(anatomicalState(baker)); }
  let previousAnatomy = null;
  const suspicious = [];
  for (let index = 0; index < allTimes.length; index++) {
    const t = allTimes[index];
    update(t);
    const sample = hubAPI.sampleHub(t, cues), floorY = group.localToWorld(new T.Vector3()).y;
    const feet = soleState(actor, floorY), bFeet = soleState(baker, bakerGroup.localToWorld(new T.Vector3()).y);
    const d = creature.userData.creatureStoryDiagnostics ?? creature.userData.creatureStoryMotion;
    frames.push({ t, root: position(actor.root), feet, creature: { t, root: position(creature), feet: Object.fromEntries(['L', 'R'].map(side => [side, { clearance: d.feet[side].groundClearance }])) } });
    bakerFrames.push({ t, root: position(baker.root), feet: bFeet });
    minimumFloor = Math.min(minimumFloor, ...Object.values(feet).map(f => f.clearance), ...Object.values(bFeet).map(f => f.clearance), ...Object.values(d.feet).map(f => f.groundClearance));
    maximumSupportHeight = Math.max(maximumSupportHeight, Math.min(feet.L.clearance, feet.R.clearance));
    for (const native of [actor, baker]) {
      if (native.airborne || !native.standing || native.allow.length || native.touching) anatomyErrors++;
      for (const side of ['L', 'R']) if (native.grips[side].parent !== native.parts[`arm${side}`] || native.joints.sh[side].parent !== native.joints.body || native.joints.hip[side].parent !== native.root) anatomyErrors++;
    }
    for (const record of creatureNodes) if (record.node.parent !== record.parent || record.node.position.distanceTo(record.position) > 1e-10 || record.node.scale.distanceTo(record.scale) > 1e-10) morphologyIssues.add(record.node.name);
    for (const side of ['L', 'R']) {
      const foot = d.feet[side];
      if (!foot.reachable) anatomyErrors++;
      if (foot.planted) {
        maxCreaturePlantError = Math.max(maxCreaturePlantError, foot.contactError);
        if (lastCreature?.d.feet[side].planted) maxCreaturePlantSpeed = Math.max(maxCreaturePlantSpeed, dist(foot.actualContact, lastCreature.d.feet[side].actualContact) / (t - lastCreature.t));
      }
    }
    for (const grip of Object.values(d.grips)) if (grip.contact) {
      maxCreatureGrip = Math.max(maxCreatureGrip, grip.error);
      if (!grip.reachable || grip.closed < 0.999) anatomyErrors++;
    }
    lastCreature = { t, d };
    // Native collision checks at every delivery frame AND all inserted cues.
    if (Math.abs(t * 30 - Math.round(t * 30)) < 1e-7 || index && allTimes[index] - allTimes[index - 1] < 1 / 60 - 1e-6 || index === allTimes.length - 1) {
      const report = hubAPI.describeHub(group), bReport = warningAPI.describeWarning(bakerGroup); nativeFrames++;
      for (const error of [...report.errors, ...bReport.errors]) if (!physicalIssues.has(error)) physicalIssues.set(error, t);
      if (t < cues.jaxBackStart) maxRadio = Math.max(maxRadio, report.contact.radioError);
      if (t >= cues.graspEnd && t <= cues.sealEnd) maxLever = Math.max(maxLever, report.contact.leverError);
      if (t >= cues.emergeStart && t <= cues.retreatEnd) {
        const boxes = ['school closing panel left', 'school closing panel right', 'school aperture top panel'].map(name => group.getObjectByName(name)).filter(x => x?.visible).map(worldOBB);
        creature.traverse(mesh => { if (mesh.isMesh && !mesh.isInstancedMesh && boxes.some(box => worldOBB(mesh).intersectsOBB(box))) wallHits++; });
      }
    }
    const anatomy = anatomicalState(actor, creature).concat(anatomicalState(baker));
    if (previousAnatomy) {
      const change = discontinuity(previousAnatomy.state, anatomy), dt = t - previousAnatomy.t;
      if (change.translation.value / dt > limits.suspiciousLinearSpeed || change.rotation.value / dt > limits.suspiciousAngularSpeed) suspicious.push([previousAnatomy.t, t]);
    }
    previousAnatomy = { t, state: anatomy };
    if (index % 12 === 0 || cueTimes.includes(t) || Object.values(warningCues).includes(t) || Math.abs(t * 60 - Math.round(t * 60)) > 1e-6) expectedSeeks.push({ t, values: snapshot(nativeNodes, ids) });
  }

  // Sample both sides of every cue, and bisect unexpectedly fast intervals.
  // A smooth fast motion shrinks as dt shrinks; a step retains its jump.
  const boundaries = uniqueTimes([...cueTimes, ...Object.values(warningCues), ...directed.shots.map(x => x.start)]);
  const continuity = [];
  for (const t of boundaries) {
    const e = limits.continuityProbeSeconds;
    const change = discontinuity(pose(Math.max(0, t - e)), pose(Math.min(directed.duration, t + e)));
    if (change.translation.value > limits.maximumBoundaryTranslation || change.rotation.value > limits.maximumBoundaryRotation) continuity.push({ t, ...change, interval: [t - e, t + e] });
  }
  for (const interval of suspicious) {
    let [lo, hi] = interval, a = pose(lo), b = pose(hi);
    while (hi - lo > 2 * limits.continuityProbeSeconds) {
      const mid = (lo + hi) / 2, m = pose(mid);
      const l = discontinuity(a, m), r = discontinuity(m, b);
      const severity = x => Math.max(x.translation.value / limits.maximumBoundaryTranslation, x.rotation.value / limits.maximumBoundaryRotation);
      if (severity(l) >= severity(r)) { hi = mid; b = m; } else { lo = mid; a = m; }
    }
    const change = discontinuity(a, b);
    if (change.translation.value > limits.maximumBoundaryTranslation || change.rotation.value > limits.maximumBoundaryRotation) {
      const t = (lo + hi) / 2;
      if (!continuity.some(x => Math.abs(x.t - t) < 0.0001)) continuity.push({ t, ...change, interval: [lo, hi] });
    }
  }
  continuity.sort((a, b) => a.t - b.t);

  // This shuffle visits EVERY saved time exactly once (Fisher-Yates, seeded),
  // unlike a modulo stride which can silently repeat only part of the set.
  const order = expectedSeeks.map((_, i) => i); let seed = 0x73a419ef;
  for (let i = order.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  let maxSeekError = 0;
  for (const i of order) { const item = expectedSeeks[i]; update(item.t); maxSeekError = Math.max(maxSeekError, snapshotError(snapshot(nativeNodes, ids), item.values)); }

  let aliasRestorations = 0, aliasError = 0;
  const aliases = ['jax', 'jax-face', 'radio-action', 'radio-knob', 'lever-action', 'lever', 'lamp-a', 'lamp-b', 'creature', 'creature-head'].map(part => {
    const api = hubAPI.hubAlias(part); return { part, api, root: api.build({ T, key }) };
  });
  for (const t of [0, cues.jaxBackStart + 0.2, cues.lampAHit, cues.lampBHit, cues.jaxRunStart + 0.2, cues.pullStart + 0.2]) {
    update(t); const expected = snapshot(nativeNodes, ids);
    for (const alias of aliases) {
      scene.add(alias.root); alias.root.position.set(31, 8, -20); alias.root.rotation.set(0.4, 0.6, 0.8); alias.root.scale.setScalar(0.61); alias.root.visible = true; alias.root.userData.carried = true;
      alias.api.update(alias.root, { T, key, t });
      aliasError = Math.max(aliasError, snapshotError(snapshot(nativeNodes, ids), expected)); aliasRestorations++;
    }
  }

  // Live negative controls: a floor fault, dislocated grip, and owned solid
  // must all be observable by the SAME describeHub/native checks used above.
  update(0); actor.root.position.y -= 0.2; group.updateWorldMatrix(true, true);
  const floorControl = hubAPI.describeHub(group).errors.some(x => x.includes('under the floor'));
  update(cues.pullEnd); actor.grips.R.position.x += 0.2; group.updateWorldMatrix(true, true);
  const gripControl = hubAPI.describeHub(group).errors.some(x => /misses actual lever/.test(x));
  actor.grips.R.position.x -= 0.2;
  update(cues.pullEnd); const cabinet = group.getObjectByName('cutoff steel cabinet'), saved = cabinet.position.clone();
  cabinet.position.set(6, 2, 5.6); group.updateWorldMatrix(true, true);
  const solidControl = hubAPI.describeHub(group).errors.some(x => x.includes('cutoff steel cabinet')); cabinet.position.copy(saved);
  update(40); const frozen = snapshot(nativeNodes.filter(x => !isWithinObject(x, bakerGroup)), ids);
  update(directed.duration); const freezeError = snapshotError(frozen, snapshot(nativeNodes.filter(x => !isWithinObject(x, bakerGroup)), ids));
  return { label, sampledTimes: allTimes.length, nativeFrames, arbitrarySeeks: expectedSeeks.length, maxSeekError, aliasRestorations, aliasError,
    physicalIssues: [...physicalIssues].map(([error, t]) => ({ error, t })), wallHits, anatomyErrors, morphologyIssues: [...morphologyIssues],
    creatureGeometry, creatureGeometryAfter: geometryDigest(creature), minimumFloor, maximumSupportHeight,
    maxRadio, maxLever, maxCreatureGrip, maxCreaturePlantError, maxCreaturePlantSpeed,
    jaxStance: stanceStats(frames, 'Jax'), bakerStance: stanceStats(bakerFrames, 'BakerSam'),
    jaxGaits: gaitStats(frames, [['back', cues.jaxBackStart, cues.jaxBackEnd], ['trace', cues.traceStart, cues.traceEnd], ['run', cues.jaxRunStart, cues.jaxRunEnd]]),
    creatureGaits: gaitStats(frames, [['emerge', cues.emergeStart, cues.emergeEnd], ['retreat', cues.retreatStart, cues.retreatEnd]], x => x.creature),
    continuity, suspiciousIntervalsRefined: suspicious.length, negativeControls: { floorControl, gripControl, solidControl }, freezeError };
}

function isWithinObject(node, root) { for (let parent = node; parent; parent = parent.parent) if (parent === root) return true; return false; }

function assess(result) {
  const issues = [];
  const check = (condition, check, detail = {}) => { if (!condition) issues.push({ check, ...detail }); };
  check(result.physicalIssues.length === 0, 'native collision checks', { issues: result.physicalIssues });
  check(result.wallHits === 0, 'creature stays inside real wall opening', { hits: result.wallHits });
  check(result.anatomyErrors === 0, 'native connected anatomy, reachable contacts, no collision bypass', { count: result.anatomyErrors });
  check(result.morphologyIssues.length === 0 && result.creatureGeometryAfter === result.creatureGeometry, 'approved creature proportions/materials preserved at runtime', { nodes: result.morphologyIssues });
  check(result.minimumFloor >= -limits.floorPenetration, 'actual feet stay above floor', { minimum: result.minimumFloor });
  check(result.maximumSupportHeight < 0.025, 'Jax keeps sole support', { maximum: result.maximumSupportHeight });
  check(result.maxSeekError <= limits.seekMatrixError, 'arbitrary-time native transforms', { maximum: result.maxSeekError });
  check(result.aliasError <= limits.seekMatrixError, 'actual alias restoration', { maximum: result.aliasError });
  check(result.freezeError <= limits.seekMatrixError, 'hub end pose freezes', { maximum: result.freezeError });
  check(Object.values(result.negativeControls).every(Boolean), 'native negative controls', result.negativeControls);
  for (const [metric, limit] of [['maxRadio', limits.radioGrip], ['maxLever', limits.leverGrip], ['maxCreatureGrip', limits.creatureGrip], ['maxCreaturePlantError', limits.creatureContactError], ['maxCreaturePlantSpeed', limits.creatureStanceSpeed]]) check(result[metric] <= limit, metric, { actual: result[metric], limit });
  for (const stance of [result.jaxStance, result.bakerStance]) {
    check(stance.qualifiedSupportSamples > 0, 'stance coverage');
    check(stance.worstSpeed.value <= limits.supportSpeed, 'grounded material corner slides', stance.worstSpeed);
    check(stance.worstDrift.value <= limits.supportDrift, 'stance anchor drifts', stance.worstDrift);
  }
  for (const gait of [...result.jaxGaits, ...result.creatureGaits]) {
    check(gait.rootTravel > 0.5 && gait.movingSamples >= 5, 'root actually travels during gait', { gait });
    for (const side of ['L', 'R']) check(gait.maxLift[side] >= limits.minimumSwingLift && gait.swingSamples[side] >= limits.minimumSwingSamplesPerSide, 'travelling gait lifts foot', { gait: gait.name, side, maximum: gait.maxLift[side], samples: gait.swingSamples[side] });
    check(gait.bothGroundFraction <= limits.maximumBothGroundFraction, 'gait does not drag both feet', { gait: gait.name, fraction: gait.bothGroundFraction });
    check(gait.unsupportedFraction <= limits.maximumUnsupportedFraction, 'gait retains support', { gait: gait.name, fraction: gait.unsupportedFraction });
  }
  check(result.continuity.length === 0, 'continuous native pose at cues / refined fast intervals', { discontinuities: result.continuity });
  return issues;
}

// Sensitivity checks for the temporal metrics, independent of production state.
const synthetic = t => ({ t, root: [t, 0, 0], feet: Object.fromEntries(['L', 'R'].map(side => [side, { clearance: 0, corners: Array.from({ length: 4 }, () => [t, 0, 0]) }])) });
const slidingControl = stanceStats(Array.from({ length: 13 }, (_, i) => synthetic(i / 60)), 'synthetic');
requireThat(slidingControl.worstSpeed.value > limits.supportSpeed && slidingControl.worstDrift.value > limits.supportDrift, 'stance negative control detects skating');
const draggedControl = gaitStats(Array.from({ length: 61 }, (_, i) => synthetic(i / 60)), [['drag', 0, 1]])[0];
requireThat(draggedControl.maxLift.L === 0 && draggedControl.bothGroundFraction === 1, 'gait negative control detects root-only travel');
const jumpControl = discontinuity([{ name: 'fault', position: [0, 0, 0], quaternion: [0, 0, 0, 1] }], [{ name: 'fault', position: [0.1, 0, 0], quaternion: [0, Math.sin(0.1), 0, Math.cos(0.1)] }]);
requireThat(jumpControl.translation.value > limits.maximumBoundaryTranslation && jumpControl.rotation.value > limits.maximumBoundaryRotation, 'continuity negative control detects pose jump');

console.error('Checking saved baseline with current native geometry (CPU only)...');
const baseline = await inspectVersion('baseline', before);
console.error('Checking current project with identical samples and limits...');
const current = await inspectVersion('current', project);
baseline.failures = assess(baseline); current.failures = assess(current);
requireThat(current.creatureGeometry === baseline.creatureGeometry, 'approved creature actual mesh/material fingerprint equals baseline', { current: current.creatureGeometry, baseline: baseline.creatureGeometry });
failures.push(...current.failures);
for (const [file, expected] of Object.entries(sourceHashes)) requireThat(fileHash(path.join(project, file)) === expected, 'source changed while verifier was running; rerun after edits settle', { file });
const report = {
  ok: failures.length === 0, kind: 'CPU-only native Three/Classic animation revision verification', limits,
  baselineCapturedAt: receipt.capturedAt, sourceHashes, preservation,
  comparison: { baselineFailures: baseline.failures.length, currentFailures: current.failures.length,
    baselineDiscontinuities: baseline.continuity.length, currentDiscontinuities: current.continuity.length,
    jaxGroundedSpeed: { before: baseline.jaxStance.worstSpeed.value, after: current.jaxStance.worstSpeed.value },
    bakerGroundedDrift: { before: baseline.bakerStance.worstDrift.value, after: current.bakerStance.worstDrift.value } },
  baseline, current, failures,
  limitations: [
    'Samples actual native geometry at 60 Hz, delivery-frame collision checks at 30 Hz, plus cue/off-grid times and two-sided 10 microsecond probes; this is not a mathematical proof between every sample.',
    'Grounded drift tracks fixed Classic sole-proxy corners within 0.008 studs of the floor for >=0.05 seconds; it permits a heel/toe pivot but cannot certify visible shoe contact shadows.',
    'The saved baseline has only selected source files; uncopied helpers and native engine/dependencies are shared with the current project. Their original versions cannot be reconstructed from this receipt.',
    'No renderer, camera playback, lighting/framing/caption assessment, external town collision certification, encoded-frame inspection, or listening to audio. Preserved audio hashes prove bytes, not the final mix.',
  ],
};
if (process.argv.includes('--write-report')) fs.writeFileSync(path.join(revision, 'motion-verification.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.ok ? 0 : 1;
