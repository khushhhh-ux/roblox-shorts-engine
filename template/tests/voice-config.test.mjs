import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_VOICES, DEFAULT_MODELS, VOICE_PROCESSING_VERSION, resolveVoiceConfig, voiceConfigMetadata, voiceCacheKey, describeVoiceConfig } from '../voice-config.mjs'

// These tests import only the pure helper. No voice CLI, credentials, files or providers are loaded.
const available = { fish: true, elevenlabs: true }
const models = { fish: 'fish-test-model', elevenlabs: 'eleven-test-model' }
const text = 'Grandma waved at the bus.'
const resolve = (provider, extra = {}) => resolveVoiceConfig({ story: { voice: { provider } }, available, models, ...extra })

for (const provider of ['fish', 'elevenlabs', 'free']) {
  test(`${provider}: sample and make arguments preserve the same story configuration`, () => {
    const story = { voice: { provider, id: 'chosen-voice', model: 'chosen-model', speed: 1.1 } }
    const sample = resolveVoiceConfig({ story, available, models, args: ['--text', text, '--out', 'sample.mp3'] })
    const make = resolveVoiceConfig({ story, available, models, args: ['--pause', '0.08'] })
    assert.deepEqual(sample, make)
    assert.equal(sample.provider, provider)
    assert.equal(sample.voice, 'chosen-voice')
    assert.equal(sample.model, provider === 'free' ? null : 'chosen-model')
    assert.equal(sample.speed, 1.1)
  })
}

test('without a story, automatic selection keeps Fish, ElevenLabs, then free precedence', () => {
  for (const [ready, provider] of [[available, 'fish'], [{ elevenlabs: true }, 'elevenlabs'], [{}, 'free']]) {
    const config = resolveVoiceConfig({ available: ready })
    assert.equal(config.provider, provider)
    assert.equal(config.voice, DEFAULT_VOICES[provider])
    assert.equal(config.model, DEFAULT_MODELS[provider] ?? null)
    assert.equal(config.speed, provider === 'free' ? 1.5 : 1)
  }
})

test('a story provider wins over available providers and provider defaults are effective values', () => {
  const config = resolve('elevenlabs')
  assert.equal(config.provider, 'elevenlabs')
  assert.equal(config.model, models.elevenlabs)
  assert.deepEqual(config.settings, { speed: 1 })
  assert.equal(config.outputFormat, 'mp3_44100_128')
  assert.equal(config.postSpeed, 1)
})

test('CLI provider, voice and speed override a different story selection equally for sample and make', () => {
  const story = { voice: { provider: 'fish', id: 'fish-story-voice', model: 'fish-story-model', speed: 1.05 } }
  const overrides = ['--provider', 'elevenlabs', '--voice', 'eleven-cli-voice', '--speed', '1.15']
  const sample = resolveVoiceConfig({ story, available, models, args: ['--text', text, ...overrides] })
  const make = resolveVoiceConfig({ story, available, models, args: ['--pause', '0.08', ...overrides] })
  assert.deepEqual(sample, make)
  assert.equal(sample.provider, 'elevenlabs')
  assert.equal(sample.voice, 'eleven-cli-voice')
  assert.equal(sample.model, models.elevenlabs)
  assert.equal(sample.speed, 1.15)
})

test('a changed provider uses its own voice/model defaults instead of foreign IDs', () => {
  const story = { voice: { provider: 'fish', id: 'fish-only-voice', model: 'fish-only-model' } }, beat = { voice: 'fish-dialogue-voice' }
  const config = resolveVoiceConfig({ story, beat, available, models, args: ['--provider', 'elevenlabs'] })
  assert.equal(config.voice, DEFAULT_VOICES.elevenlabs)
  assert.equal(config.model, models.elevenlabs)
  const free = resolveVoiceConfig({ story, beat, available, models, args: ['--provider', 'free'] })
  assert.equal(free.voice, DEFAULT_VOICES.free)
  assert.equal(free.model, null)
})

test('an explicit matching provider preserves the saved voice/model', () => {
  const config = resolve('fish', { story: { voice: { provider: 'fish', id: 'saved-id', model: 'saved-model' } }, args: ['--provider', 'fish'] })
  assert.equal(config.voice, 'saved-id')
  assert.equal(config.model, 'saved-model')
})

test('beat voices work unless CLI explicitly selects a voice', () => {
  const options = { story: { voice: { provider: 'fish', id: 'narrator' } }, beat: { voice: 'grandma' }, available, models }
  assert.equal(resolveVoiceConfig(options).voice, 'grandma')
  assert.equal(resolveVoiceConfig({ ...options, args: ['--voice', 'cli-voice'] }).voice, 'cli-voice')
})

test('story model and speed override defaults, and CLI speed overrides the story', () => {
  for (const provider of ['fish', 'elevenlabs']) {
    const story = { voice: { provider, model: 'story-model', speed: 1.1 } }
    assert.equal(resolveVoiceConfig({ story, models }).model, 'story-model')
    assert.equal(resolveVoiceConfig({ story, models }).speed, 1.1)
    assert.equal(resolveVoiceConfig({ story, models, args: ['--speed', '1.05'] }).speed, 1.05)
  }
})

test('ElevenLabs clamps both ends before request settings, metadata and visible description are formed', () => {
  for (const [requested, effective] of [[0.1, 0.7], [0.7, 0.7], [1, 1], [1.2, 1.2], [1.3, 1.2]]) {
    const config = resolve('elevenlabs', { args: ['--speed', String(requested)] })
    assert.equal(config.requestedSpeed, requested)
    assert.equal(config.speed, effective)
    assert.equal(config.settings.speed, effective)
    assert.equal(voiceConfigMetadata(config).speed, effective)
    assert.match(describeVoiceConfig(config), new RegExp(`speed ${effective}x`))
    if (requested !== effective) {
      assert.ok(describeVoiceConfig(config).includes(`requested ${requested}x`))
      assert.ok(describeVoiceConfig(config).includes('ElevenLabs supports 0.7-1.2x'))
    }
  }
})

test('Fish keeps local atempo speed while Edge records its actual integer-percent rate', () => {
  const fish = resolve('fish', { args: ['--speed', '1.3'] })
  assert.equal(fish.speed, 1.3)
  assert.equal(fish.postSpeed, 1.3)
  assert.deepEqual(fish.settings, { format: 'mp3' })
  const free = resolve('free', { args: ['--speed', '1.234'] })
  assert.equal(free.speed, 1.23)
  assert.equal(free.postSpeed, 1)
  assert.deepEqual(free.settings, { rate: '+23%', wordBoundaryEnabled: true })
  assert.equal(resolve('free', { args: ['--speed', '0.876'] }).settings.rate, '-12%')
})

test('invalid provider, speeds and missing CLI values fail before synthesis', () => {
  assert.throws(() => resolve('not-a-provider'), /Unknown provider/)
  assert.throws(() => resolve('toString'), /Unknown provider/)
  for (const speed of [0, -1, NaN, Infinity, '', 'fast', true, [], {}]) {
    assert.throws(() => resolve('fish', { story: { voice: { provider: 'fish', speed } } }), /speed must be a finite number/)
  }
  for (const flag of ['--provider', '--voice', '--speed']) {
    assert.throws(() => resolve('fish', { args: [flag] }), /needs a value/)
    assert.throws(() => resolve('fish', { args: [flag, '--text', text] }), /needs a value/)
  }
})

for (const provider of ['fish', 'elevenlabs']) {
  test(`${provider}: changing its model, voice, effective speed or spoken text invalidates the take`, () => {
    const config = resolve(provider), key = voiceCacheKey(config, text)
    const changedModel = resolve(provider, { models: { ...models, [provider]: 'another-model' } })
    assert.notEqual(voiceCacheKey(changedModel, text), key)
    assert.notEqual(voiceCacheKey(resolve(provider, { args: ['--voice', 'another-voice'] }), text), key)
    assert.notEqual(voiceCacheKey(resolve(provider, { args: ['--speed', '1.1'] }), text), key)
    assert.notEqual(voiceCacheKey(config, '[scared] ' + text), key)
  })
}

test('cache identity uses effective ElevenLabs speed, not the unclamped request', () => {
  const atLimit = resolve('elevenlabs', { args: ['--speed', '1.2'] })
  for (const speed of ['1.3', '1.4']) assert.equal(voiceCacheKey(resolve('elevenlabs', { args: ['--speed', speed] }), text), voiceCacheKey(atLimit, text))
  assert.notEqual(voiceCacheKey(resolve('elevenlabs', { args: ['--speed', '1.1'] }), text), voiceCacheKey(atLimit, text))
})

test('implicit and explicit default models share a key; unrelated provider models do not affect it', () => {
  for (const provider of ['fish', 'elevenlabs']) {
    const config = resolve(provider, { models: {} })
    const explicit = resolve(provider, { models: { [provider]: DEFAULT_MODELS[provider] } })
    assert.equal(voiceCacheKey(config, text), voiceCacheKey(explicit, text))
    const other = provider === 'fish' ? 'elevenlabs' : 'fish'
    assert.equal(voiceCacheKey(config, text), voiceCacheKey(resolve(provider, { models: { [other]: 'unrelated-model' } }), text))
  }
})

test('cache identity includes effective request settings and processing version', () => {
  const config = resolve('elevenlabs'), key = voiceCacheKey(config, text)
  assert.notEqual(voiceCacheKey({ ...config, settings: { speed: 1.1 } }, text), key)
  assert.notEqual(voiceCacheKey({ ...config, processingVersion: VOICE_PROCESSING_VERSION + 1 }, text), key)
  const free = resolve('free')
  assert.equal(voiceCacheKey(free, text), voiceCacheKey({ ...free, settings: { wordBoundaryEnabled: true, rate: '+50%' } }, text))
})

test('metadata contains effective configuration only, and configuration does not mutate caller data', () => {
  const options = { story: { voice: { provider: 'elevenlabs', id: 'saved-id', speed: 1.4, stability: 0.4 } }, available, models }, before = structuredClone(options)
  const config = resolveVoiceConfig(options), metadata = voiceConfigMetadata(config)
  assert.deepEqual(options, before)
  assert.equal(metadata.speed, 1.2)
  assert.equal(metadata.model, models.elevenlabs)
  assert.deepEqual(metadata.settings, { speed: 1.2 })
  assert.equal(metadata.processingVersion, VOICE_PROCESSING_VERSION)
  assert.equal('requestedSpeed' in metadata, false)
  assert.equal('available' in metadata, false)
  assert.equal('stability' in metadata.settings, false)
  metadata.settings.speed = 0.7
  assert.equal(config.settings.speed, 1.2)
})
