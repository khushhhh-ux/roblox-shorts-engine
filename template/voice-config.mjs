// Pure voice configuration: no environment loading, files, network or provider packages.
// sample and make use the same resolution; callers supply model names and key availability.
import { createHash } from 'node:crypto'

export const DEFAULT_VOICES = Object.freeze({ fish: 'e0fbbf9e5123434fb77c7a7eeaacb312', elevenlabs: 'pNInz6obpgDQGcFmaJgB', free: 'en-US-AnaNeural' })
export const DEFAULT_MODELS = Object.freeze({ fish: 's2.1-pro', elevenlabs: 'eleven_multilingual_v2' })
// Bump when trimming, timing or audio processing changes: old processed takes must not be reused.
export const VOICE_PROCESSING_VERSION = 2

function option(args, name) {
  const i = args.indexOf(name)
  if (i < 0) return undefined
  const value = args[i + 1]
  if (value === undefined || value.startsWith('--')) throw new Error(`${name} needs a value.`)
  return value
}

/** CLI voice/speed > beat voice > story voice > provider defaults. Model env values are supplied explicitly. */
export function resolveVoiceConfig({ story = null, beat = null, args = [], available = {}, models = {} } = {}) {
  const saved = story?.voice ?? {}, fallback = available.fish ? 'fish' : available.elevenlabs ? 'elevenlabs' : 'free'
  const storyProvider = saved.provider || fallback, provider = option(args, '--provider') || storyProvider
  if (!Object.hasOwn(DEFAULT_VOICES, provider)) throw new Error(`Unknown provider "${provider}". Use fish, elevenlabs or free.`)
  // A provider override must not send another provider's voice/model IDs to the new provider.
  const sameProvider = provider === storyProvider
  const voice = option(args, '--voice') || (sameProvider ? beat?.voice || saved.id : null) || DEFAULT_VOICES[provider]
  if (typeof voice !== 'string') throw new Error('The voice id must be a string.')
  const model = provider === 'free' ? null : (sameProvider && saved.model) || models[provider] || DEFAULT_MODELS[provider]
  if (model !== null && typeof model !== 'string') throw new Error('The voice model must be a string.')
  const speedValue = option(args, '--speed') ?? saved.speed ?? (provider === 'free' ? 1.5 : 1)
  const requestedSpeed = Number(speedValue)
  if (!['number', 'string'].includes(typeof speedValue) || String(speedValue).trim() === '' || !Number.isFinite(requestedSpeed) || requestedSpeed <= 0) throw new Error('Voice speed must be a finite number greater than zero.')
  let speed = requestedSpeed, settings, outputFormat
  if (provider === 'elevenlabs') {
    speed = Math.max(0.7, Math.min(1.2, requestedSpeed))
    settings = { speed }; outputFormat = 'mp3_44100_128'
  } else if (provider === 'free') {
    // Edge takes integer percentages: store and cache the actual rate, not an unrepresentable fraction.
    const delta = Math.round(Math.abs(requestedSpeed - 1) * 100)
    speed = 1 + (requestedSpeed > 1 ? delta : -delta) / 100
    if (speed <= 0) throw new Error('The free voice rate must remain greater than zero after rounding.')
    settings = { rate: speed === 1 ? null : `${speed > 1 ? '+' : '-'}${delta}%`, wordBoundaryEnabled: true }
    outputFormat = 'AUDIO_24KHZ_96KBITRATE_MONO_MP3'
  } else { settings = { format: 'mp3' }; outputFormat = 'mp3' }
  return { provider, voice, model, requestedSpeed, speed, postSpeed: provider === 'fish' ? speed : 1, settings, outputFormat, processingVersion: VOICE_PROCESSING_VERSION }
}

/** Only effective, non-secret values belong in timing/cache metadata and cache identity. */
export function voiceConfigMetadata(config) {
  const { provider, voice, model, speed, postSpeed, settings, outputFormat, processingVersion } = config
  return { provider, voice, model, speed, postSpeed, settings: { ...settings }, outputFormat, processingVersion }
}

const canonical = (v) => Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical(v[k])])) : v
export function voiceCacheKey(config, text) {
  return createHash('sha256').update(JSON.stringify(canonical({ ...voiceConfigMetadata(config), text }))).digest('hex').slice(0, 24)
}

export function describeVoiceConfig(config) {
  const model = config.model ? `, model ${config.model}` : ''
  const changed = config.speed !== config.requestedSpeed ? ` (requested ${config.requestedSpeed}x; ${config.provider === 'elevenlabs' ? 'ElevenLabs supports 0.7-1.2x' : 'rounded to the supported rate'})` : ''
  return `${config.provider}, voice ${config.voice}${model}, speed ${config.speed}x${changed}`
}
