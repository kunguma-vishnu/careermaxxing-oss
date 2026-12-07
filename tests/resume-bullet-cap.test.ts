/**
 * Deterministic paid-tier bullet-flag scaling — lib/resumeBulletCap.ts.
 * Pure/dependency-free, no AI call. See lib/ai.ts's runAuditBulletTopUp for
 * the (separate, narrowly-scoped) call this caps the output of.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { computePaidBulletCaps, mergeAndCapBullets, BULLET_CAP_UNLIMITED } from '../lib/resumeBulletCap.ts';

describe('computePaidBulletCaps', () => {
  test('0 companies -> empty', () => {
    assert.deepEqual(computePaidBulletCaps(0), []);
  });

  test('1 company -> unlimited', () => {
    assert.deepEqual(computePaidBulletCaps(1), [BULLET_CAP_UNLIMITED]);
  });

  test('2 companies -> 4/company', () => {
    assert.deepEqual(computePaidBulletCaps(2), [4, 4]);
  });

  test('3 companies -> 3/company', () => {
    assert.deepEqual(computePaidBulletCaps(3), [3, 3, 3]);
  });

  test('4 companies -> 3/company', () => {
    assert.deepEqual(computePaidBulletCaps(4), [3, 3, 3, 3]);
  });

  test('5 companies -> total 12, floor 2, remainder to earliest', () => {
    const caps = computePaidBulletCaps(5);
    assert.deepEqual(caps, [3, 3, 2, 2, 2]);
    assert.equal(caps.reduce((a, b) => a + b, 0), 12);
    assert.ok(caps.every((c) => c >= 2));
  });

  test('6 companies -> total 12, evenly 2 each', () => {
    const caps = computePaidBulletCaps(6);
    assert.deepEqual(caps, [2, 2, 2, 2, 2, 2]);
    assert.equal(caps.reduce((a, b) => a + b, 0), 12);
  });

  test('7 companies -> total cap of 12 wins over the 2/company floor', () => {
    const caps = computePaidBulletCaps(7);
    assert.equal(caps.reduce((a, b) => a + b, 0), 12);
    assert.equal(caps.length, 7);
    // floor can't hold for every company once count > 6 without breaking the
    // total cap — the earliest companies still get the floor, the rest get 1.
    assert.deepEqual(caps, [2, 2, 2, 2, 2, 1, 1]);
  });
});

describe('mergeAndCapBullets', () => {
  const bullet = (n: string) => ({ original: `orig ${n}`, improved: `improved ${n}` });

  test('no companies identified -> passthrough, original bullets unchanged', () => {
    const original = [bullet('a'), bullet('b')];
    const result = mergeAndCapBullets({
      originalBullets: original,
      companies: [],
      alreadyFlaggedCompanyIndex: [],
      additional: [],
    });
    assert.deepEqual(result, original);
  });

  test('1 company: every additional candidate survives (unlimited cap)', () => {
    const original = [bullet('a')];
    const result = mergeAndCapBullets({
      originalBullets: original,
      companies: ['Solo Co'],
      alreadyFlaggedCompanyIndex: [0],
      additional: [
        { companyIndex: 0, original: 'orig b', improved: 'improved b' },
        { companyIndex: 0, original: 'orig c', improved: 'improved c' },
        { companyIndex: 0, original: 'orig d', improved: 'improved d' },
        { companyIndex: 0, original: 'orig e', improved: 'improved e' },
        { companyIndex: 0, original: 'orig f', improved: 'improved f' },
      ],
    });
    assert.equal(result.length, 6);
  });

  test('already-flagged originals are NEVER dropped, even if they exceed the cap', () => {
    // 3 companies -> cap 3/company. Company 0 already has 5 originals (a rare
    // but possible over-delivery from the full-audit pass) — all 5 must
    // survive; the cap only limits how many ADDITIONAL ones get appended.
    const original = [bullet('a1'), bullet('a2'), bullet('a3'), bullet('a4'), bullet('a5'), bullet('b1'), bullet('c1')];
    const result = mergeAndCapBullets({
      originalBullets: original,
      companies: ['A', 'B', 'C'],
      alreadyFlaggedCompanyIndex: [0, 0, 0, 0, 0, 1, 2],
      additional: [
        { companyIndex: 0, original: 'orig a-new', improved: 'x' },
        { companyIndex: 1, original: 'orig b-new1', improved: 'x' },
        { companyIndex: 1, original: 'orig b-new2', improved: 'x' },
        { companyIndex: 1, original: 'orig b-new3', improved: 'x' },
        { companyIndex: 1, original: 'orig b-new4', improved: 'x' },
      ],
    });
    // All 5 company-A originals survive; company A's additional candidate is
    // dropped since 5 already exceeds the 3/company cap (0 remaining budget).
    assert.equal(result.filter((b) => b.original.startsWith('orig a')).length, 5);
    // Company B: 1 original + cap 3 -> room for 2 more additional (out of 4 proposed).
    assert.equal(result.filter((b) => b.original.startsWith('orig b')).length, 3);
    // Company C: just the 1 original, no additional proposed for it.
    assert.equal(result.filter((b) => b.original.startsWith('orig c')).length, 1);
  });

  test('2 companies: caps additional bullets at 4/company after already-flagged', () => {
    const original = [bullet('a1'), bullet('b1')];
    const additional = Array.from({ length: 6 }, (_, i) => ({
      companyIndex: 0,
      original: `orig a-extra${i}`,
      improved: 'x',
    }));
    const result = mergeAndCapBullets({
      originalBullets: original,
      companies: ['A', 'B'],
      alreadyFlaggedCompanyIndex: [0, 1],
      additional,
    });
    // Company A: 1 original + remaining budget (cap 4 - 1 already = 3) = 4 total, not 7.
    assert.equal(result.filter((b) => b.original.startsWith('orig a')).length, 4);
  });

  test('a bullet the model could not attribute to any company is kept, not dropped', () => {
    const original = [bullet('a1'), bullet('unattributed')];
    const result = mergeAndCapBullets({
      originalBullets: original,
      companies: ['A'],
      // second index (-1 / out of range) means "couldn't attribute"
      alreadyFlaggedCompanyIndex: [0, -1],
      additional: [],
    });
    assert.equal(result.length, 2);
    assert.ok(result.some((b) => b.original === 'orig unattributed'));
  });

  test('an additional candidate with an out-of-range company index is silently ignored, never crashes', () => {
    const original = [bullet('a1')];
    const result = mergeAndCapBullets({
      originalBullets: original,
      companies: ['A'],
      alreadyFlaggedCompanyIndex: [0],
      additional: [{ companyIndex: 99, original: 'orig bad', improved: 'x' }],
    });
    assert.equal(result.length, 1);
  });
});
