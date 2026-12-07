/**
 * Structural guarantees around WHO is allowed to grant Razorpay entitlement,
 * plus tests of the real, running expiry-aware access gate.
 *
 * This file deliberately does NOT re-implement the grant arithmetic
 * (additive credits, pass-expiry stacking, idempotent webhook replay). That
 * logic lives only in the SECURITY DEFINER Postgres RPCs
 * `grant_razorpay_pass` / `grant_razorpay_topup`
 * (supabase/2026-07-11-credit-accumulation-and-expiry.sql,
 * supabase/2026-07-10-razorpay-phase3-atomic-grants.sql) and the guard chain
 * in app/api/billing/webhook/route.ts's `handlePaymentCaptured`. A prior pass
 * added a hand-written TypeScript mirror of that SQL (lib/billing/
 * entitlementGrant.ts) so it could be unit-tested — that file has been
 * removed: a mirror that isn't the code actually running in production can
 * silently drift from the SQL and pass tests while being wrong for real
 * users. The real path is validated by one live Test Mode payment of each
 * kind — see docs/RAZORPAY_TEST_MODE_E2E.md — not by a parallel TS copy.
 *
 * What IS tested here:
 *   - the client-side Checkout success callback can never grant entitlement
 *     itself (only the webhook can, and only via the RPCs above)
 *   - the webhook route is the only call site of the grant RPCs
 *   - lib/entitlement.ts's `isEntitled` — the REAL, running expiry-aware
 *     access gate — correctly treats a lapsed pass as free
 *
 * Pure/static checks, no DOM/React/Supabase. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isEntitled } from '../lib/entitlement.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readComponent = (p: string) => readFileSync(join(__dirname, '..', 'components', p), 'utf8');
const readSource = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('the client-side Checkout callback can never grant entitlement', () => {
  const pricing = readComponent('PricingClient.tsx');
  const status = readComponent('PaymentStatus.tsx');

  test('PricingClient only refreshes credits via handleConfirmed, which is downstream of the poll', () => {
    // The credit refresh (notifyCreditsChanged / router.refresh) lives in
    // handleConfirmed, and handleConfirmed is reachable ONLY through
    // PaymentStatus's onConfirmed prop — i.e. after the status poll observes a
    // webhook-granted 'paid'. The success `handler` closure itself only sets
    // activeOrder (mounting PaymentStatus); it grants nothing.
    assert.match(pricing, /onConfirmed=\{\(\) => handleConfirmed\(/);
    assert.match(pricing, /async function handleConfirmed/);
    const handleConfirmedBody = pricing.split('async function handleConfirmed')[1].split('\n  }\n')[0];
    assert.match(handleConfirmedBody, /notifyCreditsChanged\(\)/);
    const startCheckoutBody = pricing.split('async function startCheckout')[1].split('async function handleConfirmed')[0];
    assert.doesNotMatch(startCheckoutBody, /notifyCreditsChanged\(\)/);
    assert.doesNotMatch(startCheckoutBody, /router\.refresh\(\)/);
  });

  test('PaymentStatus documents and enforces that it never grants entitlement itself', () => {
    assert.match(status, /NEVER grants entitlement itself/);
    // Its only network call is a read-only GET to the status route — it
    // never fetches the checkout or webhook (grant) routes. (The webhook is
    // referenced in a doc comment only, so scope this to actual fetch() calls.)
    assert.match(status, /fetch\(`\/api\/billing\/status/);
    assert.doesNotMatch(status, /fetch\([^)]*\/api\/billing\/(checkout|webhook)/);
  });
});

describe('the webhook route is the sole entry point for the grant RPCs', () => {
  const webhookRoute = readSource('app/api/billing/webhook/route.ts');
  const pricing = readComponent('PricingClient.tsx');
  const status = readComponent('PaymentStatus.tsx');
  const checkoutRoute = readSource('app/api/billing/checkout/route.ts');

  test('app/api/billing/webhook/route.ts calls both grant RPCs', () => {
    // Plans fulfil via grant_razorpay_plan (reads the stored transaction
    // record); top-ups via grant_razorpay_topup. grant_razorpay_pass is
    // retired from the live path (kept in the DB for rollback only).
    assert.match(webhookRoute, /admin\.rpc\('grant_razorpay_plan'/);
    assert.match(webhookRoute, /admin\.rpc\('grant_razorpay_topup'/);
  });

  test('frontend code never calls a grant RPC directly', () => {
    assert.doesNotMatch(pricing, /\.rpc\(['"]grant_razorpay/);
    assert.doesNotMatch(status, /\.rpc\(['"]grant_razorpay/);
  });

  test('the checkout route (order creation) never calls a grant RPC', () => {
    // Checkout only creates a Razorpay order + a 'created' credit_purchases
    // row; it must not itself be able to grant.
    assert.doesNotMatch(checkoutRoute, /\.rpc\(['"]grant_razorpay/);
  });
});

describe('expiry-aware access gate ties a lapsed pass to no access', () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const now = Date.now();

  test('a pass with a future expiry grants access', () => {
    const future = new Date(now + 30 * DAY_MS).toISOString();
    assert.equal(isEntitled({ tier: 'pro', plan_kind: 'pass', tier_renews_at: future }), true);
  });

  test('an expired pass behaves exactly like free (not entitled) even though tier is still "pro"', () => {
    const expired = new Date(now - 1 * DAY_MS).toISOString();
    assert.equal(isEntitled({ tier: 'pro', plan_kind: 'pass', tier_renews_at: expired }), false);
  });

  test('a pass with no tier_renews_at is not entitled (null/malformed date behaves like free)', () => {
    assert.equal(isEntitled({ tier: 'pro', plan_kind: 'pass', tier_renews_at: null }), false);
  });

  test('a stacked pass that is still in the future keeps access', () => {
    const future = new Date(now + 40 * DAY_MS).toISOString();
    assert.equal(isEntitled({ tier: 'max', plan_kind: 'pass', tier_renews_at: future }), true);
  });

  test('a subscription (non-pass) plan_kind is entitled purely on tier, no expiry check', () => {
    assert.equal(isEntitled({ tier: 'pro', plan_kind: 'subscription', tier_renews_at: null }), true);
  });

  test('free tier is never entitled', () => {
    assert.equal(isEntitled({ tier: 'free', plan_kind: 'pass', tier_renews_at: null }), false);
  });
});
