// Absolute narration-aligned controls. No previous-frame state or shot resets.
export const HUB_KEY = 'three-blinks-yard';
export const HUB_CUES = Object.freeze({
  warningStart: 0.9, hideStart: 3, hideEnd: 4.2,
  radioBlinkStart: 9.2, radioWarnStart: 11.917, redStart: 14.542,
  portalOpenStart: 15.548, portalOpenEnd: 17.1,
  emergeStart: 16.9, emergeEnd: 19.8,
  jaxBackStart: 20.037, jaxBackEnd: 20.95,
  lampAStart: 20.35, lampAHit: 21.7, lampBStart: 23.1, lampBHit: 24.415,
  traceStart: 26.345, traceEnd: 28.7, retreatStart: 29.244, retreatEnd: 31.85,
  jaxRunStart: 31.9, jaxRunEnd: 33.12, graspStart: 33.15, graspEnd: 33.55,
  pullStart: 33.58, pullEnd: 34.4, sealStart: 35.25, sealEnd: 36.16,
});
export const HUB_LAYOUT = Object.freeze({
  groundY: 0, schoolZ: -8.5, portalWidth: 6, portalHeight: 12.4,
  lampA: Object.freeze([-5, 6.3, -1]), lampB: Object.freeze([0, 6.3, -1]), lampC: Object.freeze([5, 6.3, -1]),
  bench: Object.freeze([-7.5, 0, 5]),
  repairFeet: Object.freeze([-9, 0, 6.8]), backFeet: Object.freeze([-9, 0, 8.4]),
  traceFeet: Object.freeze([1.9, 0, 7.9]), leverFeet: Object.freeze([6, 0, 5.6]),
  cabinet: Object.freeze([7.5, 1.8, 3.5]), leverPivot: Object.freeze([8.12, 3.5, 5.6]),
  // Native normal Classic shoulder-to-grip distance: .5 + .85 = 1.35.
  leverRadius: 1.35, leverContactX: -0.62,
});
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export function progress(t, start, end) { return smooth((t - start) / Math.max(0.001, end - start)); }
export function cueTimes(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('hub cues must be an absolute event-time object');
  const cues = { ...HUB_CUES, ...input };
  for (const [key, value] of Object.entries(cues)) if (!Number.isFinite(value)) throw new Error(`hub cue ${key} must be finite`);
  for (const [a, b] of [['hideStart','hideEnd'], ['portalOpenStart','portalOpenEnd'], ['emergeStart','emergeEnd'], ['jaxBackStart','jaxBackEnd'], ['lampAStart','lampAHit'], ['lampBStart','lampBHit'], ['traceStart','traceEnd'], ['retreatStart','retreatEnd'], ['jaxRunStart','jaxRunEnd'], ['graspStart','graspEnd'], ['pullStart','pullEnd'], ['sealStart','sealEnd']]) {
    if (cues[b] <= cues[a]) throw new Error(`hub cue ${b} must follow ${a}`);
  }
  if (cues.graspEnd > cues.pullStart || cues.jaxRunEnd > cues.graspStart || cues.retreatEnd > cues.sealStart || cues.pullEnd > cues.sealEnd) throw new Error('hub cues must leave arrival before grasp, grasp before pull, and retreat before sealing');
  return cues;
}
export function channel(value, t, fallback) {
  if (value === undefined) return fallback;
  if (typeof value === 'number' && Number.isFinite(value)) return clamp01(value);
  if (value && [value.from, value.to, value.at, value.duration].every(Number.isFinite) && value.duration > 0) return clamp01(value.from + (value.to - value.from) * smooth((t - value.at) / value.duration));
  throw new Error('hub channels need a finite scalar or {from,to,at,duration}');
}
function pulse(t, at, count = 3) {
  const local = t - at;
  if (local < 0 || local >= count * 0.62) return 0;
  const q = (local % 0.62) / 0.2;
  return q < 1 ? Math.sin(Math.PI * q) ** 0.35 : 0;
}
function path(t, start, end, from, to) {
  const p = progress(t, start, end), length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  return { at: from.map((x, i) => x + (to[i] - x) * p), p, distance: length * p, length, moving: p > 0 && p < 1, yaw: Math.atan2(to[0] - from[0], to[2] - from[2]) };
}
export function sampleHub(t = 0, inputCues = {}, options = {}) {
  if (!Number.isFinite(t)) throw new Error('hub time must be finite');
  const c = cueTimes(inputCues), L = HUB_LAYOUT;
  const warningPulse = Math.max(pulse(t, c.warningStart), pulse(t, c.radioBlinkStart), pulse(t, c.radioWarnStart));
  const brokenA = channel(options.brokenA, t, progress(t, c.lampAHit, c.lampAHit + 0.18));
  const brokenB = channel(options.brokenB, t, progress(t, c.lampBHit, c.lampBHit + 0.18));
  const pull = channel(options.pull, t, progress(t, c.pullStart, c.pullEnd));
  const sealed = channel(options.sealed, t, progress(t, c.sealStart, c.sealEnd));
  const opened = progress(t, c.portalOpenStart, c.portalOpenEnd);
  const opening = channel(options.opening, t, opened * (1 - 0.38 * brokenA - 0.34 * brokenB) * (1 - sealed));
  // Keep an honest full-height passage until the final seal. Opening is the
  // story state, not a uniform creature/door scale. .28 => 4.128 x 11.68.
  const portalWidth = opening < 0.28 ? 4.128 * opening / 0.28 : 3.4 + 2.6 * opening;
  const portalHeight = opening < 0.28 ? 11.68 * opening / 0.28 : 11.4 + opening;
  let route = { at: [...L.repairFeet], p: 1, distance: 0, length: 0, moving: false, yaw: Math.PI }, phase = 'repair';
  if (t >= c.jaxBackStart) { route = path(t, c.jaxBackStart, c.jaxBackEnd, L.repairFeet, L.backFeet); route.yaw = Math.PI; phase = 'back'; }
  if (t >= c.traceStart) { route = path(t, c.traceStart, c.traceEnd, L.backFeet, L.traceFeet); phase = 'trace'; }
  if (t >= c.jaxRunStart) { route = path(t, c.jaxRunStart, c.jaxRunEnd, L.traceFeet, L.leverFeet); phase = 'run'; }
  if (t >= c.jaxRunEnd) { route = { ...route, at: [...L.leverFeet], moving: false, yaw: Math.PI }; phase = t >= c.pullStart ? 'pull' : 'grasp'; }
  const grasp = channel(options.grasp, t, progress(t, c.graspStart, c.graspEnd));
  const red = channel(options.red, t, progress(t, c.redStart, c.redStart + 0.35));
  const cutoff = pull >= 0.985 ? 0 : 1;
  const radioPower = channel(options.radioPower, t, warningPulse);
  let face = phase === 'repair' ? (t >= c.radioWarnStart ? 'concerned+sadclosed' : 'focusedsquint+sadclosed') : phase === 'back' ? 'focusedsquintscared+sadclosed' : phase === 'trace' ? 'wondering+sadclosed' : 'AngrySquint+sadclosed';
  if (t >= c.sealEnd) face = 'concerned+sadclosed';
  return {
    t, cues: c, phase, route, warningPulse, hide: channel(options.hide, t, progress(t, c.hideStart, c.hideEnd)),
    red, radioPower, radioWarning: t >= c.radioWarnStart && t < c.redStart,
    brokenA, brokenB, opening, portalWidth, portalHeight, sealed, pull, grasp,
    lampPower: [(1 - brokenA) * cutoff, (1 - brokenB) * cutoff, cutoff].map(x => x * (red || (0.7 + 0.3 * warningPulse)) * (warningPulse > 0 || red > 0 ? 1 : 0.32)),
    face: options.jaxFace ?? face,
    jaxVisible: options.jaxVisible !== false, creatureVisible: options.creatureVisible !== false && t >= c.emergeStart && sealed < 0.999,
    bloom: channel(options.bloom, t, progress(t, c.emergeStart, c.emergeStart + 1.1) * (1 - progress(t, c.retreatStart, c.retreatStart + 0.55))),
    leverAngle: 70 - 45 * pull,
    tuneAngle: 70 + (phase === 'repair' && t < c.radioWarnStart ? Math.sin(t * 2.1) * 1.8 : 0),
  };
}
