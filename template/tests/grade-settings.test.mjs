import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveColorGrade } from '../lib/blocky/grade-settings.js';
import { checkTaste, loadTaste } from '../taste.mjs';
import { resolveVisualSettings } from '../visual-settings.mjs';

test('legacy and natural effective defaults stay unchanged', () => {
  assert.deepEqual(resolveColorGrade(), { profile: 'legacy', sat: 0.94, lift: 0.95, contrast: 1.1, wb: [0.97, 1, 1.04] });
  assert.deepEqual(resolveColorGrade({}, true), { profile: 'natural', sat: 1.04, lift: 0.98, contrast: 1.08, wb: [1, 1, 1] });
  assert.deepEqual(resolveColorGrade({ grade: 'clean-daylight' }, true), resolveColorGrade({}, true));
});
test('clean daylight has a neutral baseline without modifying input', () => {
  const style = Object.freeze({ grade: 'clean-daylight' });
  assert.deepEqual(resolveColorGrade(style), { profile: 'clean-daylight', sat: 1, lift: 1, contrast: 1, wb: [1, 1, 1] });
});
test('explicit grade overrides and relative controls keep their precedence', () => {
  const result = resolveColorGrade({ grade: 'clean-daylight', saturation: 1.2, contrast: 1.1, warmth: 0.5 }, false, { sat: 0.8, lift: 0.9, contrast: 0.95, wb: [0.9, 1, 1.1] });
  assert.equal(result.sat, 0.8 * 1.2);
  assert.equal(result.lift, 0.9);
  assert.equal(result.contrast, 0.95 * 1.1);
  assert.deepEqual(result.wb, [0.9 * 1.035, 1.0075, 1.1 * 0.96]);
});
test('clean-town resolves through the normal validated planner setting path', () => {
  const preset = loadTaste('clean-town');
  assert.ok(preset);
  assert.deepEqual(checkTaste(preset), []);
  const result = resolveVisualSettings(undefined, preset);
  assert.equal(result.grade, 'clean-daylight');
  assert.equal(result.time, 'noon');
  assert.deepEqual(resolveColorGrade(result).wb, [1, 1, 1]);
  assert.throws(() => resolveVisualSettings({ grade: 'imaginary' }), /look.grade/);
});
