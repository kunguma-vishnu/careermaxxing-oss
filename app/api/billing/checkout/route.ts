import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { getTopUp, type TierId } from '@/lib/pricing';
import { effectiveTier } from '@/lib/entitlement';
import { resolvePlanPurchase, PlanConfigError, PAID_TIERS, rankOf } from '@/lib/billing/planChange';
import { earlyBirdAmountPaise } from '@/lib/billing/earlyBird';
import { withDetail } from '@/lib/debug';
import { trackServerEvent } from '@/lib/analytics/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * ======================== RAZORPAY CHECKOUT (server-authoritative) ========================
 * Creates a Razorpay Order and a `credit_purchases` transaction record with
 * status 'created'. This route NEVER grants tier/credits — that only happens
 * from the signature-verified `payment.captured` webhook, which fulfils using
 * the values STORED here (never recalculated from the live catalog).
 *
 * All plan economics are derived server-side from the caller's real profile
 * state and lib/billing/planChange.ts — the client cannot supply an amount,
 * tier rank, credits, expiry, or upgrade quote. The client only names WHICH
 * plan (tier) or top-up it wants.
 *
 * Plan purchase types (see lib/billing/planChange.ts):
 *   - new_plan            (no active paid plan)  -> full price
 *   - same_plan_extension (active, same tier)    -> full price, "Extend X"
 *   - upgrade             (active, higher tier)  -> round(0.9 * target) price
 *   - downgrade           (active, lower tier)   -> 409 ACTIVE_HIGHER_PLAN,
 *                                                   no order / no row / no charge
 * ==========================================================================================
 */

const PLAN_ORDER_TTL_MINUTES = 15;

type CheckoutBody =
  | { kind: 'plan'; tier: string; gaClientId?: unknown }
  | { kind: 'topup'; topupId: string; gaClientId?: unknown };

function isTierId(v: unknown): v is TierId {
  return typeof v === 'string' && (PAID_TIERS as string[]).includes(v);
}

// GA4 client_id, captured client-side at checkout start (see
// components/PricingClient.tsx) so the webhook can later fire an accurately
// attributed purchase_complete — see lib/analytics/server.ts. Optional and
// re-validated here like every other client-supplied field; a real GA4
// client_id looks like "<10-ish digits>.<10-ish digits>", well under 100
// chars, so this is a generous ceiling rather than a format check.
const MAX_GA_CLIENT_ID_LEN = 100;
function cleanGaClientId(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_GA_CLIENT_ID_LEN);
}

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as CheckoutBody | null;
  if (!body || typeof body !== 'object' || !('kind' in body)) {
    return NextResponse.json({ error: 'Missing or invalid request body.' }, { status: 400 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    console.error('checkout failed: missing RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET env vars');
    return NextResponse.json({ error: 'Payments are not configured yet.' }, { status: 500 });
  }
  const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const admin = createServiceClient();
  const gaClientId = cleanGaClientId(body.gaClientId);

  // -------------------- TOP-UP --------------------
  if (body.kind === 'topup') {
    const topup = typeof body.topupId === 'string' ? getTopUp(body.topupId) : undefined;
    if (!topup) {
      return NextResponse.json({ error: 'Unknown top-up.' }, { status: 400 });
    }

    // Retire this user's abandoned unpaid top-up orders, mirroring the plan
    // branch's sweep below. Top-ups have no one-open-order slot to free, but
    // without this NOTHING ever moves an abandoned top-up out of 'created':
    // the modal.ondismiss cancel path doesn't fire when the tab is closed,
    // and a never-attempted payment produces no payment.failed webhook — a
    // real Aug 2026 top-up order sat in 'created' indefinitely this way.
    const topupCutoff = new Date(Date.now() - PLAN_ORDER_TTL_MINUTES * 60 * 1000).toISOString();
    await admin
      .from('credit_purchases')
      .update({ status: 'expired' })
      .eq('user_id', user.id)
      .eq('kind', 'boost_pack')
      .eq('status', 'created')
      .lt('created_at', topupCutoff);

    // Early-bird pricing (see lib/billing/earlyBird.ts): the promo is closed
    // to new users — a user who already locked it in (profile.early_bird)
    // still gets 50% off every future purchase.
    const { data: earlyBirdProfile } = await supabase
      .from('profiles')
      .select('early_bird')
      .eq('id', user.id)
      .single();
    const earlyBirdEligible = earlyBirdProfile?.early_bird === true;

    const fullAmountPaise = Math.round(topup.priceInr * 100);
    const amountPaise = earlyBirdEligible ? earlyBirdAmountPaise(fullAmountPaise) : fullAmountPaise;
    return createOrderAndRow({
      admin,
      razorpay,
      keyId,
      userId: user.id,
      amountPaise,
      label: topup.name,
      insert: {
        kind: 'boost_pack',
        reference_id: topup.id,
        purchase_type: 'topup',
        target_tier: null,
        source_tier: null,
        target_rank: null,
        discount_paise: 0,
        duration_days: null,
        credits_to_grant: topup.credits,
        expiry_before: null,
        early_bird_discount: earlyBirdEligible,
        ga_client_id: gaClientId,
      },
    });
  }

  // -------------------- PLAN (new / extension / upgrade / downgrade) --------------------
  if (body.kind === 'plan') {
    if (!isTierId(body.tier)) {
      return NextResponse.json({ error: 'Unknown plan.' }, { status: 400 });
    }
    const targetTier = body.tier;

    // Server-authoritative current state — never trust the client's idea of
    // which tier the user is on.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('tier, plan_kind, tier_renews_at, subscription_status, early_bird')
      .eq('id', user.id)
      .single();
    if (profileError || !profile) {
      console.error('checkout failed: could not load profile:', profileError);
      return NextResponse.json({ error: 'Could not start checkout. Try again.' }, { status: 500 });
    }

    const currentEffective = effectiveTier(profile) as TierId;

    let resolution;
    try {
      resolution = resolvePlanPurchase(currentEffective, targetTier);
    } catch (err) {
      if (err instanceof PlanConfigError) {
        console.error('checkout failed: plan catalog misconfigured:', err);
        return NextResponse.json({ error: 'Plans are temporarily unavailable.' }, { status: 500 });
      }
      throw err;
    }

    // Forbidden downgrade — reject BEFORE any Razorpay order / DB row / charge.
    if (resolution.type === 'downgrade_blocked') {
      return NextResponse.json(
        {
          error: `You're already on the ${resolution.currentTier} plan. Downgrading isn't available while it's active.`,
          code: 'ACTIVE_HIGHER_PLAN',
          currentTier: resolution.currentTier,
          currentExpiry: profile.tier_renews_at ?? null,
          requestedTier: resolution.requestedTier,
        },
        { status: 409 }
      );
    }

    // Retire this user's abandoned unpaid plan orders so the one-open-order
    // slot frees up; then reject if a still-fresh open order exists (finish or
    // cancel it first) rather than creating a second payable order.
    const cutoff = new Date(Date.now() - PLAN_ORDER_TTL_MINUTES * 60 * 1000).toISOString();
    await admin
      .from('credit_purchases')
      .update({ status: 'expired' })
      .eq('user_id', user.id)
      .eq('kind', 'pass')
      .eq('status', 'created')
      .lt('created_at', cutoff);

    const { data: openOrder } = await admin
      .from('credit_purchases')
      .select('id')
      .eq('user_id', user.id)
      .eq('kind', 'pass')
      .eq('status', 'created')
      .maybeSingle();
    if (openOrder) {
      return NextResponse.json(
        {
          error: 'You have a payment in progress. Finish or cancel it before starting another.',
          code: 'PENDING_PLAN_ORDER',
        },
        { status: 409 }
      );
    }

    // Early-bird pricing (see lib/billing/earlyBird.ts): applied on top of
    // whatever resolvePlanPurchase already decided (so an upgrade's existing
    // 10%-off amount gets halved again, not recomputed from the full target
    // price). The promo is closed to new users — a locked-in user
    // (profile.early_bird) still gets this on every future plan purchase.
    const earlyBirdEligible = profile.early_bird === true;
    const finalAmountPaise = earlyBirdEligible
      ? earlyBirdAmountPaise(resolution.amountPaise)
      : resolution.amountPaise;

    return createOrderAndRow({
      admin,
      razorpay,
      keyId,
      userId: user.id,
      amountPaise: finalAmountPaise,
      label: resolution.label,
      purchaseType: resolution.type,
      insert: {
        kind: 'pass',
        reference_id: targetTier,
        purchase_type: resolution.type,
        target_tier: targetTier,
        source_tier: resolution.sourceTier,
        target_rank: rankOf(targetTier),
        discount_paise: resolution.discountPaise,
        duration_days: resolution.durationDays,
        credits_to_grant: resolution.creditsToGrant,
        expiry_before: profile.tier_renews_at ?? null,
        early_bird_discount: earlyBirdEligible,
        ga_client_id: gaClientId,
      },
    });
  }

  return NextResponse.json({ error: 'Unknown checkout kind.' }, { status: 400 });
}

/**
 * Creates the Razorpay order, then inserts the credit_purchases transaction
 * record. Kept as one helper so top-up and plan paths share identical order /
 * row creation, error handling, and the unique-open-order (23505) mapping.
 */
async function createOrderAndRow(opts: {
  admin: ReturnType<typeof createServiceClient>;
  razorpay: Razorpay;
  keyId: string;
  userId: string;
  amountPaise: number;
  label: string;
  purchaseType?: string;
  insert: {
    kind: 'pass' | 'boost_pack';
    reference_id: string;
    purchase_type: string;
    target_tier: string | null;
    source_tier: string | null;
    target_rank: number | null;
    discount_paise: number;
    duration_days: number | null;
    credits_to_grant: number;
    expiry_before: string | null;
    early_bird_discount: boolean;
    ga_client_id: string | null;
  };
}): Promise<NextResponse> {
  const { admin, razorpay, keyId, userId, amountPaise, label, insert } = opts;

  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    console.error('checkout failed: non-positive/invalid amount paise', amountPaise);
    return NextResponse.json({ error: 'Plans are temporarily unavailable.' }, { status: 500 });
  }

  let order;
  try {
    order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `chk_${insert.purchase_type}_${Date.now()}`,
      notes: {
        user_id: userId,
        purchase_type: insert.purchase_type,
        reference_id: insert.reference_id,
      },
    });
  } catch (err) {
    console.error('Razorpay order creation failed:', err);
    return NextResponse.json(
      withDetail({ error: 'Could not start checkout. Try again.' }, err),
      { status: 502 }
    );
  }

  const { error: insertError } = await admin.from('credit_purchases').insert({
    user_id: userId,
    kind: insert.kind,
    reference_id: insert.reference_id,
    amount_inr: Math.round(amountPaise / 100),
    amount_paise: amountPaise,
    status: 'created',
    source: 'razorpay',
    razorpay_order_id: order.id,
    purchase_type: insert.purchase_type,
    target_tier: insert.target_tier,
    source_tier: insert.source_tier,
    target_rank: insert.target_rank,
    discount_paise: insert.discount_paise,
    duration_days: insert.duration_days,
    credits_to_grant: insert.credits_to_grant,
    expiry_before: insert.expiry_before,
    early_bird_discount: insert.early_bird_discount,
    ga_client_id: insert.ga_client_id,
  });
  if (insertError) {
    // 23505 on the partial unique index = a concurrent request already opened
    // this user's single allowed plan order. Report the same PENDING_PLAN_ORDER
    // 409 as the pre-check (the Razorpay order created just above is harmless —
    // an unpaid test/live order that Razorpay expires on its own).
    if ((insertError as { code?: string }).code === '23505') {
      return NextResponse.json(
        {
          error: 'You have a payment in progress. Finish or cancel it before starting another.',
          code: 'PENDING_PLAN_ORDER',
        },
        { status: 409 }
      );
    }
    console.error('checkout failed: could not record credit_purchases row:', insertError);
    return NextResponse.json(
      withDetail({ error: 'Could not start checkout. Try again.' }, insertError),
      { status: 500 }
    );
  }

  await trackServerEvent({
    eventName: 'checkout_started',
    userId,
    metadata: { kind: insert.kind, item: insert.reference_id, purchase_type: insert.purchase_type, amount_inr: Math.round(amountPaise / 100) },
  });

  return NextResponse.json({
    keyId,
    orderId: order.id,
    amount: amountPaise,
    amountPaise,
    amountInr: Math.round(amountPaise / 100),
    currency: 'INR',
    label,
    purchaseType: insert.purchase_type,
  });
}
