import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { getTier, getPass } from '@/lib/pricing';

export const runtime = 'nodejs';

/**
 * ============================ STUBBED BILLING ============================
 * TEMPORARY, dev/beta-only: no payment is collected. PRODUCTION grants are
 * made exclusively by the signature-verified webhook
 * (app/api/billing/webhook/route.ts), via the atomic
 * `grant_razorpay_pass` / `grant_razorpay_topup` RPCs
 * (supabase/2026-07-11-credit-accumulation-and-expiry.sql).
 *
 * This stub used to RESET the credit balance to the tier's pool (`balance =
 * tier.credits`) and reset pass expiry to `now + days` unconditionally —
 * the exact overwrite bug fixed in the webhook path (see
 * MVP_RELEASE_BUGFIX_PLAN.md §2 Bug 1). Left uncorrected, this dev-only
 * route would keep demonstrating/teaching the wrong behavior even after the
 * real grant path was fixed. It now mirrors `grant_razorpay_pass`'s
 * semantics: credits are ADDITIVE, and pass expiry STACKS
 * (`greatest(current tier_renews_at, now) + pass.days`) instead of
 * resetting. The credits read-then-write below is not transactionally
 * atomic (unlike the RPC) — acceptable here because this route is a
 * single-user manual-testing stub, never called concurrently by real
 * traffic (same non-atomic pattern already used by the boost/top-up stub
 * in this same directory).
 *
 * The real Razorpay integration now exists (Phase 2-4, app/api/billing/
 * checkout + app/api/billing/webhook + Checkout.js in
 * components/PricingClient.tsx). This stub is no longer called by any
 * production UI — PricingClient.tsx was cut over to the real checkout flow.
 * It's disabled by default (see the ENABLE_STUB_BILLING gate immediately
 * below) so it can't be hit accidentally in any deployed environment; you
 * can still opt back in locally for manual testing by setting
 * ENABLE_STUB_BILLING=1. Do not remove this route until the Razorpay Test
 * Mode E2E checklist in docs/RELEASE_CHECKLIST.md section B has passed at
 * least once.
 * =========================================================================
 */
export async function POST(req: NextRequest) {
  if (process.env.ENABLE_STUB_BILLING !== '1') {
    return NextResponse.json(
      { error: 'Stub billing is disabled. Real checkout is available at /pricing.' },
      { status: 403 }
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const pass = body?.pass_id ? getPass(body.pass_id) : undefined;
  const tier = pass ? getTier(pass.tier) : body?.tier ? getTier(body.tier) : undefined;

  if (!tier || tier.id === 'free') {
    return NextResponse.json({ error: 'Unknown plan.' }, { status: 400 });
  }

  // Service role: tier/credit grants are server-only (no RLS update policies).
  const admin = createServiceClient();

  const [{ data: profile }, { data: credits }] = await Promise.all([
    admin.from('profiles').select('tier_renews_at').eq('id', user.id).single(),
    admin.from('credits').select('balance, balance_limit').eq('user_id', user.id).single(),
  ]);
  if (!credits) return NextResponse.json({ error: 'Credits not found.' }, { status: 500 });

  let renewsAt: Date;
  if (pass) {
    // Stack, same rule as grant_razorpay_pass: extend from the current
    // expiry if still in the future, otherwise start fresh from now.
    const now = Date.now();
    const current = profile?.tier_renews_at ? new Date(profile.tier_renews_at).getTime() : NaN;
    const base = Math.max(Number.isNaN(current) ? now : current, now);
    renewsAt = new Date(base + pass.days * 24 * 60 * 60 * 1000);
  } else {
    // Monthly subscription reset is written but not enforced anywhere yet —
    // out of Phase 1 scope (see docs/PROJECT_STATE.md "Missing launch
    // blockers" #5). Not a stacking concern: passes are the only MVP
    // purchase path with an expiry that's actually gated (lib/entitlement.ts).
    renewsAt = new Date();
    renewsAt.setMonth(renewsAt.getMonth() + 1);
  }

  const { error: profileError } = await admin
    .from('profiles')
    .update({
      tier: tier.id,
      plan_kind: pass ? 'pass' : 'subscription',
      subscription_status: 'active',
      tier_renews_at: renewsAt.toISOString(),
    })
    .eq('id', user.id);
  if (profileError) {
    return NextResponse.json({ error: 'Could not update your plan.' }, { status: 500 });
  }

  // Additive — never overwrite leftover balance (mirrors grant_razorpay_pass).
  const { error: creditsError } = await admin
    .from('credits')
    .update({
      balance: credits.balance + tier.credits,
      balance_limit: credits.balance_limit + tier.credits,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);
  if (creditsError) {
    return NextResponse.json({ error: 'Could not update your credits.' }, { status: 500 });
  }

  await admin.from('credit_purchases').insert({
    user_id: user.id,
    kind: pass ? 'pass' : 'subscription',
    reference_id: pass ? pass.id : tier.id,
    amount_inr: pass ? pass.priceInr : tier.priceInr,
    status: 'pending_stub', // TEMPORARY until Razorpay webhook flips this to 'paid'
  });

  return NextResponse.json({ ok: true, tier: tier.id });
}
