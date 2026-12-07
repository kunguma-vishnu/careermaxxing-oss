/**
 * Durable alerting for payment problems (2026-07-31, Razorpay live-readiness
 * audit item 1). Before this, webhook processing failures and the
 * manual-refund-required 'superseded' outcome were console.error/console.warn
 * only — short-retention Vercel runtime logs, nothing durable, nothing
 * visible without querying the DB directly.
 *
 * Following the convention documented in tests/razorpay-failed-attempt-grant.test.ts,
 * these are STRUCTURAL assertions on the real source files (no DB harness in
 * this test runner). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { KNOWN_EVENT_NAMES } from '../lib/adminAnalytics.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

const webhook = read('app/api/billing/webhook/route.ts');
const page = read('app/admin/analytics/page.tsx');
const view = read('components/AdminAnalyticsView.tsx');

describe('new alerting event names are registered in the admin dashboard allowlist', () => {
  test('billing_webhook_failed and billing_purchase_superseded are both known events', () => {
    assert.ok((KNOWN_EVENT_NAMES as readonly string[]).includes('billing_webhook_failed'));
    assert.ok((KNOWN_EVENT_NAMES as readonly string[]).includes('billing_purchase_superseded'));
  });
});

describe('webhook route: superseded outcome is durably tracked', () => {
  const supersededBranch = webhook.slice(
    webhook.indexOf("if (result === 'superseded')"),
    webhook.indexOf("if (result !== 'granted' && result !== 'already_processed')")
  );

  test('the SUPERSEDED console.warn is still present (not replaced, added to)', () => {
    assert.match(supersededBranch, /console\.warn\(/);
    assert.match(supersededBranch, /Manual refund required/);
  });

  test('a billing_purchase_superseded event is tracked in the same branch, before the early return', () => {
    assert.match(supersededBranch, /trackServerEvent\(\{\s*eventName: 'billing_purchase_superseded'/);
    assert.match(supersededBranch, /trackServerEvent\([\s\S]*?\}\);\s*return;/);
  });

  test('tracked metadata identifies the purchase without any resume/job/prompt content', () => {
    assert.match(supersededBranch, /purchase_id: purchase\.id/);
    assert.match(supersededBranch, /payment_id: paymentId/);
    assert.match(supersededBranch, /userId: purchase\.user_id/);
  });
});

describe('webhook route: any thrown processing error is durably tracked', () => {
  const catchBlock = webhook.slice(webhook.lastIndexOf('} catch (err) {'));

  test('the existing console.error is still present (not replaced, added to)', () => {
    assert.match(catchBlock, /console\.error\(`webhook processing failed/);
  });

  test('a billing_webhook_failed event is tracked before the 500 response', () => {
    const trackIndex = catchBlock.indexOf("eventName: 'billing_webhook_failed'");
    const responseIndex = catchBlock.indexOf('status: 500');
    assert.ok(trackIndex > -1, 'expected a billing_webhook_failed trackServerEvent call in the catch block');
    assert.ok(responseIndex > -1);
    assert.ok(trackIndex < responseIndex, 'tracking must happen before the 500 response is built');
  });

  test('tracked metadata carries the event type/id and a short error message, not raw resume/job content', () => {
    assert.match(catchBlock, /event_type: eventType/);
    assert.match(catchBlock, /event_id: eventId/);
    assert.match(catchBlock, /error: err instanceof Error \? err\.message : String\(err\)/);
  });

  test('the 500 response is still returned unconditionally after tracking (alerting cannot swallow the failure response)', () => {
    assert.match(catchBlock, /return NextResponse\.json\(\s*withDetail\(\{ error: 'Webhook processing failed\.' \}, err\),\s*\{ status: 500 \}\s*\);/);
  });
});

describe('alerting is genuinely best-effort — trackServerEvent itself never throws', () => {
  const analyticsServer = read('lib/analytics/server.ts');

  test('the Supabase insert failure path is caught and logged, not rethrown', () => {
    const fnBody = analyticsServer.slice(
      analyticsServer.indexOf('export async function trackServerEvent'),
      analyticsServer.indexOf('async function sendServerEventToGA4')
    );
    assert.match(fnBody, /try \{/);
    assert.match(fnBody, /\} catch \(err\) \{\s*console\.error\('trackServerEvent failed \(non-fatal\):', err\);\s*\}/);
  });

  test('trackServerEvent has no unguarded throw statement', () => {
    const fnBody = analyticsServer.slice(
      analyticsServer.indexOf('export async function trackServerEvent'),
      analyticsServer.indexOf('async function sendServerEventToGA4')
    );
    assert.doesNotMatch(fnBody, /\n\s*throw /);
  });
});

describe('admin dashboard: superseded purchases are durably visible without a new UI', () => {
  test('page.tsx queries an all-time (not time-windowed) count of status=superseded purchases', () => {
    const query = page.slice(page.indexOf("eq('status', 'superseded')") - 200, page.indexOf("eq('status', 'superseded')") + 40);
    assert.match(query, /credit_purchases/);
    assert.doesNotMatch(query, /gte\('created_at'/, 'must NOT be time-windowed — a superseded purchase stays actionable regardless of range');
  });

  test('the count is threaded into the summary object as supersededPurchases', () => {
    assert.match(page, /supersededPurchases: supersededPurchasesRes\.count \?\? 0,/);
  });

  test('query errors from the new lookup are included in the existing error-surfacing check', () => {
    assert.match(page, /supersededPurchasesRes\.error,/);
  });

  test('AdminAnalyticsView renders a dedicated card for it', () => {
    assert.match(view, /label="Superseded purchases \(needs refund\)"/);
    assert.match(view, /value=\{summary\.supersededPurchases\}/);
  });

  test('the card is visually flagged (warn) only when the count is nonzero', () => {
    assert.match(view, /warn=\{summary\.supersededPurchases > 0\}/);
  });

  test('the KNOWN_EVENT_NAMES event-type filter already covers both new events — no new filter UI needed', () => {
    // AdminAnalyticsView's event-type <select> is populated purely from
    // knownEventNames (see the component's own JSX) — nothing else to wire.
    assert.match(view, /knownEventNames\.map\(\(name\) => \(/);
  });
});
