/**
 * Pure display helpers for the /purchases (purchase history / receipt) page.
 * Turns a raw `credit_purchases` row into a human-readable title, matching
 * the same purchase_type vocabulary app/api/billing/checkout/route.ts writes
 * (see lib/billing/planChange.ts for the canonical PlanPurchaseType union).
 * No AI calls, no DB access — app/purchases/page.tsx does the read.
 */

import { getTier, getTopUp } from '@/lib/pricing';

export interface PurchaseRow {
  id: string;
  kind: string; // 'pass' | 'boost_pack'
  purchase_type: string | null;
  reference_id: string;
  amount_inr: number;
  /** Exact amount charged; amount_inr is rounded (early-bird prices end in .50). Null on legacy stub rows. */
  amount_paise: number | null;
  credits_to_grant: number | null;
  status: string;
  razorpay_payment_id: string | null;
  created_at: string;
  paid_at: string | null;
}

export function purchaseTitle(row: Pick<PurchaseRow, 'kind' | 'purchase_type' | 'reference_id'>): string {
  if (row.kind === 'boost_pack') {
    return getTopUp(row.reference_id)?.name ?? 'Credit top-up';
  }

  const tierName = getTier(row.reference_id)?.name ?? row.reference_id;
  switch (row.purchase_type) {
    case 'upgrade':
      return `Upgrade to ${tierName} Plan`;
    case 'same_plan_extension':
      return `${tierName} Plan (Extended)`;
    case 'new_plan':
    default:
      return `${tierName} Plan`;
  }
}

export function creditsGrantedLabel(row: Pick<PurchaseRow, 'credits_to_grant'>): string | null {
  if (!row.credits_to_grant || row.credits_to_grant <= 0) return null;
  return `+${row.credits_to_grant} credit${row.credits_to_grant === 1 ? '' : 's'}`;
}

/** Exact rupee amount the buyer paid — prefers amount_paise over the rounded amount_inr. */
export function amountPaidInr(row: Pick<PurchaseRow, 'amount_inr' | 'amount_paise'>): number {
  return row.amount_paise != null ? row.amount_paise / 100 : row.amount_inr;
}

/** "999" for whole rupees, "499.50" otherwise (en-IN grouping, no currency symbol). */
export function formatInrAmount(amount: number): string {
  const whole = Number.isInteger(amount);
  return amount.toLocaleString('en-IN', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
