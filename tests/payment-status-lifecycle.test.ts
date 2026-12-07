/**
 * Post-checkout POLL LIFECYCLE for components/PaymentStatus.tsx and its pure
 * helpers (phaseForPollResult / shouldFireConfirmed in
 * lib/billing/paymentAttempt.ts).
 *
 * Responsibility of THIS file: everything about the bounded status-poll cycle
 * that runs AFTER Razorpay's client-side success callback hands off —
 *   - a parent re-render must not restart polling or re-fire confirmation
 *   - a genuine orderId change must start a fresh poll cycle
 *   - onConfirmed fires exactly once per order
 *   - a network/lookup error mid-poll stays 'processing', never 'failed'
 *   - exhausting the bounded budget becomes 'delayed', never 'failed'
 *   - only a server-confirmed failed/refunded status becomes 'failed'
 *   - the manual "Check again" button starts a fresh, safe (read-only) cycle
 *
 * The client-side ATTEMPT-outcome machine (which attempt owns the UI, terminal
 * idempotency, busy-state ownership) lives in tests/payment-attempt.test.ts.
 *
 * Two of the checks are STATIC source assertions (the flicker regression was a
 * useCallback dependency-shape bug — see below), the rest drive the real pure
 * helpers. No DOM/React test runner is available (no jsdom/testing-library —
 * see package.json), so rather than pull in a framework we simulate React's
 * own dependency-array rule (Object.is per slot) around the real helpers.
 *
 * Background on the flicker regression this guards against:
 * `runPollCycle` (useCallback) used to depend on `[orderId, onConfirmed]`.
 * `onConfirmed` is passed by PricingClient as an inline arrow that gets a new
 * identity on every render — and *calling* onConfirmed is what triggers such a
 * render (it updates confirmedBalance and calls router.refresh()). That
 * identity change recreated runPollCycle, reran the mount effect, reset
 * confirmedRef to false, and restarted polling on an already-paid order —
 * flipping phase confirmed -> processing -> confirmed and re-firing
 * onConfirmed. The fix stashes onConfirmed in a ref and makes runPollCycle
 * depend on orderId only.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  phaseForPollResult,
  shouldFireConfirmed,
  type PaymentPhase,
} from '../lib/billing/paymentAttempt.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const componentSource = readFileSync(
  join(__dirname, '..', 'components', 'PaymentStatus.tsx'),
  'utf8'
);

const MAX_ATTEMPTS = 30; // must match PaymentStatus.tsx's MAX_ATTEMPTS

describe('PaymentStatus source: poll-cycle dependency shape', () => {
  test('runPollCycle useCallback depends on orderId only, not onConfirmed', () => {
    const match = componentSource.match(/const runPollCycle = useCallback\([\s\S]*?\}, \[([^\]]*)\]\);/);
    assert.ok(match, 'expected to find the runPollCycle useCallback definition');
    const deps = match![1].split(',').map((d) => d.trim()).filter(Boolean);
    assert.deepEqual(deps, ['orderId']);
  });

  test('onConfirmed is read through a ref inside the poll loop, not called directly', () => {
    assert.match(componentSource, /onConfirmedRef\.current\(\)/);
    assert.doesNotMatch(
      componentSource.split('runPollCycle = useCallback')[1].split('}, [orderId]')[0],
      /(?<!Ref\.current)onConfirmed\(\)/
    );
  });

  test('the ref is kept fresh on every render via its own effect keyed on onConfirmed', () => {
    assert.match(componentSource, /onConfirmedRef\.current = onConfirmed;/);
  });
});

describe('phase mapping: network error vs. real failure vs. budget exhaustion', () => {
  test('a network/lookup error mid-poll (null status) stays "processing"', () => {
    assert.equal(phaseForPollResult(null, 5, MAX_ATTEMPTS), 'processing');
  });

  test('still-"created"/"pending_stub" keeps polling ("processing")', () => {
    assert.equal(phaseForPollResult('created', 5, MAX_ATTEMPTS), 'processing');
    assert.equal(phaseForPollResult('pending_stub', 5, MAX_ATTEMPTS), 'processing');
  });

  test('null status persisting until the budget runs out becomes "delayed", never "failed"', () => {
    assert.equal(phaseForPollResult(null, MAX_ATTEMPTS, MAX_ATTEMPTS), 'delayed');
    assert.equal(phaseForPollResult('created', MAX_ATTEMPTS, MAX_ATTEMPTS), 'delayed');
  });

  test('only a real server-reported failed/refunded status becomes "failed"', () => {
    // Even on the very first attempt, a server-confirmed failure is terminal.
    assert.equal(phaseForPollResult('failed', 1, MAX_ATTEMPTS), 'failed');
    assert.equal(phaseForPollResult('refunded', 1, MAX_ATTEMPTS), 'failed');
    // ...and it is still 'failed', not 'delayed', at the budget edge.
    assert.equal(phaseForPollResult('failed', MAX_ATTEMPTS, MAX_ATTEMPTS), 'failed');
  });

  test('a paid status is "confirmed" immediately', () => {
    assert.equal(phaseForPollResult('paid', 1, MAX_ATTEMPTS), 'confirmed');
  });
});

describe('confirmation fires once', () => {
  test('shouldFireConfirmed is true only the first time phase is confirmed', () => {
    let confirmed = false;
    assert.equal(shouldFireConfirmed(confirmed, 'processing'), false);
    assert.equal(shouldFireConfirmed(confirmed, 'confirmed'), true);
    confirmed = true; // caller sets this immediately after firing, as PaymentStatus does
    assert.equal(shouldFireConfirmed(confirmed, 'confirmed'), false);
  });

  test('never fires for non-confirmed phases regardless of the flag', () => {
    for (const phase of ['processing', 'delayed', 'failed'] as PaymentPhase[]) {
      assert.equal(shouldFireConfirmed(false, phase), false);
    }
  });
});

describe('parent rerender must not restart polling', () => {
  /** Mirrors React's own rule for useCallback/useEffect: a new memoized
   * value/effect run is produced only if the dependency array differs by
   * reference (Object.is) from the previous one. */
  function depsChanged(prev: unknown[] | null, next: unknown[]): boolean {
    if (prev === null) return true;
    return prev.length !== next.length || prev.some((d, i) => !Object.is(d, next[i]));
  }

  /** One simulated poll lifecycle. The order is already paid, so the very
   * first poll resolves 'confirmed' immediately. `callbackDepsSequence` models
   * successive PricingClient renders, each supplying the dependency array
   * runPollCycle's useCallback would use (buggy: [orderId, onConfirmed] with a
   * fresh onConfirmed each render; fixed: [orderId], stable for the same order). */
  function simulate(callbackDepsSequence: unknown[][]) {
    let prevCallbackDeps: unknown[] | null = null;
    let prevEffectDeps: unknown[] | null = null;
    let confirmedFired = 0;
    let confirmed = false;
    let phase: PaymentPhase = 'processing';
    let restarts = 0;

    for (const callbackDeps of callbackDepsSequence) {
      const callbackIdentityChanged = depsChanged(prevCallbackDeps, callbackDeps);
      prevCallbackDeps = callbackDeps;

      const runPollCycleIdentity = callbackIdentityChanged ? {} : prevEffectDeps?.[0];
      const effectDeps = [runPollCycleIdentity];
      const effectReran = depsChanged(prevEffectDeps, effectDeps);
      prevEffectDeps = effectDeps;

      if (effectReran) {
        restarts += 1;
        confirmed = false; // confirmedRef.current = false
        phase = 'processing'; // runPollCycle() sets phase synchronously
        phase = phaseForPollResult('paid', 1, MAX_ATTEMPTS); // already paid: resolves immediately
        if (shouldFireConfirmed(confirmed, phase)) {
          confirmed = true;
          confirmedFired += 1;
        }
      }
    }
    return { restarts, confirmedFired, phase };
  }

  test('buggy shape ([orderId, onConfirmed]): a parent rerender restarts polling and re-fires confirmation', () => {
    const orderId = 'order_123';
    const result = simulate([
      [orderId, () => {}], // mount
      [orderId, () => {}], // parent rerenders after handleConfirmed runs (fresh arrow identity)
    ]);
    assert.equal(result.restarts, 2, 'poll cycle restarted on the parent rerender too — this is the flicker');
    assert.equal(result.confirmedFired, 2, 'onConfirmed fired twice — violates "exactly once per order"');
  });

  test('fixed shape ([orderId] via onConfirmedRef): a parent rerender does NOT restart polling or re-fire confirmation', () => {
    const orderId = 'order_123';
    const result = simulate([
      [orderId], // mount
      [orderId], // parent rerenders after handleConfirmed runs — same orderId
      [orderId], // further unrelated rerenders
    ]);
    assert.equal(result.restarts, 1, 'poll cycle must start exactly once for a given orderId');
    assert.equal(result.confirmedFired, 1, 'onConfirmed must fire exactly once');
    assert.equal(result.phase, 'confirmed', 'phase must remain confirmed, not flicker back to processing');
  });

  test('orderId change starts a fresh polling lifecycle', () => {
    const result = simulate([['order_123'], ['order_456']]);
    assert.equal(result.restarts, 2, 'a new orderId must still start a fresh poll cycle');
    assert.equal(result.confirmedFired, 2, 'each distinct order gets its own confirmation');
  });
});

describe('manual recheck restarts safely', () => {
  // The 'delayed' phase renders a "Check again" button wired to runPollCycle.
  // Because runPollCycle bumps runIdRef and sets phase back to 'processing'
  // before polling again — and status lookups are read-only GETs — a manual
  // recheck must be safe to click repeatedly: a fresh bounded cycle that can
  // still confirm exactly once and never double-fires. We model one full
  // "timed out -> delayed -> user clicks Check again -> now paid" flow.
  function runOneCycle(
    pollResults: (Parameters<typeof phaseForPollResult>[0])[],
    confirmedRefStart: boolean
  ) {
    // Each runPollCycle() call resets phase to 'processing' but the caller's
    // confirmedRef persists across cycles within the same mounted component.
    let phase: PaymentPhase = 'processing';
    let confirmed = confirmedRefStart;
    let confirmedFired = 0;
    for (let i = 0; i < pollResults.length; i++) {
      phase = phaseForPollResult(pollResults[i], i + 1, MAX_ATTEMPTS);
      if (phase === 'confirmed' && shouldFireConfirmed(confirmed, phase)) {
        confirmed = true;
        confirmedFired += 1;
      }
      if (phase === 'confirmed' || phase === 'failed' || phase === 'delayed') break;
    }
    return { phase, confirmed, confirmedFired };
  }

  test('a cycle that exhausts its budget lands on "delayed", not "failed"', () => {
    const nulls = Array.from({ length: MAX_ATTEMPTS }, () => null);
    const first = runOneCycle(nulls, false);
    assert.equal(first.phase, 'delayed');
    assert.equal(first.confirmed, false);
    assert.equal(first.confirmedFired, 0);
  });

  test('clicking "Check again" after a delay starts a fresh cycle that confirms exactly once', () => {
    const nulls = Array.from({ length: MAX_ATTEMPTS }, () => null);
    const first = runOneCycle(nulls, false); // timed out -> delayed
    assert.equal(first.phase, 'delayed');

    // User clicks "Check again": a brand-new bounded cycle, confirmedRef still
    // false (the delay never confirmed). Webhook has since granted -> 'paid'.
    const recheck = runOneCycle(['paid'], first.confirmed);
    assert.equal(recheck.phase, 'confirmed');
    assert.equal(recheck.confirmedFired, 1, 'the recheck confirms exactly once');
  });

  test('a recheck after an already-confirmed order does not re-fire confirmation', () => {
    // Defensive: even if somehow re-invoked post-confirmation, confirmedRef is
    // true, so shouldFireConfirmed stays false.
    const recheck = runOneCycle(['paid'], true);
    assert.equal(recheck.phase, 'confirmed');
    assert.equal(recheck.confirmedFired, 0);
  });
});
