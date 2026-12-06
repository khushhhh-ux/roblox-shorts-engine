import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createActionRules, WALK, STATIONARY, primaryActionClause } from '../action-language.mjs'

// Exercise the planner's real pure statements, without importing its download/write entry point or reading a live story.
const source = fs.readFileSync(new URL('../plan-scene.mjs', import.meta.url), 'utf8')
const declaration = (name) => { const line = source.match(new RegExp(`^const ${name} = .*$`, 'm'))?.[0]; assert.ok(line, `planner declaration ${name}`); return line }
const shotDeclaration = source.match(/^    const who = .*$/m)?.[0]
assert.ok(shotDeclaration, 'planner shot classification')

function shotHarness() {
  return new Function('createActionRules', 'WALK', 'primaryActionClause', `
    ${declaration('ACT')}
    ${declaration('POOF')}
    const NAMES = ['kid', 'mayor', 'visitor', 'runner'];
    ${declaration('verbs')}
    ${declaration('pick')}
    return { rules: ACT, classify(s, DIRECTED = false) {
      const spot = { square: { outside: true } }, b = { place: 'square' };
      ${shotDeclaration}
      return { does, act, walk, poof };
    } };
  `)(createActionRules, WALK, primaryActionClause)
}

test('legacy planner classifies the primary clause with bounded words and keeps custom rules and POOF', () => {
  const { rules, classify } = shotHarness(), shot = (does) => ({ who: ['kid', 'mayor'], does })
  for (const does of ['kid pauses while mayor yells', 'kid raises an eyebrow', 'kid winces at the window', 'runner waits by the runway']) {
    const result = classify(shot(does)); assert.equal(result.act, null, does); assert.equal(result.walk, false, does)
  }
  assert.equal(classify(shot('kid points as mayor dances')).act, 'point')
  assert.equal(classify(shot('kid runs home')).walk, true)
  assert.equal(classify(shot('kid vanishes')).poof, true)
  assert.deepEqual(classify({ ...shot('kid runs and yells'), poof: true }, true), { does: '', act: null, walk: false, poof: true })
  assert.match(source, /ACT\.unshift\(/, 'custom story moves still take priority')
  rules.unshift([/\bpoints\b/i, 'custom point'])
  assert.equal(classify(shot('kid points')).act, 'custom point')
})

test('primary movement cannot be borrowed from someone after while/as', () => {
  const start = source.indexOf('else if (here && w === who[0]) { const tx =')
  const end = start + source.slice(start).search(/\r?\n\s+if \(here && act/)
  assert.ok(start >= 0 && end > start, 'planner primary movement block')
  const hook = source.slice(start, end).replace(/^else if/, 'if')
  const movement = new Function('s', 'walk', 'primaryActionClause', `
    const here = true, w = 'kid', who = ['kid', 'mayor', 'visitor'], lineWho = who, cast = who.map((name) => ({ name, preset: name })), P = {};
    ${hook}
    return P;
  `)
  for (const does of ['kid pauses while mayor walks away', 'kid pauses as mayor approaches visitor', 'kid holds still while mayor faints']) {
    assert.deepEqual(movement({ does }, false, primaryActionClause), {}, does)
  }
  assert.deepEqual(movement({ does: 'kid walks to mayor while mayor pauses' }, true, primaryActionClause), { approach: 'mayor', speed: 2.4 })
})

test('outdoor auto-stroll respects pauses, bracing and holding still in the primary clause', () => {
  const condition = source.match(/if \((!DIRECTED && sp0\.outside.*?)\) for \(const q of present\)/)?.[1]
  assert.ok(condition, 'planner auto-stroll condition')
  const stroll = new Function('s', 'STATIONARY', 'primaryActionClause', `const DIRECTED = false, sp0 = { outside: true }, present = [{ name: 'kid' }]; return (${condition})`)
  for (const does of ['kid pauses while mayor yells', 'kid braces against the wind', 'kid holds still', 'kid stays still']) {
    assert.equal(stroll({ does, frame: 'medium' }, STATIONARY, primaryActionClause), false, does)
  }
  assert.equal(stroll({ does: 'kid chats quietly', frame: 'medium' }, STATIONARY, primaryActionClause), true)
})

test('fallback happy mood requires a whole winning word rather than wind/winter/winces', () => {
  const mood = new Function(`${declaration('MOOD')}\n${declaration('moodOf')}\nreturn moodOf`)()
  for (const text of ['wind', 'winter', 'kid winces', 'kid looks at a window']) assert.equal(mood(text), 'calm', text)
  for (const text of ['kid wins', 'kid won', 'kid is winning', 'we win']) assert.equal(mood(text), 'happy', text)
  assert.equal(mood('kid yells'), 'angry')
})

test('gesture chains keep looking up the character rather than the chain index', () => {
  const names = [], acting = (name) => { names.push(name); return { moves: name === 'kid' ? ['point'] : ['cry'] } }
  const actFor = new Function('ACTING', 'ROLES', `${['MAIN_ACTS', 'LISTEN', 'hashOf', 'actFor'].map(declaration).join('\n')}\nreturn actFor`)(acting, {})
  assert.equal(actFor('kid', 'calm', true, 0, 1, 'kid'), 'point')
  for (let chain = 1; chain <= 5; chain++) assert.equal(actFor('kid', 'calm', true, 0, 1, 'kid', chain), 'point')
  assert.deepEqual(names, Array(6).fill('kid'))
})
