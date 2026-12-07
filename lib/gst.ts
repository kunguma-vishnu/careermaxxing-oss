/**
 * GST registration details + the GST-inclusive tax split shown on payment
 * receipts (lib/export/purchasePdf.tsx). Pure, no DB/network.
 *
 * Prices in lib/pricing.ts are GST-inclusive: the amount the buyer pays never
 * changes, it's split into taxable value + CGST + SGST on the receipt. Every
 * sale is treated as intra-state (Tamil Nadu, state code 33) — the app doesn't
 * collect the buyer's state, so there's no IGST path.
 *
 * Purchases paid before GST_EFFECTIVE_FROM keep the old "No GST/tax has been
 * charged" receipt wording, since no GST was charged on them.
 */

export const GSTIN = '33FUGPK8896B1ZA';

export const GST_RATE_PERCENT = 18;

/** Registration effective date (IST, YYYY-MM-DD). null = not in effect yet. */
export const GST_EFFECTIVE_FROM: string | null = '2026-10-14';

export function isGstApplicable(paidAt: string, effectiveFrom: string | null = GST_EFFECTIVE_FROM): boolean {
  if (!effectiveFrom) return false;
  return new Date(paidAt).getTime() >= new Date(`${effectiveFrom}T00:00:00+05:30`).getTime();
}

export interface GstInclusiveSplit {
  taxable: number;
  cgst: number;
  sgst: number;
}

/** Splits a GST-inclusive rupee amount; parts always sum exactly to the total. */
export function splitGstInclusive(totalInr: number, ratePercent: number = GST_RATE_PERCENT): GstInclusiveSplit {
  const totalPaise = Math.round(totalInr * 100);
  const taxablePaise = Math.round((totalPaise * 100) / (100 + ratePercent));
  const taxPaise = totalPaise - taxablePaise;
  const cgstPaise = Math.round(taxPaise / 2);
  return {
    taxable: taxablePaise / 100,
    cgst: cgstPaise / 100,
    sgst: (taxPaise - cgstPaise) / 100,
  };
}
