/**
 * Attempt-OUTCOME isolation for the Razorpay Checkout client flow
 * (components/PricingClient.tsx via lib/billing/paymentAttempt.ts).
 *
 * Responsibility of THIS file: the client-side "which checkout attempt owns
 * the UI, and what is this attempt's terminal outcome" state machine — the
 * logic that stops a failed/stale attempt A's late Razorpay callbacks
 * (handler / modal.ondismiss / payment.failed, all plain closures that fire in
 * any order, any number of times) from clobbering the UI once the user has
 * started — or completed — a newer attempt B.
 *
 * The post-checkout POLL lifecycle (phaseForPollResult / shouldFireConfirmed:
 * processing/confirmed/delayed/failed, network-vs-real-failure, confirm-once)
 * lives in tests/payment-status-lifecycle.test.ts — those helpers used to be
 * duplicated here and were moved there so each file owns one responsibility.
 *
 * Pure helpers, no DOM/React harness. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  nextAttemptId,
  isCurrentAttempt,
  applyAttemptEvent,
  reduceAttemptOutcome,
  noticeForOutcome,
  type AttemptOutcome,
} from '../lib/billing/paymentAttempt.ts';

describe('attempt identity', () => {
  test('nextAttemptId is monotonic', () => {
    let id = 0;
    id = nextAttemptId(id);
    assert.equal(id, 1);
    id = nextAttemptId(id);
    assert.equal(id, 2);
  });

  test('isCurrentAttempt is only true for the latest attempt id', () => {
    assert.equal(isCurrentAttempt(2, 2), true);
    assert.equal(isCurrentAttempt(2, 1), false);
  });
});

describe('failed attempt A followed by successful attempt B', () => {
  test('B succeeding is not affected by A having failed', () => {
    let activeAttemptId = 0;

    // Attempt A starts and fails.
    const attemptA = nextAttemptId(activeAttemptId);
    activeAttemptId = attemptA;
    let outcomeA: AttemptOutcome = 'pending';
    const failResult = applyAttemptEvent(activeAttemptId, attemptA, outcomeA, 'failed');
    assert.equal(failResult.applied, true);
    outcomeA = failResult.outcome;
    assert.equal(outcomeA, 'failed');
    assert.equal(failResult.notice, 'Payment failed. No charge was completed, so you can try again.');

    // User retries: attempt B starts (this is what PricingClient's
    // startCheckout does at the top — new attemptId, notice/activeOrder
    // cleared).
    const attemptB = nextAttemptId(activeAttemptId);
    activeAttemptId = attemptB;
    let outcomeB: AttemptOutcome = 'pending';
    const successResult = applyAttemptEvent(activeAttemptId, attemptB, outcomeB, 'success');
    assert.equal(successResult.applied, true);
    outcomeB = successResult.outcome;
    assert.equal(outcomeB, 'success');
    assert.equal(successResult.notice, null); // hands off to PaymentStatus, no "failed" banner
  });
});

describe('stale callback isolation', () => {
  test("A's late payment.failed event is ignored once B is active", () => {
    let activeAttemptId = 0;
    const attemptA = nextAttemptId(activeAttemptId);
    activeAttemptId = attemptA;

    // B starts before A's failure event arrives (e.g. A's modal was still
    // open in the background).
    const attemptB = nextAttemptId(activeAttemptId);
    activeAttemptId = attemptB;

    // A's payment.failed now fires late.
    const staleResult = applyAttemptEvent(activeAttemptId, attemptA, 'pending', 'failed');
    assert.equal(staleResult.applied, false);
    assert.equal(staleResult.notice, null);

    // B can still succeed cleanly afterwards.
    const successResult = applyAttemptEvent(activeAttemptId, attemptB, 'pending', 'success');
    assert.equal(successResult.applied, true);
    assert.equal(successResult.outcome, 'success');
  });

  test("A's late success (a background handler) cannot hijack B's UI", () => {
    let activeAttemptId = nextAttemptId(0); // A
    const attemptA = activeAttemptId;
    activeAttemptId = nextAttemptId(activeAttemptId); // B now active
    const attemptB = activeAttemptId;

    const staleSuccess = applyAttemptEvent(activeAttemptId, attemptA, 'pending', 'success');
    assert.equal(staleSuccess.applied, false, "A's success is stale once B is active");

    const bDismiss = applyAttemptEvent(activeAttemptId, attemptB, 'pending', 'dismiss');
    assert.equal(bDismiss.applied, true);
    assert.equal(bDismiss.outcome, 'cancelled');
  });
});

describe('dismiss after success', () => {
  test('dismiss is ignored once the handler already fired success', () => {
    const activeAttemptId = 1;
    const attemptId = 1;

    const successResult = applyAttemptEvent(activeAttemptId, attemptId, 'pending', 'success');
    assert.equal(successResult.applied, true);
    assert.equal(successResult.outcome, 'success');

    // Razorpay can call ondismiss right after handler on some flows.
    const dismissResult = applyAttemptEvent(activeAttemptId, attemptId, successResult.outcome, 'dismiss');
    assert.equal(dismissResult.applied, false);
    assert.equal(dismissResult.outcome, 'success'); // unchanged — still success, not overwritten to cancelled
  });

  test('a genuine dismiss with no prior outcome shows "cancelled", not "failed"', () => {
    const result = applyAttemptEvent(1, 1, 'pending', 'dismiss');
    assert.equal(result.applied, true);
    assert.equal(result.outcome, 'cancelled');
    assert.equal(result.notice, 'Payment cancelled. No charge was made.');
  });
});

describe('terminal-outcome idempotency', () => {
  // Within one attempt, the FIRST of {success, failed, dismiss} wins and the
  // outcome never changes after that, no matter what arrives later or how
  // often. reduceAttemptOutcome is the pure core of that guarantee.
  const events = ['success', 'failed', 'dismiss'] as const;
  const terminals: AttemptOutcome[] = ['success', 'failed', 'cancelled'];

  for (const terminal of terminals) {
    for (const event of events) {
      test(`a "${event}" event after terminal "${terminal}" is a no-op`, () => {
        assert.equal(reduceAttemptOutcome(terminal, event), terminal);
        const applied = applyAttemptEvent(1, 1, terminal, event);
        assert.equal(applied.applied, false);
        assert.equal(applied.outcome, terminal);
        assert.equal(applied.notice, null);
      });
    }
  }

  test('only a pending attempt transitions; each event maps to its own outcome', () => {
    assert.equal(reduceAttemptOutcome('pending', 'success'), 'success');
    assert.equal(reduceAttemptOutcome('pending', 'failed'), 'failed');
    assert.equal(reduceAttemptOutcome('pending', 'dismiss'), 'cancelled');
  });

  test('notice copy is honest per outcome (success/pending show nothing here)', () => {
    assert.equal(noticeForOutcome('success'), null);
    assert.equal(noticeForOutcome('pending'), null);
    assert.equal(noticeForOutcome('failed'), 'Payment failed. No charge was completed, so you can try again.');
    assert.equal(noticeForOutcome('cancelled'), 'Payment cancelled. No charge was made.');
  });
});

describe('busy-state ownership', () => {
  // PricingClient sets `busy = key` at the start of an attempt and only clears
  // it from a callback whose applyAttemptEvent returns applied === true. So a
  // superseded or already-terminal callback must NOT be allowed to clear the
  // busy state that a newer/active attempt owns. `applied` is exactly the
  // signal the component keys `setBusy(null)` on (see startCheckout.applyOutcome).
  function busyClearsOn(result: { applied: boolean }): boolean {
    return result.applied; // component calls setBusy(null) iff applied
  }

  test('a stale attempt A callback does not clear attempt B\'s busy state', () => {
    const attemptA = nextAttemptId(0);
    const activeAttemptId = nextAttemptId(attemptA); // B active, B is busy

    const staleFail = applyAttemptEvent(activeAttemptId, attemptA, 'pending', 'failed');
    assert.equal(busyClearsOn(staleFail), false, "A's stale failure must not release B's busy lock");
  });

  test('an already-terminal duplicate callback does not re-clear busy', () => {
    // Attempt already succeeded (busy already cleared once). A duplicate
    // dismiss/failed must not fire another setBusy(null) round-trip.
    const dup = applyAttemptEvent(1, 1, 'success', 'dismiss');
    assert.equal(busyClearsOn(dup), false);
  });

  test('the active attempt\'s first terminal event does clear its own busy state', () => {
    const active = nextAttemptId(0);
    const firstFailure = applyAttemptEvent(active, active, 'pending', 'failed');
    assert.equal(busyClearsOn(firstFailure), true);
  });
});
