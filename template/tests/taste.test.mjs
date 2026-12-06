import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { checkTaste, loadTaste, resolveTaste } from '../taste.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))

test('both reference looks load and satisfy the engine ranges', () => {
  for (const name of ['reference-town', 'reference-tower']) {
    const taste = loadTaste(name)
    assert.ok(taste, `${name} must ship with the engine`)
    assert.deepEqual(checkTaste(taste), [])
  }
  assert.ok(loadTaste('reference-town').look.saturation > loadTaste('reference-tower').look.saturation)
  assert.equal(loadTaste('reference-tower').caption.keyColors[0], '#ffffff')
})

test('explicit inline settings override a built-in look without losing its other defaults', () => {
  const taste = resolveTaste({ from: 'reference-town', look: { saturation: 1.05 }, acting: { idle: 0 } })
  assert.equal(taste.look.saturation, 1.05)
  assert.equal(taste.look.contrast, 1.08)
  assert.equal(taste.acting.idle, 0)
  assert.equal(taste.acting.energy, 1.05)
  assert.equal(loadTaste('reference-town').look.saturation, 1.18)
})

test('saved user tastes take precedence over shipped names, including paths with spaces', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'roblox taste '))
  try {
    const saved = path.join(temp, '.config', 'roblox-shorts', 'tastes')
    fs.mkdirSync(saved, { recursive: true })
    fs.writeFileSync(path.join(saved, 'reference-town.json'), JSON.stringify({ look: { saturation: 0.8 } }))
    const r = spawnSync(process.execPath, ['taste.mjs', 'show', 'reference-town'], {
      cwd: ROOT,
      env: { ...process.env, USERPROFILE: temp, HOME: temp },
      encoding: 'utf8'
    })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(JSON.parse(r.stdout).look.saturation, 0.8)
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
})
