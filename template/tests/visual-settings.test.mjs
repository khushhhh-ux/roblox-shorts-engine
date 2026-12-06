import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { resolveVisualSettings } from '../visual-settings.mjs'
import { RANGES, resolveTaste } from '../taste.mjs'

const freeze = (value) => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value) } return value }

test('an omitted look keeps the existing taste look/camera merge and adds no defaults', () => {
  const taste = freeze({ look: { saturation: 1.1, blur: 0.7 }, camera: { lens: 1.05, push: 0.4 } })
  assert.deepEqual(resolveVisualSettings(undefined, taste), { saturation: 1.1, blur: 0.7, lens: 1.05, push: 0.4 })
  assert.deepEqual(resolveVisualSettings(null, taste), resolveVisualSettings(undefined, taste))
  assert.deepEqual(resolveVisualSettings(undefined), {})
  assert.deepEqual(resolveVisualSettings({}), {})
})

test('the exact natural mode stays on the story while taste controls still reach PLAN.look', () => {
  const story = freeze({ look: 'natural' }), taste = freeze({ look: { brightness: 1.08, warmth: -0.2 }, camera: { low: 0.3 } })
  assert.deepEqual(resolveVisualSettings(story.look, taste), { brightness: 1.08, warmth: -0.2, low: 0.3 })
  assert.equal(story.look, 'natural')
  assert.deepEqual(resolveVisualSettings('natural'), {})
})

test('validated story overrides win over inherited look settings without removing camera settings', () => {
  const taste = freeze(resolveTaste({ look: { saturation: 1.2, contrast: 1.05, bloom: 1.1, blur: 1 }, camera: { lens: 1.1, push: 0.5, shake: 0.1 } }))
  const override = freeze({ saturation: 0.9, bloom: 0, blur: 0, warmth: -0.6, time: 'golden' })
  const result = resolveVisualSettings(override, taste)
  assert.deepEqual(result, { saturation: 0.9, contrast: 1.05, bloom: 0, blur: 0, lens: 1.1, push: 0.5, shake: 0.1, warmth: -0.6, time: 'golden' })
  result.saturation = 1.3
  assert.equal(taste.look.saturation, 1.2)
  assert.equal(override.saturation, 0.9)
})

test('every numeric look setting accepts its safe boundaries and rejects values outside them', () => {
  for (const [name, range] of Object.entries(RANGES.look)) {
    if (typeof range[0] !== 'number') continue
    const [min, max] = range
    assert.equal(resolveVisualSettings({ [name]: min })[name], min, `${name} minimum`)
    assert.equal(resolveVisualSettings({ [name]: max })[name], max, `${name} maximum`)
    for (const value of [min - 0.01, max + 0.01, NaN, Infinity, -Infinity, String(min), true, null]) {
      assert.throws(() => resolveVisualSettings({ [name]: value }), new RegExp(`look\\.${name}`), `${name}: ${value}`)
    }
  }
})

test('look validation reports unsupported settings and invalid modes instead of silently ignoring them', () => {
  for (const value of ['Natural', 'cinematic', '', 1, false, []]) assert.throws(() => resolveVisualSettings(value), /look: use "natural" or an object/)
  for (const value of ['night', 'dusk', 'NOON', 1]) assert.throws(() => resolveVisualSettings({ time: value }), /look\.time/)
  assert.throws(() => resolveVisualSettings({ lens: 1.1 }), /look\.lens is not a setting/)
  assert.throws(() => resolveVisualSettings({ saturation: 2, mystery: 1 }), (error) => /look\.saturation/.test(error.message) && /look\.mystery/.test(error.message))
})

test('the planner validates the look before writes and uses the resolver result in the compiled plan', () => {
  // Evaluate just the real, pure planner hook; never execute the planner, its downloads, or any story writes.
  const source = fs.readFileSync(new URL('../plan-scene.mjs', import.meta.url), 'utf8')
  const hook = source.match(/^const LOOK = .*$/m)?.[0]
  assert.ok(hook, 'planner has a look resolver hook')
  assert.ok(source.indexOf(hook) < source.indexOf('fs.writeFileSync('), 'invalid look cannot reach an earlier planner write')
  assert.match(source, /import \{ resolveVisualSettings \} from '\.\/visual-settings\.mjs'/)
  assert.match(source, /look: Object\.keys\(LOOK\)\.length \? LOOK : undefined/)
  const compileLook = new Function('story', 'TASTE', 'resolveVisualSettings', 'fail', `${hook}; return Object.keys(LOOK).length ? LOOK : undefined`)
  const fail = (message) => { throw new Error(message) }
  assert.deepEqual(compileLook({ look: { saturation: 0.8 } }, { look: { saturation: 1.2 }, camera: { push: 0.6 } }, resolveVisualSettings, fail), { saturation: 0.8, push: 0.6 })
  assert.equal(compileLook({}, {}, resolveVisualSettings, fail), undefined)
  assert.equal(compileLook({ look: 'natural' }, {}, resolveVisualSettings, fail), undefined)
  assert.throws(() => compileLook({ look: { saturation: 8 } }, {}, resolveVisualSettings, fail), /look\.saturation/)
})
