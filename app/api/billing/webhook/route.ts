import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createServiceClient } from '@/lib/supabase/server';
import { getTopUp, REFERRAL_REWARDS } from '@/lib/pricing';
import { withDetail } from '@/lib/debug';
import { trackServerEvent } from '@/lib/analytics/server';
import type { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * ======================== RAZORPAY PHASE 3: WEBHOOK ========================
 * Receives Razorpay webhook POSTs and grants entitlements ONLY from a
 * signature-verified event — this is the sole place tier/credits are ever
 * granted for a real (non-stub) purchase. Never trust the client-facing
 * checkout callback for granting; see docs/plans/RAZORPAY_ENTITLEMENT_PLAN.md.
 *
 * Flow: verify signature on the RAW body (before JSON parsing) -> log the
 * event to razorpay_webhook_events (insert-or-ignore on razorpay_event_id,
 * the primary defense against Razorpay's at-least-once delivery) -> look up
 * the matching credit_purchases row by razorpay_order_id -> recompute the
 * entitlement server-side from `kind` + `reference_id` via lib/pricing.ts
 * (never from Razorpay `notes`) -> grant it via one of the atomic
 * SECURITY DEFINER Postgres functions (`grant_razorpay_pass` /
 * `grant_razorpay_topup`, supabase/2026-07-10-razorpay-phase3-atomic-grants.sql)
 * -> only THEN mark razorpay_webhook_events.processed_at = now(), and check
 * that update itself succeeded.
 *
 * Every purchase state that `payment.captured` can observe is handled
 * explicitly in handlePaymentCaptured — there is no silent fallthrough:
 *   - missing purchase row, malformed payload, wrong source, an unresolvable
 *     reference_id, or any status other than 'created'/'failed'/'paid' ->
 *     throw, which propagates out of the switch and returns a non-2xx
 *     response WITHOUT setting processed_at, so Razorpay retries.
 *   - status 'failed' is grantable exactly like 'created': it only ever
 *     means an earlier attempt on this same order failed before a later
 *     attempt was captured (see the status-gate comment in
 *     handlePaymentCaptured).
 *   - status 'paid' with the SAME payment id as this event -> success
 *     no-op (an earlier delivery already granted it).
 *   - status 'paid' with a DIFFERENT payment id -> throw (anomaly; never
 *     silently accepted).
 *   - status 'created' + source 'razorpay' -> recompute the entitlement and
 *     call the atomic grant RPC. The RPC's own 'already_processed' result
 *     (a race with a concurrent delivery of the same event) is treated as
 *     success; any other result or a thrown DB error propagates as a throw.
 * A route-level exception (not a per-purchase business rule) NEVER marks
 * the event processed — only a genuinely handled outcome does.
 *
 * Duplicate/retry semantics (this is the part that must stay correct):
 * razorpay_webhook_events.razorpay_event_id is unique, so a second delivery
 * of the same event id hits a 23505 conflict on insert. That conflict alone
 * does NOT mean "already handled" — it only means "we've seen this event id
 * before". Whether to no-op depends on `processed_at`:
 *   - processed_at IS SET   -> this event already granted successfully.
 *                              Return 200 no-op immediately.
 *   - processed_at IS NULL  -> a prior delivery logged the row but never
 *                              finished processing (crash, grant failure,
 *                              etc). Do NOT no-op — fall through and retry
 *                              processing normally. Downstream processing
 *                              (the atomic grant RPCs' already_processed
 *                              check, the failed/refunded handlers'
 *                              conditional UPDATEs) is itself idempotent, so
 *                              re-running it is safe whether or not the
 *                              earlier attempt partially succeeded.
 * If grant fails, we return non-2xx so Razorpay retries — and that retry
 * will now actually reprocess instead of being swallowed as a duplicate.
 * =============================================================================
 */

interface RazorpayWebhookEntity {
  id?: string;
  order_id?: string;
  payment_id?: string;
  [key: string]: unknown;
}

interface RazorpayWebhookBody {
  id?: string;
  entity?: string;
  event: string;
  created_at?: number;
  payload?: {
    payment?: { entity?: RazorpayWebhookEntity };
    refund?: { entity?: RazorpayWebhookEntity };
    order?: { entity?: RazorpayWebhookEntity };
  };
  [key: string]: unknown;
}

interface CreditPurchaseRow {
  id: string;
  user_id: string;
  kind: string;
  reference_id: string;
  amount_inr: number;
  status: string;
  source: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  webhook_event_id: string | null;
  ga_client_id: string | null;
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature');
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!secret) {
    console.error('webhook rejected: missing RAZORPAY_WEBHOOK_SECRET env var');
    return NextResponse.json({ error: 'Webhook not configured.' }, { status: 400 });
  }
  if (!signature) {
    console.error('webhook rejected: missing X-Razorpay-Signature header');
    return NextResponse.json({ error: 'Missing signature.' }, { status: 400 });
  }

  // Signature MUST be verified against the raw body, before any JSON parsing.
  let validSignature = false;
  try {
    validSignature = Razorpay.validateWebhookSignature(rawBody, signature, secret);
  } catch (err) {
    console.error('webhook rejected: signature validation threw:', err);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }
  if (!validSignature) {
    console.error('webhook rejected: signature mismatch');
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  let event: RazorpayWebhookBody;
  try {
    event = JSON.parse(rawBody);
  } catch (err) {
    console.error('webhook rejected: unparseable JSON body:', err);
    return NextResponse.json({ error: 'Malformed body.' }, { status: 400 });
  }

  const eventType = event.event;
  const eventId = resolveEventId(event);

  // Service role only after signature verification has succeeded above.
  const admin = createServiceClient();

  // Log this event. A unique-violation on razorpay_event_id means we've
  // seen this event id before — but that alone doesn't tell us whether it
  // finished processing. Check processed_at before deciding to no-op.
  const { error: insertEventError } = await admin
    .from('razorpay_webhook_events')
    .insert({ razorpay_event_id: eventId, event_type: eventType, payload: event });

  if (insertEventError) {
    if (insertEventError.code !== '23505') {
      console.error('webhook failed: could not log event:', insertEventError);
      return NextResponse.json(
        withDetail({ error: 'Could not log webhook event.' }, insertEventError),
        { status: 500 }
      );
    }

    // Row already exists from a previous delivery of this event id. Look up
    // whether it was ever fully processed.
    const { data: existing, error: fetchExistingError } = await admin
      .from('razorpay_webhook_events')
      .select('processed_at')
      .eq('razorpay_event_id', eventId)
      .single<{ processed_at: string | null }>();

    if (fetchExistingError || !existing) {
      console.error('webhook failed: could not look up existing event row:', fetchExistingError);
      return NextResponse.json(
        withDetail({ error: 'Could not verify webhook event state.' }, fetchExistingError),
        { status: 500 }
      );
    }

    if (existing.processed_at) {
      // Already fully processed — genuine duplicate. No-op 200 so
      // Razorpay's retry stops.
      return NextResponse.json({ ok: true, duplicate: true });
    }

    // processed_at is null: a prior delivery logged the row but processing
    // never completed. Do not no-op — fall through and retry below. Every
    // downstream step (the atomic grant RPCs' already_processed check,
    // handlePaymentFailed/handleRefundProcessed's conditional updates) is
    // itself idempotent, so re-running is safe.
  }

  try {
    switch (eventType) {
      case 'payment.captured':
        await handlePaymentCaptured(admin, event, eventId);
        break;
      case 'payment.failed':
        await handlePaymentFailed(admin, event);
        break;
      case 'refund.processed':
        await handleRefundProcessed(admin, event);
        break;
      default:
        // Unhandled event type — acknowledged, no-op.
        break;
    }

    // Only reached if the handler above didn't throw. Marking processed_at
    // is itself part of "did this event finish successfully" — if this
    // UPDATE fails, we must NOT tell Razorpay 200, or a genuinely-granted
    // (or genuinely-unprocessed) event could be forgotten.
    const { error: markProcessedError, data: markProcessedRows } = await admin
      .from('razorpay_webhook_events')
      .update({ processed_at: new Date().toISOString() })
      .eq('razorpay_event_id', eventId)
      .select('id');
    if (markProcessedError) {
      throw new Error(`could not mark event ${eventId} processed: ${markProcessedError.message}`);
    }
    if (!markProcessedRows || markProcessedRows.length === 0) {
      throw new Error(`could not mark event ${eventId} processed: no matching row`);
    }
  } catch (err) {
    console.error(`webhook processing failed for event ${eventType} (${eventId}):`, err);
    // Durable tracking for webhook processing failures — previously only a
    // console.error on short-retention Vercel runtime logs. Best-effort;
    // trackServerEvent never throws, so this cannot change the 500 below
    // (Razorpay will retry, same as before this was added).
    await trackServerEvent({
      eventName: 'billing_webhook_failed',
      metadata: {
        event_type: eventType,
        event_id: eventId,
        error: err instanceof Error ? err.message : String(err),
      },
    });
    return NextResponse.json(
      withDetail({ error: 'Webhook processing failed.' }, err),
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

/**
 * Razorpay webhook payloads don't consistently carry a top-level unique
 * event id across all accounts/API versions. Prefer one if present;
 * otherwise derive a stable id from the event type + the relevant entity id
 * + timestamp, which is unique per genuine event and stable across retries
 * of the *same* delivery (Razorpay resends the identical body on retry).
 */
function resolveEventId(event: RazorpayWebhookBody): string {
  if (typeof event.id === 'string' && event.id) return event.id;
  const entity =
    event.payload?.payment?.entity ?? event.payload?.refund?.entity ?? event.payload?.order?.entity;
  const entityId = entity?.id ?? 'unknown';
  return `${event.event}:${entityId}:${event.created_at ?? ''}`;
}

async function handlePaymentCaptured(
  admin: SupabaseClient,
  event: RazorpayWebhookBody,
  eventId: string
): Promise<void> {
  const payment = event.payload?.payment?.entity;
  const orderId = payment?.order_id;
  const paymentId = payment?.id;
  if (!orderId || !paymentId) {
    throw new Error(
      `payment.captured: malformed payload — missing payload.payment.entity.order_id/id (event ${eventId})`
    );
  }

  const { data: purchase, error: fetchError } = await admin
    .from('credit_purchases')
    .select('*')
    .eq('razorpay_order_id', orderId)
    .single<CreditPurchaseRow>();

  if (fetchError || !purchase) {
    throw new Error(
      `payment.captured: no credit_purchases row for order ${orderId}` +
        (fetchError ? `: ${fetchError.message}` : '')
    );
  }

  if (purchase.source !== 'razorpay') {
    // A stub-era ('stub' source) or otherwise non-Razorpay row should never
    // be granted by a Razorpay webhook. Not a no-op — this is an anomaly.
    throw new Error(
      `payment.captured: purchase ${purchase.id} has source "${purchase.source}", expected "razorpay"`
    );
  }

  if (purchase.status === 'paid') {
    // Only a genuine no-op success if it's the SAME payment (an earlier
    // delivery of this same event, or a re-delivery, already granted it).
    // A different payment id against an already-paid purchase must not be
    // silently accepted.
    if (purchase.razorpay_payment_id === paymentId) {
      return;
    }
    throw new Error(
      `payment.captured: purchase ${purchase.id} already paid with payment ${purchase.razorpay_payment_id}, ` +
        `but this event carries a different payment id ${paymentId}`
    );
  }

  if (purchase.status !== 'created' && purchase.status !== 'failed' && purchase.status !== 'cancelled') {
    // 'refunded' | 'pending_stub' | 'expired' | 'superseded' | anything else:
    // not a state payment.captured should ever legitimately observe here. Do
    // not grant, and do not mark the event processed.
    //
    // 'failed' IS grantable: Checkout allows multiple attempts against one
    // order, so "attempt 1 failed (payment.failed marked the row 'failed'),
    // attempt 2 on the SAME order was captured" is a real customer who paid.
    // A signature-verified capture is authoritative proof of payment — the
    // grant RPCs accept the same failed -> paid transition (see
    // supabase/2026-07-30-razorpay-failed-attempt-grant.sql for the full
    // safety argument). Before this, the customer was charged but never
    // granted, and every webhook retry failed the same way.
    //
    // 'cancelled' IS grantable for the identical reason: the checkout
    // abandonment fix (app/api/billing/checkout/cancel/route.ts) marks a
    // dismissed-modal order 'cancelled', but Razorpay can still capture a
    // payment against it (e.g. a redirect-based method that completes after
    // the modal closed). See supabase/2026-07-31-checkout-abandonment-cancel.sql.
    throw new Error(
      `payment.captured: purchase ${purchase.id} has unexpected status "${purchase.status}", expected "created", "failed", or "cancelled"`
    );
  }

  // Fulfil from the STORED transaction record — grant_razorpay_plan reads
  // target_tier / target_rank / credits_to_grant / duration_days off the locked
  // credit_purchases row itself and applies the tier change, expiry stacking,
  // and additive credits atomically. It NEVER recalculates from the live
  // catalog (a price change after order creation can't affect this order), and
  // it is MONOTONIC — it will not downgrade a user whose plan advanced past
  // this order before payment (returns 'superseded' instead). See
  // supabase/2026-07-16-plan-upgrades.sql.
  if (purchase.kind === 'pass') {
    const { data: result, error: rpcError } = await admin.rpc('grant_razorpay_plan', {
      p_purchase_id: purchase.id,
      p_payment_id: paymentId,
      p_webhook_event_id: eventId,
      p_user_id: purchase.user_id,
    });
    if (rpcError) {
      throw new Error(`payment.captured: grant_razorpay_plan failed for purchase ${purchase.id}: ${rpcError.message}`);
    }
    if (result === 'superseded') {
      // Money was captured against an order the account had already advanced
      // past (a stale/superseded order paid late). It was intentionally NOT
      // applied — no downgrade, no double-grant. This is a terminal, handled
      // outcome: acknowledge (200, mark event processed so Razorpay stops
      // retrying) and flag loudly for a manual refund.
      console.warn(
        `payment.captured: purchase ${purchase.id} SUPERSEDED — payment ${paymentId} captured but not applied. ` +
          `Manual refund required.`
      );
      // Durable tracking for the manual-refund-required case — previously
      // this console.warn was the ONLY signal, and Razorpay stops retrying
      // once we return 200 here, so without this the outcome was invisible
      // outside short-retention runtime logs. Best-effort; trackServerEvent
      // never throws, so this cannot affect the 200 response below.
      await trackServerEvent({
        eventName: 'billing_purchase_superseded',
        userId: purchase.user_id,
        metadata: {
          purchase_id: purchase.id,
          kind: purchase.kind,
          reference_id: purchase.reference_id,
          amount_inr: purchase.amount_inr,
          payment_id: paymentId,
        },
      });
      return;
    }
    if (result !== 'granted' && result !== 'already_processed') {
      throw new Error(
        `payment.captured: grant_razorpay_plan returned unexpected result "${result}" for purchase ${purchase.id}`
      );
    }
    if (result === 'granted') {
      await trackServerEvent({
        eventName: 'purchase_complete',
        userId: purchase.user_id,
        gaClientId: purchase.ga_client_id,
        metadata: { kind: 'pass', item: purchase.reference_id, amount_inr: purchase.amount_inr },
      });
    }
    await applyReferralReward(admin, purchase);
  } else if (purchase.kind === 'boost_pack') {
    const topup = getTopUp(purchase.reference_id);
    if (!topup) {
      throw new Error(
        `payment.captured: unknown top-up reference_id "${purchase.reference_id}" on purchase ${purchase.id}`
      );
    }

    const { data: result, error: rpcError } = await admin.rpc('grant_razorpay_topup', {
      p_purchase_id: purchase.id,
      p_payment_id: paymentId,
      p_webhook_event_id: eventId,
      p_user_id: purchase.user_id,
      p_credits: topup.credits,
    });
    if (rpcError) {
      throw new Error(`payment.captured: grant_razorpay_topup failed for purchase ${purchase.id}: ${rpcError.message}`);
    }
    if (result !== 'granted' && result !== 'already_processed') {
      throw new Error(
        `payment.captured: grant_razorpay_topup returned unexpected result "${result}" for purchase ${purchase.id}`
      );
    }
    if (result === 'granted') {
      await trackServerEvent({
        eventName: 'purchase_complete',
        userId: purchase.user_id,
        gaClientId: purchase.ga_client_id,
        metadata: { kind: 'boost_pack', item: purchase.reference_id, amount_inr: purchase.amount_inr },
      });
    }
    await applyReferralReward(admin, purchase);
  } else {
    throw new Error(
      `payment.captured: unexpected credit_purchases.kind "${purchase.kind}" for purchase ${purchase.id}`
    );
  }
}

/**
 * Referral reward hook (2026-07-28, phase 1). If this purchase's buyer was
 * referred and hasn't triggered the reward yet, grant both sides atomically
 * via apply_referral_reward (supabase/2026-07-28-referral-program.sql).
 *
 * MUST be called on BOTH 'granted' and 'already_processed' grant results:
 * if a prior delivery granted the purchase but crashed before this step, the
 * retry sees 'already_processed' — skipping the reward there would strand the
 * referral as 'pending' forever. The RPC's own pending -> rewarded transition
 * (FOR UPDATE + status check) makes repeated calls exactly-once, independent
 * of the webhook's event dedup.
 *
 * A failure here throws, so the event is NOT marked processed and Razorpay
 * retries — the same recovery model as the grant itself; every step is
 * idempotent, so re-running is safe.
 */
async function applyReferralReward(admin: SupabaseClient, purchase: CreditPurchaseRow): Promise<void> {
  const { data: result, error: rpcError } = await admin.rpc('apply_referral_reward', {
    p_referred_user_id: purchase.user_id,
    p_purchase_id: purchase.id,
    p_referrer_credits: REFERRAL_REWARDS.referrer,
    p_referred_credits: REFERRAL_REWARDS.referred,
  });
  if (rpcError) {
    throw new Error(
      `payment.captured: apply_referral_reward failed for purchase ${purchase.id}: ${rpcError.message}`
    );
  }
  if (result === 'no_referral' || result === 'already_rewarded') {
    return;
  }
  if (result !== 'rewarded') {
    throw new Error(
      `payment.captured: apply_referral_reward returned unexpected result "${result}" for purchase ${purchase.id}`
    );
  }
  await trackServerEvent({
    eventName: 'referral_rewarded',
    userId: purchase.user_id,
    metadata: {
      purchase_id: purchase.id,
      referrer_credits: REFERRAL_REWARDS.referrer,
      referred_credits: REFERRAL_REWARDS.referred,
    },
  });
}

async function handlePaymentFailed(admin: SupabaseClient, event: RazorpayWebhookBody): Promise<void> {
  const payment = event.payload?.payment?.entity;
  const orderId = payment?.order_id;
  if (!orderId) {
    console.error('payment.failed: event missing payload.payment.entity.order_id');
    return;
  }

  const { error } = await admin
    .from('credit_purchases')
    .update({ status: 'failed' })
    .eq('razorpay_order_id', orderId)
    .eq('status', 'created')
    .eq('source', 'razorpay');
  if (error) {
    throw new Error(`payment.failed: could not mark purchase failed for order ${orderId}: ${error.message}`);
  }
}

async function handleRefundProcessed(admin: SupabaseClient, event: RazorpayWebhookBody): Promise<void> {
  const refund = event.payload?.refund?.entity;
  const paymentId = refund?.payment_id;
  if (!paymentId) {
    console.error('refund.processed: event missing payload.refund.entity.payment_id');
    return;
  }

  // Manual/support-only refund policy for MVP: mark refunded, no automatic
  // credit clawback (see docs/DECISIONS.md 2026-07-09).
  const { error } = await admin
    .from('credit_purchases')
    .update({ status: 'refunded' })
    .eq('razorpay_payment_id', paymentId)
    .eq('status', 'paid')
    .eq('source', 'razorpay');
  if (error) {
    throw new Error(`refund.processed: could not mark purchase refunded for payment ${paymentId}: ${error.message}`);
  }
}
