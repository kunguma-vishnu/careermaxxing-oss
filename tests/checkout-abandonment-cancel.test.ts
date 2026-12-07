/**
 * Checkout abandonment lockout fix (2026-07-31, Razorpay live-readiness
 * audit item 2 / Gap B): closing the Razorpay Checkout modal previously
 * cancelled nothing server-side — the credit_purchases row stayed 'created'
 * and the one-open-plan-order unique index + checkout route's pre-check
 * returned a 409 PENDING_PLAN_ORDER for up to 15 minutes with no way out.
 *
 * Following the convention documented in tests/razorpay-failed-attempt-grant.test.ts,
 * these are STRUCTURAL assertions on the real source files (no DB harness in
 * this test runner — the live behavior is validated separately against a
 * local Supabase stack, see the manual verification notes in the PR/report).
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { phaseForPollResult, type OrderStatus } from '../lib/billing/paymentAttempt.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

const pricing = read('components/PricingClient.tsx');
const webhook = read('app/api/billing/webhook/route.ts');
const cancelRoute = read('app/api/billing/checkout/cancel/route.ts');
const migration = read('supabase/2026-07-31-checkout-abandonment-cancel.sql');
const statusRoute = read('app/api/billing/status/route.ts');

describe('PricingClient: ondismiss triggers the server-side cancel call', () => {
  const ondismissBlock = pricing.slice(
    pricing.indexOf('ondismiss: () => {'),
    pricing.indexOf('rzp.on(')
  );

  test('the cancelled-kind modal is still shown first (unchanged UI behavior)', () => {
    assert.match(ondismissBlock, /applyOutcome\('dismiss', \(\) => setPaymentModal\(\{ kind: 'cancelled', label \}\)\);/);
  });

  test('a fire-and-forget POST to /api/billing/checkout/cancel is made with the order id', () => {
    assert.match(ondismissBlock, /fetch\('\/api\/billing\/checkout\/cancel', \{/);
    assert.match(ondismissBlock, /method: 'POST'/);
    assert.match(ondismissBlock, /body: JSON\.stringify\(\{ orderId: data\.orderId \}\)/);
  });

  test('the cancel call is not awaited and swallows its own errors (must never block or throw into ondismiss)', () => {
    assert.match(ondismissBlock, /\}\)\.catch\(\(\) => \{\}\);/);
    assert.doesNotMatch(ondismissBlock, /await fetch\('\/api\/billing\/checkout\/cancel'/);
  });
});

describe('cancel route: auth, validation, and a conditional-only update', () => {
  test('requires a signed-in user (401 otherwise)', () => {
    assert.match(cancelRoute, /auth\.getUser\(\)/);
    assert.match(cancelRoute, /if \(!user\) \{\s*return NextResponse\.json\(\{ error: 'Not signed in\.' \}, \{ status: 401 \}\);/);
  });

  test('validates orderId against the same order_* pattern the status route uses', () => {
    assert.match(cancelRoute, /const ORDER_ID_PATTERN = \/\^order_\[A-Za-z0-9\]\{1,64\}\$\/;/);
    assert.match(statusRoute, /\/\^order_\[A-Za-z0-9\]\{1,64\}\$\//);
  });

  test('rejects a missing/malformed orderId with 400 before touching the database', () => {
    const beforeDbCall = cancelRoute.slice(0, cancelRoute.indexOf('createServiceClient()'));
    assert.match(beforeDbCall, /if \(!orderId \|\| !ORDER_ID_PATTERN\.test\(orderId\)\)/);
    assert.match(beforeDbCall, /status: 400/);
  });

  test('the update is scoped by razorpay_order_id AND user_id AND status=created — never a bare status flip', () => {
    const updateCall = cancelRoute.slice(
      cancelRoute.indexOf(".update({ status: 'cancelled' })"),
      cancelRoute.indexOf(".eq('status', 'created');") + 30
    );
    assert.match(updateCall, /\.eq\('razorpay_order_id', orderId\)/);
    assert.match(updateCall, /\.eq\('user_id', user\.id\)/);
    assert.match(updateCall, /\.eq\('status', 'created'\)/);
  });

  test('zero rows matched (already resolved elsewhere) is still a 200 success, never an error', () => {
    // No row-count check before the final `{ ok: true }` response — a
    // conditional UPDATE matching 0 rows is indistinguishable from 1 here by
    // design (see file header: a genuinely-progressed order must not be
    // reported as cancelled-failure to the client).
    const afterUpdate = cancelRoute.slice(cancelRoute.indexOf(".eq('status', 'created');"));
    assert.doesNotMatch(afterUpdate, /rowsAffected|data\.length|count ===/);
    assert.match(afterUpdate, /return NextResponse\.json\(\{ ok: true \}\);/);
  });

  test('uses the service client (billing operation) but always filters by the authenticated user_id — never trusts a bare service-role write', () => {
    assert.match(cancelRoute, /createServiceClient\(\)/);
    assert.match(cancelRoute, /\.eq\('user_id', user\.id\)/);
  });
});

describe('migration: new terminal status "cancelled", distinct from "expired"', () => {
  test('the status check constraint gains "cancelled" alongside every existing value', () => {
    assert.match(
      migration,
      /check \(status in \('created', 'pending_stub', 'paid', 'failed', 'refunded', 'expired', 'superseded', 'cancelled'\)\);/
    );
  });

  test('both grant RPCs accept cancelled alongside created/failed — mirrors the 2026-07-30 failed-attempt precedent', () => {
    const planFn = migration.slice(
      migration.indexOf('create or replace function public.grant_razorpay_plan'),
      migration.indexOf('create or replace function public.grant_razorpay_topup')
    );
    const topupFn = migration.slice(migration.indexOf('create or replace function public.grant_razorpay_topup'));
    for (const [name, fn] of [['grant_razorpay_plan', planFn], ['grant_razorpay_topup', topupFn]] as const) {
      assert.match(
        fn,
        /if v_purchase\.status not in \('created', 'failed', 'cancelled'\) then/,
        `${name} must treat 'cancelled' exactly like 'failed' when a verified capture arrives`
      );
    }
  });

  test('every pre-existing safety invariant from the 2026-07-30 migration is preserved verbatim', () => {
    const planFn = migration.slice(
      migration.indexOf('create or replace function public.grant_razorpay_plan'),
      migration.indexOf('create or replace function public.grant_razorpay_topup')
    );
    const topupFn = migration.slice(migration.indexOf('create or replace function public.grant_razorpay_topup'));
    for (const fn of [planFn, topupFn]) {
      assert.match(fn, /for update;/);
      assert.match(fn, /return 'already_processed';/);
      assert.match(fn, /already paid with a different payment id/);
      assert.match(fn, /expected razorpay/);
    }
    assert.match(planFn, /if v_purchase\.target_rank < v_cur_rank then/);
    assert.match(planFn, /if v_purchase\.status in \('superseded', 'expired'\) then/);
    assert.match(planFn, /set balance = balance \+ v_purchase\.credits_to_grant/);
    assert.match(topupFn, /set balance = balance \+ p_credits/);
  });

  test('execution stays locked to service_role for both redefined functions', () => {
    assert.match(migration, /revoke all on function public\.grant_razorpay_plan\(uuid, text, text, uuid\) from public;/);
    assert.match(migration, /grant execute on function public\.grant_razorpay_plan\(uuid, text, text, uuid\) to service_role;/);
    assert.match(migration, /revoke all on function public\.grant_razorpay_topup\(uuid, text, text, uuid, int\) from public;/);
    assert.match(migration, /grant execute on function public\.grant_razorpay_topup\(uuid, text, text, uuid, int\) to service_role;/);
  });
});

describe('webhook route: handlePaymentCaptured accepts "cancelled" as grantable (app-level gate mirrors the SQL)', () => {
  test("the status gate allows 'created', 'failed', OR 'cancelled' through to the grant RPCs", () => {
    assert.match(
      webhook,
      /purchase\.status !== 'created' && purchase\.status !== 'failed' && purchase\.status !== 'cancelled'/
    );
  });

  test('payment.failed still only marks rows failed FROM created — unaffected by this change', () => {
    const failedHandler = webhook.slice(webhook.indexOf('async function handlePaymentFailed'));
    assert.match(failedHandler, /\.update\(\{ status: 'failed' \}\)[\s\S]*?\.eq\('status', 'created'\)/);
  });
});

describe('race safety: a late capture against a cancelled order is granted, not stranded or errored', () => {
  test('the cancel route only ever transitions FROM status=created (cannot regress an already-paid/superseded row)', () => {
    assert.match(cancelRoute, /\.eq\('status', 'created'\)/);
  });

  test('the webhook throws for every OTHER unexpected status, so a genuine anomaly is never silently accepted', () => {
    assert.match(
      webhook,
      /expected "created", "failed", or "cancelled"/
    );
  });
});

describe('poll lifecycle: a cancelled order is treated as a terminal non-grant, same as failed/expired', () => {
  test("phaseForPollResult('cancelled', ...) reports 'failed', not indefinite 'processing'", () => {
    assert.equal(phaseForPollResult('cancelled' as OrderStatus, 1, 30), 'failed');
    assert.equal(phaseForPollResult('cancelled' as OrderStatus, 30, 30), 'failed');
  });
});
