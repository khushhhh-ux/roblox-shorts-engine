import assert from 'node:assert/strict'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { spawnSync as SPAWN } from 'node:child_process'
import cp from 'node:child_process'
import http from 'node:http'
import https from 'node:https'
import http2 from 'node:http2'
import net from 'node:net'
import tls from 'node:tls'
import dgram from 'node:dgram'
import dns from 'node:dns'
import workers from 'node:worker_threads'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const state = globalThis[Symbol.for('town-short.synthetic-sentinels')]
assert.ok(state, 'sentinel preload must run first')
const aliasBefore = SPAWN
if (process.argv.includes('--late')) {
  assert.equal(globalThis[Symbol.for('town-short.planner-offline-guard')], undefined)
  await import('../planner-offline-guard.mjs')
  assert.notEqual(SPAWN, aliasBefore, 'syncBuiltinESMExports updates an already imported named SPAWN binding')
}
const guard = globalThis[Symbol.for('town-short.planner-offline-guard')]
assert.equal(guard.root, ROOT)
assert.equal(guard.nativeOfflineOption, false)
const failures = (run, code = 'ERR_PLANNER_OFFLINE') => assert.throws(run, { code })
let exactFetchResults = 0
function failedFetch(run) {
  const result = run()
  assert.equal(result.status, 1)
  assert.equal(result.pid, 0)
  assert.equal(result.error.code, 'ERR_PLANNER_OFFLINE')
  assert.match(String(result.stderr), /blocked before execution/)
  exactFetchResults++
}
failedFetch(() => SPAWN(process.execPath, ['pf.mjs', 'get', 'synthetic-room-001'], { stdio: 'ignore' }))
const { spawnSync } = await import('node:child_process')
failedFetch(() => spawnSync(process.execPath, ['sk.mjs', 'get', 'synthetic-furniture'], { stdio: 'ignore' }))
failedFetch(() => SPAWN(process.execPath, [path.join(ROOT, 'sk.mjs'), 'get', 'synthetic-prop'], { cwd: ROOT, encoding: 'utf8' }))
const require = createRequire(import.meta.url)
failedFetch(() => require('node:child_process').spawnSync(process.execPath, ['./pf.mjs', 'get', 'synthetic-cjs'], { cwd: ROOT }))
failedFetch(() => spawnSync(process.execPath, ['pf.mjs', 'get', 'https://invalid.test/model?token=do-not-record', 'bad\nidentifier'], { cwd: ROOT }))
for (const name of ['spawn', 'execFile', 'execFileSync']) failures(() => cp[name](process.execPath, ['sk.mjs', 'get', 'synthetic-other-api'], { cwd: ROOT }))
failures(() => cp.fork(path.join(ROOT, 'pf.mjs'), ['get', 'synthetic-fork']))
for (const name of ['exec', 'execSync']) failures(() => cp[name]('synthetic-command-never-executed'))
failures(() => cp.spawnSync(process.execPath, ['not-pf.mjs', 'get', 'not-a-model-download']))
failures(() => cp.spawnSync(process.execPath, ['pf.mjs', 'search', 'not-a-get']))
failures(() => new cp.ChildProcess().spawn({ file: process.execPath, args: [] }))

const network = 'ERR_PLANNER_OFFLINE_NETWORK'
for (const run of [
  () => http.get('http://invalid.test'), () => http.request('http://invalid.test'),
  () => https.get('https://invalid.test'), () => https.request('https://invalid.test'),
  () => http2.connect('https://invalid.test'), () => net.connect(9, 'invalid.test'),
  () => net.createConnection(9, 'invalid.test'), () => new net.Socket().connect(9, 'invalid.test'),
  () => net.createServer().listen(0), () => tls.connect(9, 'invalid.test'),
  () => dgram.createSocket('udp4'), () => dns.lookup('invalid.test', () => {}),
  () => dns.resolve4('invalid.test', () => {}), () => new dns.Resolver().resolve4('invalid.test', () => {}),
  () => new workers.Worker('synthetic-never-started.js'),
]) failures(run, network)
if (typeof globalThis.WebSocket === 'function') failures(() => new WebSocket('ws://invalid.test'), network)
await assert.rejects(() => fetch('https://invalid.test'), { code: network })
await assert.rejects(() => dns.promises.lookup('invalid.test'), { code: network })
await assert.rejects(() => new dns.promises.Resolver().resolve4('invalid.test'), { code: network })
const shared = ['audio', 'faces', 'fonts', 'hair', 'kits', 'lib', 'outfits', 'styles', 'textures', 'vehicles', 'node_modules']
for (const name of shared) failures(() => fs.writeFileSync(path.join(ROOT, name, '.guard-never-write'), 'never'), 'ERR_PLANNER_READ_ONLY')
failures(() => fs.writeFileSync(path.resolve(ROOT, '../.guard-never-write'), 'never'), 'ERR_PLANNER_READ_ONLY')
failures(() => fs.writeFileSync(path.join(ROOT, 'kits/kenney/.guard-never-write'), 'never'), 'ERR_PLANNER_READ_ONLY')
await assert.rejects(() => fsp.writeFile(path.join(ROOT, 'lib/.guard-never-write'), 'never'), { code: 'ERR_PLANNER_READ_ONLY' })
const sharedHandle = await fsp.open(path.join(ROOT, 'lib/.guard-never-write'), 'r')
await assert.rejects(() => sharedHandle.chmod(0o600), { code: 'ERR_PLANNER_READ_ONLY' })
await assert.rejects(() => sharedHandle.writeFile('never'), { code: 'ERR_PLANNER_READ_ONLY' })
failures(() => sharedHandle.createWriteStream(), 'ERR_PLANNER_READ_ONLY')
await sharedHandle.close()
// Both the default fs object and a new ESM import must retain the same protection.
const { writeFileSync } = await import('node:fs')
failures(() => writeFileSync(path.join(ROOT, 'lib/.guard-never-write'), 'never'), 'ERR_PLANNER_READ_ONLY')
const audit = fs.readFileSync(guard.auditFile, 'utf8')
const events = audit.trim().split('\n').map((line) => JSON.parse(line))
assert.equal(events.filter((event) => event.kind === 'model-download').length, 9)
assert.ok(events.some((event) => event.modelIds?.includes('[redacted-invalid-model-id]')))
assert.ok(events.some((event) => event.fetcher === 'pf.mjs'))
assert.ok(events.some((event) => event.fetcher === 'sk.mjs'))
assert.ok(!audit.includes('do-not-record'))
assert.ok(!audit.includes('invalid.test'))
assert.ok(!audit.includes('bad\\nidentifier'))
assert.deepEqual(state, { childLaunches: 0, networkCalls: 0, unsafeWrites: 0 })
assert.equal(process.exitCode, 1, 'blocked attempts make a normally returning planner nonzero')
console.log('NEED: synthetic diagnostic preserved')
console.error('PLAN-SCENE: synthetic diagnostic preserved')
// End this synthetic test successfully; it did not import or run the planner.
process.exitCode = 0
console.log(JSON.stringify({ mode: process.argv.includes('--late') ? 'late-import-live-binding' : 'node-preload', passed: true, exactFetchResults, modelDownloadAuditEvents: 9, sentinelsReached: state, originalNeedOutputUntouched: true }))
