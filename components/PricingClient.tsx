'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TIERS, CREDIT_USAGE, INCLUDED_FEATURES, REFERRAL_REWARDS, type TierId } from '@/lib/pricing';
import type { EarlyBirdPlanButton, EarlyBirdTopUp } from '@/lib/billing/earlyBird';
import { CoinIcon, CheckIcon, SparkIcon, XIcon, ArrowRightIcon, UsersIcon } from '@/components/icons';
import { trackEvent, getGaClientId } from '@/lib/analytics/client';
import { notifyCreditsChanged } from '@/lib/creditsBus';
import PaymentModal, { type PaymentModalState } from '@/components/PaymentModal';
import { nextAttemptId, isCurrentAttempt, applyAttemptEvent, type AttemptOutcome } from '@/lib/billing/paymentAttempt';
import { pricing, resolveTokens } from '@/content';

/**
 * ======================== PRICING FRONTEND (server-driven) ========================
 * Real Razorpay Checkout.js integration wired to the server-authoritative
 * order-creation route (app/api/billing/checkout) and the signature-verified
 * webhook (app/api/billing/webhook).
 *
 * Plans are ONE-TIME 30-day passes (no auto-renew). Every plan button (Buy /
 * Extend / Upgrade / disabled "Included") and every displayed upgrade amount is
 * computed server-side (lib/billing/planChange.ts) and passed down as
 * `planButtons` — this component NEVER recomputes the upgrade price or decides
 * which purchase type a click is. It only names the target tier; the checkout
 * route re-derives (and re-enforces) everything from the user's real profile.
 *
 * This component still does NOT grant anything on the client-side Checkout
 * success callback — it hands off to <PaymentModal> -> <PaymentStatus>, which
 * polls /api/billing/status until the webhook has actually granted the
 * purchase, then calls handleConfirmed (the only place credits are refreshed).
 * =================================================================================
 */

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void; on: (evt: string, cb: (r: unknown) => void) => void };
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description?: string;
  theme?: { color?: string };
  retry?: { enabled: boolean };
  handler: (response: unknown) => void;
  modal?: { ondismiss?: () => void };
  prefill?: { name?: string; email?: string };
}

let razorpayScriptPromise: Promise<boolean> | null = null;

/** Loads https://checkout.razorpay.com/v1/checkout.js once, cached across calls. */
function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpayScriptPromise = null; // allow a retry on the next attempt
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

type CheckoutBody = { kind: 'plan'; tier: TierId } | { kind: 'topup'; topupId: string };

export default function PricingClient({
  signedIn,
  currentTier,
  email,
  name,
  planButtons,
  catalogError,
  earlyBird,
  topUps,
}: {
  signedIn: boolean;
  currentTier: string | null;
  /** Used to prefill Razorpay Checkout (prefill.email/name) so Razorpay's own
   * payment-confirmation email shows real customer details instead of nil.
   * Not used for the nav — the credit balance/email display there lives in
   * the shared <SiteNav>. */
  email?: string;
  /** Best-effort display name from OAuth provider metadata (e.g. Google
   * sign-in's user_metadata.full_name) — password-signup accounts have no
   * name anywhere in the system, so this is optional throughout. */
  name?: string;
  credits?: { balance: number };
  /** Server-derived plan buttons (Buy/Extend/Upgrade/Included), one per paid
   * tier. The upgrade amount is computed on the server; never recomputed here. */
  planButtons: EarlyBirdPlanButton[];
  /** True if the plan price hierarchy is misconfigured — plans are disabled. */
  catalogError?: boolean;
  /** Early-bird promo state (lib/billing/earlyBird.ts) — the promo is closed
   * to new users; this is only whether this signed-in visitor already locked
   * in the discount on a past purchase. */
  earlyBird: {
    userLockedIn: boolean;
  };
  /** Server-derived top-up pricing, early-bird-discounted when eligible. */
  topUps: EarlyBirdTopUp[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [paymentModal, setPaymentModal] = useState<PaymentModalState | null>(null);
  const [confirmedBalance, setConfirmedBalance] = useState<number | null>(null);

  // The Pricing page IS the paywall — distinct from the generic `page_view`
  // (which every route already gets via PageViewTracker) so the funnel can
  // filter on "saw the paywall" without route-matching. Fires once per mount,
  // not per re-render.
  useEffect(() => {
    trackEvent('paywall_viewed', { signed_in: signedIn });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buttonByTier = new Map<TierId, EarlyBirdPlanButton>(planButtons.map((b) => [b.tier, b]));

  // Monotonic id for the currently active checkout attempt. Every callback
  // created by a given `startCheckout` call closes over the attemptId it was
  // created with; before touching any shared state, the callback checks that
  // its attemptId is still the active one. This is what stops a failed
  // attempt A's late/stale Razorpay callbacks (handler, ondismiss,
  // payment.failed can all fire after the modal is "done") from clobbering
  // the UI once the user has started — or already completed — a later
  // attempt B. See lib/billing/paymentAttempt.ts for the pure logic.
  const activeAttemptIdRef = useRef(0);

  // Tracks which order is currently the visible one, kept in sync with
  // `activeOrder` state but readable synchronously (no stale-closure risk)
  // from inside the async handleConfirmed below.
  const activeOrderIdRef = useRef<string | null>(null);

  // Remembers the params of the most recent checkout attempt so the payment
  // modal's "Retry Payment" action can re-run the exact same purchase.
  const lastAttemptRef = useRef<{ body: CheckoutBody; key: string; label: string } | null>(null);

  async function startCheckout(body: CheckoutBody, key: string, label: string) {
    trackEvent('pricing_cta_clicked', { cta: body.kind, item: key, signed_in: signedIn });
    if (!signedIn) {
      router.push('/signup');
      return;
    }

    lastAttemptRef.current = { body, key, label };

    const attemptId = nextAttemptId(activeAttemptIdRef.current);
    activeAttemptIdRef.current = attemptId;
    let outcome: AttemptOutcome = 'pending';

    setBusy(key);
    setNotice(null);
    setPaymentModal(null);
    setConfirmedBalance(null);
    activeOrderIdRef.current = null;

    /** Applies a Razorpay client event to this attempt's outcome, but only if
     * this attempt is still the active one and hasn't already reached a
     * terminal outcome. See lib/billing/paymentAttempt.ts. */
    function applyOutcome(event: 'success' | 'failed' | 'dismiss', onApplied?: () => void) {
      const result = applyAttemptEvent(activeAttemptIdRef.current, attemptId, outcome, event);
      if (!result.applied) return; // stale attempt, or already terminal — ignore
      outcome = result.outcome;
      setBusy(null);
      onApplied?.();
    }

    try {
      // Real GA4 client_id, captured now (checkout start) so the webhook's
      // eventual Measurement Protocol purchase_complete call can attribute
      // to this actual browsing session instead of an anonymous placeholder
      // — see lib/analytics/server.ts. Best-effort: null when GA hasn't
      // loaded (no consent, or GA unconfigured).
      const gaClientId = await getGaClientId();
      if (!isCurrentAttempt(activeAttemptIdRef.current, attemptId)) return; // superseded while awaiting

      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, gaClientId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!isCurrentAttempt(activeAttemptIdRef.current, attemptId)) return; // superseded while awaiting the response
      if (!res.ok) {
        // Server returns a friendly, generic message (never a raw Razorpay/DB
        // error), including the 409 ACTIVE_HIGHER_PLAN (blocked downgrade) and
        // PENDING_PLAN_ORDER (a payment already in progress) cases — see
        // app/api/billing/checkout/route.ts.
        setNotice(data.error ?? pricing.checkoutErrors.startFailed);
        setBusy(null);
        return;
      }

      const scriptReady = await loadRazorpayScript();
      if (!isCurrentAttempt(activeAttemptIdRef.current, attemptId)) return;
      if (!scriptReady || !window.Razorpay) {
        setNotice(pricing.checkoutErrors.scriptLoadFailed);
        setBusy(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        order_id: data.orderId,
        name: 'Careermaxxing',
        description: data.label,
        theme: { color: '#4F46E5' },
        prefill: { ...(email ? { email } : {}), ...(name ? { name } : {}) },
        // Checkout's native in-modal retry MUST stay disabled: a retried
        // attempt re-pays the SAME order after the payment.failed webhook has
        // already marked its credit_purchases row 'failed', and the fulfilment
        // path treats that order as one attempt (see supabase/
        // 2026-07-30-razorpay-failed-attempt-grant.sql for the server-side
        // safety net). A failed attempt goes through the payment modal's own
        // "Retry Payment" action instead, which starts a fresh order.
        retry: { enabled: false },
        handler: () => {
          // Razorpay reports success client-side here — this is only a UI
          // signal. Entitlement is granted exclusively by the verified
          // payment.captured webhook; the payment modal's <PaymentStatus>
          // polls for that.
          applyOutcome('success', () => {
            activeOrderIdRef.current = data.orderId;
            setPaymentModal({ kind: 'checkout', orderId: data.orderId, label: data.label });
          });
        },
        modal: {
          ondismiss: () => {
            applyOutcome('dismiss', () => setPaymentModal({ kind: 'cancelled', label }));
            // Best-effort, fire-and-forget: mark the abandoned order
            // 'cancelled' server-side so it stops blocking a fresh plan
            // attempt via the one-open-plan-order 409 (see
            // app/api/billing/checkout/cancel/route.ts). Not awaited — the
            // UI already shows 'cancelled' above regardless of this call's
            // outcome. If it never fires at all (tab closed instead of
            // modal dismissed) or fails, the checkout route's 15-minute TTL
            // sweep clears the row — but only on this user's NEXT checkout
            // of the same kind (plan and top-up each sweep their own kind),
            // so a user who never returns leaves the row 'created'.
            fetch('/api/billing/checkout/cancel', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ orderId: data.orderId }),
            }).catch(() => {});
          },
        },
      });
      rzp.on('payment.failed', () => {
        applyOutcome('failed', () => setPaymentModal({ kind: 'failed', label }));
      });
      rzp.open();
    } catch {
      if (!isCurrentAttempt(activeAttemptIdRef.current, attemptId)) return;
      setNotice(pricing.checkoutErrors.networkFailed);
      setBusy(null);
    }
  }

  async function handleConfirmed(orderId: string) {
    notifyCreditsChanged();
    router.refresh();
    // Best-effort: show the refreshed balance right in the success panel via
    // the existing, RLS-scoped /api/credits route.
    try {
      const res = await fetch('/api/credits', { cache: 'no-store' });
      // Guard against a slow response for an order that's no longer the
      // visible one — a stale balance must never overwrite a fresher one.
      if (activeOrderIdRef.current !== orderId) return;
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (activeOrderIdRef.current !== orderId) return;
      if (typeof data?.credits?.balance === 'number') {
        setConfirmedBalance(data.credits.balance);
      }
    } catch {
      // Network hiccup — the confirmed panel + "View in Profile" link is enough.
    }
  }

  /** "Retry Payment" — re-runs the exact same purchase as the most recent
   * attempt, through startCheckout (fresh attemptId, reset modal/notice). */
  function retryLastAttempt() {
    const last = lastAttemptRef.current;
    if (last) startCheckout(last.body, last.key, last.label);
  }

  const tierOrder = [TIERS.free, TIERS.starter, TIERS.pro, TIERS.max];
  /** Which tier gets the accent border, shadow, and "Most popular" tag — on
   *  both the plan cards and the feature-comparison table below. */
  const highlightTierId: TierId = 'pro';

  const freePerks = [
    { text: pricing.freePerks.profileAnalysis, ok: true },
    { text: pricing.freePerks.portfolioWatermark, ok: true },
    { text: pricing.freePerks.roadmapLinkedinPortals, ok: false },
  ];
  const paidPerks = [
    { text: pricing.paidPerks.roadmap, ok: true },
    { text: pricing.paidPerks.linkedinPortals, ok: true },
    { text: pricing.paidPerks.portfolioNoWatermark, ok: true },
  ];

  /** INCLUDED_FEATURES only carries one "cap" string per feature (not a
   *  per-tier breakdown) — a cap that mentions "paid" is genuinely absent on
   *  Free (matching lib/entitlement.ts's real paid-only gating) and shown as
   *  "—" there; every other tier, and every non-paid-only feature, shows the
   *  same real cap text. Derived from the real data, not a separate table. */
  const isPaidOnlyFeature = (cap: string) => cap.toLowerCase().includes('paid');

  return (
    <>
      <main className="mx-auto max-w-5xl px-6 pt-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="readout inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-primary">
            <SparkIcon className="h-3.5 w-3.5" /> {pricing.badge}
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            {pricing.heading}
            <span className="text-primary">{pricing.headingAccent}</span>
          </h1>
          <p className="mx-auto mt-3 max-w-[56ch] text-[15.5px] leading-relaxed text-slate">{resolveTokens(pricing.subhead)}</p>
        </div>

        {earlyBird.userLockedIn ? (
          <div className="mx-auto mt-6 flex max-w-2xl items-center justify-center gap-2 rounded-full border border-success/30 bg-success/10 px-4 py-2 text-center text-[13px] font-semibold text-success">
            <SparkIcon className="h-4 w-4 flex-none" />
            Your Early Bird pricing is locked in: 50% off every future purchase.
          </div>
        ) : null}

        {catalogError && <div className="panel mt-6 px-5 py-3 text-sm text-danger">{pricing.catalogErrorNotice}</div>}
        {notice && <div className="panel mt-6 px-5 py-3 text-sm text-warning">{notice}</div>}
        <PaymentModal
          state={paymentModal}
          onClose={() => setPaymentModal(null)}
          onConfirmed={() => handleConfirmed(paymentModal?.orderId ?? '')}
          onRetry={retryLastAttempt}
          confirmedBalance={confirmedBalance}
        />

        {/* Plans */}
        <div id="plans" className="mt-9 grid scroll-mt-20 gap-4 md:grid-cols-4">
          {tierOrder.map((t) => {
            const isCurrent = currentTier === t.id;
            const isHighlight = t.id === highlightTierId;
            const button = t.id === 'free' ? undefined : buttonByTier.get(t.id as TierId);
            const perks = t.id === 'free' ? freePerks : paidPerks;
            return (
              <div
                key={t.id}
                className={`relative flex flex-col rounded-2xl border bg-surface p-6 ${
                  isHighlight ? 'border-primary shadow-[0_10px_28px_rgb(var(--primary)/0.25)]' : 'border-hairline shadow-card'
                }`}
              >
                {isHighlight && (
                  <span className="absolute -top-[11px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-on-primary">
                    {pricing.mostPopularBadge}
                  </span>
                )}
                <p className="readout text-primary">{t.name}</p>
                {button?.earlyBird ? (
                  <>
                    <p className="mt-2.5 flex items-baseline gap-2">
                      <span className="text-[15px] font-medium text-mist line-through">&#8377;{button.originalAmountInr}</span>
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                        Early Bird
                      </span>
                    </p>
                    <p className="text-[30px] font-extrabold tracking-tight text-navy">
                      &#8377;{button.amountInr}
                      <span className="text-[13px] font-medium text-mist"> one-time</span>
                    </p>
                  </>
                ) : (
                  <p className="mt-2.5 text-[30px] font-extrabold tracking-tight text-navy">
                    &#8377;{t.priceInr}
                    <span className="text-[13px] font-medium text-mist">{t.id === 'free' ? '' : ' one-time'}</span>
                  </p>
                )}
                <div className="mt-2.5 flex items-center gap-1.5 text-[13.5px]">
                  <CoinIcon className="h-4 w-4 flex-none text-warning" />
                  <span className="font-bold text-navy">{t.credits} credits</span>
                  <span className="text-mist">{t.id === 'free' ? 'one-time' : '/ 30-day plan'}</span>
                </div>
                <div className="mt-4 flex flex-1 flex-col gap-2">
                  {perks.map((perk) => (
                    <div
                      key={perk.text}
                      className={`flex items-start gap-2 text-[12.5px] leading-relaxed ${perk.ok ? 'text-navy' : 'text-mist opacity-60'}`}
                    >
                      {perk.ok ? (
                        <CheckIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-success" />
                      ) : (
                        <XIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-mist" />
                      )}
                      {perk.text}
                    </div>
                  ))}
                </div>
                <p className="mt-3.5 text-xs leading-relaxed text-slate">{t.blurb}</p>

                {t.id === 'free' ? (
                  <Link
                    href={signedIn ? '/profile' : '/signup'}
                    className="mt-4 rounded-xl border border-hairline px-4 py-2.5 text-center text-[13.5px] font-semibold text-slate hover:border-primary hover:text-primary"
                  >
                    {signedIn ? pricing.freeIncludedButton : pricing.freeStartButton}
                  </Link>
                ) : button && button.disabled ? (
                  // Blocked downgrade: this plan is included in the user's active
                  // higher plan. Enforced server-side too (409 ACTIVE_HIGHER_PLAN).
                  <button
                    disabled
                    className="mt-4 rounded-xl border border-hairline px-4 py-2.5 text-center text-[13.5px] text-mist disabled:opacity-60"
                  >
                    {button.label}
                  </button>
                ) : button ? (
                  <>
                    <button
                      onClick={() => startCheckout({ kind: 'plan', tier: t.id as TierId }, t.id, t.name)}
                      disabled={busy !== null || !!catalogError}
                      className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-[13.5px] font-semibold text-on-primary hover:bg-primary-dark disabled:opacity-40"
                    >
                      {busy === t.id ? pricing.workingButton : button.label}
                    </button>
                    <p className="mt-2 text-[11px] leading-snug text-mist">
                      {button.kind === 'upgrade'
                        ? `One-time upgrade, +30 days & +${t.credits} credits. No auto-renewal.`
                        : button.kind === 'current_extend'
                        ? `Extends your plan by 30 days & +${t.credits} credits. No auto-renewal.`
                        : `One-time 30-day plan, ₹${button.amountInr ?? t.priceInr}. No auto-renewal.`}
                    </p>
                    {isCurrent && <p className="mt-1 text-[11px] font-semibold text-success">{pricing.currentPlanLabel}</p>}
                  </>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Top-ups */}
        <section id="topups" className="mt-16 scroll-mt-20">
          <h2 className="text-xl font-semibold tracking-tight text-navy">{pricing.topups.heading}</h2>
          <p className="mt-1.5 text-[13.5px] text-slate">{pricing.topups.intro}</p>
          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            {topUps.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-3.5"
              >
                <div>
                  <p className="readout text-primary">{b.name}</p>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    {b.earlyBird && (
                      <span className="text-[13px] font-medium text-mist line-through">&#8377;{b.originalPriceInr}</span>
                    )}
                    <span className="text-xl font-extrabold tracking-tight text-navy">&#8377;{b.priceInr}</span>
                    {b.earlyBird && (
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                        Early Bird
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-slate">
                      <CoinIcon className="h-3 w-3 text-warning" /> +{b.credits} credits
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => startCheckout({ kind: 'topup', topupId: b.id }, b.id, b.name)}
                  disabled={busy !== null}
                  className="flex-none rounded-lg border-[1.5px] border-primary px-4 py-2 text-[12.5px] font-semibold text-primary hover:bg-primary hover:text-on-primary disabled:opacity-40"
                >
                  {busy === b.id ? pricing.workingButton : pricing.buyButton}
                </button>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-mist">{pricing.topups.disclaimer}</p>
        </section>

        {/* What uses credits */}
        <section id="credits" className="mt-14 scroll-mt-20">
          <h2 className="text-xl font-semibold tracking-tight text-navy">{pricing.creditUsage.heading}</h2>
          <p className="mt-1.5 text-[13.5px] text-slate">{pricing.creditUsage.intro}</p>
          <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {CREDIT_USAGE.map((u) => (
              <div key={u.action} className="rounded-xl border border-hairline bg-surface p-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-bold text-warning">
                  <CoinIcon className="h-3 w-3" /> {u.credits}
                </span>
                <p className="mt-2.5 text-sm font-semibold leading-snug text-navy">{u.action}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate">{u.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Included features & plan limits */}
        <section className="mt-14">
          <h2 className="text-xl font-semibold tracking-tight text-navy">{pricing.featureTable.heading}</h2>
          <div className="mt-5 overflow-hidden rounded-2xl border border-hairline bg-surface shadow-card">
            {/* pt-5: the highlighted column's "Most popular" badge sits at
                -11px (absolute, poking above its header cell). This inner
                div is the ACTUAL clipping culprit, not just the outer
                overflow-hidden above — overflow-x-auto computes overflow-y
                to auto too (per the CSS spec: if one axis is non-visible,
                visible on the other axis is forced to auto), which clips
                vertically exactly like hidden does. Padding on the outer
                div alone doesn't help since this inner div sits flush
                against the grid with its own separate clip boundary. */}
            <div className="overflow-x-auto pt-5">
              <div className="grid min-w-[640px] grid-cols-[1.5fr_repeat(4,1fr)]">
                <div className="readout border-b-2 border-surface-2 px-5 py-4 text-mist">{pricing.featureTable.featureColumnLabel}</div>
                {tierOrder.map((t) => {
                  const isHi = t.id === highlightTierId;
                  return (
                    <div
                      key={t.id}
                      className={`relative border-b-2 border-surface-2 px-5 py-4 text-center ${isHi ? 'bg-primary/[0.06]' : ''}`}
                    >
                      {isHi && (
                        <span className="absolute -top-[11px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-on-primary">
                          Most popular
                        </span>
                      )}
                      <span className={`readout ${isHi ? 'text-primary' : 'text-mist'}`}>{t.name}</span>
                    </div>
                  );
                })}
                {INCLUDED_FEATURES.map((f) => {
                  const paidOnly = isPaidOnlyFeature(f.cap);
                  return (
                    <div key={f.feature} className="contents">
                      <div className="border-b border-surface-2 px-5 py-3.5 text-sm font-semibold text-navy">
                        {f.feature}
                      </div>
                      {tierOrder.map((t) => {
                        const isHi = t.id === highlightTierId;
                        const cellText = paidOnly && t.id === 'free' ? '—' : f.cap;
                        return (
                          <div
                            key={t.id}
                            className={`border-b border-surface-2 px-5 py-3.5 text-center text-xs leading-relaxed text-slate ${isHi ? 'bg-primary/[0.06]' : ''}`}
                          >
                            {cellText}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Refer a friend — compact standalone callout, not part of the plan-comparison table above. */}
        <section className="mt-6">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-surface px-5 py-4">
            <UsersIcon className="h-5 w-5 flex-none text-primary" />
            <p className="text-sm text-navy">
              <span className="font-semibold">Refer a friend</span>
              <span className="ml-1.5 font-normal text-slate">
                You both get +{REFERRAL_REWARDS.referrer} credits when they make their first purchase.
              </span>
            </p>
            <Link
              href={signedIn ? '/referrals' : '/signup'}
              className="ml-auto flex-none text-sm font-semibold text-primary hover:underline"
            >
              Get your link →
            </Link>
          </div>
        </section>

        {/* Final CTA banner — same founder-provided image as the landing page. */}
        <section className="mt-16">
          <div className="relative flex aspect-[1672/941] items-center justify-end overflow-hidden rounded-[18px] px-6 sm:px-10 lg:px-14">
            <img src="/cta-banner.png" alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
            <Link
              href="/signup"
              className="relative flex flex-none items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary shadow-lg hover:bg-primary-dark sm:px-7 sm:py-3.5 sm:text-[15px]"
            >
              {pricing.finalCtaButton} <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
