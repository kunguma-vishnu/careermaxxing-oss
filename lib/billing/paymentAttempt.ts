/**
 * Pure, dependency-free state-machine helpers for the Razorpay Checkout
 * client-side attempt flow (components/PricingClient.tsx) and the
 * post-checkout status poll (components/PaymentStatus.tsx).
 *
 * Extracted out of the React components so the attempt-isolation /
 * stale-callback logic can be unit tested with `node --test` without any
 * DOM or React test infra (see tests/payment-attempt.test.ts).
 *
 * Background: a real Test Mode E2E run surfaced a bug where a *failed*
 * checkout attempt (A) could still mutate on-screen state after the user
 * started a *new* attempt (B) that went on to succeed — because Razorpay's
 * `handler` / `modal.ondismiss` / `payment.failed` callbacks are plain
 * closures that don't know whether a newer attempt has since started. The
 * fix has two independent layers, both modeled here:
 *
 *   1. Attempt identity — every call to `startCheckout` gets a new
 *      monotonic `attemptId` (nextAttemptId). Any callback belonging to an
 *      older attempt must be ignored once a newer one exists
 *      (isCurrentAttempt).
 *   2. Terminal-outcome idempotency — within a single attempt, the first of
 *      {success, failed, dismiss} to arrive "wins" and the outcome never
 *      changes after that (reduceAttemptOutcome). This is what stops a late
 *      `ondismiss` from overwriting a `handler` success, and stops a
 *      duplicate `payment.failed` from re-firing after the user already
 *      dismissed the modal.
 */

export type AttemptOutcome = 'pending' | 'success' | 'failed' | 'cancelled';
export type AttemptEvent = 'success' | 'failed' | 'dismiss';

/** Returns the next monotonic attempt id. Call once at the very start of a
 * new checkout attempt, before any async work, and store the result — every
 * callback created during that attempt closes over this value. */
export function nextAttemptId(current: number): number {
  return current + 1;
}

/** True if `eventAttemptId` still belongs to the active attempt. A callback
 * from a superseded attempt must not touch shared state. */
export function isCurrentAttempt(activeAttemptId: number, eventAttemptId: number): boolean {
  return activeAttemptId === eventAttemptId;
}

/**
 * Pure reducer for a single attempt's outcome. Once `outcome` is anything
 * other than 'pending' it is terminal — every subsequent event is ignored
 * (the function returns the same outcome unchanged). This guarantees:
 *   - a dismiss callback can never change state after a successful handler
 *     has already fired
 *   - a late/duplicate payment.failed after a dismiss (or vice versa)
 *     doesn't flip the outcome back and forth
 *   - the "confirmed"/"success" transition only ever happens once
 */
export function reduceAttemptOutcome(outcome: AttemptOutcome, event: AttemptEvent): AttemptOutcome {
  if (outcome !== 'pending') return outcome;
  switch (event) {
    case 'success':
      return 'success';
    case 'failed':
      return 'failed';
    case 'dismiss':
      return 'cancelled';
    default:
      return outcome;
  }
}

/** Canonical, honest copy for each terminal (or pending) outcome. Kept as a
 * pure lookup so the wording can be asserted in tests independent of any
 * component. `null` means "show nothing here" (e.g. 'success' hands off to
 * the PaymentStatus panel instead of the notice banner). */
export function noticeForOutcome(outcome: AttemptOutcome): string | null {
  switch (outcome) {
    case 'failed':
      return 'Payment failed. No charge was completed, so you can try again.';
    case 'cancelled':
      return 'Payment cancelled. No charge was made.';
    case 'success':
    case 'pending':
    default:
      return null;
  }
}

export interface ApplyAttemptEventResult {
  /** False if the event was ignored — either it belongs to a superseded
   * attempt, or this attempt already reached a terminal outcome. When
   * false, the caller must not touch any shared UI state. */
  applied: boolean;
  outcome: AttemptOutcome;
  notice: string | null;
}

/**
 * Combines the two guards components/PricingClient.tsx applies to every
 * Razorpay callback (handler / ondismiss / payment.failed): ignore if stale
 * (a newer attempt has started), ignore if this attempt already reached a
 * terminal outcome. Exposed as one pure function so the exact
 * decision PricingClient makes is unit-testable without a DOM/React harness.
 */
export function applyAttemptEvent(
  activeAttemptId: number,
  attemptId: number,
  outcome: AttemptOutcome,
  event: AttemptEvent
): ApplyAttemptEventResult {
  if (!isCurrentAttempt(activeAttemptId, attemptId)) {
    return { applied: false, outcome, notice: null };
  }
  const next = reduceAttemptOutcome(outcome, event);
  if (next === outcome) {
    return { applied: false, outcome, notice: null };
  }
  return { applied: true, outcome: next, notice: noticeForOutcome(next) };
}

// ---------------------------------------------------------------------------
// Post-checkout status poll (PaymentStatus.tsx)
// ---------------------------------------------------------------------------

export type PaymentPhase = 'processing' | 'confirmed' | 'delayed' | 'failed';

/** `credit_purchases.status` values the /api/billing/status route can report,
 * plus `null` for "lookup failed / network hiccup mid-poll". `superseded` /
 * `expired` are terminal non-grant outcomes (a stale order, or a payment
 * captured against an order the account already advanced past — see
 * supabase/2026-07-16-plan-upgrades.sql). `cancelled` is the checkout-
 * abandonment outcome (modal dismissed — see
 * app/api/billing/checkout/cancel/route.ts); in normal flow this poll is
 * never started for a dismissed attempt (PaymentModal only mounts
 * <PaymentStatus> for kind === 'checkout'), but it's included here so a
 * stale/edge-case poll against a cancelled order reports 'failed', not an
 * indefinitely-processing state. */
export type OrderStatus =
  | 'created'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'pending_stub'
  | 'superseded'
  | 'expired'
  | 'cancelled'
  | null;

/**
 * Maps one poll result to the phase that should be shown, given how many
 * attempts have been made in the current bounded polling cycle. Pure, so the
 * "network error mid-poll is not a payment failure" and "budget exhaustion
 * becomes 'delayed', not 'failed'" rules can be tested directly:
 *   - status === 'paid'                          -> 'confirmed'
 *   - status === 'failed'/'refunded'/'superseded'/'expired'/'cancelled' -> 'failed'
 *     (a real, server-confirmed non-grant — stop spinning)
 *   - anything else (including null, i.e. a network/lookup error) and the
 *     attempt budget isn't exhausted yet -> 'processing' (keep polling)
 *   - anything else once the budget is exhausted                -> 'delayed'
 */
export function phaseForPollResult(status: OrderStatus, attemptNumber: number, maxAttempts: number): PaymentPhase {
  if (status === 'paid') return 'confirmed';
  if (
    status === 'failed' ||
    status === 'refunded' ||
    status === 'superseded' ||
    status === 'expired' ||
    status === 'cancelled'
  ) {
    return 'failed';
  }
  return attemptNumber >= maxAttempts ? 'delayed' : 'processing';
}

/** The `onConfirmed()` callback must fire exactly once per attempt, the
 * first time the phase flips to 'confirmed'. Pure predicate so "confirmed
 * callback fires once" is directly testable. */
export function shouldFireConfirmed(alreadyConfirmed: boolean, phase: PaymentPhase): boolean {
  return !alreadyConfirmed && phase === 'confirmed';
}
