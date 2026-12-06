// Execute the actual voice.mjs command dispatch with in-memory files and synthetic audio.
// Only module loading is rewritten for vm.Script: no production CLI branch is replaced.
// No real environment, provider package, subprocess, credential file or network is accessible.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { PassThrough } from 'node:stream'
import * as config from '../../voice-config.mjs'

const voiceUrl = new URL('../../voice.mjs', import.meta.url)
const source = fs.readFileSync(voiceUrl, 'utf8')
const program = source.replace(/^import .+ from .+$/gm, '').replaceAll('import.meta.url', '__voiceUrl').replace(/\bimport\(/g, '__providerImport(')
const script = new vm.Script(`(async () => {\n${program}\n})()`, { filename: fileURLToPath(voiceUrl) })
const audio = Buffer.from('offline synthetic MP3 fixture; decoding is stubbed')
const SR = 16000

function wav(duration) {
  const samples = Math.round(44100 * duration), b = Buffer.alloc(44 + samples * 2)
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34)
  b.write('data', 36); b.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++) b.writeInt16LE(Math.round(Math.sin(i * 0.1) * 3000), 44 + i * 2)
  return b
}

function characterTiming(text) {
  const characters = [...text]
  return { characters, character_start_times_seconds: characters.map((_, i) => 0.1 + i * 0.02), character_end_times_seconds: characters.map((_, i) => 0.12 + i * 0.02) }
}

class CliExit extends Error {
  constructor(status) { super(`CLI exited with ${status}`); this.status = status }
}

export function voiceFixture(story = null, defaults = {}) {
  const project = path.resolve('offline-voice-project'), files = new Map(), directories = new Set([project])
  const resolve = (f) => path.resolve(project, String(f))
  let clock = 0
  function writeFile(f, value) {
    const key = resolve(f)
    files.set(key, { data: Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(String(value)), mtimeMs: ++clock })
    directories.add(path.dirname(key))
  }
  function readFile(f, encoding) {
    const entry = files.get(resolve(f))
    if (!entry) throw new Error(`ENOENT in offline fixture: ${f}`)
    return encoding ? entry.data.toString(encoding) : Buffer.from(entry.data)
  }
  const readJson = (f) => JSON.parse(readFile(f, 'utf8'))
  const writeJson = (f, value) => writeFile(f, JSON.stringify(value))
  if (story) writeJson('story.json', story)

  async function run(command, args = [], overrides = {}) {
    const behavior = { ...defaults, ...overrides }
    const logs = [], errors = [], requests = [], tts = [], ffmpegCalls = [], spawnCalls = [], writes = []
    const env = { ...defaults.env, ...overrides.env }
    const result = { status: 0, logs, errors, requests, tts, ffmpegCalls, spawnCalls, writes }
    const fakeFs = {
      existsSync: (f) => files.has(resolve(f)) || directories.has(resolve(f)),
      readFileSync: readFile,
      writeFileSync(f, value) { writes.push(resolve(f)); writeFile(f, value) },
      mkdirSync: (f) => directories.add(resolve(f)),
      rmSync: (f) => files.delete(resolve(f)),
      readdirSync: (f) => [...files.keys()].filter((key) => path.dirname(key) === resolve(f)).map((key) => path.basename(key)),
      statSync(f) {
        const entry = files.get(resolve(f))
        if (!entry) throw new Error(`ENOENT in offline fixture: ${f}`)
        return { mtimeMs: entry.mtimeMs }
      },
    }
    async function ffmpeg(...args) {
      ffmpegCalls.push(args)
      const out = args.at(-1)
      if (out.endsWith('.wav')) {
        const at = args.indexOf('-t'), duration = at >= 0 ? Number(args[at + 1]) : 1
        fakeFs.writeFileSync(out, wav(duration))
      } else if (out.endsWith('.mp3')) fakeFs.writeFileSync(out, audio)
      else throw new Error(`Unstubbed ffmpeg output: ${out}`)
    }
    function spawnSync(command, args) {
      if (command !== 'offline-ffmpeg' || args.at(-1) !== '-') throw new Error('A real subprocess was requested in the offline fixture')
      spawnCalls.push(args)
      const pcm = new Float32Array(SR)
      for (let i = 0; i < pcm.length; i++) pcm[i] = Math.sin(i * 0.1) * 0.1
      return { status: 0, stdout: Buffer.from(pcm.buffer) }
    }
    async function fetch(url, options) {
      requests.push({ url, options })
      if (behavior.forbidRequests) throw new Error(`Unexpected provider request: ${url}`)
      if (url === 'https://api.elevenlabs.io/v1/forced-alignment') {
        if (behavior.alignmentError) throw new Error(behavior.alignmentError)
        const status = behavior.alignmentStatus ?? 200
        const words = typeof behavior.alignment === 'function' ? behavior.alignment(options.body.get('text')) : behavior.alignment ?? []
        return { ok: status === 200, status, json: async () => ({ words }) }
      }
      const body = JSON.parse(options.body)
      if (url === 'https://api.fish.audio/v1/tts') {
        tts.push({ provider: 'fish', text: body.text, voice: body.reference_id, model: options.headers.model, settings: { format: body.format } })
        return { ok: true, arrayBuffer: async () => audio }
      }
      if (url.startsWith('https://api.elevenlabs.io/v1/text-to-speech/')) {
        const u = new URL(url)
        tts.push({ provider: 'elevenlabs', text: body.text, voice: u.pathname.split('/').at(-2), model: body.model_id, settings: body.voice_settings, outputFormat: u.searchParams.get('output_format') })
        return { ok: true, json: async () => ({ audio_base64: audio.toString('base64'), alignment: behavior.providerTimestamps === false ? {} : characterTiming(body.text) }) }
      }
      throw new Error(`Unstubbed URL: ${url}`)
    }
    async function providerImport(specifier) {
      if (specifier !== 'msedge-tts') throw new Error(`Unstubbed provider import: ${specifier}`)
      class MsEdgeTTS {
        async setMetadata(voice, outputFormat, settings) { this.config = { voice, outputFormat, settings } }
        async toStream(text, rate) {
          if (behavior.forbidRequests) throw new Error('Unexpected free voice request')
          tts.push(structuredClone({ provider: 'free', text, ...this.config, rate }))
          const audioStream = new PassThrough(), metadataStream = new PassThrough()
          const bounds = behavior.providerTimestamps === false ? [] : text.split(/\s+/).filter(Boolean).map((word, i) => ({ Type: 'WordBoundary', Data: { text: { Text: word }, Offset: 1e6 + i * 2e6, Duration: 1e6 } }))
          metadataStream.end(JSON.stringify({ Metadata: bounds }))
          audioStream.end(audio)
          return { audioStream, metadataStream }
        }
        close() {}
      }
      return { MsEdgeTTS, OUTPUT_FORMAT: { AUDIO_24KHZ_96KBITRATE_MONO_MP3: 'offline-edge-output' } }
    }
    const sandbox = {
      fs: fakeFs, os: { homedir: () => path.join(project, 'offline-home') }, path, fileURLToPath, spawnSync, ffmpeg, ffmpegPath: async () => 'offline-ffmpeg',
      DEFAULT_VOICE: config.DEFAULT_VOICES, resolveVoiceConfig: config.resolveVoiceConfig, voiceConfigMetadata: config.voiceConfigMetadata, voiceCacheKey: config.voiceCacheKey, describeVoiceConfig: config.describeVoiceConfig,
      __voiceUrl: voiceUrl.href, __providerImport: providerImport,
      process: { cwd: () => project, argv: ['node', 'voice.mjs', command, ...args], env, exit(status) { throw new CliExit(status) } },
      console: { log: (...values) => logs.push(values.join(' ')), error: (...values) => errors.push(values.join(' ')) },
      fetch, Buffer, URL, FormData, Blob, AbortSignal,
      // --wait is outside this fixture's scope and must not make a test wait accidentally.
      setTimeout() { throw new Error('Unexpected waiting in an offline CLI test') },
    }
    try { await script.runInNewContext(sandbox) } catch (e) { if (e instanceof CliExit) result.status = e.status; else throw e }
    return result
  }
  return { project, run, readJson, writeJson, readFile, writeFile, filesUnder: (dir) => [...files.keys()].filter((f) => f.startsWith(resolve(dir) + path.sep)).sort() }
}

export const OFFLINE_KEYS = Object.freeze({ FISH_AUDIO_API_KEY: 'offline-fish-key', ELEVENLABS_API_KEY: 'offline-eleven-key' })
