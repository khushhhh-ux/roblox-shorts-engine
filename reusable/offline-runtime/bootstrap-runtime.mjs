// Local files only. No installs, fetches, narration, planning, or rendering.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const SOURCE = path.resolve(ROOT, '../../roblox-shorts/template')
const DEPENDENCIES = path.resolve(ROOT, '../../motion-work/dependencies/node_modules')
const ROOT_FILES = [
  'action-language.mjs', 'character.mjs', 'engine.js', 'genre.mjs', 'index.html',
  'lists.mjs', 'mouth.mjs', 'package.json', 'pf.mjs', 'places-check.mjs',
  'plan-check.mjs', 'plan-scene.mjs', 'render-cache.mjs', 'render.mjs',
  'shuriken.json', 'sk.mjs', 'taste.mjs', 'VERSION', 'visual-settings.mjs',
  'voice-config.mjs', 'voice.mjs',
]
const SHARED = ['audio', 'faces', 'fonts', 'hair', 'kits', 'lib', 'outfits', 'styles', 'textures', 'vehicles']
const LOCAL = ['custom', 'scenes', 'models', 'voice', 'out', 'stills', 'taste']
const PLANNING = ['script-draft.txt', 'production-brief.md', 'reference-study.md']
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const equalPath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
const entry = (file) => { try { return fs.lstatSync(file) } catch (error) { if (error.code === 'ENOENT') return null; throw error } }
const hashesBefore = Object.fromEntries(PLANNING.map((name) => [name, hash(path.join(ROOT, name))]))
if (fs.lstatSync(ROOT).isSymbolicLink()) throw new Error('Project root must be a real local directory.')
for (const dir of [SOURCE, DEPENDENCIES]) if (!fs.statSync(dir).isDirectory()) throw new Error(`Required shared directory is absent: ${dir}`)

// Preflight every owned destination before any copy; never replace a local edit.
for (const name of LOCAL) {
  const value = entry(path.join(ROOT, name))
  if (value && (value.isSymbolicLink() || !value.isDirectory())) throw new Error(`Keep ${name} as a real local directory; refusing to replace it.`)
}
for (const name of ROOT_FILES) {
  const source = path.join(SOURCE, name), destination = path.join(ROOT, name), value = entry(destination)
  if (!fs.statSync(source).isFile()) throw new Error(`Missing template file: ${name}`)
  if (value && (value.isSymbolicLink() || !value.isFile() || hash(source) !== hash(destination))) throw new Error(`Existing ${name} differs; preserved without overwrite.`)
}
const links = [...SHARED.map((name) => ({ name, target: path.join(SOURCE, name) })), { name: 'node_modules', target: DEPENDENCIES }]
for (const { name, target } of links) {
  if (!fs.statSync(target).isDirectory()) throw new Error(`Shared source directory is absent: ${name}`)
  const value = entry(path.join(ROOT, name))
  if (value && (!value.isSymbolicLink() || !equalPath(fs.realpathSync(path.join(ROOT, name)), fs.realpathSync(target)))) throw new Error(`Existing ${name} is not the expected junction; preserved.`)
}

for (const name of LOCAL) if (!entry(path.join(ROOT, name))) fs.mkdirSync(path.join(ROOT, name))
for (const name of ROOT_FILES) if (!entry(path.join(ROOT, name))) fs.copyFileSync(path.join(SOURCE, name), path.join(ROOT, name), fs.constants.COPYFILE_EXCL)
for (const { name, target } of links) if (!entry(path.join(ROOT, name))) fs.symlinkSync(target, path.join(ROOT, name), 'junction')

const customCopies = []
for (const value of fs.readdirSync(path.join(SOURCE, 'custom'), { withFileTypes: true })) {
  if (!value.isFile() || !value.name.endsWith('.js')) continue
  const destination = path.join(ROOT, 'custom', value.name)
  if (!entry(destination)) {
    fs.copyFileSync(path.join(SOURCE, 'custom', value.name), destination, fs.constants.COPYFILE_EXCL)
    customCopies.push({ file: `custom/${value.name}`, sha256: hash(destination) })
  }
}
const indexFile = path.join(ROOT, 'models/index.json')
if (!entry(indexFile)) fs.writeFileSync(indexFile, '{}\n', { flag: 'wx' })
if (fs.lstatSync(indexFile).isSymbolicLink()) throw new Error('models/index.json must be local.')
const index = JSON.parse(fs.readFileSync(indexFile, 'utf8').replace(/^\uFEFF/, ''))
if (!index || typeof index !== 'object' || Array.isArray(index)) throw new Error('models/index.json must be an object keyed by model ID.')
for (const name of PLANNING) if (hash(path.join(ROOT, name)) !== hashesBefore[name]) throw new Error(`Planning file changed during setup: ${name}`)

const manifest = {
  schemaVersion: 1,
  projectRoot: ROOT,
  sourceTemplate: SOURCE,
  sourceVersion: fs.readFileSync(path.join(SOURCE, 'VERSION'), 'utf8').trim(),
  dependencies: DEPENDENCIES,
  copiedRootFiles: ROOT_FILES.map((name) => ({ file: name, sha256: hash(path.join(ROOT, name)) })),
  copiedCustomFiles: customCopies,
  preservedPlanningFiles: hashesBefore,
  localDirectories: LOCAL,
  junctions: links.map(({ name, target }) => ({ name, target, policy: 'shared-read-only; never recurse when cleaning or deleting' })),
  modelsIndex: { path: 'models/index.json', schema: 'object keyed by model ID', initialEntryCount: Object.keys(index).length },
  verification: { invocation: 'node .runtime-checks/verify-runtime.mjs', report: '.runtime-checks/verification.json', scope: 'syntax, paths, source hashes, and no-network synthetic guard harness; planner never invoked' },
  planner: {
    invocation: 'node run-planner-offline.mjs [scene-name] [--force] [--strict]',
    nativeOfflineOption: false,
    guard: 'planner-offline-guard.mjs',
    blockedModelLog: 'out/planner-offline-blocked.jsonl',
    animationLibrary: 'out/planner-anim-library.json',
    checks: 'original planner and render checks unchanged',
    limitation: 'Node-level prevention for trusted local scripts, not an operating-system sandbox; junctions are writable outside this guarded planner.',
  },
  skipped: ['story.json', '.env and .env.example', 'setup.mjs', 'assets.mjs', 'install/', 'tests/', 'scenes/', 'taste/ reference-analysis outputs', 'generated/private content'],
}
const receipt = path.join(ROOT, 'runtime-setup.json')
if (!entry(receipt)) fs.writeFileSync(receipt, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
else console.log('Existing runtime-setup.json preserved; no receipt overwrite.')
console.log(JSON.stringify({ copiedRootFiles: ROOT_FILES.length, junctions: links.length, localDirectories: LOCAL.length, copiedCustomFiles: customCopies.length, models: Object.keys(index).length, planningFilesPreserved: true, plannerInvoked: false }))
