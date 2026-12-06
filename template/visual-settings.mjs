// Resolve renderer look settings. The exact "natural" string stays on story.json for engine.js.
import { checkTaste } from './taste.mjs'

export function resolveVisualSettings(look, taste = {}) {
  const inherited = { ...(taste.look ?? {}), ...(taste.camera ?? {}) }
  if (look == null || look === 'natural') return inherited
  if (typeof look !== 'object' || Array.isArray(look)) throw new Error('look: use "natural" or an object of look settings (grade, saturation, contrast, warmth, brightness, bloom, ambient, bounce, sun, blur, time)')
  const bad = checkTaste({ look })
  if (bad.length) throw new Error(`look:\n  ${bad.join('\n  ')}`)
  return { ...inherited, ...look }
}
