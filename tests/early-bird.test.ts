/**
 * Early-bird promo (lib/billing/earlyBird.ts). The promo is closed to new
 * users (removed 2026-08-29) — this file now only keeps the discount math
 * working for users who already locked it in via `profiles.early_bird`.
 *
 * Two kinds of assertions, following this repo's convention (see
 * tests/plan-change.test.ts):
 *   1. PURE logic — earlyBirdAmountPaise / withEarlyBirdPricing /
 *      withEarlyBirdTopUp.
 *   2. STRUCTURAL guarantees — the checkout route reads only
 *      `profile.early_bird` (never a client-supplied flag, never a live
 *      signup count) and stores the resulting flag on the transaction row
 *      the webhook later fulfils from; the migration's grant RPCs flip the
 *      flag exactly once (idempotent), from the STORED purchase row. Both
 *      asserted against source since they can't run under `node --test`
 *      without a database.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { earlyBirdAmountPaise, withEarlyBirdPricing, withEarlyBirdTopUp } from '../lib/billing/earlyBird.ts';
import type { PlanButton } from '../lib/billing/planChange.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const checkoutRoute = read('app/api/billing/checkout/route.ts');
const migration = read('supabase/2026-08-01-early-bird-pricing.sql');

// ---------------------------------------------------------------------------
// 1. Pure discount math.
// ---------------------------------------------------------------------------
describe('earlyBirdAmountPaise: exactly half, integer paise, half-up rounded', () => {
  test('whole-rupee tier prices', () => {
    assert.equal(earlyBirdAmountPaise(44900), 22450); // Starter ₹449
    assert.equal(earlyBirdAmountPaise(99900), 49950); // Pro ₹999
    assert.equal(earlyBirdAmountPaise(249900), 124950); // Max ₹2499
  });

  test('odd paise rounds half-up, matches upgradePaise convention', () => {
    assert.equal(earlyBirdAmountPaise(1), 1); // round(0.5) = 1 (banker's-round-avoidant Math.round)
    assert.equal(earlyBirdAmountPaise(89910), 44955); // Starter->Pro upgrade amount, halved again
  });

  test('never produces a non-integer', () => {
    for (const p of [1, 3, 7, 44900, 99900, 249900, 89910, 224910]) {
      assert.ok(Number.isInteger(earlyBirdAmountPaise(p)), `${p} -> ${earlyBirdAmountPaise(p)} not integer`);
    }
  });
});

// ---------------------------------------------------------------------------
// 2. withEarlyBirdPricing — applied on top of an already-resolved PlanButton,
//    never recomputed from the full target price (so an upgrade's existing
//    10%-off amount gets halved again).
// ---------------------------------------------------------------------------
describe('withEarlyBirdPricing', () => {
  const buyButton: PlanButton = {
    tier: 'starter',
    kind: 'buy',
    amountPaise: 44900,
    amountInr: 449,
    disabled: false,
    label: 'Buy Starter',
  };
  const upgradeButton: PlanButton = {
    tier: 'pro',
    kind: 'upgrade',
    amountPaise: 89910,
    amountInr: 899.1,
    disabled: false,
    label: 'Upgrade to Pro for ₹899.1',
  };
  const includedButton: PlanButton = {
    tier: 'starter',
    kind: 'included',
    amountPaise: null,
    amountInr: null,
    disabled: true,
    label: 'Included in your Pro plan',
  };

  test('not locked in: passes the button through unchanged', () => {
    const r = withEarlyBirdPricing(buyButton, false);
    assert.equal(r.earlyBird, false);
    assert.equal(r.originalAmountInr, null);
    assert.equal(r.amountPaise, 44900);
    assert.equal(r.amountInr, 449);
    assert.equal(r.label, 'Buy Starter');
  });

  test('locked-in buy: halves the amount, keeps the label (no price embedded), records the original', () => {
    const r = withEarlyBirdPricing(buyButton, true);
    assert.equal(r.earlyBird, true);
    assert.equal(r.originalAmountInr, 449);
    assert.equal(r.amountPaise, 22450);
    assert.equal(r.amountInr, 224.5);
    assert.equal(r.label, 'Buy Starter');
  });

  test('locked-in upgrade: halves the ALREADY-discounted amount and rebuilds the label', () => {
    const r = withEarlyBirdPricing(upgradeButton, true);
    assert.equal(r.amountPaise, 44955); // half of 89910, not half of the full ₹999
    assert.equal(r.amountInr, 449.55);
    assert.equal(r.label, 'Upgrade to Pro for ₹449.55');
  });

  test('included (disabled/no amount) is never discounted even when locked in', () => {
    const r = withEarlyBirdPricing(includedButton, true);
    assert.equal(r.earlyBird, false);
    assert.equal(r.originalAmountInr, null);
    assert.equal(r.amountPaise, null);
    assert.equal(r.label, 'Included in your Pro plan');
  });
});

// ---------------------------------------------------------------------------
// 3. withEarlyBirdTopUp
// ---------------------------------------------------------------------------
describe('withEarlyBirdTopUp', () => {
  const topup = { id: 'topup_5', name: '5-Credit Top-up', credits: 5, priceInr: 299 };

  test('not locked in: unchanged, no original price recorded', () => {
    const r = withEarlyBirdTopUp(topup, false);
    assert.equal(r.earlyBird, false);
    assert.equal(r.originalPriceInr, null);
    assert.equal(r.priceInr, 299);
  });

  test('locked in: halved price, original preserved for strikethrough', () => {
    const r = withEarlyBirdTopUp(topup, true);
    assert.equal(r.earlyBird, true);
    assert.equal(r.originalPriceInr, 299);
    assert.equal(r.priceInr, 149.5); // 29900 paise / 2 = 14950 paise
  });
});

// ---------------------------------------------------------------------------
// 4. Structural: the checkout route derives eligibility from the caller's
//    own `profiles.early_bird` flag only — never a client-supplied flag,
//    never a live signup count — and stores the resulting flag on the
//    transaction row the webhook later fulfils from.
// ---------------------------------------------------------------------------
describe('checkout route wiring (structural)', () => {
  test('the promo is closed: no live-count fetch or cap remains', () => {
    assert.ok(!checkoutRoute.includes('fetchEarlyBirdCount'), 'must not re-check a live signup count');
    assert.ok(!checkoutRoute.includes('EARLY_BIRD_CAP'), 'must not reference the closed cap');
  });

  test('topup path reads only the caller profile\'s early_bird flag, never trusts the client', () => {
    const topupBlock = checkoutRoute.split("body.kind === 'topup'")[1].split("body.kind === 'plan'")[0];
    assert.ok(topupBlock.includes("earlyBirdProfile?.early_bird === true"), 'topup path must resolve eligibility from the stored profile flag');
    assert.ok(topupBlock.includes('early_bird_discount: earlyBirdEligible'), 'topup insert must record whether this row was discounted');
    assert.ok(!topupBlock.includes('body.earlyBird') && !topupBlock.includes('body.discount'), 'must never read a discount/eligibility flag off the client-supplied body');
  });

  test('plan path reads only the caller profile\'s early_bird flag and halves resolvePlanPurchase\'s result, not the raw target price', () => {
    const planBlock = checkoutRoute.split("body.kind === 'plan'")[1];
    const idxResolution = planBlock.indexOf('resolvePlanPurchase(');
    const idxEligibility = planBlock.indexOf('profile.early_bird === true');
    const idxFinal = planBlock.indexOf('earlyBirdAmountPaise(resolution.amountPaise)');
    assert.ok(idxResolution !== -1 && idxEligibility !== -1 && idxFinal !== -1, 'all three steps must be present');
    assert.ok(idxResolution < idxEligibility, 'eligibility must be resolved after (not instead of) the real plan-change resolution');
    assert.ok(planBlock.includes('early_bird_discount: earlyBirdEligible'), 'plan insert must record whether this row was discounted');
  });

  test('createOrderAndRow persists early_bird_discount on the stored transaction row', () => {
    assert.ok(checkoutRoute.includes('early_bird_discount: insert.early_bird_discount'));
  });
});

// ---------------------------------------------------------------------------
// 5. Structural: the migration's grant RPCs flip the flag exactly once
//    (idempotent), from the STORED purchase row, never a live re-check.
//    Untouched by the promo's removal — already-locked-in users must keep
//    working exactly as before.
// ---------------------------------------------------------------------------
describe('early-bird migration wiring (structural)', () => {
  test('adds the sticky profile flag and the per-purchase discount flag', () => {
    assert.ok(migration.includes("add column if not exists early_bird boolean not null default false"));
    assert.ok(migration.includes('add column if not exists early_bird_locked_price int'));
    assert.ok(migration.includes("add column if not exists early_bird_discount boolean not null default false"));
  });

  test('both grant functions flip early_bird idempotently (guarded by early_bird = false) from the stored purchase row', () => {
    for (const fn of ['grant_razorpay_plan', 'grant_razorpay_topup']) {
      const body = migration.split(`create or replace function public.${fn}(`)[1].split(`grant execute on function public.${fn}`)[0];
      assert.ok(body.includes('if v_purchase.early_bird_discount then'), `${fn} must gate flagging on the STORED purchase row's flag`);
      assert.ok(body.includes('and early_bird = false'), `${fn} must guard the UPDATE so it only fires once`);
      assert.ok(body.includes('early_bird_locked_price = v_purchase.amount_paise'), `${fn} must record the amount actually paid`);
    }
  });

  test('flagging happens only on a genuinely new grant, not on the already_processed replay path', () => {
    for (const fn of ['grant_razorpay_plan', 'grant_razorpay_topup']) {
      const body = migration.split(`create or replace function public.${fn}(`)[1].split(`grant execute on function public.${fn}`)[0];
      const idxAlreadyProcessed = body.indexOf("return 'already_processed'");
      const idxFlagBlock = body.indexOf('if v_purchase.early_bird_discount then');
      assert.ok(idxAlreadyProcessed !== -1 && idxFlagBlock !== -1);
      assert.ok(idxAlreadyProcessed < idxFlagBlock, `${fn}: the already_processed early-return must come before the flagging block so a webhook retry never re-touches it`);
    }
  });
});
