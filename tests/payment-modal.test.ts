/**
 * Payment lifecycle MODAL wiring (components/PaymentModal.tsx,
 * components/Modal.tsx, and how components/PricingClient.tsx drives them).
 *
 * The underlying attempt-isolation/poll-lifecycle logic is already
 * exhaustively covered by tests/payment-attempt.test.ts and
 * tests/payment-status-lifecycle.test.ts and is NOT re-implemented or
 * re-tested here — this file only covers the additional modal-presentation
 * wiring introduced on top of it: which modal state opens for which
 * Razorpay callback, that terminal states expose Close/Retry, that closing
 * is always allowed, and that nothing here grants entitlement client-side.
 *
 * Static source checks only, consistent with the existing convention in this
 * test suite (no DOM/React harness — see payment-status-lifecycle.test.ts's
 * own header comment for why). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const readComponent = (p: string) => readFileSync(join(repoRoot, 'components', p), 'utf8');

const pricing = readComponent('PricingClient.tsx');
const paymentModal = readComponent('PaymentModal.tsx');
const modal = readComponent('Modal.tsx');
const paymentStatus = readComponent('PaymentStatus.tsx');

describe('PricingClient: every attempt outcome opens the modal via applyOutcome (attempt-isolated)', () => {
  test('Razorpay success (processing) opens a checkout-kind modal', () => {
    assert.match(pricing, /applyOutcome\('success', \(\) => \{[\s\S]*?setPaymentModal\(\{ kind: 'checkout'/);
  });

  test('Razorpay payment.failed opens a failed-kind modal', () => {
    assert.match(pricing, /applyOutcome\('failed', \(\) => setPaymentModal\(\{ kind: 'failed'/);
  });

  test('Razorpay ondismiss opens a cancelled-kind modal', () => {
    assert.match(pricing, /applyOutcome\('dismiss', \(\) => setPaymentModal\(\{ kind: 'cancelled'/);
  });

  test('all three outcomes are applied through applyOutcome (which wraps applyAttemptEvent) — a stale/superseded attempt cannot set paymentModal directly', () => {
    // Every setPaymentModal call for an outcome-driven state (checkout on
    // success, failed, cancelled) appears only inside an onApplied callback
    // passed to applyOutcome — never as a bare call reachable from a stale
    // callback. applyOutcome itself no-ops (`if (!result.applied) return;`)
    // before invoking onApplied, so a superseded attempt's callback can never
    // reach these setPaymentModal calls — see tests/payment-attempt.test.ts
    // for the exhaustive proof of that guard.
    assert.match(pricing, /if \(!result\.applied\) return; \/\/ stale attempt, or already terminal — ignore/);
  });

  test('starting a new checkout attempt resets the modal to null before anything else can set it', () => {
    const startCheckoutBody = pricing.split('async function startCheckout')[1].split('async function handleConfirmed')[0];
    assert.match(startCheckoutBody, /setPaymentModal\(null\);/);
  });

  test('Retry Payment re-runs the exact last attempt through startCheckout (fresh attemptId, fresh modal)', () => {
    assert.match(pricing, /function retryLastAttempt\(\)/);
    assert.match(pricing, /if \(last\) startCheckout\(last\.body, last\.key, last\.label\);/);
  });
});

describe('PaymentModal: phase-appropriate actions', () => {
  test('confirmed state offers Close and View Profile', () => {
    const confirmedBranch = paymentModal.split("effectivePhase === 'confirmed'")[1].split('} else if')[0];
    assert.match(confirmedBranch, />\s*Close\s*</);
    assert.match(confirmedBranch, /href="\/profile"/);
    assert.match(confirmedBranch, />\s*View Profile\s*</);
  });

  test('failed and cancelled states both offer Close and Retry Payment', () => {
    const failedBranch = paymentModal.split("effectivePhase === 'failed' || effectivePhase === 'cancelled'")[1].split('} else if')[0];
    assert.match(failedBranch, />\s*Close\s*</);
    assert.match(failedBranch, /onClick=\{onRetry\}/);
    assert.match(failedBranch, />\s*Retry Payment\s*</);
  });

  test('delayed state offers a safe Close (in addition to PaymentStatus\'s own "Check again")', () => {
    const delayedBranch = paymentModal.split("effectivePhase === 'delayed'")[1].split('}\n  // ')[0];
    assert.match(delayedBranch, />\s*Close\s*</);
  });

  test('the modal is always closable — Modal receives a real onClose, never null/undefined, for the payment modal', () => {
    assert.match(paymentModal, /<Modal open=\{open\} onClose=\{onClose\} title=\{title\} titleId=\{titleId\} footer=\{footer\}>/);
  });

  test('processing shows a reassuring "safe to close" caption instead of blocking close', () => {
    assert.match(paymentModal, /You can safely close this/);
  });

  test('checkout kind forwards onConfirmed straight through to PaymentStatus, unmodified', () => {
    assert.match(paymentModal, /onConfirmed=\{onConfirmed\}/);
  });

  test('a fresh orderId resets the displayed poll phase back to processing (no stale "confirmed" flash for a new attempt)', () => {
    assert.match(paymentModal, /setPollPhase\('processing'\)/);
    assert.match(paymentModal, /\}, \[state\?\.kind, state\?\.orderId\]\);/);
  });
});

describe('no client-side entitlement grant anywhere in the modal stack', () => {
  for (const [name, source] of [
    ['PaymentModal.tsx', paymentModal],
    ['Modal.tsx', modal],
    ['PaymentStatus.tsx', paymentStatus],
  ] as const) {
    test(`${name} never calls a grant RPC`, () => {
      assert.doesNotMatch(source, /\.rpc\(['"]grant_razorpay/);
    });
  }

  test('PaymentStatus still documents the "never grants entitlement itself" invariant', () => {
    assert.match(paymentStatus, /NEVER grants entitlement itself/);
  });

  test('PaymentModal documents the same invariant for its own failed/cancelled (no-poll) states', () => {
    assert.match(paymentModal, /never grants entitlement itself/i);
  });
});

describe('Modal primitive: accessibility contract', () => {
  test('role="dialog" and aria-modal="true"', () => {
    assert.match(modal, /role="dialog"/);
    assert.match(modal, /aria-modal="true"/);
  });

  test('aria-labelledby points at the rendered title element id', () => {
    assert.match(modal, /aria-labelledby=\{titleId\}/);
    assert.match(modal, /id=\{titleId\}/);
  });

  test('Escape closes only when onClose is provided (phase-appropriate — a null onClose makes the dialog non-closable)', () => {
    assert.match(modal, /if \(!open \|\| !onClose\) return;/);
    assert.match(modal, /e\.key === 'Escape'/);
  });

  test('focus moves into the panel on open and is restored to the previously-focused element on close', () => {
    assert.match(modal, /panelRef\.current\?\.focus\(\);/);
    assert.match(modal, /previouslyFocused\.current\?\.focus\?\.\(\);/);
  });
});
