import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { withDetail } from '@/lib/debug';

export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * ======================== CHECKOUT ABANDONMENT CANCEL ========================
 * Called from PricingClient.tsx's Razorpay `modal.ondismiss` — the user
 * closed the Checkout modal without paying. Marks the just-opened
 * credit_purchases row 'cancelled' so it stops occupying the one-open-order
 * slot (the credit_purchases_one_open_plan_order unique index +
 * app/api/billing/checkout/route.ts's PENDING_PLAN_ORDER pre-check), instead
 * of leaving the user locked out for up to PLAN_ORDER_TTL_MINUTES.
 *
 * This route NEVER grants or refunds anything — it only ever moves a row
 * FROM 'created' (conditional UPDATE, service client but explicitly scoped
 * by user_id — same pattern as the checkout route's own TTL sweep). If the
 * row already moved on (paid/failed/expired/anything else) by the time this
 * runs — e.g. the webhook's payment.captured raced ahead — the UPDATE
 * matches zero rows and this is a silent no-op success, never an error: a
 * genuinely-paid order must never be reported as cancelled to the client.
 *
 * A signature-verified payment.captured that arrives AFTER a row was marked
 * 'cancelled' is still handled — see supabase/2026-07-31-checkout-abandonment-cancel.sql
 * and the webhook route's handlePaymentCaptured, which grant from
 * 'cancelled' exactly like 'failed'.
 * ================================================================================
 */

const ORDER_ID_PATTERN = /^order_[A-Za-z0-9]{1,64}$/;

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { orderId?: unknown } | null;
  const orderId = body && typeof body.orderId === 'string' ? body.orderId : null;
  if (!orderId || !ORDER_ID_PATTERN.test(orderId)) {
    return NextResponse.json({ error: 'Missing or invalid orderId.' }, { status: 400 });
  }

  const admin = createServiceClient();
  const { error } = await admin
    .from('credit_purchases')
    .update({ status: 'cancelled' })
    .eq('razorpay_order_id', orderId)
    .eq('user_id', user.id)
    .eq('status', 'created');

  if (error) {
    console.error('checkout cancel failed:', error);
    return NextResponse.json(withDetail({ error: 'Could not cancel checkout.' }, error), { status: 500 });
  }

  // No row matched (already paid/failed/expired/gone, or a race with the
  // webhook) is still a success response — the client only cares that the
  // modal is dismissed, and a genuinely-progressed order must not be
  // reported as an error here.
  return NextResponse.json({ ok: true });
}
