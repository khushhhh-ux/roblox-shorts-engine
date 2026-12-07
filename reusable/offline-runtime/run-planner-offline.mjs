// Project-local wrapper, not a native plan-scene.mjs offline option.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const usage = 'Usage: node run-planner-offline.mjs [scene-name] [--force] [--strict]'
const args = process.argv.slice(2)
if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
  console.log(`${usage}\nUses a local preload guard; blocks model fetching and other subprocess/network calls.\nOriginal planner diagnostics and checks remain enabled. Blocked attempts cause a nonzero exit.\nLog: out/planner-offline-blocked.jsonl`)
} else {
  let scene = null
  for (const arg of args) {
    if (arg === '--force' || arg === '--strict') continue
    if (arg.startsWith('-') || scene !== null || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(arg)) throw new Error(usage)
    scene = arg
  }
  const setup = JSON.parse(fs.readFileSync(path.join(ROOT, 'runtime-setup.json'), 'utf8'))
  const same = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
  for (const { name, target } of setup.junctions) {
    const local = path.join(ROOT, name)
    if (!fs.lstatSync(local).isSymbolicLink() || !same(fs.realpathSync(local), fs.realpathSync(target))) throw new Error(`Unexpected shared junction: ${name}`)
  }
  for (const name of setup.localDirectories) {
    const value = fs.lstatSync(path.join(ROOT, name))
    if (value.isSymbolicLink() || !value.isDirectory()) throw new Error(`Expected a real local directory: ${name}`)
  }
  const storyFile = path.join(ROOT, 'story.json')
  if (fs.lstatSync(storyFile).isSymbolicLink()) throw new Error('story.json must be project-local.')
  const story = JSON.parse(fs.readFileSync(storyFile, 'utf8').replace(/^\uFEFF/, ''))
  const effectiveScene = scene ?? story.beats?.[0]?.scene ?? 'story'
  if (typeof effectiveScene !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(effectiveScene)) throw new Error('Scene name must be a safe filename without a path.')
  const result = spawnSync(process.execPath, [
    '--preserve-symlinks', '--import', pathToFileURL(path.join(ROOT, 'planner-offline-guard.mjs')).href,
    path.join(ROOT, 'plan-scene.mjs'), effectiveScene, ...args.filter((arg) => arg.startsWith('--')),
  ], {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_OPTIONS: '',
      FK_ANIM_LIBRARY: path.join(ROOT, 'out/planner-anim-library.json'),
      FK_PLANNER_OFFLINE_LOG: path.join(ROOT, 'out/planner-offline-blocked.jsonl'),
    },
  })
  if (result.error) console.error(`PLANNER-OFFLINE: child failed (${result.error.code ?? 'unknown error'}).`)
  if (result.signal) console.error(`PLANNER-OFFLINE: child stopped by ${result.signal}.`)
  process.exitCode = result.status ?? 1
}
