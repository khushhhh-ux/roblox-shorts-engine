/**
 * Pure, bounded choreography for the REAL registered drawing-town-jax look.
 * Import offline to sample raw act keys. This file never touches a character,
 * engine registry, filesystem, renderer, or component. Time is GLOBAL seconds.
 * Main owns story.json and must emit the samples as supported act/sequence keys.
 *
 * Required component orientation: numeric facing:0 in a place with turn:0.
 * Translations are supported; nonzero component/place rotations are rejected
 * when declared. Native world-axis collision checks reject the rotated cart.
 * `handSurface` MUST be measured from the actual effect-worker push-bar mesh;
 * the requested bar dimensions alone are not evidence that a handle exists.
 * Without that measurement, full actions fail closed; sequence:'heel' works.
 *
 * The heel is the visible legR shoe's rear (negative local Z), NOT sole center.
 * The angle table was solved against actual Classic triangles clipped against
 * the actual rotating pedal/tread rectangles. Tests reject geometry drift.
 * Native act marks a >25-degree leg airborne. We never set that flag, allowances,
 * touching, riding, or visibility. The actual LEFT sole must remain planted.
 */

export const JAX_CONTACT_VERSION = 3;
export const CONTACT_CUES = Object.freeze({
  cart: Object.freeze({ start: 7.018, press: 7.138, pressEnd: 7.518, heelRelease: 7.558, heelClear: 7.778, handReach: 7.658, handContact: 7.858, push: 7.878, handRelease: 8.158, handClear: 8.258, end: 8.266, travelEnd: 8.778, footSettle: 8.388, footDown: 8.728 }),
  square: Object.freeze({ start: 21.294, heelReach: 22.014, heelContact: 22.314, tapEnd: 22.494, sameBrake: 23.347, pressBeat: 24.166, press: 24.326, pressEnd: 24.606, heelRelease: 24.686, heelClear: 24.906, handReach: 24.666, handContact: 24.946, push: 24.966, handRelease: 25.400, handClear: 25.560, rollBeat: 25.649, end: 26.601, travelEnd: 26.601, footSettle: 25.600, footDown: 26.100 }),
});

export const CONTACT_LAYOUT = Object.freeze({
  stage: Object.freeze({ pedal: Object.freeze([4.22, 0.38, 2.27]), at: Object.freeze([5.25, 3.61]), requestedBar: Object.freeze({ center: Object.freeze([4.655, 2.20, 2.11]), size: Object.freeze([0.16, 0.20, 0.70]) }) }),
  delivery: Object.freeze({ pedal: Object.freeze([4.62, 0.38, 1.97]), at: Object.freeze([5.65, 3.31]), requestedBar: Object.freeze({ center: Object.freeze([5.055, 2.20, 1.81]), size: Object.freeze([0.16, 0.20, 0.70]) }) }),
});

// brake = index/64; exact mesh contact angle, in degrees. +0.08 degrees
// provides a ~0.0016-stud surface seam rather than interpenetrating triangles.
const HEEL_ANGLES = Object.freeze([48.587467848,48.460546710,48.332453686,48.204067891,48.075054564,47.944887433,47.813560323,47.681066893,47.547400639,47.412554883,47.276522773,47.139297276,47.000871171,46.861237046,46.720387290,46.578314087,46.435009412,46.290465021,46.144672448,45.997622992,45.849307716,45.699717434,45.548842707,45.396673831,45.243200828,45.088413440,44.932301117,44.774853005,44.616057938,44.455904428,44.294380647,44.131474422,43.960439114,43.777481072,43.592358059,43.405043299,43.215509101,43.023726812,42.829666777,42.633298288,42.434589537,42.233507561,42.030018186,41.825538471,41.621348079,41.415516144,41.207840279,40.995602116,40.780181012,40.561488197,40.339430460,40.113909843,39.884823297,39.652062310,39.415512496,39.175053147,38.930556736,38.681888369,38.428905183,38.171455669,37.909378932,37.525455629,37.099877506,36.669590493,36.234647675]);
// Actual sagittal points on the rounded native arm's lower/front mesh, inside
// the fist band. They lie on triangle edges spanning the bar's width. The real
// grip is [0,-0.85,0] in this SAME arm mesh; no independent imitation hand.
const FIST_FRONT = Object.freeze([[-0.8799999952316284, 0.4950000047683716], [-0.9179473519325256, 0.4888419806957245], [-0.9465640187263489, 0.4748460352420807], [-0.9648528099060059, 0.45985281467437744]]);
const radians = x => x * Math.PI / 180;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { const f = clamp(x); return f * f * (3 - 2 * f); };
const ramp = (t, a, b) => smooth((t - a) / (b - a));
const mix = (a, b, f) => a + (b - a) * f;
const finite = (x, name) => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new TypeError(`${name} must be finite`); return x; };
function vector(value, count, name) {
  if (!Array.isArray(value) || value.length !== count) throw new TypeError(`${name} needs ${count} finite numbers`);
  return value.map((x, i) => finite(x, `${name}[${i}]`));
}

export function heelContactAngle(brake) {
  finite(brake, 'brake'); if (brake < 0 || brake > 1) throw new RangeError('brake must be in [0,1]');
  const x = brake * 64, i = Math.min(63, Math.floor(x));
  return mix(HEEL_ANGLES[i], HEEL_ANGLES[i + 1], x - i) + 0.08;
}

function handAngle(distanceFromShoulderLine) {
  const forward = degrees => { const a = radians(degrees); return Math.max(...FIST_FRONT.map(([y, z]) => (0.5 - y) * Math.sin(a) + z * Math.cos(a))); };
  if (distanceFromShoulderLine < forward(0) || distanceFromShoulderLine > forward(18)) throw new RangeError('push exceeds the measured 0..18 degree fist/handle reach; shorten contact, do not slide support feet');
  let low = 0, high = 18;
  for (let n = 0; n < 36; n++) { const a = (low + high) / 2; if (forward(a) < distanceFromShoulderLine) low = a; else high = a; }
  return (low + high) / 2;
}

function verifyHandSurface(surface, layout) {
  if (!surface || surface.measured !== true) throw new Error('Full push needs handSurface:{measured:true,center,size} from an actual corner push-bar mesh. Current low deck/remote cart handle is not a contact anchor.');
  const center = vector(surface.center, 3, 'handSurface.center'), size = vector(surface.size, 3, 'handSurface.size');
  if (size.some(x => x <= 0)) throw new RangeError('handSurface.size must be positive');
  const requested = layout.requestedBar;
  for (let i = 0; i < 3; i++) if (Math.abs(center[i] - requested.center[i]) > 0.015 || Math.abs(size[i] - requested.size[i]) > 0.015) throw new RangeError('Push-bar geometry changed; recalibrate against actual mesh before use');
  return { center, size };
}

/**
 * sequence: 'heel' (square discovery/hold only), 'square' (complete action),
 * or 'cart' (continuous 1.248s demo, then coast/settle into the wake-up beat).
 * at:[x,z] describes the COMPONENT's mark WITHIN the place, not Jax and not the
 * place's global origin. Component facing and optional placeTurn must be 0;
 * callers must also keep the actual place turn at 0. Native blocking adds the
 * place origin once. For a component at [0,0] in the square at world X=300,
 * leave at:[0,0] here; do not pass [300,0] and add the place origin twice.
 * travelDistance is deliberately restricted to the verified -1.2 local X.
 * Returned pose/drop/slide fit raw act; blocking fits native directed blocking.
 */
export function contactPlan(t, options = {}) {
  finite(t, 't');
  const sequence = options.sequence ?? 'heel';
  if (!['heel', 'square', 'cart'].includes(sequence)) throw new RangeError('sequence must be heel, square, or cart');
  if (options.travelDistance !== undefined && options.travelDistance !== -1.2) throw new RangeError('Only verified -1.2 local-X travel is supported');
  const cart = sequence === 'cart', full = sequence !== 'heel', layout = CONTACT_LAYOUT[cart ? 'delivery' : 'stage'];
  const cues = CONTACT_CUES[cart ? 'cart' : 'square'];
  const origin = vector(options.at ?? [0, 0], 2, 'at'), yaw = finite(options.facing ?? 0, 'facing');
  const placeTurn = finite(options.placeTurn ?? 0, 'placeTurn');
  if (yaw !== 0 || placeTurn !== 0) throw new RangeError('Native contact supports only component facing:0 and placeTurn:0; nonzero rotations require separate calibration and native collision verification');
  const surface = full ? verifyHandSurface(options.handSurface, layout) : null;
  const now = Math.max(cues.start, t);
  let brake, heel, phase;
  if (cart) {
    brake = ramp(now, cues.press, cues.pressEnd);
    heel = heelContactAngle(brake);
    phase = now < cues.press ? 'heel-contact' : now < cues.pressEnd ? 'brake-press' : 'brake-released';
  } else {
    brake = 0.12 * ramp(now, cues.heelContact, cues.tapEnd);
    if (full) brake = mix(0.12, 1, ramp(now, cues.press, cues.pressEnd));
    // Before the press word, retain the accidental partial tap exactly.
    if (full && now < cues.press) brake = 0.12 * ramp(now, cues.heelContact, cues.tapEnd);
    heel = heelContactAngle(brake);
    if (now < cues.heelContact) heel = mix(54, heelContactAngle(0), ramp(now, cues.heelReach, cues.heelContact));
    phase = now < cues.heelContact ? 'heel-anticipation' : now < cues.tapEnd ? 'heel-tap' : 'same-brake-hold';
    if (full && now >= cues.press) phase = now < cues.pressEnd ? 'brake-press' : 'brake-released';
  }
  let distance = 0, arm = [-12, 6], heelContact = now >= (cart ? cues.start : cues.heelContact), handContact = false;
  if (full) {
    // Release the real heel BEFORE rolling; the body/support foot never follows.
    heel = mix(heel, 54, ramp(now, cues.heelRelease, cues.heelClear));
    if (now >= cues.heelRelease) heelContact = false;
    // A rigid Classic sole at 6..20 degrees sweeps below the floor; native
    // direct.done would lift the WHOLE actor and unplant the support foot.
    // End with the working heel poised at 26 degrees (sole ~0.005 above floor),
    // ready for the next tap. Main can put it flat on a later cut. No flags or
    // floor/collision settings are changed to preserve this real support.
    heel = mix(heel, 26, ramp(now, cues.footSettle, cues.footDown));
    distance = -1.2 * ramp(now, cues.push, cues.travelEnd);
    const reachDistance = -1.2 * ramp(Math.min(now, cues.handRelease), cues.push, cues.travelEnd);
    const faceX = surface.center[0] + surface.size[0] / 2 + reachDistance;
    const contactAngle = handAngle(layout.at[0] - faceX - 0.002);
    const reach = ramp(now, cues.handReach, cues.handContact);
    arm = [mix(-12, contactAngle, reach), mix(6, 0, reach)];
    handContact = now >= cues.handContact && now <= cues.handRelease;
    // After release, freeze the last contacted reach while retracting. Do not
    // solve an impossible long arm extension to follow the entire 1.2-stud roll.
    if (now > cues.handRelease) {
      const lastDistance = -1.2 * ramp(cues.handRelease, cues.push, cues.travelEnd);
      const lastAngle = handAngle(layout.at[0] - (surface.center[0] + surface.size[0] / 2 + lastDistance) - 0.002);
      const release = ramp(now, cues.handRelease, cues.handClear);
      arm = [mix(lastAngle, -12, release), 6 * release];
    }
    if (now >= cues.heelRelease) phase = 'heel-release';
    if (now >= cues.handReach) phase = 'hand-approach';
    if (now >= cues.handContact) phase = 'hand-contact';
    if (now >= cues.push) phase = 'short-push';
    if (now > cues.handRelease) phase = 'hand-release';
    if (now >= cues.handClear) phase = 'coast';
    if (now >= cues.footDown) phase = now >= cues.travelEnd ? 'heel-poised' : 'coast-heel-poised';
  }
  const c = Math.cos(radians(yaw)), s = Math.sin(radians(yaw));
  const at = [origin[0] + layout.at[0] * c + layout.at[1] * s, origin[1] - layout.at[0] * s + layout.at[1] * c];
  const facing = yaw - 90;
  const pose = { armL: [0, 5], armR: arm, legL: [0, 0], legR: [heel, 0], torso: [0, 0, 0], head: [0, 0, 0] };
  const drop = 0, slide = [0, 0];
  return {
    version: JAX_CONTACT_VERSION, sequence, t, phase,
    blocking: { at, pose: 'stand', facing }, facing, pose, drop, slide,
    act: { pose: clonePose(pose), drop, slide: [0, 0], ease: 'cut' },
    thing: { brake, travel: distance, leafReveal: cart ? 0 : ramp(now, cues.heelContact, cues.tapEnd) },
    contacts: { support: 'soleL', heel: heelContact, hand: handContact, handSide: 'R' },
  };
}

function clonePose(pose) { return Object.fromEntries(Object.entries(pose).map(([key, value]) => [key, [...value]])); }

/** Numeric raw-act sequence for one shot. Supply ABSOLUTE shot bounds; emitted
 * `t` is relative to shot start, but samples land on the GLOBAL render-frame
 * grid. Sampling shot-relative 1/30 steps lags the component's global ramp when
 * a measured speech boundary is not frame-aligned. Exact cue/endpoint samples
 * are also included. No registry mutation or runtime hooks are used.
 */
export function contactKeys(start, end, options = {}) {
  finite(start, 'start'); finite(end, 'end');
  if (end <= start || end - start > 8) throw new RangeError('Choose a shot interval in (0,8] seconds');
  const fps = options.fps ?? 30; if (fps !== 30) throw new RangeError('Contact calibration is sampled at 30 fps');
  const times = [start, end];
  for (let frame = Math.ceil(start * fps); frame <= Math.floor(end * fps); frame++) times.push(frame / fps);
  const cues = CONTACT_CUES[options.sequence === 'cart' ? 'cart' : 'square'];
  for (const cue of Object.values(cues)) if (cue > start && cue < end) times.push(cue);
  const unique = [...new Map(times.sort((a, b) => a - b).map(t => [t.toFixed(10), t])).values()];
  return unique.map(t => ({ t: t - start, ...contactPlan(t, options).act }));
}

/** Supported component channel options for a shot starting at absolute time t.
 * Put these on the actual has entry, with the SAME at and numeric facing on all
 * shots. Values continue across cuts by the global clock; no per-frame hook.
 */
export function contactComponentOptions(t, { sequence = 'heel' } = {}) {
  finite(t, 't');
  if (!['heel', 'square', 'cart'].includes(sequence)) throw new RangeError('sequence must be heel, square, or cart');
  const cart = sequence === 'cart', cues = CONTACT_CUES[cart ? 'cart' : 'square'];
  const brake = cart
    ? { from: 0, to: 1, at: cues.press, duration: cues.pressEnd - cues.press }
    : sequence === 'square' && t >= cues.pressBeat
      ? { from: 0.12, to: 1, at: cues.press, duration: cues.pressEnd - cues.press }
      : { from: 0, to: 0.12, at: cues.heelContact, duration: cues.tapEnd - cues.heelContact };
  return {
    clock: 'global', brake,
    leafReveal: cart ? 0 : { from: 0, to: 1, at: cues.heelContact, duration: cues.tapEnd - cues.heelContact },
    travel: sequence === 'heel' ? 0 : { distance: -1.2, at: cues.push, duration: cues.travelEnd - cues.push },
  };
}
