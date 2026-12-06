// Pure cache inputs: browser story settings also affect pictures when absent from the compiled director plan.
import { createHash } from 'node:crypto'

export const RENDER_CACHE_VERSION = 2
const LOCAL_OR_AUDIO = new Set(['beats', 'voice', 'music', 'musicVolume', 'sound', 'sfx', 'gestures', 'loops', 'sequences'])
const json = (value) => JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v)
export const cacheFingerprint = (value) => createHash('sha256').update(json(value)).digest('hex')

export function sharedVisualStory(story) {
  // Unknown global fields are retained too: custom overlays can read env.story. Beat fields stay per line.
  const settings = Object.fromEntries(Object.entries(story).filter(([k]) => !LOCAL_OR_AUDIO.has(k)))
  // cast.js also derives character identity from the first line when no explicit seed is supplied.
  return { settings, seedLine: story.seed == null ? String(story.beats?.[0]?.line ?? '') : null }
}

export function renderCacheSettings(story, { size, fps, query = '', quality = {} }) {
  if (!Array.isArray(size) || size.length !== 2 || size.some((v) => !Number.isFinite(v) || v <= 0)) throw new Error('render cache needs the actual window.SIZE')
  // Match engine.js, including FK_Q overrides and the engine's even drawing-buffer dimensions.
  const lite = Math.min(1, Math.max(0.3, Number(new URLSearchParams(query).get('lite')) || 1))
  return {
    version: RENDER_CACHE_VERSION, story: sharedVisualStory(story), query,
    output: { width: size[0], height: size[1], drawWidth: Math.round(size[0] * lite / 2) * 2, drawHeight: Math.round(size[1] * lite / 2) * 2, lite, fps },
    quality,
  }
}

function usedAnimations(plan, line) {
  const library = plan.anim ?? {}, used = {}
  for (const shot of line?.shots ?? []) for (const person of shot.people ?? []) for (const key of person.author ?? []) {
    for (const [kind, name] of [['gestures', key.pose], ['loops', key.loop], ['sequences', key.seq]]) if (typeof name === 'string' && library[kind]?.[name]) used[`${kind}:${name}`] = library[kind][name]
  }
  return used
}

export function lineVisualFingerprint(story, plan, timing, index) {
  const line = plan.lines[index] ?? null
  return cacheFingerprint({ beat: story.beats?.[index] ?? null, line, timing, animation: usedAnimations(plan, line) })
}

export function pieceVisualFingerprint(shared, story, plan, timing, { start, end, margin = 0 }) {
  const lines = []
  timing.forEach((line, index) => {
    const until = timing[index + 1]?.start ?? line.end + 1
    if (line.start < end + margin && until > start - margin) lines.push(lineVisualFingerprint(story, plan, line, index))
  })
  return cacheFingerprint({ shared, start, end, lines }).slice(0, 12)
}
