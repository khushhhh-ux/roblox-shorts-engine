/**
 * Project-local, seekable physical stone-stage / delivery cart (clean-town, 30fps).
 *
 * Supported story entry (engine passes the complete has object as options):
 * { thing: 'stone stage', owner: 'jax', at: [0, 0], hold: false, size: 1, facing: 'camera',
 *   clock: 'shot', brake: { from: 0, to: 1, at: 0, duration: 0.28 },
 *   leafReveal: { from: 0, to: 1, at: 0, duration: 0.24 },
 *   travel: { distance: 1.2, at: 0.32, duration: 1.25 },
 *   founderStone: { from: 1, to: 0, at: 0.58, duration: 0.65 },
 *   founderBlink: { at: 1.5, duration: 0.16 }, founderFace: 'smile' }
 *
 * NEVER add from/to/speed:'roll'/'walk' to this component: director.js rotates
 * whole rolling things or hops walking ones. at + internal travel keeps it level.
 * travel is a signed LOCAL X distance, limited to 1.8 studs; wheels turn about Z.
 * All animated values are absolute functions of the selected clock, never deltas.
 * clock: shot (shotTe, default), global (t), local (te). Prefer global with
 * narration-aligned event times across cuts, or provide complete shot states.
 * director's te is continuity-dependent; local is useful only for isolated use.
 * Every later shot must explicitly provide the held final states and same at.
 * Build-only options: variant ('stage' default, or 'delivery'), founderLook
 * (full native normal Classic look), leaves (0..48).
 * Update options: brake/leafReveal (0..1 or ramp), travel (number or motion),
 * founderStone (0..1/ramp or {all,shoes,hands,body,head} values/ramps),
 * founderBlink (boolean or {at,duration}), founderFace (native face),
 * founderTurn (-15..15 head degrees), clock. Default: fully stone, brake locked,
 * leaves covering wheels, stationary. The sign always says DO NOT MOVE.
 *
 * IDENTITY / INTEGRATION BOUNDARY:
 * Founder-only remains the default. `milo: true` adds the SAME native saved
 * Milo rig at the photo mark. An object provides absolute controls:
 * milo: { arrival: 0..1/ramp, stone: 0..1/ramp/channel-object,
 *         face: 'smile', blink: boolean/{at,duration}, wake: 0..1/ramp,
 *         reach: 0..1/ramp }. false/omitted hides him on stage; delivery defaults
 * to an owned, already-boarded fully-stone Milo. arrival 0..0.22 approaches,
 * 0.22..0.46 lifts the leading foot onto the low deck, 0.46..0.72 transfers
 * support, 0.72..0.92 shuffles to +2.4, 0.92..1 turns for the photo. Use the
 * full 0..1 arrival ramp over ~2.6s. Do not roll until arrival is exactly 1.
 *
 * Milo is component-owned, NOT registered cast integration. Complete saved
 * look, seed 42, native pinned 'classic' identity and skinKeep are shared with
 * delivery-cart.js. Use subject:'stone stage' / 'delivery cart', who:[] and
 * owner:'jax'. Optional actual-object aliases below let the object camera frame
 * the real Milo/founder root, real sign plane or actual brake mechanism.
 * Jax remains entirely under main's native blocking/actions; no cast lookup,
 * scene search, global hook, dummy registered character or external parenting.
 *
 * COLLISIONS:
 * director adds carried=true to any custom root; update corrects this to false
 * for this real floor prop. Each actual solid mesh has its own storyThing tag,
 * avoiding a misleading aggregate box enclosing the empty rider space. Nothing
 * is tagged touching/riding/airborne or put in allow. Owned founder self/floor
 * diagnostics are retained in describeStoneStage and ACTUAL detected errors
 * throw from update/assertStoneStage. Both deck riders run unchanged native
 * collisions together at deck height. Split-level climb uses actual OBB self/
 * pair checks plus individual sole/support/edge checks (native floorY is scalar,
 * so cannot represent one foot on ground and one on deck). No error is erased.
 * Custom actors vs the external world still require main's spatial review.
 * direct.js skips sub-0.30-stud boxes after its 0.15 inset and omits arms in
 * thingClips: thin signs/pedal/trim need contact review beyond that check. The
 * actual deck and tyres are thick enough to participate, with no fake bounds.
 */

import { Classic } from '../lib/blocky/classic.js';
import { collisions } from '../lib/blocky/check.js';
import { OBB } from 'three/addons/math/OBB.js';
import { stoneActor, STONE_CHANNELS, ownedMilo, MILO_IDENTITY, MILO_SEED } from './shared/stone-actor.js';

export const STONE_STAGE = Object.freeze({ width: 9.4, depth: 4.4, deckY: 0.68, wheelRadius: 0.22, maxTravel: 1.8, riderX: 2.4, founderX: -2.4 });
export const FOUNDER_LOOK = Object.freeze({
  skin: '#f3d6a0', body: 'normal', scale: 1, seed: 81, face: 'smile',
  hair: Object.freeze({ style: 'none' }),
  top: Object.freeze({ kind: 'suit', color: '#7850a8', inner: '#22202b', tie: '#299e91', sleeve: 0.9, print: 'none' }),
  pants: Object.freeze({ kind: 'plain', color: '#372840', shoes: '#1d1b24', sole: '#24212c' }),
  wear: Object.freeze([Object.freeze(['tophat', '#17191d', '#299e91'])]),
});

const stages = new WeakMap();
const keyedStages = new Map(); // Explicit component-owned objects only; no scene lookup.
const finite = (v, label) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${label} must be finite`); return v; };
const range = (v, low, high, label) => { finite(v, label); if (v < low || v > high) throw new Error(`${label} must be in [${low}, ${high}]`); return v; };
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const radians = degrees => degrees * Math.PI / 180;
const footDrop = angle => 2 - 2 * Math.cos(radians(angle)) - 0.45 * Math.abs(Math.sin(radians(angle)));
function angleForFootHeight(height) {
  let low = 25, high = 80;
  for (let i = 0; i < 45; i++) { const angle = (low + high) / 2; if (footDrop(angle) < height) low = angle; else high = angle; }
  return (low + high) / 2;
}

function sampleStone(value, now, fallback = 0) {
  value ??= fallback;
  if (typeof value === 'number' || value?.from !== undefined) return { all: sampleStoneChannel(value, now, fallback) };
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('stone needs a scalar/ramp or channel object');
  for (const key of Object.keys(value)) if (!STONE_CHANNELS.includes(key)) throw new Error(`unknown stone channel: ${key}`);
  return Object.fromEntries(STONE_CHANNELS.map(key => [key, sampleStoneChannel(value[key], now)]));
}

function sampleBlink(value, now) {
  if (value === undefined) return false;
  if (typeof value === 'boolean') return value;
  const at = finite(value?.at, 'blink.at'), duration = range(value?.duration, 0.06, 0.4, 'blink.duration');
  return now >= at && now < at + duration;
}

// Native R6 legs are rigid: low-step support is transferred between the actual
// soles, without lengthening limbs or moving hip joints away from the torso.
// Root X follows the planted sole centre during each split-level phase.
export function sampleMiloArrival(progress, rightEdge = 4.74) {
  range(progress, 0, 1, 'milo.arrival');
  const edgeOffset = rightEdge - 4.74, groundX = 6.75 + edgeOffset;
  const rearAngle = -23, rearY = -footDrop(rearAngle);
  const leadAngle = angleForFootHeight(STONE_STAGE.deckY - rearY);
  const liftRootX = groundX + 1.97 * Math.sin(radians(rearAngle));
  const deckX = liftRootX - 1.97 * Math.sin(radians(leadAngle));
  let x, y = 0, legL = 0, legR = 0, yaw = -Math.PI / 2, phase, supports;
  if (progress < 0.22) {
    const q = progress / 0.22, f = ease(q);
    x = 8.2 + edgeOffset + (groundX - 8.2 - edgeOffset) * f;
    legL = Math.sin(q * Math.PI * 4) * Math.sin(q * Math.PI) * 14; legR = -legL;
    y = -Math.min(footDrop(legL), footDrop(legR)); phase = 'approach'; supports = ['ground', 'ground'];
  } else if (progress < 0.46) {
    const q = (progress - 0.22) / 0.24;
    if (q < 0.72) {
      const f = ease(q / 0.72); legL = 65 * f; legR = -Math.min(12, legL);
    } else {
      const f = ease((q - 0.72) / 0.28); legR = -12 + (rearAngle + 12) * f;
      const highFoot = -footDrop(-12) + footDrop(65);
      const targetFoot = highFoot + (STONE_STAGE.deckY - highFoot) * f;
      legL = angleForFootHeight(targetFoot + footDrop(legR));
    }
    x = groundX + 1.97 * Math.sin(radians(legR)); y = -footDrop(legR);
    phase = 'lead-step'; supports = ['swing', 'ground'];
  } else if (progress < 0.72) {
    const f = ease((progress - 0.46) / 0.26);
    legL = leadAngle * (1 - f); legR = rearAngle * (1 - f);
    x = deckX + 1.97 * Math.sin(radians(legL)); y = STONE_STAGE.deckY - footDrop(legL);
    phase = 'transfer'; supports = ['deck', progress === 0.46 ? 'ground' : 'swing'];
  } else if (progress < 0.92) {
    const q = (progress - 0.72) / 0.20, f = ease(q);
    x = deckX + (STONE_STAGE.riderX - deckX) * f;
    legL = Math.sin(q * Math.PI * 4) * Math.sin(q * Math.PI) * 14; legR = -legL;
    y = STONE_STAGE.deckY - Math.min(footDrop(legL), footDrop(legR)); phase = 'deck-settle'; supports = ['deck', 'deck'];
  } else {
    x = STONE_STAGE.riderX; y = STONE_STAGE.deckY;
    yaw *= 1 - ease((progress - 0.92) / 0.08); phase = progress === 1 ? 'photo' : 'turn'; supports = ['deck', 'deck'];
  }
  return { x, y, z: -0.25, yaw, legL, legR, phase, supports, deckX };
}

export function sampleStoneChannel(value, now, fallback = 0) {
  if (value === undefined) return fallback;
  if (typeof value === 'number') return range(value, 0, 1, 'channel');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('channel must be a number or {from,to,at,duration}');
  const from = range(value.from, 0, 1, 'from'), to = range(value.to, 0, 1, 'to');
  const at = finite(value.at, 'at'), duration = range(value.duration, 0.001, 120, 'duration');
  return from + (to - from) * ease((now - at) / duration);
}

export function sampleStoneStage(options = {}, clocks = {}, variant = 'stage') {
  for (const key of ['from', 'to', 'speed', 'arc']) if (options[key] !== undefined) throw new Error(`stone-stage does not support engine ${key}; use at plus internal travel`);
  if (options.hold) throw new Error('stone-stage must be an unheld floor prop (hold: false)');
  const clock = options.clock ?? 'shot';
  if (!['shot', 'global', 'local'].includes(clock)) throw new Error('clock must be shot, global or local');
  const now = finite(clocks[clock === 'shot' ? 'shotTe' : clock === 'global' ? 't' : 'te'] ?? 0, 'clock');
  const travel = options.travel ?? 0;
  let distance;
  if (typeof travel === 'number') distance = range(travel, -STONE_STAGE.maxTravel, STONE_STAGE.maxTravel, 'travel');
  else {
    if (!travel || Array.isArray(travel)) throw new Error('travel must be a distance or {distance,at,duration}');
    distance = range(travel.distance, -STONE_STAGE.maxTravel, STONE_STAGE.maxTravel, 'travel.distance') *
      ease((now - finite(travel.at, 'travel.at')) / range(travel.duration, 0.001, 120, 'travel.duration'));
  }
  const stone = sampleStone(options.founderStone, now, 1), blink = sampleBlink(options.founderBlink, now);
  const input = options.milo ?? (variant === 'delivery' ? true : false);
  if (input !== true && input !== false && (!input || typeof input !== 'object' || Array.isArray(input))) throw new Error('milo must be boolean or an absolute control object');
  const controls = typeof input === 'object' ? input : {};
  const milo = { visible: input !== false, arrival: sampleStoneChannel(controls.arrival, now, 1),
    stone: sampleStone(controls.stone, now, variant === 'delivery' ? 1 : 0),
    face: controls.face ?? 'smile', blink: sampleBlink(controls.blink, now),
    wake: sampleStoneChannel(controls.wake, now), reach: sampleStoneChannel(controls.reach, now) };
  return {
    now, distance, wheelAngle: -distance / STONE_STAGE.wheelRadius,
    brake: sampleStoneChannel(options.brake, now), leafReveal: sampleStoneChannel(options.leafReveal, now),
    stone, blink, milo, face: options.founderFace ?? 'smile', turn: range(options.founderTurn ?? 0, -15, 15, 'founderTurn'),
  };
}

function solid(mesh, label) { mesh.userData.storyThing = label; mesh.userData.tex = 'none'; mesh.castShadow = mesh.receiveShadow = true; return mesh; }
function block(T, parent, dimensions, position, colour, name) {
  const mesh = solid(new T.Mesh(new T.BoxGeometry(...dimensions), new T.MeshStandardMaterial({ color: colour, roughness: 0.88 })), name);
  mesh.position.set(...position); parent.add(mesh); return mesh;
}

// Actual geometry measurement in the platform's untravelled local frame. This
// is precisely handSurface:{measured:true,center,size} consumed by contactPlan;
// the contact sampler applies its own travel, so never bake travel into center.
function measuredHandSurface(mesh, platform, T) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const matrix = platform.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
  return { measured: true, center: bounds.getCenter(new T.Vector3()).toArray(), size: bounds.getSize(new T.Vector3()).toArray() };
}

// Classic's existing neck group has native front +Z and owns head/hair/hat.
// The head MESH is rotated PI for its UVs, so it is not a front-camera target.
// Capture the real pivot before any pose/alias placement; never resolve it from
// head.parent later, when director may have temporarily reparented an alias.
function nativeHeadPivot(actor) {
  const mesh = actor.parts.head?.parent;
  if (!mesh?.isGroup || !mesh.parent || mesh.parent !== actor.parts.torso?.parent) throw new Error('stone-stage face alias requires the actual native Classic head pivot');
  return { mesh, parent: mesh.parent, position: mesh.position.clone(), quaternion: mesh.quaternion.clone(), scale: mesh.scale.clone(), visible: mesh.visible };
}

// Local texture only: direct.sign() writes a global sign registry, which this
// component deliberately does not mutate. Main must keep captions off the sign.
function label(T, text, width, height, { bg = '#fff3cd', ink = '#211f26', font = 116 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.round(1024 * height / width);
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('stone-stage needs a 2D canvas for its real sign');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = ink; ctx.lineWidth = 14; ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
  const lines = text.split('\n');
  while (font > 24) { ctx.font = `700 ${font}px Montserrat, sans-serif`; if (lines.every(line => ctx.measureText(line).width < canvas.width * 0.88) && font * 1.15 * lines.length < canvas.height * 0.82) break; font -= 2; }
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, canvas.height / 2 + (i - (lines.length - 1) / 2) * font * 1.15));
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }));
  mesh.userData.text = true; mesh.userData.stoneText = text; mesh.userData.fontPixels = font; return mesh;
}

export function getStoneStageFounder(group) {
  const state = stages.get(group); if (!state) throw new Error('not a stone-stage group'); return state.founder;
}

export function getStoneStageMilo(group) {
  const state = stages.get(group); if (!state) throw new Error('not a stone-stage group'); return state.milo;
}

const BODY = ['torso', 'head', 'armL', 'armR', 'legL', 'legR'];
const SELF = [['armL', 'torso'], ['armR', 'torso'], ['legL', 'legR'], ['armL', 'legL'], ['armR', 'legR']];
function meshObb(mesh, shrink = 0) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return new OBB().fromBox3(mesh.geometry.boundingBox.clone().expandByScalar(-shrink)).applyMatrix4(mesh.matrixWorld);
}

function splitGeometryIssues(actors) {
  const issues = [];
  // The unchanged check.js OBB tolerances, without pretending its single
  // floorY can describe two different foot support planes during a climb.
  for (const actor of actors) for (const [a, b] of SELF) if (meshObb(actor.parts[a], 0.04).intersectsOBB(meshObb(actor.parts[b], 0.04))) issues.push(`${actor.name}: ${a} in ${b}`);
  for (let i = 0; i < actors.length; i++) for (let j = i + 1; j < actors.length; j++) {
    for (const a of BODY) for (const b of BODY) if (meshObb(actors[i].parts[a], 0.03).intersectsOBB(meshObb(actors[j].parts[b], 0.03))) issues.push(`${actors[i].name}: ${a} in ${actors[j].name}`);
  }
  return [...new Set(issues)];
}

function soleContact(state, actor, side, support, groundWorld, deckWorld) {
  const { T, platform, deckBounds } = state, sole = actor.parts[`sole${side}`];
  if (!sole.geometry.boundingBox) sole.geometry.computeBoundingBox();
  const bounds = sole.geometry.boundingBox, points = [];
  for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) points.push(sole.localToWorld(new T.Vector3(x, y, z)));
  const low = Math.min(...points.map(p => p.y)), errors = [];
  const target = support === 'deck' ? deckWorld : groundWorld;
  if (low < groundWorld - 0.025) errors.push(`${actor.name}: sole${side} penetrates ground`);
  if (support !== 'swing' && Math.abs(low - target) > 0.025) errors.push(`${actor.name}: sole${side} misses ${support} support by ${(low - target).toFixed(4)}`);
  if (support === 'deck') {
    for (const point of points.filter(p => p.y < low + 0.001)) {
      const local = platform.worldToLocal(point.clone());
      if (local.x < deckBounds.x0 - 0.005 || local.x > deckBounds.x1 + 0.005 || local.z < deckBounds.z0 - 0.005 || local.z > deckBounds.z1 + 0.005) {
        errors.push(`${actor.name}: sole${side} contact is off the deck edge`); break;
      }
    }
  }
  return { side, support, y: low, delta: low - target, errors };
}

export function describeStoneStage(group) {
  const state = stages.get(group); if (!state) throw new Error('not a stone-stage group');
  group.updateWorldMatrix(true, true);
  const { T, platform, founder, sample, milo, arrival } = state;
  const point = (x, y, z) => platform.localToWorld(new T.Vector3(x, y, z)).toArray();
  const deckWorld = point(0, STONE_STAGE.deckY, 0)[1], groundWorld = group.localToWorld(new T.Vector3(0, 0, 0)).y;
  const visibleMilo = milo && sample.milo.visible, actors = [founder, visibleMilo ? milo : null].filter(Boolean);
  const bothOnDeck = !visibleMilo || sample.milo.arrival >= 0.72;
  const errors = bothOnDeck ? collisions(actors, deckWorld) : splitGeometryIssues(actors);
  if (!bothOnDeck && founder) errors.push(...collisions([founder], deckWorld));
  if (visibleMilo && sample.milo.arrival < 0.22) errors.push(...collisions([milo], groundWorld));
  if (Math.abs(sample.distance) > 0.001 && sample.brake < 0.95) errors.push('stone-stage: platform moved while brake was still engaged');
  if (visibleMilo && sample.milo.arrival < 1 && Math.abs(sample.distance) > 0.001) errors.push('stone-stage: cannot roll during Milo approach/climb/settle');
  const feet = founder ? ['soleL', 'soleR'].map(key => new T.Box3().setFromObject(founder.parts[key]).min.y - deckWorld) : [];
  feet.forEach((delta, i) => { if (Math.abs(delta) > 0.025) errors.push(`stone-stage: founder sole${i === 0 ? 'L' : 'R'} is ${delta.toFixed(4)} studs from the deck`); });
  const supports = visibleMilo ? ['L', 'R'].map((side, i) => soleContact(state, milo, side, arrival.supports[i], groundWorld, deckWorld)) : [];
  for (const foot of supports) errors.push(...foot.errors);
  for (const actor of actors) for (const part of BODY) for (const prop of state.solids) {
    if (meshObb(actor.parts[part], 0.035).intersectsOBB(meshObb(prop, 0.005))) errors.push(`${actor.name}: ${part} intersects owned ${prop.userData.storyThing}`);
  }
  const handSurface = measuredHandSurface(state.pushBar, platform, T);
  return {
    prototype: true, namedCastIntegrated: false, variant: state.variant, key: state.key,
    ownedFounder: founder?.name ?? null, ownedMilo: visibleMilo ? milo.name : null,
    sample: JSON.parse(JSON.stringify(sample)),
    anchors: { founderFeet: founder ? point(STONE_STAGE.founderX, STONE_STAGE.deckY, -0.25) : null, riderFeet: point(STONE_STAGE.riderX, STONE_STAGE.deckY, -0.25),
      pedalTop: state.pedal.localToWorld(new T.Vector3(0, 0.05, 0.23)).toArray(), pedalCentre: state.pedalFace.getWorldPosition(new T.Vector3()).toArray(),
      pushEdge: point(state.deckBounds.x0, STONE_STAGE.deckY, 0),
      pushHandle: state.variant === 'delivery' ? point(-0.42, 2.72, 0) : null,
      cornerPushBar: state.pushBar.getWorldPosition(new T.Vector3()).toArray(),
      sign: state.sign?.getWorldPosition(new T.Vector3()).toArray() ?? null },
    handSurface,
    pushBar: { name: state.pushBar.name, uuid: state.pushBar.uuid, storyThing: state.pushBar.userData.storyThing,
      frame: 'platform-local rest; travel excluded', ...handSurface,
      worldCenter: state.pushBar.getWorldPosition(new T.Vector3()).toArray(),
      posts: state.pushPosts.map(mesh => ({ name: mesh.name, uuid: mesh.uuid, storyThing: mesh.userData.storyThing, ...measuredHandSurface(mesh, platform, T) })) },
    feetToDeck: feet, miloSupport: supports, arrival: visibleMilo ? { ...arrival, supports: [...arrival.supports] } : null,
    errors: [...new Set(errors)], collisionCoverage: 'native deck cast/self/floor; split-level actual OBB and sole planes; owned solid/edge checks; mesh storyThing tags vs Jax; external-world/custom-actor review still required',
    signText: state.sign?.userData.stoneText ?? null, stone: state.surface?.snapshot() ?? null,
    miloStone: state.miloSurface?.snapshot() ?? null, miloIdentity: visibleMilo ? { identity: milo.identity, seed: milo.seed } : null,
  };
}

export function assertStoneStage(group) {
  const report = describeStoneStage(group);
  group.userData.stoneStageDiagnostics = report;
  if (report.errors.length) throw new Error(`stone-stage physical check: ${report.errors.join('; ')}`);
  return report;
}

// Plain diagnostic snapshot only; cannot mutate the keyed owning component.
export function describeOwnedStoneStage(key) {
  const state = keyedStages.get(key);
  if (!state) throw new Error('no owned stage has this explicit key');
  return describeStoneStage(state.group);
}

const component = {
  kind: 'thing',
  build({ T, founderLook = FOUNDER_LOOK, leaves = 32, variant = 'stage', key, ...options } = {}) {
    if (!T?.Group) throw new Error('stone-stage requires T');
    if (!['stage', 'delivery'].includes(variant)) throw new Error('variant must be stage or delivery');
    if (key !== undefined && (typeof key !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(key))) throw new Error('key needs a short lowercase component identifier');
    if (key && keyedStages.has(key)) throw new Error(`duplicate owned stage key: ${key}`);
    range(leaves, 0, 48, 'leaves'); if (!Number.isInteger(leaves)) throw new Error('leaves must be an integer');
    if (founderLook.body !== 'normal' || (founderLook.scale ?? 1) !== 1) throw new Error('founderLook must use native normal body at scale 1');
    const group = new T.Group(), platform = new T.Group(), litter = new T.Group(), groundActors = new T.Group();
    group.name = 'stone-stage-prototype'; platform.name = 'level-plinth'; litter.name = 'dry-ground-leaves'; group.add(platform, litter);
    groundActors.name = 'ground-owned-actors'; group.add(groundActors);
    const delivery = variant === 'delivery', centreX = delivery ? STONE_STAGE.riderX : 0;
    const width = delivery ? 5.4 : STONE_STAGE.width, depth = delivery ? 3.8 : STONE_STAGE.depth;
    const deckBounds = { x0: centreX - (width + 0.08) / 2, x1: centreX + (width + 0.08) / 2, z0: -(depth + 0.08) / 2, z1: (depth + 0.08) / 2 };
    block(T, platform, [width, 0.34, depth], [centreX, 0.51, 0], delivery ? '#8d7255' : '#b7b2a5', 'stone stage deck');
    block(T, platform, [width + 0.08, 0.07, depth + 0.08], [centreX, 0.645, 0], delivery ? '#bba285' : '#d1ccbc', 'stone stage top trim');
    const wheels = [];
    const wheelXs = delivery ? [centreX - 2.2, centreX + 2.2] : [-3.9, 3.9], wheelZ = delivery ? 1.5 : 1.78;
    for (const x of wheelXs) for (const z of [-wheelZ, wheelZ]) {
      const axle = new T.Group(); axle.name = `plinth-axle-${x}-${z}`; axle.position.set(x, STONE_STAGE.wheelRadius, z); platform.add(axle);
      // The textureless round tyre/hub are rotationally symmetric and retain a
      // fixed mesh basis. Rotate their visible hub/spokes instead. Rotating a
      // cylinder's square bounding box makes director's Box3 floor snap bob up
      // and down despite a mathematically round wheel; no fake bounds needed.
      const rotor = new T.Group(); rotor.name = `wheel-${x}-${z}`; axle.add(rotor); wheels.push(rotor);
      const tyre = solid(new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.36, 20), new T.MeshStandardMaterial({ color: '#25272d', roughness: 0.92 })), 'stone stage wheel');
      tyre.rotation.x = Math.PI / 2; axle.add(tyre);
      const hub = solid(new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.38, 12), new T.MeshStandardMaterial({ color: '#939ba3', roughness: 0.63 })), 'stone stage wheel hub');
      hub.rotation.x = Math.PI / 2; axle.add(hub);
      // Visible off-centre bolt makes rotation legible even on a circular tyre.
      const faceZ = z > 0 ? 0.196 : -0.196;
      block(T, rotor, [0.035, 0.10, 0.012], [0.045, 0.025, faceZ], '#f0c361', 'stone stage wheel marker');
      block(T, rotor, [0.18, 0.025, 0.012], [0, 0, faceZ], '#555d66', 'stone stage wheel spoke');
      block(T, rotor, [0.025, 0.18, 0.012], [0, 0, faceZ], '#555d66', 'stone stage wheel spoke');
      block(T, platform, [0.08, 0.19, 0.10], [x - 0.17, 0.40, z], '#676c71', 'stone stage wheel bracket');
    }
    const pedalX = delivery ? centreX + width / 2 - 0.48 : 4.22, pedalZ = depth / 2 + 0.07;
    const pedal = new T.Group(); pedal.name = 'brake-pedal-hinge'; pedal.position.set(pedalX, 0.38, pedalZ); platform.add(pedal);
    const pedalFace = block(T, pedal, [0.68, 0.10, 0.56], [0, 0, 0.23], '#bc3c2c', 'stone stage brake pedal');
    for (const z of [0.08, 0.22, 0.36]) block(T, pedal, [0.52, 0.025, 0.035], [0, 0.063, z], '#efd3a8', 'stone stage pedal tread');
    const brakeShoe = block(T, platform, [0.20, 0.14, 0.12], [wheelXs[1], 0.40, wheelZ + 0.16], '#b23b2d', 'stone stage brake shoe');
    let brakeLabel = null, board = null, sign = null;
    if (!delivery) {
      brakeLabel = label(T, 'BRAKE', 0.95, 0.27, { font: 150 }); brakeLabel.position.set(4.12, 0.62, 2.254); platform.add(brakeLabel);
      board = block(T, platform, [2.8, 0.93, 0.10], [0, 1.22, 2.16], '#3b3835', 'stone stage sign board');
      sign = label(T, 'DO NOT\nMOVE', 2.65, 0.79); sign.position.set(0, 1.22, 2.217); platform.add(sign);
      block(T, platform, [0.11, 0.38, 0.10], [0, 0.85, 2.16], '#3b3835', 'stone stage sign support');
    } else {
      const handleX = centreX - width / 2 - 0.12;
      for (const z of [-1.2, 1.2]) block(T, platform, [0.12, 2.04, 0.12], [handleX, 1.70, z], '#68737c', 'delivery cart handle post');
      block(T, platform, [0.16, 0.16, 2.56], [handleX, 2.72, 0], '#3a424a', 'delivery cart push handle');
    }
    // Jax-contact-contract.json v2: an ACTUAL supported right-corner rail,
    // reachable by the real standing fist from the calibrated brake corner.
    // Two welded steel posts touch deck top .68 and bar underside 2.10.
    // Create/tag every mesh BEFORE collecting owned collision solids.
    const barX = delivery ? 5.055 : 4.655, barZ = delivery ? 1.81 : 2.11;
    const railLabel = delivery ? 'delivery cart corner push' : 'stone stage corner push';
    const pushBar = block(T, platform, [0.16, 0.20, 0.70], [barX, 2.20, barZ], '#68737c', `${railLabel} bar`);
    pushBar.name = 'corner-push-bar';
    const pushBarNative = { position: pushBar.position.clone(), quaternion: pushBar.quaternion.clone(), scale: pushBar.scale.clone(), visible: pushBar.visible };
    const pushPosts = (delivery ? [1.52, 1.80] : [1.82, 2.10]).map((z, index) => {
      const mesh = block(T, platform, [0.08, 1.42, 0.08], [barX, 1.39, z], '#68737c', `${railLabel} post`);
      mesh.name = `corner-push-post-${index + 1}`; return mesh;
    });
    const solids = []; platform.traverse(mesh => { if (mesh.isMesh && !mesh.userData.text) solids.push(mesh); });
    let founder = null, surface = null, founderNativeParts = null, founderHeadPivot = null;
    if (!delivery) {
      const look = JSON.parse(JSON.stringify(founderLook)); // Classic may enrich option objects.
      founder = Classic({ ...look, skinKeep: true, name: 'stone-stage-founder' });
      founderHeadPivot = nativeHeadPivot(founder);
      founderNativeParts = [founderHeadPivot, ...Object.values(founder.parts).map(mesh => ({ mesh, parent: mesh.parent, position: mesh.position.clone(), quaternion: mesh.quaternion.clone(), scale: mesh.scale.clone(), visible: mesh.visible }))];
      founder.root.name = 'owned-founder-reference-mayor'; founder.root.position.set(STONE_STAGE.founderX, STONE_STAGE.deckY, -0.25); platform.add(founder.root);
      founder.root.traverse(mesh => { if (mesh.isMesh && mesh !== founder.parts.soleL && mesh !== founder.parts.soleR) solid(mesh, 'founder figure'); });
      surface = stoneActor(founder, { T });
    }
    let seed = 7829; const random = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    const leafItems = [];
    for (let i = 0; i < (delivery ? 0 : leaves); i++) {
      // Wheel clusters, plus a small pedal cluster; none over the feet or sign.
      const pedalLeaf = i % 5 === 0, side = i % 2 ? -1 : 1;
      const x = pedalLeaf ? 4.2 + (random() - 0.5) * 0.52 : side * (3.9 + (random() - 0.5) * 0.65);
      const z = pedalLeaf ? 2.48 + (random() - 0.5) * 0.42 : (i % 4 < 2 ? 1 : -1) * (1.85 + (random() - 0.5) * 0.68);
      const mesh = new T.Mesh(new T.OctahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: ['#a06a36', '#bd8a46', '#795334'][i % 3], roughness: 1 }));
      mesh.name = `dry-leaf-${i}`; mesh.scale.set(0.17 + random() * 0.07, 0.018, 0.28 + random() * 0.07);
      mesh.position.set(x, pedalLeaf ? 0.34 : 0.12 + random() * 0.10, z); mesh.rotation.y = random() * Math.PI; mesh.rotation.z = (random() - 0.5) * 0.24;
      mesh.castShadow = mesh.receiveShadow = true; litter.add(mesh); leafItems.push({ mesh, home: mesh.position.clone(), side, pedalLeaf });
    }
    const state = { T, group, variant, key, platform, groundActors, deckBounds, solids, pushBar, pushBarNative, pushPosts, litter, wheels, pedal, pedalFace, pedalX, pedalZ, brakeShoe, brakeLabel, board, sign, founder, founderNativeParts, founderHeadPivot, surface, leafItems,
      milo: null, miloSurface: null, miloNativeParts: null, miloHeadPivot: null, arrival: null, sample: sampleStoneStage({}, {}, variant), lastOptions: null };
    stages.set(group, state);
    if (key) keyedStages.set(key, state);
    try { component.update(group, { ...options, key, T, shotTe: 0 }); }
    catch (error) { if (key) keyedStages.delete(key); throw error; }
    return group;
  },
  update(group, options = {}) {
    const state = stages.get(group); if (!state) throw new Error('not a stone-stage group');
    if (options.key !== undefined && options.key !== state.key) throw new Error('stone-stage key mismatch');
    const sample = sampleStoneStage(options, options, state.variant); // validate before mutating
    const { platform, wheels, pedal, brakeShoe, founder, surface, leafItems } = state;
    group.userData.carried = false; // this object is genuinely on the ground
    platform.position.set(sample.distance, 0, 0); platform.rotation.set(0, 0, 0);
    for (const wheel of wheels) wheel.rotation.set(0, 0, sample.wheelAngle);
    // These are also the actual aliasable roots: restore canonical native
    // parents/transforms after director temporarily adds an alias to its scene.
    const bar = state.pushBar, nativeBar = state.pushBarNative;
    platform.add(bar); bar.position.copy(nativeBar.position); bar.quaternion.copy(nativeBar.quaternion); bar.scale.copy(nativeBar.scale); bar.visible = nativeBar.visible; bar.userData.carried = false;
    state.platform.add(pedal); pedal.visible = true; pedal.scale.setScalar(1);
    pedal.position.set(state.pedalX, 0.38, state.pedalZ); pedal.rotation.set(0.18 + sample.brake * 0.43, 0, 0);
    brakeShoe.position.y = 0.40 + sample.brake * 0.13;
    if (state.sign) { platform.add(state.sign); state.sign.visible = true; state.sign.position.set(0, 1.22, 2.217); state.sign.rotation.set(0, 0, 0); state.sign.scale.setScalar(1); }
    for (const leaf of leafItems) {
      leaf.mesh.position.copy(leaf.home);
      leaf.mesh.position.x += sample.leafReveal * (leaf.pedalLeaf ? 0.78 : leaf.side * 0.34);
      leaf.mesh.position.z += sample.leafReveal * (leaf.pedalLeaf ? 0.25 : Math.sign(leaf.home.z) * 0.22);
      leaf.mesh.position.y = leaf.home.y * (1 - sample.leafReveal) + 0.065 * sample.leafReveal;
    }
    if (founder) {
      for (const native of state.founderNativeParts) {
        native.parent.add(native.mesh); native.mesh.position.copy(native.position); native.mesh.quaternion.copy(native.quaternion); native.mesh.scale.copy(native.scale); native.mesh.visible = native.visible; native.mesh.userData.carried = false;
      }
      platform.add(founder.root); founder.root.visible = true; founder.root.userData.carried = false; founder.root.scale.setScalar(1);
      founder.root.position.set(STONE_STAGE.founderX, STONE_STAGE.deckY, -0.25); founder.root.rotation.set(0, 0, 0);
      founder.pose({ legL: [0, 0], legR: [0, 0], armL: [0, 5], armR: [12, 7], torso: [0, 0, 0], head: [0, sample.turn, 0] });
      founder.setFace(sample.face); founder.speak(null); founder.blink(sample.blink); surface.set(sample.stone);
    }
    if (sample.milo.visible && !state.milo) {
      state.milo = ownedMilo({ T: state.T });
      state.miloHeadPivot = nativeHeadPivot(state.milo);
      state.miloNativeParts = [state.miloHeadPivot, ...Object.values(state.milo.parts).map(mesh => ({ mesh, parent: mesh.parent, position: mesh.position.clone(), quaternion: mesh.quaternion.clone(), scale: mesh.scale.clone(), visible: mesh.visible }))];
      state.milo.root.traverse(mesh => { if (mesh.isMesh && mesh !== state.milo.parts.soleL && mesh !== state.milo.parts.soleR) solid(mesh, 'Milo figure'); });
      state.miloSurface = stoneActor(state.milo, { T: state.T });
    }
    if (state.milo) {
      const actor = state.milo;
      for (const native of state.miloNativeParts) {
        native.parent.add(native.mesh); native.mesh.position.copy(native.position); native.mesh.quaternion.copy(native.quaternion); native.mesh.scale.copy(native.scale); native.mesh.visible = native.visible; native.mesh.userData.carried = false;
      }
      state.arrival = sampleMiloArrival(sample.milo.visible ? sample.milo.arrival : 1, state.deckBounds.x1);
      const path = state.arrival;
      (sample.milo.visible && sample.milo.arrival < 0.72 ? state.groundActors : platform).add(actor.root);
      actor.root.visible = sample.milo.visible; actor.root.userData.carried = false; actor.root.scale.setScalar(1);
      actor.root.position.set(path.x, path.y, path.z); actor.root.rotation.set(0, path.yaw, 0);
      actor.pose({ legL: [path.legL, 0], legR: [path.legR, 0], armL: [sample.milo.reach * 38, 5 + sample.milo.reach * 5], armR: [5, 5], torso: [0, 0, 0], head: [sample.milo.reach * 5, -12 * sample.milo.wake, 0] });
      if (sample.milo.visible && sample.milo.arrival < 0.72) {
        // Rounded-leg AABBs are slightly wider than the native invisible sole.
        // Lift the REAL root by that measured <=0.018-stud discrepancy so the
        // unchanged director's group floor normalization cannot introduce bob.
        // Individual sole-contact tolerances and all collisions still apply.
        group.updateWorldMatrix(true, true);
        const groundY = group.localToWorld(new state.T.Vector3()).y;
        const lowY = new state.T.Box3().setFromObject(actor.root).min.y;
        if (lowY < groundY) actor.root.position.y += (groundY - lowY) / state.groundActors.getWorldScale(new state.T.Vector3()).y;
      }
      actor.setFace(sample.milo.face); actor.speak(null); actor.blink(sample.milo.blink); state.miloSurface.set(sample.milo.stone);
    }
    state.sample = sample;
    state.lastOptions = { ...options };
    group.updateWorldMatrix(true, true);
    assertStoneStage(group);
  },
};

export default component;

/**
 * Actual-object camera aliases. Main MUST list the stage/cart FIRST, then its
 * alias, every active shot; repeat key and use hold:false, owner:'jax', at:[...].
 * e.g. has:[{thing:'stone stage',key:'square',milo:true,...},
 *          {thing:'stage milo',key:'square',owner:'jax',at:[0,0],hold:false}]
 * subject:'stage milo', who:[], camera:'front', frame:'face'.
 * These are actual Object3Ds, not proxy bounds or copied geometry. The director
 * reparents/places the alias; update restores its real native parent and the
 * current stage pose BEFORE camera evaluation. Never author gone:true for an
 * alias: hide the real actor through the owning stage instead. A different
 * component key/variant is rejected. stage-shoe/stage-hand return the ACTUAL
 * native left leg/arm mesh, including its existing grip/geometry. Canonical
 * mesh parents/local transforms are restored before Classic.pose; no duplicated
 * fist, severed sleeve, new geometry or fake focus box is introduced. The shoe
 * insert frames a real leg and the hand insert frames the connected real arm.
 * stage-milo-face/stage-founder-face/cart-milo-face return the EXISTING native
 * head pivot with real head/hair/hat children and front +Z. The head mesh itself
 * has UV rotation PI, which faces an object camera backwards. Stored pivot and
 * part rest transforms are restored before posing either rig; no focus group
 * or substitute bounds are created.
 * stage-push-bar returns the EXISTING supported corner rail mesh. Its owning
 * update restores the platform parent and original local transform/visibility,
 * including later frames on which the camera alias is no longer listed.
 */
export function stoneStageAlias(part, variant = 'stage') {
  if (!['milo', 'founder', 'sign', 'brake', 'shoe', 'hand', 'milo-face', 'founder-face', 'push-bar'].includes(part)) throw new Error('unknown actual stage alias');
  const owners = new WeakMap();
  const resolve = options => {
    if (typeof options.key !== 'string' || !keyedStages.has(options.key)) throw new Error(`actual ${part} alias requires an existing explicit stage key`);
    const state = keyedStages.get(options.key);
    if (state.variant !== variant) throw new Error('actual stage alias variant mismatch');
    return state;
  };
  return {
    kind: 'thing',
    build(options) {
      const state = resolve(options);
      const root = part === 'milo' ? state.milo?.root : part === 'founder' ? state.founder?.root : part === 'sign' ? state.sign
        : part === 'shoe' ? state.milo?.parts.legL : part === 'hand' ? state.milo?.parts.armL
        : part === 'milo-face' ? state.miloHeadPivot?.mesh : part === 'founder-face' ? state.founderHeadPivot?.mesh : part === 'push-bar' ? state.pushBar : state.pedal;
      if (!root?.isObject3D) throw new Error(`actual ${part} is absent; list its owning component and enable the real actor first`);
      owners.set(root, state); return root;
    },
    update(root, options) {
      const state = resolve(options);
      if (owners.get(root) !== state) throw new Error('actual stage alias key/root mismatch');
      if (options.gone || options.hold || options.from !== undefined || options.to !== undefined) throw new Error('actual aliases require an unheld, present object; animate through the owning stage');
      if (!state.lastOptions || (state.lastOptions.t ?? 0) !== (options.t ?? 0)) throw new Error('list/update the owning stage first in this frame before its actual-object alias');
      component.update(state.group, state.lastOptions);
    },
  };
}
