'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Modal from '@/components/Modal';
import PaymentStatus, { type PaymentPhase } from '@/components/PaymentStatus';

/**
 * Payment lifecycle, shown as an accessible modal (see components/Modal.tsx)
 * instead of the inline panel PricingClient used to render directly. Wraps
 * three distinct client-side outcomes of a Razorpay Checkout attempt
 * (components/PricingClient.tsx `startCheckout`):
 *
 *  - 'checkout' — Razorpay's `handler` reported client-side success. An
 *    order id exists; hands off entirely to <PaymentStatus>, unchanged, to
 *    poll `/api/billing/status` until the webhook grants the purchase.
 *    Phases: processing -> confirmed | delayed | failed(server-confirmed).
 *  - 'failed'   — Razorpay's `payment.failed` fired. A real, client-reported
 *    payment failure — no polling needed, we already know the outcome.
 *  - 'cancelled' — the user dismissed the Razorpay modal (`ondismiss`)
 *    without paying. No charge was made.
 *
 * This component never grants entitlement itself (same invariant as
 * PaymentStatus) — it only ever reflects state and, for 'checkout', forwards
 * PaymentStatus's `onConfirmed` upward untouched.
 *
 * Closability: allowed in every phase, including 'processing' — closing the
 * modal does not stop/cancel anything server-side (the webhook confirms
 * independently of whether this component is mounted; see
 * PricingClient/PaymentStatus doc comments on browser-close/webhook
 * recovery). A caption reassures the user of that during 'processing'
 * instead of blocking the close action.
 */

export interface PaymentModalState {
  kind: 'checkout' | 'failed' | 'cancelled';
  /** Only present for kind === 'checkout'. */
  orderId?: string;
  label: string;
}

type EffectivePhase = PaymentPhase | 'cancelled';

const TITLES: Record<EffectivePhase, string> = {
  processing: 'Payment processing…',
  confirmed: 'Payment confirmed',
  delayed: 'Activation delayed',
  failed: 'Payment failed',
  cancelled: 'Payment cancelled',
};

const focusRing =
  'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1';

export default function PaymentModal({
  state,
  onClose,
  onConfirmed,
  onRetry,
  confirmedBalance,
}: {
  state: PaymentModalState | null;
  onClose: () => void;
  /** Forwarded to <PaymentStatus onConfirmed>; only ever actually invoked
   * (by PaymentStatus) when kind === 'checkout' and the poll confirms 'paid'. */
  onConfirmed: () => void;
  onRetry: () => void;
  confirmedBalance: number | null;
}) {
  const [pollPhase, setPollPhase] = useState<PaymentPhase>('processing');

  // Reset the displayed phase whenever a new checkout order is shown, so a
  // brand-new attempt never briefly flashes the previous attempt's phase
  // (e.g. "confirmed") before PaymentStatus's own effect reports 'processing'.
  useEffect(() => {
    if (state?.kind === 'checkout') setPollPhase('processing');
  }, [state?.kind, state?.orderId]);

  const open = !!state;
  const effectivePhase: EffectivePhase =
    state?.kind === 'checkout' ? pollPhase : state?.kind === 'failed' ? 'failed' : 'cancelled';

  const title = state ? TITLES[effectivePhase] : '';
  const titleId = 'payment-modal-title';

  let footer: React.ReactNode = null;
  if (effectivePhase === 'confirmed') {
    footer = (
      <>
        <button onClick={onClose} className={`rounded text-sm text-slate hover:text-ink ${focusRing}`}>
          Close
        </button>
        <Link
          href="/profile"
          onClick={onClose}
          className={`rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark ${focusRing}`}
        >
          View Profile
        </Link>
      </>
    );
  } else if (effectivePhase === 'failed' || effectivePhase === 'cancelled') {
    footer = (
      <>
        <button onClick={onClose} className={`rounded text-sm text-slate hover:text-ink ${focusRing}`}>
          Close
        </button>
        <button
          onClick={onRetry}
          className={`rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark ${focusRing}`}
        >
          Retry Payment
        </button>
      </>
    );
  } else if (effectivePhase === 'delayed') {
    footer = (
      <button onClick={onClose} className={`rounded text-sm text-slate hover:text-ink ${focusRing}`}>
        Close
      </button>
    );
  }
  // 'processing': no footer actions besides the header Close (X) — always closable, see file header.

  return (
    <Modal open={open} onClose={onClose} title={title} titleId={titleId} footer={footer}>
      {state?.kind === 'checkout' && state.orderId && (
        <PaymentStatus
          key={state.orderId}
          orderId={state.orderId}
          label={state.label}
          onConfirmed={onConfirmed}
          onPhaseChange={setPollPhase}
        />
      )}

      {state?.kind === 'failed' && (
        <p className="text-sm text-sage">
          No charge was completed and nothing was added to your account. You can try again.
        </p>
      )}

      {state?.kind === 'cancelled' && (
        <p className="text-sm text-sage">
          You closed the payment window before completing checkout. No charge was made.
        </p>
      )}

      {state?.kind === 'checkout' && effectivePhase === 'confirmed' && confirmedBalance !== null && (
        <p className="mt-2 text-sm text-success">
          You now have <span className="font-semibold text-ink">{confirmedBalance} credits</span>.
        </p>
      )}

      {state?.kind === 'checkout' && effectivePhase === 'processing' && (
        <p className="mt-3 text-xs text-mist">
          You can safely close this. We&apos;ll keep confirming your payment in the background.
        </p>
      )}
    </Modal>
  );
}
