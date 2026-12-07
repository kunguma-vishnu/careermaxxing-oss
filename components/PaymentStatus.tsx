'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { phaseForPollResult, shouldFireConfirmed, type OrderStatus, type PaymentPhase } from '@/lib/billing/paymentAttempt';

/**
 * Polls `/api/billing/status` after a Razorpay Checkout client-side success
 * callback, until the signature-verified webhook
 * (app/api/billing/webhook/route.ts) has actually granted the purchase.
 *
 * This component NEVER grants entitlement itself — it only reflects
 * `credit_purchases.status` back to the user and calls `onConfirmed()` once
 * (and only once) that status is 'paid', so the parent can refresh the
 * navbar/profile credit display. See docs/plans/RAZORPAY_ENTITLEMENT_PLAN.md
 * "Signature verification requirements" — the client-side Checkout callback
 * must never be trusted to grant anything on its own.
 *
 * Polling is bounded: MAX_ATTEMPTS * POLL_INTERVAL_MS (~60s) per cycle, then
 * the UI switches to a "delayed" state with a manual "Check again" button
 * that starts a fresh bounded cycle. Safe to click repeatedly — it's a
 * read-only GET, never a mutation.
 *
 * The phase decision itself (paid/failed/refunded/null -> processing,
 * confirmed, delayed, or failed) is delegated to the pure
 * `phaseForPollResult` helper in lib/billing/paymentAttempt.ts so that "a
 * network error mid-poll is not the same as a server-confirmed failure" is
 * unit-tested independent of this component. The parent additionally mounts
 * this component with `key={orderId}` (see components/PricingClient.tsx),
 * so a change of orderId always gets a fresh instance — `runIdRef` and
 * `confirmedRef` below are extra in-component defense, not the only guard.
 *
 * `onConfirmed` identity stability: the parent passes an inline callback
 * (`() => handleConfirmed(activeOrder.orderId)`) that gets a new function
 * identity on every PricingClient render — and calling `onConfirmed()` is
 * exactly what triggers such a render (it updates confirmedBalance/calls
 * router.refresh()). If the poll-cycle callback/effect below depended on
 * `onConfirmed` directly, that re-render would change `runPollCycle`'s
 * identity, rerun the mount effect, reset `confirmedRef`, and restart
 * polling on an already-paid order — producing a
 * confirmed -> processing -> confirmed flicker. To prevent that, the latest
 * `onConfirmed` is stashed in a ref (`onConfirmedRef`) that's updated on
 * every render without being a dependency of anything poll-related;
 * `runPollCycle` and the mount effect depend only on `orderId`, so a normal
 * parent re-render can't restart the polling lifecycle — only a genuine
 * `orderId` change does.
 */

const POLL_INTERVAL_MS = 2000;
const MAX_ATTEMPTS = 30; // ~60s bounded window per cycle

export type { PaymentPhase };

async function fetchOrderStatus(orderId: string): Promise<OrderStatus> {
  try {
    const res = await fetch(`/api/billing/status?orderId=${encodeURIComponent(orderId)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return (data?.status as OrderStatus) ?? null;
  } catch {
    // Network hiccup mid-poll — treat as "still unknown", not a failure.
    return null;
  }
}

export default function PaymentStatus({
  orderId,
  label,
  onConfirmed,
  onPhaseChange,
}: {
  orderId: string;
  label: string;
  /** Called exactly once, the first time status flips to 'paid'. */
  onConfirmed: () => void;
  /** Optional: notified whenever `phase` changes. Purely additive — lets a
   * wrapping component (components/PaymentModal.tsx) know which phase to
   * show chrome/actions for (Close/Retry/View Profile) without this
   * component's own polling algorithm/state changing at all. Safe to omit. */
  onPhaseChange?: (phase: PaymentPhase) => void;
}) {
  const [phase, setPhase] = useState<PaymentPhase>('processing');
  const runIdRef = useRef(0);
  const confirmedRef = useRef(false);

  // Additive, isolated from the poll-cycle effect below — reports phase to
  // an optional parent. Even if `onPhaseChange`'s identity changes every
  // parent render, this only re-invokes the callback (harmless, idempotent);
  // it cannot restart polling or re-fire onConfirmed since it shares no
  // refs/state with runPollCycle's effect.
  useEffect(() => {
    onPhaseChange?.(phase);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Always holds the latest `onConfirmed` without being a dependency of the
  // poll-cycle callback/effect below — see the file-header comment for why
  // that separation is required (a stable `onConfirmed` identity is not
  // guaranteed by the parent, and must not be).
  const onConfirmedRef = useRef(onConfirmed);
  useEffect(() => {
    onConfirmedRef.current = onConfirmed;
  }, [onConfirmed]);

  const runPollCycle = useCallback(() => {
    const runId = ++runIdRef.current;
    setPhase('processing');

    (async () => {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        if (runIdRef.current !== runId) return; // superseded (unmounted / new cycle)
        const status = await fetchOrderStatus(orderId);
        if (runIdRef.current !== runId) return;

        const nextPhase = phaseForPollResult(status, attempt, MAX_ATTEMPTS);
        setPhase(nextPhase);

        if (nextPhase === 'confirmed') {
          if (shouldFireConfirmed(confirmedRef.current, nextPhase)) {
            confirmedRef.current = true;
            onConfirmedRef.current();
          }
          return;
        }
        if (nextPhase === 'failed') return;
        if (nextPhase === 'delayed') return; // budget exhausted for this cycle

        // Still 'processing': 'created'/'pending_stub' or a transient lookup
        // failure (null status) — keep polling.
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      }
    })();
    // Deliberately depends on `orderId` only, NOT `onConfirmed` — see the
    // file-header comment. `onConfirmed` is read via `onConfirmedRef` inside
    // the async loop instead, so a change in its identity (which happens on
    // every PricingClient render after a confirmation) cannot recreate this
    // callback and cannot restart the mount effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  useEffect(() => {
    confirmedRef.current = false;
    runPollCycle();
    return () => {
      runIdRef.current += 1; // invalidate any in-flight cycle on unmount/order change
    };
  }, [runPollCycle]);

  const COPY: Record<PaymentPhase, { title: string; body: string }> = {
    processing: {
      title: 'Payment processing…',
      body: `Confirming your ${label} purchase. This usually takes a few seconds.`,
    },
    confirmed: {
      title: 'Payment confirmed',
      body: `${label} is now active on your account.`,
    },
    delayed: {
      title: 'Activation delayed',
      body:
        "Razorpay confirmed the payment but activation is taking longer than usual. It's safe to check again. You won't be charged twice.",
    },
    failed: {
      title: 'Payment failed',
      body: 'No charge was completed and nothing was added to your account. You can try again.',
    },
  };

  const c = COPY[phase];

  // Rendered inside components/PaymentModal.tsx's dialog body, which already
  // supplies the outer panel chrome + the phase-derived title (via
  // onPhaseChange above) — so this only needs to render the body copy and
  // the phase-specific "Check again" action, not a duplicate title/border.
  return (
    <div className="text-sm text-ink">
      <p className="text-sage">{c.body}</p>
      {phase === 'delayed' && (
        <button
          onClick={runPollCycle}
          className="mt-3 rounded border border-hairline px-3 py-1.5 text-xs font-medium text-slate outline-none hover:border-amber hover:text-amber focus-visible:ring-2 focus-visible:ring-primary"
        >
          Check again
        </button>
      )}
    </div>
  );
}
