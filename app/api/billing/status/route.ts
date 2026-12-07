import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * ======================== RAZORPAY PHASE 4: STATUS POLL ========================
 * Read-only endpoint the Pricing page polls after a Razorpay Checkout success
 * callback, to find out whether the signature-verified webhook
 * (app/api/billing/webhook/route.ts) has actually granted the purchase yet.
 * This route NEVER grants anything — it only reports the current
 * `credit_purchases.status` for a purchase the signed-in user owns.
 *
 * Scoped via the existing "own purchases select" RLS policy on
 * credit_purchases (supabase/schema.sql) using the anon/user-scoped client
 * (createClient(), NOT createServiceClient()) — a user can only ever see
 * their own purchase rows, so no additional authorization check is needed
 * beyond auth.getUser().
 * ================================================================================
 */
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const orderId = req.nextUrl.searchParams.get('orderId');
  if (!orderId) {
    return NextResponse.json({ error: 'Missing orderId.' }, { status: 400 });
  }
  // Razorpay order ids are always `order_` + alphanumerics; reject anything
  // else before it reaches the query (defense-in-depth — the Supabase
  // client already parameterizes .eq(), so this isn't an injection fix, but
  // it stops pathological/oversized input and gives a clean 400 instead of
  // silently falling through to a generic "not found").
  if (!/^order_[A-Za-z0-9]{1,64}$/.test(orderId)) {
    return NextResponse.json({ error: 'Invalid orderId.' }, { status: 400 });
  }

  const { data: purchase, error } = await supabase
    .from('credit_purchases')
    .select('status, kind, reference_id, amount_inr, created_at')
    .eq('razorpay_order_id', orderId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.error('billing status lookup failed:', error);
    return NextResponse.json({ error: 'Could not check payment status. Try again.' }, { status: 500 });
  }
  if (!purchase) {
    // Either the order id is wrong, or it belongs to someone else (RLS
    // already prevents the latter from returning a row at all) — same
    // generic 404 either way, no existence leak.
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  return NextResponse.json({
    status: purchase.status, // 'created' | 'paid' | 'failed' | 'refunded' | 'pending_stub' | 'superseded' | 'expired' | 'cancelled'
    kind: purchase.kind,
    referenceId: purchase.reference_id,
    amountInr: purchase.amount_inr,
    createdAt: purchase.created_at,
  });
}
