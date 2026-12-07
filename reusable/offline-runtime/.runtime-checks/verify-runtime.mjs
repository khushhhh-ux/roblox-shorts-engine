// Syntax, path, byte-hash, and synthetic guard verification only.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const setup = JSON.parse(fs.readFileSync(path.join(ROOT, 'runtime-setup.json'), 'utf8'))
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
for (const { file, sha256 } of setup.copiedRootFiles) {
  assert.equal(hash(path.join(ROOT, file)), sha256, `local root hash: ${file}`)
  assert.equal(hash(path.join(setup.sourceTemplate, file)), sha256, `unchanged source hash: ${file}`)
}
for (const { file, sha256 } of setup.copiedCustomFiles) {
  assert.equal(hash(path.join(ROOT, file)), sha256, `shipped custom hash: ${file}`)
  assert.equal(hash(path.join(setup.sourceTemplate, file)), sha256, `shipped source custom hash: ${file}`)
}
// Other sessions own these files. Bootstrap checked them unchanged during its
// own write; later main-session edits are evidence to report, never overwrite.
const planningFiles = Object.entries(setup.preservedPlanningFiles).map(([file, bootstrapSha256]) => {
  const currentSha256 = hash(path.join(ROOT, file))
  return { file, bootstrapSha256, currentSha256, matchesBootstrap: currentSha256 === bootstrapSha256, runtimeWorkerModified: false }
})
for (const { name, target } of setup.junctions) {
  assert.ok(fs.lstatSync(path.join(ROOT, name)).isSymbolicLink(), `${name} is a junction`)
  assert.equal(fs.realpathSync(path.join(ROOT, name)).toLowerCase(), fs.realpathSync(target).toLowerCase(), `junction target: ${name}`)
}
for (const name of setup.localDirectories) {
  const stat = fs.lstatSync(path.join(ROOT, name))
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `${name} is a real local directory`)
}
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ROOT, 'models/index.json'), 'utf8')), {})
// Resolve package entries relative to the local lexical lib path, without executing them.
const require = createRequire(path.join(ROOT, 'lib/ffmpeg.mjs'))
const dependencies = ['three', 'puppeteer', 'ffmpeg-static', 'msedge-tts'].map((packageName) => {
  try { const entry = require.resolve(packageName); return { packageName, available: fs.statSync(entry).isFile(), entry } }
  catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; return { packageName, available: false, note: packageName === 'ffmpeg-static' ? 'Optional if system FFmpeg is available; no install attempted.' : 'Free msedge voice unavailable from this dependency tree; no install attempted.' } }
})
for (const item of dependencies.filter(({ packageName }) => ['three', 'puppeteer'].includes(packageName))) assert.ok(item.available, `required runtime dependency resolves: ${item.packageName}`)
for (const filename of ['faces/pack.json', 'faces/catalog.json', 'hair/index.json', 'outfits/catalog.json', 'kits/index.json', 'styles/town.js', 'styles/clean-town.json', 'fonts/LilitaOne-Regular.ttf', 'lib/blocky/models.js']) assert.ok(fs.statSync(path.join(ROOT, filename)).isFile(), `runtime asset path: ${filename}`)
const sources = [
  ...setup.copiedRootFiles.map(({ file }) => file).filter((file) => /\.(mjs|js)$/.test(file)),
  ...setup.copiedCustomFiles.map(({ file }) => file),
  'bootstrap-runtime.mjs', 'run-planner-offline.mjs', 'planner-offline-guard.mjs',
  '.runtime-checks/sentinel-preload.mjs', '.runtime-checks/guard-harness.mjs', '.runtime-checks/verify-runtime.mjs',
]
for (const file of sources) {
  const result = spawnSync(process.execPath, ['--check', path.join(ROOT, file)], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } })
  assert.equal(result.status, 0, `${file}: ${result.stderr}`)
}
const guardResults = []
for (const late of [false, true]) {
  const audit = path.join(ROOT, `.runtime-checks/${late ? 'late' : 'preload'}-blocked.jsonl`)
  if (fs.existsSync(audit)) { assert.ok(!fs.lstatSync(audit).isSymbolicLink()); fs.unlinkSync(audit) }
  const argv = ['--preserve-symlinks', '--import', pathToFileURL(path.join(ROOT, '.runtime-checks/sentinel-preload.mjs')).href]
  if (!late) argv.push('--import', pathToFileURL(path.join(ROOT, 'planner-offline-guard.mjs')).href)
  argv.push(path.join(ROOT, '.runtime-checks/guard-harness.mjs'))
  if (late) argv.push('--late')
  const result = spawnSync(process.execPath, argv, { cwd: ROOT, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '', FK_PLANNER_OFFLINE_LOG: audit } })
  assert.equal(result.status, 0, `guard harness ${late ? 'late import' : 'preload'}: ${result.stdout}\n${result.stderr}`)
  assert.match(result.stdout, /NEED: synthetic diagnostic preserved/)
  assert.match(result.stderr, /PLAN-SCENE: synthetic diagnostic preserved/)
  guardResults.push(JSON.parse(result.stdout.trim().split('\n').at(-1)))
}
const result = { checkedRootSourceHashes: setup.copiedRootFiles.length, checkedCustomSourceHashes: setup.copiedCustomFiles.length, planningFiles, dependencies, junctions: setup.junctions.length, realLocalDirectories: setup.localDirectories.length, syntaxFiles: sources.length, modelsIndexEntries: 0, plannerInvoked: false, fetchersLaunched: false, narrationInvoked: false, renderingInvoked: false, guardResults }
fs.writeFileSync(path.join(ROOT, '.runtime-checks/verification.json'), JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify(result, null, 2))
