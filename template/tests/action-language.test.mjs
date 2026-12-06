import test from 'node:test'
import assert from 'node:assert/strict'
import { createActionRules, WALK, STATIONARY, primaryActionClause } from '../action-language.mjs'

const action = (text) => createActionRules().find(([re]) => re.test(primaryActionClause(text)))?.[1] ?? null

test('story nouns and incidental substrings do not select unrelated gestures', () => {
  for (const text of ['The kid winces.', 'The kid braces against the wind.', 'The kid raises an eyebrow.', 'The kid looks at a window.', 'The kid holds a bowl.', 'The kid touches a rainbow.']) {
    assert.equal(action(text), null, text)
  }
  assert.equal(action('Milo waves both red winter mittens.'), 'wave')
  assert.equal(action('The kid raises his hand.'), 'holdup')
  assert.equal(action('The kid raises a trophy.'), 'holdup')
  assert.equal(action('The kid wins the race.'), 'cheer')
})

test('walking requires a movement word rather than scenery or a profession', () => {
  for (const text of ['The mayor glances along the sidewalk.', 'The runner waits by the runway.', 'The kid looks at the entrance.', 'The kid looks left.']) assert.equal(WALK.test(text), false, text)
  for (const text of ['The mayor walks along the sidewalk.', 'The kid is running home.', 'The kid enters the room.', 'The kid comes in.']) assert.equal(WALK.test(text), true, text)
})

test('another actor in a while clause cannot hijack the primary action', () => {
  assert.equal(action('The kid pauses while the mayor yells.'), null)
  assert.equal(action('The kid points as the mayor dances.'), 'point')
  assert.equal(STATIONARY.test(primaryActionClause('The kid pauses while the mayor yells.')), true)
  assert.equal(STATIONARY.test('The kid holds still.'), true)
})
