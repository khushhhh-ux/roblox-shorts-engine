import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_VOICES } from '../voice-config.mjs'
import { voiceFixture, OFFLINE_KEYS } from './helpers/voice-cli-fixture.mjs'

const storyFor = (provider) => ({ voice: { provider, id: 'narrator', model: 'saved-model', speed: 1.1 }, beats: [
  { line: 'Take the key.', voice: 'first-speaker' },
  { line: '  [whisper] Wait,\n  the door is open!  ', voice: 'scared-kid', emotion: '[scared], fast' },
] })
const madeTiming = (fixture) => fixture.readJson('voice/timing.json')
const cacheMetadata = (fixture) => fixture.filesUnder('voice/cache').filter((f) => f.endsWith('.json'))
const assertOk = (result) => assert.equal(result.status, 0, result.errors.join('\n'))
const oneLine = (provider = 'fish') => ({ voice: { provider, id: 'narrator', speed: 1.25 }, beats: [{ line: '[quietly] Wait now.', voice: 'speaker', emotion: 'scared' }] })
const aligned = [{ text: 'Wait', start: 0.1, end: 0.35 }, { text: 'now.', start: 0.4, end: 0.7 }]

for (const provider of ['fish', 'elevenlabs', 'free']) {
  test(`${provider}: actual sample --beat and make send the same beat voice, spoken words and settings`, async () => {
    const story = storyFor(provider), fixture = voiceFixture(story, { env: OFFLINE_KEYS })
    const sample = await fixture.run('sample', ['--beat', '2', '--out', 'audition.mp3'])
    assertOk(sample)
    const make = await fixture.run('make', ['--pause', '0'])
    assertOk(make)
    assert.deepEqual(sample.tts[0], make.tts[1])
    assert.equal(sample.tts[0].voice, 'scared-kid')
    assert.equal(sample.tts[0].text, provider === 'fish' ? '[scared, fast] Wait, the door is open!' : 'Wait, the door is open!')
    assert.ok(sample.logs.some((s) => s.includes('voice scared-kid') && s.includes('speed 1.1x')))
    assert.ok(sample.logs.some((s) => s.includes('sample: beat 2')))
    if (provider === 'fish') {
      assert.equal(sample.tts[0].model, 'saved-model')
      assert.ok(sample.ffmpegCalls[0].includes('atempo=1.1'))
      assert.ok(make.ffmpegCalls.some((args) => args.some((a) => String(a).includes('atempo=1.1'))))
    } else if (provider === 'elevenlabs') assert.deepEqual(sample.tts[0].settings, { speed: 1.1 })
    else assert.deepEqual(sample.tts[0].rate, { rate: '+10%' })
    const line = madeTiming(fixture).lines[1]
    assert.equal(line.text, 'Wait, the door is open!')
    assert.equal(line.provider, provider)
    assert.equal(line.voice, 'scared-kid')
    assert.equal(line.model, provider === 'free' ? null : 'saved-model')
    assert.equal(line.speed, 1.1)
    assert.equal(line.postSpeed, provider === 'fish' ? 1.1 : 1)
    assert.deepEqual(fixture.readJson('story.json'), story)
    assert.equal(fixture.filesUnder('.').some((f) => f.endsWith('.raw.mp3')), false)
  })
}

test('actual beat auditions and make honor CLI provider/voice/speed overrides and provider model defaults', async () => {
  const fixture = voiceFixture(storyFor('fish'), { env: { ...OFFLINE_KEYS, ELEVENLABS_MODEL: 'eleven-env-model' } })
  const overrides = ['--provider', 'elevenlabs', '--voice', 'cli-speaker', '--speed', '1.3']
  const sample = await fixture.run('sample', ['--beat', '2', ...overrides])
  const make = await fixture.run('make', [...overrides, '--pause', '0'])
  assertOk(sample); assertOk(make)
  assert.deepEqual(sample.tts[0], make.tts[1])
  assert.deepEqual(sample.tts[0], { provider: 'elevenlabs', voice: 'cli-speaker', text: 'Wait, the door is open!', model: 'eleven-env-model', settings: { speed: 1.2 }, outputFormat: 'mp3_44100_128' })
  assert.ok(sample.logs.some((s) => s.includes('requested 1.3x')))
  const line = madeTiming(fixture).lines[1]
  assert.equal(line.voice, 'cli-speaker'); assert.equal(line.speed, 1.2); assert.equal(line.model, 'eleven-env-model')
})

test('an actual CLI provider override without a voice override uses its own default for a beat', async () => {
  const fixture = voiceFixture(storyFor('fish'), { env: OFFLINE_KEYS })
  const sample = await fixture.run('sample', ['--beat', '2', '--provider', 'elevenlabs'])
  const make = await fixture.run('make', ['--provider', 'elevenlabs'])
  assertOk(sample); assertOk(make)
  assert.deepEqual(sample.tts[0], make.tts[1])
  assert.equal(sample.tts[0].voice, DEFAULT_VOICES.elevenlabs)
  assert.equal(sample.tts[0].text, 'Wait, the door is open!')
})

test('ordinary --text keeps verbatim text and story configuration, and states that a beat was not selected', async () => {
  const fixture = voiceFixture(storyFor('fish'), { env: OFFLINE_KEYS }), text = ' [excited]  Keep these words! '
  const sample = await fixture.run('sample', ['--text', text])
  assertOk(sample)
  assert.equal(sample.tts[0].text, text)
  assert.equal(sample.tts[0].voice, 'narrator')
  assert.ok(sample.logs.some((s) => s.includes('sample: --text (story/default configuration; use --beat')))
  assert.equal(fixture.filesUnder('voice').length, 0)
})

test('--text still works without story.json and reports the automatic provider configuration', async () => {
  const fixture = voiceFixture(null, { env: { FISH_AUDIO_API_KEY: OFFLINE_KEYS.FISH_AUDIO_API_KEY } })
  const result = await fixture.run('sample', ['--text', 'Hello there'])
  assertOk(result)
  assert.equal(result.tts[0].voice, DEFAULT_VOICES.fish)
  assert.ok(result.logs.some((s) => s.includes('voice: fish') && s.includes('speed 1x')))
})

test('invalid or ambiguous sample selectors fail in the real CLI before synthesis or any file write', async () => {
  const invalid = [[], ['--text', 'Hello', '--beat', '1'], ['--text'], ['--text', '--out', 'a.mp3'], ['--beat'], ['--beat', '--provider', 'fish'], ['--beat', '1', '--beat', '2'], ['--text', 'one', '--text', 'two']]
  for (const n of ['0', '-1', '1.5', '3', '9007199254740993', 'NaN', 'Infinity', ' 1 ']) invalid.push(['--beat', n])
  for (const args of invalid) {
    const fixture = voiceFixture(storyFor('fish'), { env: OFFLINE_KEYS })
    const result = await fixture.run('sample', args)
    assert.equal(result.status, 1, JSON.stringify(args))
    assert.equal(result.tts.length, 0)
    assert.equal(result.requests.length, 0)
    assert.equal(result.writes.length, 0)
    assert.ok(result.errors.length)
  }
  const missingStory = await voiceFixture(null, { env: OFFLINE_KEYS }).run('sample', ['--beat', '1'])
  assert.equal(missingStory.status, 1)
  assert.match(missingStory.errors.join('\n'), /NO_STORY/)
  for (const beat of [null, {}, { line: 42 }]) {
    const result = await voiceFixture({ beats: [beat] }, { env: OFFLINE_KEYS }).run('sample', ['--beat', '1'])
    assert.equal(result.status, 1)
    assert.equal(result.tts.length, 0)
    assert.equal(result.writes.length, 0)
    assert.match(result.errors.join('\n'), /needs a string line/)
  }
})

test('fresh and cached Fish estimates print and persist their source, even when an alignment key becomes available', async () => {
  const fixture = voiceFixture(oneLine(), { env: { FISH_AUDIO_API_KEY: OFFLINE_KEYS.FISH_AUDIO_API_KEY } })
  const fresh = await fixture.run('make')
  assertOk(fresh)
  const meta = cacheMetadata(fixture)[0], saved = fixture.readJson(meta), beforeWavs = fixture.filesUnder('voice/cache').filter((f) => f.endsWith('.wav'))
  assert.equal(saved.timingSource, 'estimated')
  assert.equal(madeTiming(fixture).lines[0].timingSource, 'estimated')
  assert.ok(fresh.logs.some((s) => s.includes('timing  1/1: estimated')))
  const cached = await fixture.run('make', [], { env: OFFLINE_KEYS, forbidRequests: true })
  assertOk(cached)
  assert.equal(cached.tts.length, 0); assert.equal(cached.requests.length, 0)
  assert.ok(cached.logs.some((s) => s.startsWith('cached  1/1:')))
  assert.ok(cached.logs.some((s) => s.includes('timing  1/1: estimated')))
  assert.deepEqual(fixture.readJson(meta), saved)
  assert.deepEqual(fixture.filesUnder('voice/cache').filter((f) => f.endsWith('.wav')), beforeWavs)
})

test('automatic Fish forced alignment records its source and uses the final audio time base once', async () => {
  const fixture = voiceFixture(oneLine(), { env: OFFLINE_KEYS, alignment: aligned })
  const fresh = await fixture.run('make')
  assertOk(fresh)
  const alignmentRequest = fresh.requests.find((r) => r.url.endsWith('/forced-alignment'))
  assert.equal(alignmentRequest.options.body.get('text'), 'Wait now.')
  assert.ok(alignmentRequest.options.body.get('file').name.endsWith('.wav'))
  const line = madeTiming(fixture).lines[0]
  assert.equal(line.timingSource, 'forced-alignment')
  assert.equal(line.words[0].start, 0.1)
  assert.equal(line.words[1].end, 0.7)
  assert.equal(line.speed, 1.25)
  assert.equal(fixture.readJson(cacheMetadata(fixture)[0]).timingSource, 'forced-alignment')
  assert.ok(fresh.logs.some((s) => s.includes('timing  1/1: forced alignment (ElevenLabs)')))
  const cached = await fixture.run('make', [], { forbidRequests: true })
  assertOk(cached)
  assert.equal(cached.requests.length, 0)
  assert.equal(madeTiming(fixture).lines[0].timingSource, 'forced-alignment')
  assert.ok(cached.logs.some((s) => s.includes('timing  1/1: forced alignment')))
})

test('unavailable optional Fish alignment falls back to estimates with honest provenance', async () => {
  for (const behavior of [{ alignmentStatus: 401 }, { alignment: [] }, { alignmentError: 'offline transport failed' }]) {
    const fixture = voiceFixture(oneLine(), { env: OFFLINE_KEYS, ...behavior })
    const result = await fixture.run('make')
    assertOk(result)
    assert.equal(madeTiming(fixture).lines[0].timingSource, 'estimated')
    assert.equal(fixture.readJson(cacheMetadata(fixture)[0]).timingSource, 'estimated')
    assert.ok(result.logs.some((s) => s.includes('timing  1/1: estimated')))
  }
})

for (const provider of ['elevenlabs', 'free']) {
  test(`${provider}: real provider timestamps retain their source and effective beat configuration on cache hits`, async () => {
    const fixture = voiceFixture(oneLine(provider), { env: OFFLINE_KEYS })
    const fresh = await fixture.run('make')
    assertOk(fresh)
    assert.equal(madeTiming(fixture).lines[0].timingSource, 'provider-timestamps')
    assert.equal(madeTiming(fixture).lines[0].voice, 'speaker')
    assert.equal(madeTiming(fixture).lines[0].speed, provider === 'elevenlabs' ? 1.2 : 1.25)
    assert.equal(fixture.readJson(cacheMetadata(fixture)[0]).timingSource, 'provider-timestamps')
    assert.ok(fresh.logs.some((s) => s.includes('timing  1/1: provider timestamps')))
    const cached = await fixture.run('make', [], { forbidRequests: true })
    assertOk(cached)
    assert.equal(cached.tts.length, 0); assert.equal(cached.requests.length, 0)
    assert.ok(cached.logs.some((s) => s.includes('timing  1/1: provider timestamps')))
  })
  test(`${provider}: missing provider timestamps are labeled estimated`, async () => {
    const fixture = voiceFixture(oneLine(provider), { env: OFFLINE_KEYS, providerTimestamps: false })
    const result = await fixture.run('make')
    assertOk(result)
    assert.equal(madeTiming(fixture).lines[0].timingSource, 'estimated')
    assert.ok(result.logs.some((s) => s.includes('timing  1/1: estimated')))
  })
}

test('legacy cache entries without provenance reuse their audio and word times, and persist legacy-unknown', async () => {
  const fixture = voiceFixture(oneLine(), { env: OFFLINE_KEYS, alignment: aligned })
  assertOk(await fixture.run('make'))
  const meta = cacheMetadata(fixture)[0], old = fixture.readJson(meta), wav = meta.replace(/\.json$/, '.wav'), audioBefore = fixture.readFile(wav)
  delete old.timingSource
  old.customNote = 'preserve legacy metadata'
  fixture.writeJson(meta, old)
  const result = await fixture.run('make', [], { forbidRequests: true })
  assertOk(result)
  assert.equal(result.requests.length, 0); assert.equal(result.tts.length, 0)
  assert.equal(result.ffmpegCalls.some((args) => args.at(-1) === wav), false)
  assert.deepEqual(fixture.readFile(wav), audioBefore)
  assert.deepEqual(fixture.readJson(meta), { ...old, timingSource: 'legacy-unknown' })
  const line = madeTiming(fixture).lines[0]
  assert.equal(line.timingSource, 'legacy-unknown')
  assert.equal(line.voice, 'speaker'); assert.equal(line.speed, 1.25)
  assert.deepEqual(line.words.map(({ word, start, end }) => [word, start, end]), old.words)
  assert.ok(result.logs.some((s) => s.includes('timing  1/1: legacy unknown')))
})

test('different Fish takes keep independent forced and estimated timing provenance', async () => {
  const story = { voice: { provider: 'fish' }, beats: [{ line: 'Wait now.' }, { line: 'Go away.' }] }
  const fixture = voiceFixture(story, { env: OFFLINE_KEYS, alignment: (text) => text === 'Wait now.' ? aligned : [] })
  assertOk(await fixture.run('make'))
  assert.deepEqual(madeTiming(fixture).lines.map((l) => l.timingSource), ['forced-alignment', 'estimated'])
  const cached = await fixture.run('make', [], { forbidRequests: true })
  assertOk(cached)
  assert.ok(cached.logs.some((s) => s.includes('timing  1/2: forced alignment')))
  assert.ok(cached.logs.some((s) => s.includes('timing  2/2: estimated')))
})

test('Fish imports report and store forced versus estimated timing and effective local speed', async () => {
  for (const [alignment, source] of [[aligned, 'forced-alignment'], [[], 'estimated'], [aligned.slice(0, 1), 'estimated']]) {
    const fixture = voiceFixture(oneLine(), { env: OFFLINE_KEYS, alignment })
    assertOk(await fixture.run('chunks'))
    fixture.writeFile('voice/fish/download.mp3', Buffer.from('offline Fish download'))
    const result = await fixture.run('import', ['--speed', '1.25'])
    assertOk(result)
    assert.equal(result.tts.length, 0)
    const timing = madeTiming(fixture), line = timing.lines[0]
    assert.equal(timing.speed, 1.25); assert.equal(line.speed, 1.25); assert.equal(line.postSpeed, 1.25)
    assert.equal(line.provider, 'fish-by-hand'); assert.equal(line.voice, 'Roblox Rant')
    assert.equal(line.timingSource, source)
    assert.equal(line.words.length, 2)
    assert.ok(result.logs.some((s) => s.includes(`timing  1/1: ${source === 'forced-alignment' ? 'forced alignment' : 'estimated'}`)))
    if (source === 'forced-alignment') assert.equal(line.words[0].start, 0.032)
  }
})
