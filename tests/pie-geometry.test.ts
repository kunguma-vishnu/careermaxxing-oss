/**
 * Focused, deterministic tests for lib/pieGeometry.ts — the pure wedge-angle
 * math behind the ATS Breakdown pie chart.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pieWedges } from '../lib/pieGeometry';

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('wedges start at -90 and sweeps sum to 360', () => {
  const w = pieWedges([7, 3, 7, 1]);
  assert.equal(w.length, 4);
  assert.equal(w[0].startDeg, -90);
  assert.ok(close(w.reduce((n, x) => n + x.sweepDeg, 0), 360));
  assert.ok(close(w[3].endDeg, 270));
});

test('wedges are contiguous (each starts where the previous ended)', () => {
  const w = pieWedges([5, 5, 8]);
  assert.ok(close(w[1].startDeg, w[0].endDeg));
  assert.ok(close(w[2].startDeg, w[1].endDeg));
});

test('sweep is proportional to count', () => {
  const w = pieWedges([1, 3]);
  assert.ok(close(w[0].sweepDeg, 90));
  assert.ok(close(w[1].sweepDeg, 270));
});

test('single count yields one full-circle wedge', () => {
  const w = pieWedges([18]);
  assert.equal(w.length, 1);
  assert.ok(close(w[0].sweepDeg, 360));
});

test('empty and zero-total inputs yield no wedges', () => {
  assert.deepEqual(pieWedges([]), []);
  assert.deepEqual(pieWedges([0, 0]), []);
});

test('thin 1-of-18 wedge is exactly 20 degrees', () => {
  const w = pieWedges([16, 1, 1]);
  assert.ok(close(w[1].sweepDeg, 20));
  assert.ok(close(w[2].sweepDeg, 20));
});
