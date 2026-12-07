/**
 * Canonical, server-authoritative plan-change engine for CareerMaxxing's
 * one-time 30-day plans (NOT auto-renewing subscriptions). This is the SINGLE
 * source of truth for:
 *   - the tier ranking (free < starter < pro < max),
 *   - which purchase type a given (currentTier -> targetPlan) transition is
 *     (new / extension / upgrade / blocked-downgrade),
 *   - the exact amount to charge (in integer paise),
 *   - the exact credits/duration to grant.
 *
 * Both the checkout API route (authoritative enforcement) and the pricing page
 * (button labels + displayed upgrade price) import from here. The frontend must
 * NEVER recompute any of this — it only renders what the server decided.
 *
 * All money is integer paise. Never do rupee floating-point arithmetic.
 *
 * Rules (locked 2026-07-16 — see memory/plan-upgrade-rules.md):
 *   - Expiry always stacks: newExpiry = max(currentExpiry, now) + planDays.
 *   - Credits always add the FULL target-plan allocation on top of the
 *     existing balance (existing balance + top-ups are preserved).
 *   - new_plan (no active paid plan) & same_plan_extension: charge full price.
 *   - upgrade (active paid plan, target rank strictly higher): charge
 *     round(0.9 * targetPaise) — 10% off the full target price; the current
 *     plan's price is NOT subtracted.
 *   - downgrade (active paid plan, target rank strictly lower): forbidden.
 */

import { TIERS, type TierId, type Tier } from '@/lib/pricing';

/** Canonical tier ranking. The ONLY place tier order is defined. */
export const TIER_RANK: Record<TierId, number> = {
  free: 0,
  starter: 1,
  pro: 2,
  max: 3,
};

/** The paid, purchasable tiers, in ascending rank order. */
export const PAID_TIERS: TierId[] = ['starter', 'pro', 'max'];

/** Fraction of the full target price charged on an upgrade (10% discount). */
export const UPGRADE_DISCOUNT_BPS = 1000; // basis points off = 10%
const BPS_DENOMINATOR = 10000;

/** Duration granted by every plan purchase/extension/upgrade, in days. */
export const PLAN_DURATION_DAYS = 30;

export class PlanConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlanConfigError';
  }
}

export function rankOf(tier: TierId): number {
  return TIER_RANK[tier];
}

/** Convert a whole-rupee price to integer paise. */
export function inrToPaise(inr: number): number {
  if (!Number.isFinite(inr) || inr < 0) {
    throw new PlanConfigError(`invalid rupee amount: ${inr}`);
  }
  return Math.round(inr * 100);
}

/**
 * The discounted upgrade price, in integer paise: round(targetPaise * 0.9).
 * Computed with integer math (multiply before divide) so there is no binary
 * floating-point drift; Math.round is the documented half-up tie-break.
 */
export function upgradePaise(targetPaise: number): number {
  const keepBps = BPS_DENOMINATOR - UPGRADE_DISCOUNT_BPS; // 9000 => 90%
  return Math.round((targetPaise * keepBps) / BPS_DENOMINATOR);
}

/**
 * Pure hierarchy check on a list of plans given in ascending-rank order.
 * Throws PlanConfigError unless prices are strictly increasing, all positive,
 * and credits are non-decreasing. Exposed separately so the "invalid price
 * hierarchy fails safely" rule can be unit-tested with a synthetic catalog
 * without mutating the real TIERS.
 */
export function validateCatalogHierarchy(
  plans: ReadonlyArray<{ priceInr: number; credits: number }>
): void {
  if (plans.length === 0) throw new PlanConfigError('empty plan catalog');
  if (!plans.every((p) => Number.isFinite(p.priceInr) && p.priceInr > 0)) {
    throw new PlanConfigError('paid plans must have a positive price');
  }
  for (let i = 1; i < plans.length; i++) {
    if (!(plans[i - 1].priceInr < plans[i].priceInr)) {
      throw new PlanConfigError(
        `plan price hierarchy broken at index ${i}: ${plans[i - 1].priceInr} < ${plans[i].priceInr} does not hold`
      );
    }
    if (!(plans[i - 1].credits <= plans[i].credits)) {
      throw new PlanConfigError(
        `plan credit hierarchy broken at index ${i}: ${plans[i - 1].credits} <= ${plans[i].credits} does not hold`
      );
    }
  }
}

/**
 * Assert the ACTIVE plan catalog (real TIERS) maintains a strictly increasing
 * price and non-decreasing credit hierarchy (starter < pro < max), and that
 * TIER_RANK is strictly increasing. Called before any order is created so a
 * future price edit that breaks the hierarchy fails safely (500 config error)
 * instead of silently producing a zero/negative or nonsensical upgrade.
 * Throws PlanConfigError on violation.
 */
export function assertValidPlanCatalog(): void {
  validateCatalogHierarchy(PAID_TIERS.map((t) => ({ priceInr: TIERS[t].priceInr, credits: TIERS[t].credits })));
  if (!(rankOf('starter') < rankOf('pro') && rankOf('pro') < rankOf('max'))) {
    throw new PlanConfigError('TIER_RANK is not strictly increasing for paid tiers');
  }
}

export type PlanPurchaseType = 'new_plan' | 'same_plan_extension' | 'upgrade';

export interface PlanQuote {
  type: PlanPurchaseType;
  targetTier: TierId;
  /** Present only for an upgrade — the user's current paid tier being upgraded from. */
  sourceTier: TierId | null;
  /** Amount to charge, integer paise. */
  amountPaise: number;
  /** Discount applied vs the full target price, integer paise (0 unless upgrade). */
  discountPaise: number;
  /** Credits to add on top of the existing balance (full target allocation). */
  creditsToGrant: number;
  /** Days to stack onto max(currentExpiry, now). */
  durationDays: number;
  /** Human label for the plan (e.g. "Pro"). */
  label: string;
}

export interface DowngradeBlocked {
  type: 'downgrade_blocked';
  currentTier: TierId;
  requestedTier: TierId;
}

export type PlanResolution = PlanQuote | DowngradeBlocked;

/**
 * Resolve what happens when a user whose CURRENT EFFECTIVE tier is
 * `currentEffectiveTier` (already expiry-adjusted: 'free' once a pass has
 * lapsed — see lib/entitlement.ts effectiveTier) buys the plan for
 * `targetTier`.
 *
 * `currentEffectiveTier === 'free'` means "no active paid plan", so ANY target
 * is a full-price new purchase (the 10% upgrade discount is only for users
 * already on a paid plan). This is also exactly why an expired Max user can
 * buy Pro at full price: effectiveTier collapses to 'free' first.
 *
 * Throws PlanConfigError (via assertValidPlanCatalog) if the catalog is
 * misconfigured, and never returns a zero/negative upgrade amount.
 */
export function resolvePlanPurchase(
  currentEffectiveTier: TierId,
  targetTier: TierId
): PlanResolution {
  assertValidPlanCatalog();

  if (targetTier === 'free') {
    throw new PlanConfigError('cannot purchase the free tier');
  }
  const target: Tier = TIERS[targetTier];
  const targetPaise = inrToPaise(target.priceInr);
  const curRank = rankOf(currentEffectiveTier);
  const tgtRank = rankOf(targetTier);

  // No active paid plan -> full-price new purchase, regardless of target rank.
  if (curRank === 0) {
    return {
      type: 'new_plan',
      targetTier,
      sourceTier: null,
      amountPaise: targetPaise,
      discountPaise: 0,
      creditsToGrant: target.credits,
      durationDays: PLAN_DURATION_DAYS,
      label: target.name,
    };
  }

  if (tgtRank === curRank) {
    return {
      type: 'same_plan_extension',
      targetTier,
      sourceTier: null,
      amountPaise: targetPaise,
      discountPaise: 0,
      creditsToGrant: target.credits,
      durationDays: PLAN_DURATION_DAYS,
      label: target.name,
    };
  }

  if (tgtRank < curRank) {
    return {
      type: 'downgrade_blocked',
      currentTier: currentEffectiveTier,
      requestedTier: targetTier,
    };
  }

  // Upgrade: target rank strictly higher than an active paid plan.
  const amountPaise = upgradePaise(targetPaise);
  if (amountPaise <= 0) {
    throw new PlanConfigError(
      `computed non-positive upgrade amount (${amountPaise} paise) for ${currentEffectiveTier} -> ${targetTier}`
    );
  }
  return {
    type: 'upgrade',
    targetTier,
    sourceTier: currentEffectiveTier,
    amountPaise,
    discountPaise: targetPaise - amountPaise,
    creditsToGrant: target.credits,
    durationDays: PLAN_DURATION_DAYS,
    label: target.name,
  };
}

// ---------------------------------------------------------------------------
// Frontend button state (server-derived — the pricing page renders this; it
// does NOT recompute the amount itself).
// ---------------------------------------------------------------------------

export type PlanButtonKind =
  | 'buy' // no active plan -> "Buy Pro"
  | 'current_extend' // this is the user's active plan -> "Extend Pro"
  | 'upgrade' // higher than active plan -> "Upgrade to Max for ₹X"
  | 'included'; // lower than active plan -> disabled "Included in your Max plan"

export interface PlanButton {
  tier: TierId;
  kind: PlanButtonKind;
  /** Charge amount in paise (buy/extend/upgrade). null for 'included'. */
  amountPaise: number | null;
  /** Whole-rupee amount for display convenience (derived from amountPaise). */
  amountInr: number | null;
  disabled: boolean;
  label: string;
}

/**
 * Compute the button to render for `targetTier`'s card, given the user's
 * current effective (expiry-adjusted) tier and the tier that is currently
 * active for display ("Included in your X plan"). Pure — the exact same
 * `resolvePlanPurchase` the checkout route enforces backs the amounts, so the
 * button can never disagree with what the server will charge.
 */
export function planButtonFor(
  currentEffectiveTier: TierId,
  targetTier: TierId
): PlanButton {
  const resolution = resolvePlanPurchase(currentEffectiveTier, targetTier);
  const name = TIERS[targetTier].name;

  if (resolution.type === 'downgrade_blocked') {
    return {
      tier: targetTier,
      kind: 'included',
      amountPaise: null,
      amountInr: null,
      disabled: true,
      label: `Included in your ${TIERS[currentEffectiveTier].name} plan`,
    };
  }

  const amountInr = Math.round(resolution.amountPaise) / 100;
  if (resolution.type === 'new_plan') {
    return { tier: targetTier, kind: 'buy', amountPaise: resolution.amountPaise, amountInr, disabled: false, label: `Buy ${name}` };
  }
  if (resolution.type === 'same_plan_extension') {
    return { tier: targetTier, kind: 'current_extend', amountPaise: resolution.amountPaise, amountInr, disabled: false, label: `Extend ${name}` };
  }
  // upgrade
  return {
    tier: targetTier,
    kind: 'upgrade',
    amountPaise: resolution.amountPaise,
    amountInr,
    disabled: false,
    label: `Upgrade to ${name} for ₹${amountInr}`,
  };
}

/** All three paid-plan buttons for the pricing page, in ascending order. */
export function planButtons(currentEffectiveTier: TierId): PlanButton[] {
  return PAID_TIERS.map((t) => planButtonFor(currentEffectiveTier, t));
}
