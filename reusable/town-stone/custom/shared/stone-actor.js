/**
 * Project-local material effect for an EXPLICIT, real Classic normal-body character.
 * No scene search, cast registry, global hooks, replacement avatar, or posing.
 * The caller must possess the actual Classic object; normal custom build/update
 * does not receive one. See stone-stage.js for the supported prop-only prototype.
 *
 * const effect = stoneActor(actualClassic, { T });
 * effect.set({ shoes: 1, hands: 0.5, all: 0 }); // ABSOLUTE state, every frame
 * effect.restore(); // put the original materials back, including current faces
 * effect.dispose(); // restore and dispose only this effect's material clones
 *
 * all/body/head are 0..1 colour blends; shoes/hands sweep upwards through just
 * the bottom shoe/fist band. Original maps, colours and texture objects survive.
 * set() follows head-map changes made by Classic.setFace/blink/speak, whose
 * closure still refers to the original head material. Call it AFTER face work.
 * Only the calibrated native normal body is supported; other bodies fail closed.
 */

import { Classic } from '../../lib/blocky/classic.js';
import { assignIdentities } from '../../lib/blocky/facepair.js';

export const STONE_CHANNELS = Object.freeze(['all', 'shoes', 'hands', 'body', 'head']);
export const MILO_SEED = 42;
export const MILO_IDENTITY = 'classic'; // Native IDENTITIES.classic, facepair.js.
// Complete drawing-town-sol.json, read 2026-12-06. Keep this exact saved look;
// extra rig metadata (name, seed, skinKeep, identity) is supplied separately.
export const MILO_LOOK = Object.freeze({
  skin: '#925c3e', body: 'normal', scale: 1,
  hair: Object.freeze({ style: 'curlymop', color: '#171414' }),
  top: Object.freeze({ kind: 'tee', color: '#912bd8', sleeve: 0.35, print: 'none' }),
  pants: Object.freeze({ kind: 'shorts', color: '#99bcda', shoes: '#2b2c34', sole: '#ecece6' }),
  wear: Object.freeze([]),
});

export function ownedMilo({ T } = {}) {
  if (!T?.Group) throw new Error('ownedMilo requires initialized native Three/Classic');
  const look = JSON.parse(JSON.stringify(MILO_LOOK));
  const actor = Classic({ ...look, name: 'milo', seed: MILO_SEED, skinKeep: true });
  actor.identity = assignIdentities([{ name: 'milo', face: MILO_IDENTITY }], MILO_SEED).milo;
  actor.look = JSON.parse(JSON.stringify(MILO_LOOK));
  actor.root.name = 'component-owned-milo';
  actor.setFace('neutral');
  return actor;
}
const active = new WeakMap();

function amount(value, fallback = 0) {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error('stone values must be finite numbers in [0, 1]');
  }
  return value;
}

function levels(state) {
  if (typeof state === 'number') return { all: amount(state), shoes: 0, hands: 0, body: 0, head: 0 };
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('stone state must be a number or channel object');
  for (const key of Object.keys(state)) if (!STONE_CHANNELS.includes(key)) throw new Error(`unknown stone channel: ${key}`);
  return Object.fromEntries(STONE_CHANNELS.map(key => [key, amount(state[key])]));
}

// Identical to the GLSL tip mask; exported for deterministic component checks.
export function stoneTipMask(y, progress, low, high) {
  amount(progress);
  if (progress === 0 || y > high + 0.025) return 0;
  const smooth = (a, b, x) => { const f = Math.max(0, Math.min(1, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
  const front = low - 0.025 + (high - low + 0.05) * progress;
  return (1 - smooth(high - 0.025, high + 0.025, y)) * (1 - smooth(front - 0.025, front + 0.025, y));
}

function inject(source, marker, addition) {
  if (!source.includes(marker)) throw new Error(`stone shader needs ${marker}; inspect this Three version before use`);
  return source.replace(marker, `${marker}\n${addition}`);
}

function materialRecord(source, region, T) {
  if (!source?.clone || !source.color || (!source.isMeshStandardMaterial && !source.isMeshPhysicalMaterial)) {
    throw new Error('stoneActor requires Classic standard/physical surface materials');
  }
  const material = source.clone();
  const uniforms = {
    uStoneWhole: { value: 0 }, uStoneTip: { value: 0 },
    uStoneLow: { value: -1 }, uStoneHigh: { value: region === 'shoes' ? -1 + 2 * 58 / 512 : -1.16 },
    uStoneColour: { value: new T.Color('#a5a9b0') },
  };
  // The normal Classic arm is centred at -0.5, with geometry y in [-1, 1].
  // Its real fist occupies the lowest 0.30 studs, not the entire bare forearm.
  if (region === 'hands') uniforms.uStoneHigh.value = -0.70;
  const previousCompile = source.onBeforeCompile;
  const previousKey = source.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    previousCompile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = inject(shader.vertexShader, '#include <common>', 'varying float vStoneLocalY;');
    shader.vertexShader = inject(shader.vertexShader, '#include <begin_vertex>', 'vStoneLocalY = position.y;');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <common>', `
varying float vStoneLocalY;
uniform float uStoneWhole;
uniform float uStoneTip;
uniform float uStoneLow;
uniform float uStoneHigh;
uniform vec3 uStoneColour;
`);
    shader.fragmentShader = inject(shader.fragmentShader, '#include <color_fragment>', `
float stoneFront = mix(uStoneLow - 0.025, uStoneHigh + 0.025, uStoneTip);
float stoneBand = 1.0 - smoothstep(uStoneHigh - 0.025, uStoneHigh + 0.025, vStoneLocalY);
float stoneSweep = 1.0 - smoothstep(stoneFront - 0.025, stoneFront + 0.025, vStoneLocalY);
float stoneAmount = max(uStoneWhole, step(0.000001, uStoneTip) * stoneBand * stoneSweep);
float stoneLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
diffuseColor.rgb = mix(diffuseColor.rgb, uStoneColour * (0.20 + 0.95 * stoneLuma), stoneAmount);
`);
    shader.fragmentShader = inject(shader.fragmentShader, '#include <roughnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor, 0.96, stoneAmount);');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <metalnessmap_fragment>', 'metalnessFactor = mix(metalnessFactor, 0.0, stoneAmount);');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <lights_physical_fragment>', '#ifdef USE_CLEARCOAT\nmaterial.clearcoat = mix(material.clearcoat, 0.0, stoneAmount);\n#endif');
  };
  material.customProgramCacheKey = function () { return `${previousKey.call(source)}|stone-normal-v1`; };
  material.needsUpdate = true;
  return { source, material, region, uniforms };
}

export function stoneActor(character, { T } = {}) {
  if (!T?.Color || !character?.root?.isObject3D || typeof character.pose !== 'function' ||
      !character.parts?.head || !character.parts?.armR || !character.parts?.legR) {
    throw new Error('stoneActor needs T and an explicit real Classic character');
  }
  if (character.body !== 'normal') throw new Error('stoneActor is calibrated only for Classic body: normal');
  if (active.has(character.root)) throw new Error('this Classic already has an active stoneActor controller');
  const entries = [], records = [];
  let current = levels(0), disposed = false, installed = true;
  // Prepare every clone BEFORE changing the figure; an unsupported material
  // therefore cannot leave a half-converted character.
  try {
    character.root.traverse(mesh => {
      if (!mesh.isMesh || mesh === character.parts.soleL || mesh === character.parts.soleR) return;
      const region = mesh === character.parts.legL || mesh === character.parts.legR ? 'shoes'
        : mesh === character.parts.armL || mesh === character.parts.armR ? 'hands'
          : mesh === character.parts.torso ? 'body' : 'head';
      const originals = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const own = originals.map(source => materialRecord(source, region, T));
      records.push(...own);
      entries.push({ mesh, original: mesh.material, replacement: Array.isArray(mesh.material) ? own.map(x => x.material) : own[0].material });
    });
  } catch (error) { for (const record of records) record.material.dispose(); throw error; }
  for (const entry of entries) entry.mesh.material = entry.replacement;
  const controller = {
    character,
    set(state = 0) {
      if (disposed) throw new Error('stoneActor has been disposed');
      const next = levels(state); // validation completes before any mutation
      if (!installed) {
        if (active.has(character.root)) throw new Error('another stoneActor now owns this Classic');
        for (const entry of entries) entry.mesh.material = entry.replacement;
        installed = true; active.set(character.root, controller);
      }
      for (const record of records) {
        const { source, material, region, uniforms } = record;
        if (material.map !== source.map) { material.map = source.map; material.needsUpdate = true; }
        material.color.copy(source.color);
        uniforms.uStoneWhole.value = Math.max(next.all, region === 'head' ? next.head : next.body);
        uniforms.uStoneTip.value = region === 'shoes' ? next.shoes : region === 'hands' ? next.hands : 0;
      }
      current = next;
      return controller;
    },
    snapshot() { return { ...current, materialCount: records.length, installed }; },
    restore() {
      if (installed) { for (const entry of entries) entry.mesh.material = entry.original; installed = false; active.delete(character.root); }
      return controller;
    },
    dispose() { controller.restore(); if (!disposed) for (const record of records) record.material.dispose(); disposed = true; },
  };
  active.set(character.root, controller);
  return controller;
}
