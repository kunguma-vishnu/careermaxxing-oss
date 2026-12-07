/**
 * Regression guards for the failed-attempt-then-success Razorpay bug
 * (2026-07-30): a customer whose first payment attempt failed and whose
 * retry succeeded against the SAME order was charged but never granted —
 * the webhook route and grant RPCs required status 'created' and threw on
 * 'failed', and Checkout's native in-modal retry made that sequence
 * reachable.
 *
 * Following the convention documented in tests/payment-entitlement.test.ts,
 * these are STRUCTURAL assertions on the real source files (no TS mirror of
 * the SQL — a mirror can drift and pass while production is wrong). The
 * live behavior was validated end-to-end against a local Supabase stack
 * with signed webhook deliveries: failed -> captured on one order grants
 * exactly once; duplicate deliveries no-op; captured-then-late-failed stays
 * 'paid'; the plain created -> captured path is unchanged.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('Checkout in-modal retry is disabled (part 1 of the fix)', () => {
  const pricing = read('components/PricingClient.tsx');

  test('the Razorpay Checkout options pass retry: { enabled: false }', () => {
    assert.match(
      pricing,
      /new window\.Razorpay\(\{[\s\S]*?retry: \{ enabled: false \},[\s\S]*?\}\);/,
      'PricingClient must disable Checkout\'s native in-modal retry — a retried ' +
        'attempt re-pays the SAME order after payment.failed marked its row ' +
        "'failed'; retries must go through the app's own new-order flow"
    );
  });

  test('the RazorpayOptions type declares the retry option (so the flag cannot be silently dropped as an unknown key)', () => {
    assert.match(pricing, /retry\?: \{ enabled: boolean \};/);
  });
});

describe("webhook capture handler accepts 'failed' as grantable (part 2 of the fix)", () => {
  const webhook = read('app/api/billing/webhook/route.ts');

  test("the status gate allows 'created' OR 'failed' through to the grant RPCs", () => {
    assert.match(
      webhook,
      /purchase\.status !== 'created' && purchase\.status !== 'failed'/,
      "a signature-verified capture on a 'failed' row is a real customer who " +
        'paid on a later attempt of the same order — it must be granted, not thrown on'
    );
  });

  test("payment.failed still only marks rows 'failed' FROM 'created' — the ordering-safety anchor", () => {
    // This conditional UPDATE is what makes the failed -> paid acceptance
    // safe: a late/out-of-order payment.failed can never regress a 'paid'
    // row, so 'failed' provably means "an earlier attempt on an open order".
    const failedHandler = webhook.slice(webhook.indexOf('async function handlePaymentFailed'));
    assert.match(failedHandler, /\.update\(\{ status: 'failed' \}\)[\s\S]*?\.eq\('status', 'created'\)/);
  });
});

describe('grant RPC migration (supabase/2026-07-30-razorpay-failed-attempt-grant.sql)', () => {
  const sql = read('supabase/2026-07-30-razorpay-failed-attempt-grant.sql');
  const planFn = sql.slice(
    sql.indexOf('create or replace function public.grant_razorpay_plan'),
    sql.indexOf('create or replace function public.grant_razorpay_topup')
  );
  const topupFn = sql.slice(sql.indexOf('create or replace function public.grant_razorpay_topup'));

  test("both functions accept status 'created' or 'failed' — and nothing else — before granting", () => {
    for (const [name, fn] of [['grant_razorpay_plan', planFn], ['grant_razorpay_topup', topupFn]] as const) {
      assert.match(
        fn,
        /if v_purchase\.status not in \('created', 'failed'\) then/,
        `${name} must treat 'failed' exactly like 'created' when a verified capture arrives`
      );
    }
  });

  test('every pre-existing idempotency/safety invariant is preserved verbatim', () => {
    for (const fn of [planFn, topupFn]) {
      // FOR UPDATE serialization of concurrent deliveries.
      assert.match(fn, /for update;/);
      // Same-payment replay no-ops; different payment id still raises.
      assert.match(fn, /return 'already_processed';/);
      assert.match(fn, /already paid with a different payment id/);
      // Source/kind guards.
      assert.match(fn, /expected razorpay/);
    }
    // Plan grant keeps the monotonic never-downgrade guard and the
    // stale-order (superseded/expired) manual-refund path.
    assert.match(planFn, /if v_purchase\.target_rank < v_cur_rank then/);
    assert.match(planFn, /if v_purchase\.status in \('superseded', 'expired'\) then/);
    // Credits stay additive single-UPDATE (no read-modify-write).
    assert.match(planFn, /set balance = balance \+ v_purchase\.credits_to_grant/);
    assert.match(topupFn, /set balance = balance \+ p_credits/);
  });

  test('execution stays locked to service_role for both redefined functions', () => {
    assert.match(sql, /revoke all on function public\.grant_razorpay_plan\(uuid, text, text, uuid\) from public;/);
    assert.match(sql, /grant execute on function public\.grant_razorpay_plan\(uuid, text, text, uuid\) to service_role;/);
    assert.match(sql, /revoke all on function public\.grant_razorpay_topup\(uuid, text, text, uuid, int\) from public;/);
    assert.match(sql, /grant execute on function public\.grant_razorpay_topup\(uuid, text, text, uuid, int\) to service_role;/);
  });

  test('the legacy grant_razorpay_pass is NOT redefined by this migration (kept untouched for rollback)', () => {
    assert.doesNotMatch(sql, /create or replace function public\.grant_razorpay_pass/);
  });
});
