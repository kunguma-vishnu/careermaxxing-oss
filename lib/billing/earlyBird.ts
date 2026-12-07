/**
 * Early-bird promo (2026-08): the first 25 users to complete a purchase got
 * 50% off, and that discount stays locked in on `profiles.early_bird` for
 * every FUTURE purchase (any tier, any top-up) too — see
 * supabase/2026-08-01-early-bird-pricing.sql.
 *
 * The promo is closed to new users (removed 2026-08-29) — nothing grants the
 * discount off a live signup count anymore. This file now only keeps the
 * discount working for users who already locked it in: `profiles.early_bird`
 * is read server-side at checkout time (app/api/billing/checkout/route.ts)
 * and mirrored for display on the pricing page (app/pricing/page.tsx). The
 * quoted amount is stored on the credit_purchases row and is what actually
 * gets charged and, on success, granted (grant_razorpay_plan /
 * grant_razorpay_topup read `early_bird_discount` off that stored row,
 * exactly like every other plan-purchase field — see
 * lib/billing/planChange.ts's header comment for the same "stored
 * transaction record, never recalculated" pattern this follows).
 *
 * All money is integer paise, same convention as lib/billing/planChange.ts.
 */

import { TIERS } from '@/lib/pricing';
import type { PlanButton } from '@/lib/billing/planChange';

const EARLY_BIRD_DISCOUNT_BPS = 5000; // 50% off
const BPS_DENOMINATOR = 10000;

/** Half of `fullPaise`, integer paise, half-up rounded (matches
 *  lib/billing/planChange.ts's upgradePaise rounding convention). */
export function earlyBirdAmountPaise(fullPaise: number): number {
  const keepBps = BPS_DENOMINATOR - EARLY_BIRD_DISCOUNT_BPS; // 5000 => 50%
  return Math.round((fullPaise * keepBps) / BPS_DENOMINATOR);
}

export interface EarlyBirdPlanButton extends PlanButton {
  earlyBird: boolean;
  /** Pre-discount amount, for a struck-through display. null unless earlyBird. */
  originalAmountInr: number | null;
}

/**
 * Apply the early-bird discount to an already-resolved PlanButton (the
 * output of lib/billing/planChange.ts's planButtonFor — upgrade pricing,
 * disabled/"included" states, etc. are computed there and untouched here).
 * Halves whatever amount the button already carries (so an upgrade's
 * existing 10%-off price is halved again, not recomputed from the full
 * target price) and rebuilds the upgrade label's embedded price; 'buy' /
 * 'current_extend' / 'included' labels don't embed a price so pass through.
 */
export function withEarlyBirdPricing(button: PlanButton, isEligible: boolean): EarlyBirdPlanButton {
  if (!isEligible || button.amountPaise === null || button.amountInr === null) {
    return { ...button, earlyBird: false, originalAmountInr: null };
  }
  const discountedPaise = earlyBirdAmountPaise(button.amountPaise);
  const discountedInr = discountedPaise / 100;
  const name = TIERS[button.tier].name;
  const label = button.kind === 'upgrade' ? `Upgrade to ${name} for ₹${discountedInr}` : button.label;
  return {
    ...button,
    amountPaise: discountedPaise,
    amountInr: discountedInr,
    label,
    earlyBird: true,
    originalAmountInr: button.amountInr,
  };
}

export interface EarlyBirdTopUp {
  id: string;
  name: string;
  credits: number;
  /** Discounted price when earlyBird is true, otherwise the full price. */
  priceInr: number;
  /** Full price, for a struck-through display. null unless earlyBird. */
  originalPriceInr: number | null;
  earlyBird: boolean;
}

/** Same discount, applied to a lib/pricing.ts TopUp for display. */
export function withEarlyBirdTopUp(
  topup: { id: string; name: string; credits: number; priceInr: number },
  isEligible: boolean
): EarlyBirdTopUp {
  if (!isEligible) {
    return { ...topup, originalPriceInr: null, earlyBird: false };
  }
  const discountedPaise = earlyBirdAmountPaise(Math.round(topup.priceInr * 100));
  return {
    ...topup,
    priceInr: discountedPaise / 100,
    originalPriceInr: topup.priceInr,
    earlyBird: true,
  };
}
