import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { getTopUp } from '@/lib/pricing';

export const runtime = 'nodejs';

/**
 * ============================ STUBBED BILLING ============================
 * TEMPORARY: no payment is collected. Buying a top-up immediately adds its
 * credits ON TOP of the current balance (never replaces or resets it) and
 * records a credit_purchases row with status 'pending_stub'.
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
  const pack = body?.pack_id ? getTopUp(body.pack_id) : undefined;
  if (!pack) return NextResponse.json({ error: 'Unknown top-up.' }, { status: 400 });

  const admin = createServiceClient();

  const { data: credits } = await admin
    .from('credits')
    .select('balance')
    .eq('user_id', user.id)
    .single();
  if (!credits) return NextResponse.json({ error: 'Credits not found.' }, { status: 500 });

  const { error } = await admin
    .from('credits')
    .update({
      balance: credits.balance + pack.credits,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);
  if (error) return NextResponse.json({ error: 'Could not add credits.' }, { status: 500 });

  await admin.from('credit_purchases').insert({
    user_id: user.id,
    kind: 'boost_pack',
    reference_id: pack.id,
    amount_inr: pack.priceInr,
    status: 'pending_stub', // TEMPORARY until Razorpay webhook flips this to 'paid'
  });

  return NextResponse.json({ ok: true, added: pack.credits });
}
