/**
 * Focused, deterministic tests for lib/bandDistribution.ts — the pure fold
 * that turns Technical/Leadership Breakdown finding bands into the 4-tone
 * distribution rendered by the cards' summary strips. The two rules that
 * matter most (and mirror AiBreakdownFinding.tsx's BAND_META): "at_typical"
 * is neutral, and a null band ("Not evidenced") is neutral — never red.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { countBands } from '../lib/bandDistribution';

test('strong and above_typical both fold to green', () => {
  assert.deepEqual(countBands(['strong', 'above_typical']), { green: 2, amber: 0, red: 0, neutral: 0 });
});

test('adequate folds to amber', () => {
  assert.deepEqual(countBands(['adequate']), { green: 0, amber: 1, red: 0, neutral: 0 });
});

test('weak and below_typical both fold to red', () => {
  assert.deepEqual(countBands(['weak', 'below_typical']), { green: 0, amber: 0, red: 2, neutral: 0 });
});

test('at_typical and null are neutral, never red', () => {
  assert.deepEqual(countBands(['at_typical', null]), { green: 0, amber: 0, red: 0, neutral: 2 });
});

test('empty input returns all zeros', () => {
  assert.deepEqual(countBands([]), { green: 0, amber: 0, red: 0, neutral: 0 });
});

test('mixed realistic Technical Breakdown distribution', () => {
  const dist = countBands([
    'strong',
    'strong',
    'above_typical',
    'adequate',
    'adequate',
    'adequate',
    'weak',
    'at_typical',
    null,
    'below_typical',
  ]);
  assert.deepEqual(dist, { green: 3, amber: 3, red: 2, neutral: 2 });
});
