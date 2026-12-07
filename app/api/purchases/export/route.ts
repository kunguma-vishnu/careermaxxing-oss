import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { renderPurchasePdf } from '@/lib/export/purchasePdf';
import { purchaseTitle, type PurchaseRow } from '@/lib/purchases';
import { buildPurchaseExportFilename } from '@/lib/export/format';
import { logExportFailure } from '@/lib/exportMonitoring';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * GET /api/purchases/export?id=<credit_purchases id>
 *
 * Renders a receipt PDF directly from the already-saved credit_purchases
 * row — no LLM call, no credit spend, exactly like /api/teach/export. RLS
 * ("own purchases select") plus the explicit `.eq('user_id', user.id)` scope
 * the lookup to the caller; only 'paid'/'refunded' rows are exportable, same
 * as what History actually displays.
 */
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing purchase id.' }, { status: 400 });

  const { data: purchase } = await supabase
    .from('credit_purchases')
    .select(
      'id, kind, purchase_type, reference_id, amount_inr, amount_paise, credits_to_grant, status, razorpay_payment_id, created_at, paid_at'
    )
    .eq('id', id)
    .eq('user_id', user.id)
    .in('status', ['paid', 'refunded'])
    .maybeSingle<PurchaseRow>();
  if (!purchase) return NextResponse.json({ error: 'Purchase not found.' }, { status: 404 });

  try {
    const buffer = await renderPurchasePdf(purchase);
    const filename = buildPurchaseExportFilename(purchaseTitle(purchase));
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error('purchase receipt export failed:', err);
    await logExportFailure('pdf_export', {
      format: 'pdf',
      reason: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: 'Export failed. Try again.' }, { status: 500 });
  }
}
