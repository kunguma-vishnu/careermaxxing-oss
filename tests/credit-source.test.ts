/**
 * Credit balance source-of-truth + live-sync logic
 * (lib/credits/creditSource.ts, consumed by lib/creditsBus.ts and every
 * server page / navProps that renders a balance).
 *
 * Responsibility of THIS file: prove that every surface resolves the SAME
 * authoritative number (credits.balance) and that a stale server-rendered
 * `initial` prop — the root cause of the "navigating back shows an old
 * balance" bug — can never overwrite a value already fetched from
 * /api/credits.
 *
 * These are the pure helpers the React hook runs; testing them here (no DOM /
 * React harness, matching tests/payment-attempt.test.ts) exercises the exact
 * decision logic that governs what each display shows. The 15 numbered
 * production scenarios in the task map onto these assertions; the genuinely
 * browser-level ones (hard refresh, bfcache, multi-tab, the no-store header)
 * are additionally covered by the manual checklist in the change report and,
 * where possible, by a source-contract guard test below.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  resolveSpendableBalance,
  reduceCredits,
  initialCreditState,
  type LiveCreditState,
} from '../lib/credits/creditSource.ts';

const here = dirname(fileURLToPath(import.meta.url));

/**
 * Mirrors what the hook does over its lifetime: seed from the server prop,
 * then apply a sequence of updates. Returns the final displayed balance.
 */
function runHook(seed: number, updates: Parameters<typeof reduceCredits>[1][]): LiveCreditState {
  let state = initialCreditState(seed);
  for (const u of updates) state = reduceCredits(state, u);
  return state;
}

describe('resolveSpendableBalance — credits.balance is the only source of truth', () => {
  test('prefers credits.balance when present', () => {
    assert.equal(resolveSpendableBalance({ balance: 16 }), 16);
  });

  test('(#12) legacy match_remaining/teach_remaining CANNOT override credits.balance', () => {
    // A row that still carries legacy columns AND a live balance must report
    // the balance, never the legacy arithmetic.
    assert.equal(
      resolveSpendableBalance({ balance: 16, match_remaining: 99, teach_remaining: 99 }),
      16
    );
  });

  test('balance of 0 is honored (not treated as "missing" and back-filled from legacy)', () => {
    assert.equal(resolveSpendableBalance({ balance: 0, match_remaining: 5, teach_remaining: 5 }), 0);
  });

  test('falls back to legacy columns ONLY when balance is absent (old rows)', () => {
    // 1 match = 1 credit, 1 teach = 2 credits.
    assert.equal(resolveSpendableBalance({ match_remaining: 2, teach_remaining: 1 }), 4);
    assert.equal(resolveSpendableBalance({ match_remaining: 3 }), 3);
  });

  test('balance_limit is never used as the spendable balance', () => {
    assert.equal(resolveSpendableBalance({ balance: 7, balance_limit: 60 }), 7);
    // No balance, only balance_limit -> still ignores it, falls to legacy (0).
    assert.equal(resolveSpendableBalance({ balance_limit: 60 }), 0);
  });

  test('missing/null row resolves to 0 (never NaN/blank)', () => {
    assert.equal(resolveSpendableBalance(null), 0);
    assert.equal(resolveSpendableBalance(undefined), 0);
    assert.equal(resolveSpendableBalance({}), 0);
  });
});

describe('reduceCredits — authoritative /api/credits value always wins', () => {
  test('(#1) Job Scan deduction: authoritative 19 shows immediately', () => {
    assert.equal(runHook(20, [{ source: 'authoritative', balance: 19 }]).balance, 19);
  });

  test('(#2) Resume creation deduction: authoritative 18 shows immediately', () => {
    assert.equal(runHook(19, [{ source: 'authoritative', balance: 18 }]).balance, 18);
  });

  test('(#3) Interview Prep (2 credits): authoritative 16 shows immediately', () => {
    assert.equal(runHook(18, [{ source: 'authoritative', balance: 16 }]).balance, 16);
  });

  test('an authoritative fetch latches the authoritative flag', () => {
    const s = reduceCredits(initialCreditState(20), { source: 'authoritative', balance: 16 });
    assert.equal(s.authoritative, true);
    assert.equal(s.balance, 16);
  });

  test('(#8) failed AI request refund: authoritative refunded balance is applied', () => {
    // spend to 15, request fails, server refunds back to 16, hook re-fetches.
    const s = runHook(16, [
      { source: 'authoritative', balance: 15 }, // optimistic spend seen
      { source: 'authoritative', balance: 16 }, // refund re-fetch
    ]);
    assert.equal(s.balance, 16);
  });

  test('(#9,#10) purchase / top-up grant: authoritative higher balance is applied', () => {
    assert.equal(runHook(16, [{ source: 'authoritative', balance: 36 }]).balance, 36); // +20 plan
    assert.equal(runHook(16, [{ source: 'authoritative', balance: 21 }]).balance, 21); // +5 top-up
  });
});

describe('reduceCredits — stale server props can never restore an old balance', () => {
  test('(#11) an old initial seed CANNOT overwrite a newer fetched balance', () => {
    const s = runHook(20, [
      { source: 'authoritative', balance: 16 }, // fetched truth
      { source: 'seed', balance: 20 }, // stale Router-Cache prop re-applied
    ]);
    assert.equal(s.balance, 16);
    assert.equal(s.authoritative, true);
  });

  test('(#4,#5) navigating back to a cached page: stale seed ignored after fetch', () => {
    // Router Cache serves the pre-spend prop (20) on the remounted page, but a
    // prior authoritative fetch (16) had already latched -> 16 wins.
    const s = runHook(16, [
      { source: 'authoritative', balance: 16 },
      { source: 'seed', balance: 20 }, // stale nav prop
    ]);
    assert.equal(s.balance, 16);
  });

  test('(#6) browser Back (bfcache) refetch reconciles to the DB value', () => {
    // pageshow fires -> authoritative refetch overrides the frozen old value.
    const s = runHook(20, [
      { source: 'seed', balance: 20 }, // frozen bfcache prop
      { source: 'authoritative', balance: 16 }, // pageshow-triggered refetch
    ]);
    assert.equal(s.balance, 16);
  });

  test('(#7) hard refresh: fresh mount fetch sets the DB balance', () => {
    // No prior state; the mount fetch is authoritative regardless of the seed.
    const s = runHook(999, [{ source: 'authoritative', balance: 16 }]);
    assert.equal(s.balance, 16);
  });

  test('(#13) multiple tabs converge: each tab lands on the authoritative value', () => {
    const tabA = runHook(20, [{ source: 'authoritative', balance: 16 }]);
    const tabB = runHook(11, [{ source: 'authoritative', balance: 16 }]); // different stale seed
    assert.equal(tabA.balance, tabB.balance);
    assert.equal(tabA.balance, 16);
  });
});

describe('reduceCredits — seed still works before the first authoritative fetch', () => {
  test('a fresh server prop is honored until the first authoritative value arrives', () => {
    // e.g. router.refresh() updates the prop before the mount fetch resolves.
    const s = runHook(20, [{ source: 'seed', balance: 18 }]);
    assert.equal(s.balance, 18);
    assert.equal(s.authoritative, false);
  });

  test('identical seed is a no-op (stable state identity, avoids render churn)', () => {
    const start = initialCreditState(20);
    const next = reduceCredits(start, { source: 'seed', balance: 20 });
    assert.equal(next, start); // same reference
  });
});

describe('(#14,#15) source-contract guards', () => {
  test('(#14) /api/credits route is force-dynamic and no-store', () => {
    const src = readFileSync(join(here, '../app/api/credits/route.ts'), 'utf8');
    assert.match(src, /export const dynamic = 'force-dynamic'/);
    assert.match(src, /Cache-Control.*no-store/);
  });

  test('(#14) the live client fetch requests no-store', () => {
    const src = readFileSync(join(here, '../lib/creditsBus.ts'), 'utf8');
    assert.match(src, /cache:\s*'no-store'/);
  });

  test('(#15) navbar/page displays and server pages all resolve via one helper', () => {
    // Every balance surface imports the single resolver — no page re-derives
    // the balance with its own inline legacy expression anymore.
    for (const rel of [
      '../app/profile/page.tsx',
      '../app/job-matching/page.tsx',
      '../app/history/page.tsx',
      '../app/pricing/page.tsx',
      '../app/myroadmap/page.tsx',
      '../components/SiteNav.tsx',
    ]) {
      const src = readFileSync(join(here, rel), 'utf8');
      assert.match(src, /resolveSpendableBalance/, `${rel} should use resolveSpendableBalance`);
      assert.doesNotMatch(
        src,
        /match_remaining/,
        `${rel} should no longer inline the legacy match_remaining expression`
      );
    }
    // The live hook seeds + reconciles through the same module.
    const bus = readFileSync(join(here, '../lib/creditsBus.ts'), 'utf8');
    assert.match(bus, /resolveSpendableBalance/);
    assert.match(bus, /reduceCredits/);
  });
});
