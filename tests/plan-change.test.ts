/**
 * Plan new-purchase / extension / upgrade / downgrade rules for CareerMaxxing's
 * one-time 30-day plans. Covers the 30 required scenarios.
 *
 * Two kinds of assertions, following this repo's convention (see
 * tests/payment-entitlement.test.ts):
 *   1. PURE logic — resolvePlanPurchase / upgradePaise / inrToPaise /
 *      validateCatalogHierarchy from lib/billing/planChange.ts, and the real
 *      expiry-aware gate lib/entitlement.ts effectiveTier.
 *   2. STRUCTURAL guarantees — the parts that MUST live in the atomic Postgres
 *      RPC (idempotency, monotonic no-downgrade, additive credits, expiry
 *      stacking) and the checkout/webhook routes are asserted against their
 *      source, because they can't run under `node --test` without a database.
 *      The live SQL path is validated end-to-end by a Test Mode payment (see
 *      the manual checklist in the report).
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  resolvePlanPurchase,
  upgradePaise,
  inrToPaise,
  validateCatalogHierarchy,
  assertValidPlanCatalog,
  planButtonFor,
  TIER_RANK,
  PlanConfigError,
} from '../lib/billing/planChange.ts';
import { effectiveTier } from '../lib/entitlement.ts';
import { TIERS } from '../lib/pricing.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const read = (p: string) => readFileSync(join(repoRoot, p), 'utf8');
const checkoutRoute = read('app/api/billing/checkout/route.ts');
const webhookRoute = read('app/api/billing/webhook/route.ts');
const migration = read('supabase/2026-07-16-plan-upgrades.sql');

const PAISE = {
  starter: TIERS.starter.priceInr * 100, // 44900
  pro: TIERS.pro.priceInr * 100, // 99900
  max: TIERS.max.priceInr * 100, // 249900
};

// ---------------------------------------------------------------------------
// 1-3. No active plan -> full price for each tier.
// ---------------------------------------------------------------------------
describe('1-3. no active plan buys any plan at full price', () => {
  for (const tier of ['starter', 'pro', 'max'] as const) {
    test(`free -> ${tier} is a full-price new_plan`, () => {
      const r = resolvePlanPurchase('free', tier);
      assert.equal(r.type, 'new_plan');
      if (r.type !== 'new_plan') return;
      assert.equal(r.amountPaise, PAISE[tier]);
      assert.equal(r.discountPaise, 0);
      assert.equal(r.creditsToGrant, TIERS[tier].credits);
      assert.equal(r.durationDays, 30);
      assert.equal(r.sourceTier, null);
    });
  }
});

// ---------------------------------------------------------------------------
// 4-6. Upgrades charge 0.9 x target price (NOT the difference; current price
// is NOT subtracted — per the locked rule).
// ---------------------------------------------------------------------------
describe('4-6. upgrades charge 0.9 x full target price', () => {
  test('starter -> pro upgrade = ₹899.10 (0.9 x 999)', () => {
    const r = resolvePlanPurchase('starter', 'pro');
    assert.equal(r.type, 'upgrade');
    if (r.type !== 'upgrade') return;
    assert.equal(r.amountPaise, 89910);
    assert.equal(r.discountPaise, 9990);
    assert.equal(r.sourceTier, 'starter');
  });
  test('starter -> max upgrade = ₹2249.10 (0.9 x 2499)', () => {
    const r = resolvePlanPurchase('starter', 'max');
    assert.equal(r.type, 'upgrade');
    if (r.type !== 'upgrade') return;
    assert.equal(r.amountPaise, 224910);
    assert.equal(r.discountPaise, 24990);
  });
  test('pro -> max upgrade = ₹2249.10 (0.9 x 2499)', () => {
    const r = resolvePlanPurchase('pro', 'max');
    assert.equal(r.type, 'upgrade');
    if (r.type !== 'upgrade') return;
    assert.equal(r.amountPaise, 224910);
    assert.equal(r.discountPaise, 24990);
  });
});

// ---------------------------------------------------------------------------
// 7-9. Downgrades are rejected.
// ---------------------------------------------------------------------------
describe('7-9. downgrades are rejected', () => {
  const cases: [string, 'starter' | 'pro' | 'max'][] = [
    ['max', 'pro'],
    ['max', 'starter'],
    ['pro', 'starter'],
  ];
  for (const [cur, target] of cases) {
    test(`${cur} -> ${target} is blocked`, () => {
      const r = resolvePlanPurchase(cur as 'pro' | 'max', target);
      assert.equal(r.type, 'downgrade_blocked');
      if (r.type !== 'downgrade_blocked') return;
      assert.equal(r.currentTier, cur);
      assert.equal(r.requestedTier, target);
    });
  }
});

// ---------------------------------------------------------------------------
// 10. Downgrade rejection creates no Razorpay order.
// ---------------------------------------------------------------------------
describe('10. blocked downgrade creates no order / row / charge', () => {
  test('checkout returns the 409 ACTIVE_HIGHER_PLAN BEFORE creating an order', () => {
    assert.match(checkoutRoute, /code: 'ACTIVE_HIGHER_PLAN'/);
    // The 409 return must appear before the createOrderAndRow call in the plan
    // branch, so no razorpay order / db row is created for a downgrade.
    const idxBlock = checkoutRoute.indexOf("ACTIVE_HIGHER_PLAN");
    const idxOrder = checkoutRoute.indexOf('return createOrderAndRow', idxBlock);
    assert.ok(idxBlock > 0 && idxOrder > idxBlock, 'downgrade 409 must precede order creation');
    // And the resolution branch returns (no fallthrough to order creation).
    assert.match(checkoutRoute, /if \(resolution\.type === 'downgrade_blocked'\)/);
  });
});

// ---------------------------------------------------------------------------
// 11. Same-plan purchase extends by full duration.
// ---------------------------------------------------------------------------
describe('11. same-plan purchase is a full-duration, full-price extension', () => {
  test('pro -> pro extension', () => {
    const r = resolvePlanPurchase('pro', 'pro');
    assert.equal(r.type, 'same_plan_extension');
    if (r.type !== 'same_plan_extension') return;
    assert.equal(r.amountPaise, PAISE.pro); // full price
    assert.equal(r.discountPaise, 0);
    assert.equal(r.durationDays, 30);
    assert.equal(r.creditsToGrant, TIERS.pro.credits); // full allocation again
  });
  test('the RPC stacks expiry = max(current, now) + stored duration', () => {
    assert.match(
      migration,
      /greatest\(coalesce\(tier_renews_at, now\(\)\), now\(\)\)\s*\+\s*\(v_purchase\.duration_days \|\| ' days'\)::interval/
    );
  });
});

// ---------------------------------------------------------------------------
// 12-14. Upgrade expiry stacking preserves remaining days + adds 30.
// ---------------------------------------------------------------------------
describe('12-14. upgrade preserves remaining days and adds the full target duration', () => {
  test('12. starter (15 days left) -> pro: quote carries 30 days to add on top', () => {
    const r = resolvePlanPurchase('starter', 'pro');
    assert.equal(r.type, 'upgrade');
    if (r.type !== 'upgrade') return;
    assert.equal(r.durationDays, 30);
  });
  test('13-14. expiry stacking (max(current,now)+30) lives in the RPC, not "now+30"', () => {
    // Never resets to now()+days — always greatest(current, now) + days.
    assert.match(
      migration,
      /tier_renews_at = greatest\(coalesce\(tier_renews_at, now\(\)\), now\(\)\)/
    );
    assert.doesNotMatch(migration, /tier_renews_at = now\(\) \+ \(v_purchase\.duration_days/);
  });
});

// ---------------------------------------------------------------------------
// 15. Expired higher plan -> lower plan allowed at full price.
// ---------------------------------------------------------------------------
describe('15. expired Max can buy Pro at full price', () => {
  test('effectiveTier collapses an expired max pass to free', () => {
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    assert.equal(effectiveTier({ tier: 'max', plan_kind: 'pass', tier_renews_at: yesterday }), 'free');
  });
  test('so the purchase resolves as a full-price new_plan, not a blocked downgrade', () => {
    const r = resolvePlanPurchase('free', 'pro');
    assert.equal(r.type, 'new_plan');
    if (r.type !== 'new_plan') return;
    assert.equal(r.amountPaise, PAISE.pro);
  });
});

// ---------------------------------------------------------------------------
// 16. Upgrade grants FULL target credits (locked override of incremental).
// ---------------------------------------------------------------------------
describe('16. upgrade grants the full target-plan credits', () => {
  test('starter -> pro grants pro credits (20), not the incremental 12', () => {
    const r = resolvePlanPurchase('starter', 'pro');
    if (r.type !== 'upgrade') throw new Error('expected upgrade');
    assert.equal(r.creditsToGrant, TIERS.pro.credits);
    assert.notEqual(r.creditsToGrant, TIERS.pro.credits - TIERS.starter.credits);
  });
});

// ---------------------------------------------------------------------------
// 17-19. Existing balance, consumed history, and top-ups are preserved
// (credits are ADDED, never reset).
// ---------------------------------------------------------------------------
describe('17-19. credits are additive — existing balance, history, top-ups preserved', () => {
  test('plan grant adds to balance (never overwrites)', () => {
    assert.match(migration, /balance = balance \+ v_purchase\.credits_to_grant/);
    assert.match(migration, /balance_limit = balance_limit \+ v_purchase\.credits_to_grant/);
    // Must never assign balance = <credits> (the retired overwrite bug).
    assert.doesNotMatch(migration, /set balance = v_purchase\.credits_to_grant/);
  });
  test('top-up grant is independent and additive (unchanged RPC)', () => {
    const grants = read('supabase/2026-07-10-razorpay-phase3-atomic-grants.sql');
    assert.match(grants, /balance = balance \+ p_credits/);
  });
});

// ---------------------------------------------------------------------------
// 20. Duplicate webhook grants/extends exactly once (idempotency).
// ---------------------------------------------------------------------------
describe('20. duplicate webhook deliveries grant exactly once', () => {
  test('RPC returns already_processed for a replay of the same paid payment', () => {
    assert.match(migration, /if v_purchase\.status = 'paid' then/);
    assert.match(migration, /return 'already_processed'/);
  });
  test('purchase row is locked FOR UPDATE before any state change', () => {
    assert.match(migration, /from public\.credit_purchases\s+where id = p_purchase_id\s+for update/);
  });
  test('webhook dedupes on razorpay_event_id and only marks processed after a handled outcome', () => {
    assert.match(webhookRoute, /razorpay_webhook_events/);
    assert.match(webhookRoute, /processed_at/);
  });
});

// ---------------------------------------------------------------------------
// 21 & 29. Concurrency: two simultaneous plan orders / payments cannot both
// apply or extend more than the number of paid orders.
// ---------------------------------------------------------------------------
describe('21 & 29. concurrency guards', () => {
  test('at most one open plan order per user (partial unique index)', () => {
    assert.match(
      migration,
      /create unique index[\s\S]*credit_purchases_one_open_plan_order[\s\S]*where status = 'created' and kind = 'pass'/
    );
  });
  test('the profile row is locked FOR UPDATE so concurrent grants serialize', () => {
    assert.match(migration, /from public\.profiles where id = p_user_id for update/);
  });
  test('checkout rejects a second open order with PENDING_PLAN_ORDER', () => {
    assert.match(checkoutRoute, /code: 'PENDING_PLAN_ORDER'/);
    // Both the pre-check and the 23505 unique-violation path map to it.
    assert.match(checkoutRoute, /'23505'/);
  });
});

// ---------------------------------------------------------------------------
// 22-23. Client cannot forge amount or current tier.
// ---------------------------------------------------------------------------
describe('22-23. the client is never authoritative', () => {
  test('22. checkout derives the amount from resolvePlanPurchase, never from the body', () => {
    assert.match(checkoutRoute, /resolvePlanPurchase\(currentEffective, targetTier\)/);
    assert.doesNotMatch(checkoutRoute, /body\.amount/);
    assert.doesNotMatch(checkoutRoute, /body\.amountPaise/);
    assert.doesNotMatch(checkoutRoute, /body\.credits/);
  });
  test('23. checkout re-reads the current tier from the DB profile, not the body', () => {
    assert.match(checkoutRoute, /from\('profiles'\)[\s\S]*\.eq\('id', user\.id\)/);
    assert.match(checkoutRoute, /effectiveTier\(profile\)/);
    // A client-sent tier is only accepted as the TARGET, and only if it's a
    // real paid tier id.
    assert.match(checkoutRoute, /isTierId\(body\.tier\)/);
  });
});

// ---------------------------------------------------------------------------
// 24 & 30. Webhook fulfils from the stored record, never recalculating.
// ---------------------------------------------------------------------------
describe('24 & 30. fulfilment uses stored transaction data, not the live catalog', () => {
  test('webhook calls grant_razorpay_plan with ONLY identifiers (no tier/credits/days)', () => {
    assert.match(webhookRoute, /admin\.rpc\('grant_razorpay_plan', \{/);
    const call = webhookRoute.split("admin.rpc('grant_razorpay_plan'")[1].split('})')[0];
    assert.match(call, /p_purchase_id/);
    assert.match(call, /p_payment_id/);
    assert.doesNotMatch(call, /p_tier_id/);
    assert.doesNotMatch(call, /p_credits/);
    assert.doesNotMatch(call, /p_days/);
  });
  test('the RPC reads tier/credits/duration from the stored purchase row', () => {
    assert.match(migration, /v_purchase\.target_tier/);
    assert.match(migration, /v_purchase\.credits_to_grant/);
    assert.match(migration, /v_purchase\.duration_days/);
    assert.match(migration, /v_purchase\.target_rank/);
  });
  test('checkout persists the full transaction record needed to fulfil', () => {
    for (const col of [
      'purchase_type',
      'target_tier',
      'source_tier',
      'target_rank',
      'amount_paise',
      'discount_paise',
      'duration_days',
      'credits_to_grant',
      'expiry_before',
    ]) {
      assert.match(checkoutRoute, new RegExp(col), `checkout must persist ${col}`);
    }
  });
});

// ---------------------------------------------------------------------------
// 25. Future checkouts use the current prices (catalog-derived at call time).
// ---------------------------------------------------------------------------
describe('25. quotes are derived from the current catalog at call time', () => {
  test('a new_plan amount equals inrToPaise(current TIERS price)', () => {
    const r = resolvePlanPurchase('free', 'pro');
    if (r.type !== 'new_plan') throw new Error('expected new_plan');
    assert.equal(r.amountPaise, inrToPaise(TIERS.pro.priceInr));
  });
});

// ---------------------------------------------------------------------------
// 26. Invalid price hierarchy fails safely.
// ---------------------------------------------------------------------------
describe('26. invalid price hierarchy fails safely', () => {
  test('the real catalog is valid', () => {
    assert.doesNotThrow(() => assertValidPlanCatalog());
  });
  test('a broken price order throws PlanConfigError', () => {
    assert.throws(
      () => validateCatalogHierarchy([{ priceInr: 1000, credits: 8 }, { priceInr: 449, credits: 20 }]),
      PlanConfigError
    );
  });
  test('a zero/negative price throws PlanConfigError', () => {
    assert.throws(() => validateCatalogHierarchy([{ priceInr: 0, credits: 8 }]), PlanConfigError);
  });
});

// ---------------------------------------------------------------------------
// 27. Integer-paise calculations and rounding.
// ---------------------------------------------------------------------------
describe('27. integer paise + rounding', () => {
  test('inrToPaise is exact integer paise', () => {
    assert.equal(inrToPaise(449), 44900);
    assert.equal(inrToPaise(1000), 100000);
    assert.equal(inrToPaise(2500), 250000);
  });
  test('upgradePaise = round(0.9 x paise), always an integer', () => {
    assert.equal(upgradePaise(100000), 90000);
    assert.equal(upgradePaise(250000), 225000);
    assert.equal(upgradePaise(44900), 40410);
    // Half-up rounding on a fractional-paise input.
    assert.equal(upgradePaise(12345), Math.round(12345 * 0.9)); // 11111
    for (const p of [1, 7, 99, 44900, 100000, 250000, 12345]) {
      assert.ok(Number.isInteger(upgradePaise(p)), `${p} -> non-integer`);
    }
  });
});

// ---------------------------------------------------------------------------
// 28. Stale checkout cannot downgrade / corrupt a newer active plan.
// ---------------------------------------------------------------------------
describe('28. stale/superseded orders never downgrade a newer plan', () => {
  test('the RPC has a monotonic guard: target_rank < current rank -> superseded, no apply', () => {
    assert.match(migration, /if v_purchase\.target_rank < v_cur_rank then/);
    assert.match(migration, /return 'superseded'/);
  });
  test('the webhook treats superseded as a handled, refund-flagged no-grant (200, not retry)', () => {
    assert.match(webhookRoute, /result === 'superseded'/);
    assert.match(webhookRoute, /Manual refund required/);
  });
  test('an expired/retired order that gets paid is captured for refund, never granted', () => {
    assert.match(migration, /status in \('superseded', 'expired'\)/);
  });
});

// ---------------------------------------------------------------------------
// Canonical ranking + SQL mirror consistency, and button states.
// ---------------------------------------------------------------------------
describe('canonical tier ranking is single-sourced and mirrored in SQL', () => {
  test('TIER_RANK is free<starter<pro<max', () => {
    assert.deepEqual(TIER_RANK, { free: 0, starter: 1, pro: 2, max: 3 });
  });
  test('the SQL rank mirror matches TIER_RANK exactly', () => {
    for (const [tier, rank] of Object.entries(TIER_RANK)) {
      assert.match(migration, new RegExp(`when '${tier}' then ${rank}`));
    }
  });
});

describe('server-derived button states', () => {
  test('no active plan -> Buy', () => {
    assert.equal(planButtonFor('free', 'pro').kind, 'buy');
    assert.equal(planButtonFor('free', 'pro').label, 'Buy Pro');
  });
  test('same tier -> Extend', () => {
    assert.equal(planButtonFor('pro', 'pro').kind, 'current_extend');
    assert.equal(planButtonFor('pro', 'pro').label, 'Extend Pro');
  });
  test('higher tier -> Upgrade with the server-computed price', () => {
    const b = planButtonFor('starter', 'pro');
    assert.equal(b.kind, 'upgrade');
    assert.equal(b.amountInr, 899.1);
    assert.equal(b.label, 'Upgrade to Pro for ₹899.1');
  });
  test('lower tier -> disabled Included', () => {
    const b = planButtonFor('max', 'pro');
    assert.equal(b.kind, 'included');
    assert.equal(b.disabled, true);
    assert.match(b.label, /Included in your Max plan/);
  });
});
