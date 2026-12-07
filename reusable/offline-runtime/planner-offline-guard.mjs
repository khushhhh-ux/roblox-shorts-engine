// Loaded only by the local planner wrapper, before the original planner imports.
// Prevents accidental Node network/subprocess use; this is not an OS sandbox.
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { syncBuiltinESMExports } from 'node:module'
import childProcess from 'node:child_process'
import http from 'node:http'
import https from 'node:https'
import http2 from 'node:http2'
import net from 'node:net'
import tls from 'node:tls'
import dgram from 'node:dgram'
import dns from 'node:dns'
import workers from 'node:worker_threads'
import inspector from 'node:inspector'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const REAL_ROOT = fs.realpathSync(ROOT)
const PROTECTED = new Set(['audio', 'faces', 'fonts', 'hair', 'kits', 'lib', 'outfits', 'styles', 'textures', 'vehicles', 'node_modules'])
const original = {
  realpathSync: fs.realpathSync.bind(fs),
  lstatSync: fs.lstatSync.bind(fs),
  mkdirSync: fs.mkdirSync.bind(fs),
  appendFileSync: fs.appendFileSync.bind(fs),
}
const normalize = (value) => process.platform === 'win32' ? value.toLowerCase() : value
const within = (root, file) => { const relative = path.relative(normalize(root), normalize(file)); return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)) }
const toPath = (value) => path.resolve(value instanceof URL ? fileURLToPath(value) : Buffer.isBuffer(value) ? value.toString() : value)
function denied(code, message) {
  if (!process.exitCode) process.exitCode = 1
  return Object.assign(new Error(message), { code })
}
function assertLocalWrite(value) {
  if (typeof value === 'number') {
    if (writableFds.has(value)) return
    throw denied('ERR_PLANNER_READ_ONLY', 'PLANNER-OFFLINE: unverified writable file descriptor blocked.')
  }
  const requested = toPath(value)
  const first = path.relative(ROOT, requested).split(path.sep)[0].toLowerCase()
  if (!within(ROOT, requested) || requested === ROOT || PROTECTED.has(first)) throw denied('ERR_PLANNER_READ_ONLY', 'PLANNER-OFFLINE: write outside local working files blocked.')
  let ancestor = requested
  while (true) {
    try {
      // lstat detects even a dangling link, rather than treating it as an absent file.
      const stat = original.lstatSync(ancestor)
      if (stat.isSymbolicLink() && !within(REAL_ROOT, original.realpathSync(ancestor))) throw denied('ERR_PLANNER_READ_ONLY', 'PLANNER-OFFLINE: write through a shared link blocked.')
      if (!within(REAL_ROOT, original.realpathSync(ancestor))) throw denied('ERR_PLANNER_READ_ONLY', 'PLANNER-OFFLINE: write through a shared path blocked.')
      return
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      // A dangling reparse point is never safe to write through.
      try { if (original.lstatSync(ancestor).isSymbolicLink()) throw denied('ERR_PLANNER_READ_ONLY', 'PLANNER-OFFLINE: dangling link write blocked.') } catch (inner) { if (inner.code !== 'ENOENT') throw inner }
      const parent = path.dirname(ancestor)
      if (parent === ancestor) throw error
      ancestor = parent
    }
  }
}
const writableFds = new Set([1, 2])
const auditFile = path.resolve(ROOT, process.env.FK_PLANNER_OFFLINE_LOG ?? 'out/planner-offline-blocked.jsonl')
assertLocalWrite(auditFile)
const sanitizeId = (value) => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value) ? value : '[redacted-invalid-model-id]'
function record(api, fetcher = null) {
  const event = { at: new Date().toISOString(), api, kind: fetcher ? 'model-download' : 'subprocess', ...(fetcher ?? {}) }
  assertLocalWrite(auditFile)
  original.mkdirSync(path.dirname(auditFile), { recursive: true })
  original.appendFileSync(auditFile, JSON.stringify(event) + '\n')
  const detail = fetcher ? `${fetcher.fetcher} get ${fetcher.modelIds.join(' ')}` : api
  process.stderr.write(`PLANNER-OFFLINE: blocked ${detail} before execution. No assets were supplied.\n`)
  return denied('ERR_PLANNER_OFFLINE', 'PLANNER-OFFLINE: subprocess blocked before execution.')
}
function fetchAttempt(api, call) {
  let argv, options = {}
  if (api === 'fork') {
    argv = [call[0], ...(Array.isArray(call[1]) ? call[1] : [])]
    options = (Array.isArray(call[1]) ? call[2] : call[1]) ?? {}
  } else if (['spawn', 'spawnSync', 'execFile', 'execFileSync'].includes(api)) {
    if (typeof call[0] !== 'string' || !['node', 'node.exe', path.basename(process.execPath).toLowerCase()].includes(path.basename(call[0]).toLowerCase())) return null
    if (!Array.isArray(call[1])) return null
    argv = call[1]
    options = call[2] ?? {}
  } else return null
  if (typeof argv[0] !== 'string' || argv[1] !== 'get') return null
  const script = path.resolve(options.cwd instanceof URL ? fileURLToPath(options.cwd) : options.cwd ?? process.cwd(), argv[0])
  const fetcher = ['pf.mjs', 'sk.mjs'].find((name) => normalize(script) === normalize(path.join(ROOT, name)))
  return fetcher ? { fetcher, modelIds: argv.slice(2).map(sanitizeId) } : null
}
for (const api of ['spawnSync', 'spawn', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
  childProcess[api] = function (...call) {
    const fetcher = fetchAttempt(api, call), error = record(api, fetcher)
    if (api !== 'spawnSync' || !fetcher) throw error
    // Let the original planner finish reporting its NEED/validation diagnostics.
    const encoding = call[2]?.encoding
    const empty = encoding && encoding !== 'buffer' ? '' : Buffer.alloc(0)
    const text = `${error.message}\n`, stderr = encoding && encoding !== 'buffer' ? text : Buffer.from(text)
    return { status: 1, signal: null, pid: 0, error, stdout: empty, stderr, output: [null, empty, stderr] }
  }
}
childProcess.ChildProcess.prototype.spawn = function () { throw record('ChildProcess.prototype.spawn') }

const block = (api) => function () { throw denied('ERR_PLANNER_OFFLINE_NETWORK', `PLANNER-OFFLINE: ${api} blocked before network access.`) }
for (const [module, apis, label] of [
  [http, ['request', 'get'], 'http'], [https, ['request', 'get'], 'https'],
  [http2, ['connect'], 'http2'], [net, ['connect', 'createConnection'], 'net'],
  [tls, ['connect'], 'tls'], [dgram, ['createSocket'], 'dgram'],
  [inspector, ['open'], 'inspector'],
]) for (const api of apis) module[api] = block(`${label}.${api}`)
net.Socket.prototype.connect = block('Socket.connect')
net.Server.prototype.listen = block('Server.listen')
dgram.Socket.prototype.send = block('dgram.Socket.send')
dgram.Socket.prototype.connect = block('dgram.Socket.connect')
for (const api of ['lookup', 'lookupService', 'resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCaa', 'resolveCname', 'resolveMx', 'resolveNaptr', 'resolveNs', 'resolvePtr', 'resolveSoa', 'resolveSrv', 'resolveTxt', 'resolveTlsa', 'reverse']) {
  if (typeof dns[api] === 'function') dns[api] = block(`dns.${api}`)
  if (typeof dns.promises[api] === 'function') dns.promises[api] = async () => { throw denied('ERR_PLANNER_OFFLINE_NETWORK', `PLANNER-OFFLINE: dns.promises.${api} blocked before network access.`) }
  if (typeof dns.Resolver.prototype[api] === 'function') dns.Resolver.prototype[api] = block(`dns.Resolver.${api}`)
  if (typeof dns.promises.Resolver.prototype[api] === 'function') dns.promises.Resolver.prototype[api] = async () => { throw denied('ERR_PLANNER_OFFLINE_NETWORK', `PLANNER-OFFLINE: dns.promises.Resolver.${api} blocked before network access.`) }
}
globalThis.fetch = async () => { throw denied('ERR_PLANNER_OFFLINE_NETWORK', 'PLANNER-OFFLINE: fetch blocked before network access.') }
for (const name of ['WebSocket', 'EventSource']) if (typeof globalThis[name] === 'function') globalThis[name] = class { constructor() { throw denied('ERR_PLANNER_OFFLINE_NETWORK', `PLANNER-OFFLINE: ${name} blocked before network access.`) } }
workers.Worker = class { constructor() { throw denied('ERR_PLANNER_OFFLINE_NETWORK', 'PLANNER-OFFLINE: worker creation blocked; worker threads could bypass this preload.') } }

// A junction is not an OS read-only mount. Guard planner writes by both lexical
// location and real path, including promise APIs and file-descriptor writes.
for (const api of ['writeFile', 'appendFile', 'truncate', 'mkdir', 'mkdtemp', 'rm', 'rmdir', 'unlink', 'chmod', 'chown', 'lchmod', 'lchown', 'utimes', 'lutimes']) {
  for (const name of [api, `${api}Sync`]) if (typeof fs[name] === 'function') {
    const native = fs[name].bind(fs)
    fs[name] = function (file, ...args) { assertLocalWrite(file); return native(file, ...args) }
  }
  if (typeof fsp[api] === 'function') {
    const native = fsp[api].bind(fsp)
    fsp[api] = async function (file, ...args) { assertLocalWrite(file); return native(file, ...args) }
  }
}
for (const api of ['rename', 'copyFile', 'cp']) {
  const check = (from, to) => { if (api === 'rename') assertLocalWrite(from); assertLocalWrite(to) }
  for (const name of [api, `${api}Sync`]) if (typeof fs[name] === 'function') {
    const native = fs[name].bind(fs)
    fs[name] = function (from, to, ...args) { check(from, to); return native(from, to, ...args) }
  }
  if (typeof fsp[api] === 'function') {
    const native = fsp[api].bind(fsp)
    fsp[api] = async function (from, to, ...args) { check(from, to); return native(from, to, ...args) }
  }
}
for (const name of ['symlink', 'symlinkSync', 'link', 'linkSync']) if (typeof fs[name] === 'function') fs[name] = function () { throw denied('ERR_PLANNER_READ_ONLY', 'PLANNER-OFFLINE: link creation blocked.') }
for (const name of ['symlink', 'link']) if (typeof fsp[name] === 'function') fsp[name] = async function () { throw denied('ERR_PLANNER_READ_ONLY', 'PLANNER-OFFLINE: link creation blocked.') }
const writes = (flags) => typeof flags === 'number' ? Boolean(flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_APPEND)) : /[wa+]/.test(flags ?? 'r')
const nativeOpenSync = fs.openSync.bind(fs), nativeOpen = fs.open.bind(fs), nativePromiseOpen = fsp.open.bind(fsp)
fs.openSync = function (file, flags, ...args) { if (writes(flags)) assertLocalWrite(file); const fd = nativeOpenSync(file, flags, ...args); if (writes(flags)) writableFds.add(fd); return fd }
fs.open = function (file, flags, ...args) {
  if (writes(flags)) assertLocalWrite(file)
  const callback = args.pop()
  return nativeOpen(file, flags, ...args, (error, fd) => { if (!error && writes(flags)) writableFds.add(fd); callback(error, fd) })
}
fsp.open = async function (file, flags, ...args) {
  if (writes(flags)) assertLocalWrite(file)
  const handle = await nativePromiseOpen(file, flags, ...args)
  if (writes(flags)) writableFds.add(handle.fd)
  // Read-only FileHandles can still chmod/utimes a file; protect their mutators,
  // too, instead of relying only on the original open flags.
  for (const name of ['write', 'writev', 'writeFile', 'appendFile', 'truncate', 'chmod', 'chown', 'utimes']) if (typeof handle[name] === 'function') {
    const native = handle[name].bind(handle)
    handle[name] = async function (...values) { assertLocalWrite(file); return native(...values) }
  }
  if (typeof handle.createWriteStream === 'function') {
    const native = handle.createWriteStream.bind(handle)
    handle.createWriteStream = function (...values) { assertLocalWrite(file); return native(...values) }
  }
  const close = handle.close.bind(handle)
  handle.close = async function (...values) { writableFds.delete(handle.fd); return close(...values) }
  return handle
}
const nativeStream = fs.createWriteStream.bind(fs)
fs.createWriteStream = function (file, options) { assertLocalWrite(options?.fd ?? file); return nativeStream(file, options) }
for (const name of ['write', 'writeSync', 'writev', 'writevSync', 'ftruncate', 'ftruncateSync', 'fchmod', 'fchmodSync', 'fchown', 'fchownSync', 'futimes', 'futimesSync']) if (typeof fs[name] === 'function') {
  const native = fs[name].bind(fs)
  fs[name] = function (fd, ...args) { assertLocalWrite(fd); return native(fd, ...args) }
}
for (const name of ['close', 'closeSync']) {
  const native = fs[name].bind(fs)
  fs[name] = function (fd, ...args) { writableFds.delete(fd); return native(fd, ...args) }
}

// Critical: update named ESM bindings, including `spawnSync as SPAWN`, as well
// as imports performed later by plan-scene.mjs. CommonJS uses this same object.
syncBuiltinESMExports()
globalThis[Symbol.for('town-short.planner-offline-guard')] = Object.freeze({ root: ROOT, auditFile, nativeOfflineOption: false })
