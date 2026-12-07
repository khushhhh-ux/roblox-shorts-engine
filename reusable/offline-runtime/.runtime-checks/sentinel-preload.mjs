// Test-only: replace native process/network entry points BEFORE the guard loads.
// A guard regression must hit a harmless throwing sentinel, never a fetcher.
import cp from 'node:child_process'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import http from 'node:http'
import https from 'node:https'
import http2 from 'node:http2'
import net from 'node:net'
import tls from 'node:tls'
import dgram from 'node:dgram'
import dns from 'node:dns'
import workers from 'node:worker_threads'
import inspector from 'node:inspector'
import { syncBuiltinESMExports } from 'node:module'

const state = { childLaunches: 0, networkCalls: 0, unsafeWrites: 0 }
const sentinel = (type) => function () { state[type]++; throw Object.assign(new Error(`Synthetic sentinel reached: ${type}`), { code: 'ERR_SYNTHETIC_UNGUARDED' }) }
for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) cp[name] = sentinel('childLaunches')
cp.ChildProcess.prototype.spawn = sentinel('childLaunches')
for (const [module, names] of [
  [http, ['request', 'get']], [https, ['request', 'get']], [http2, ['connect']],
  [net, ['connect', 'createConnection']], [tls, ['connect']], [dgram, ['createSocket']],
  [inspector, ['open']],
]) for (const name of names) module[name] = sentinel('networkCalls')
net.Socket.prototype.connect = sentinel('networkCalls')
net.Server.prototype.listen = sentinel('networkCalls')
dgram.Socket.prototype.send = sentinel('networkCalls')
dgram.Socket.prototype.connect = sentinel('networkCalls')
for (const name of ['lookup', 'lookupService', 'resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCaa', 'resolveCname', 'resolveMx', 'resolveNaptr', 'resolveNs', 'resolvePtr', 'resolveSoa', 'resolveSrv', 'resolveTxt', 'resolveTlsa', 'reverse']) {
  if (typeof dns[name] === 'function') dns[name] = sentinel('networkCalls')
  if (typeof dns.promises[name] === 'function') dns.promises[name] = sentinel('networkCalls')
  if (typeof dns.Resolver.prototype[name] === 'function') dns.Resolver.prototype[name] = sentinel('networkCalls')
  if (typeof dns.promises.Resolver.prototype[name] === 'function') dns.promises.Resolver.prototype[name] = sentinel('networkCalls')
}
globalThis.fetch = sentinel('networkCalls')
for (const name of ['WebSocket', 'EventSource']) if (typeof globalThis[name] === 'function') globalThis[name] = class { constructor() { sentinel('networkCalls')() } }
workers.Worker = class { constructor() { sentinel('networkCalls')() } }
for (const [module, name] of [[fs, 'writeFileSync'], [fs, 'writeFile'], [fsp, 'writeFile']]) {
  const native = module[name].bind(module)
  module[name] = function (file, ...args) {
    if (String(file).includes('.guard-never-write')) return sentinel('unsafeWrites')()
    return native(file, ...args)
  }
}
const nativeOpen = fsp.open.bind(fsp)
fsp.open = async function (file, ...args) {
  if (!String(file).includes('.guard-never-write')) return nativeOpen(file, ...args)
  return { fd: -987, chmod: sentinel('unsafeWrites'), writeFile: sentinel('unsafeWrites'), createWriteStream: sentinel('unsafeWrites'), close: async () => {} }
}
globalThis[Symbol.for('town-short.synthetic-sentinels')] = state
syncBuiltinESMExports()
