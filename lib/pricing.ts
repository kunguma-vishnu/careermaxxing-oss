/**
 * Single source of truth for all pricing, tiers, credit costs, and top-ups.
 * Both the UI (/pricing, dashboards) and the API routes import from here.
 * Never hardcode a limit or price anywhere else.
 *
 * UNIFIED CREDITS (2026-07-09): one credit balance per user; actions cost
 * different amounts (CREDIT_COSTS). Legacy match/teach columns remain in the
 * DB but are unused — `credits.balance` / `credits.balance_limit` are live.
 *
 * Unit economics (₹/action model cost, conservative estimates):
 *   Job Scan (match + rewrite)  ≈ ₹6–12  → 1 credit
 *   Prep Guide (+ lazy diagrams) ≈ ₹9–25 → 2 credits
 *   LinkedIn+Naukri refresh      ≈ ₹5–8  → 2 credits (paid tiers only)
 *   Portfolio content            ≈ ₹2–4  → first free, regenerate 1 credit
 * Tier pools below keep gross margin ≈ 70–78% even at full utilization.
 */

export type TierId = 'free' | 'starter' | 'pro' | 'max';

/** What each action costs, in credits. */
export const CREDIT_COSTS = {
  match: 1,
  teach: 2,
  portfolio_regen: 1,
  /** Standalone resume analysis: FREE the first time per user, then this. */
  profile_analyze: 1,
  /** Creating the full tailored/optimized resume. Reusing a stored one is free. */
  resume_create: 1,
} as const;
export type CreditAction = keyof typeof CREDIT_COSTS;

/** "1 CREDIT" / "2 CREDITS" — the embedded pill-badge label shared by every
 *  credit-consuming button (RewritePanel's CreateActionButton, Job
 *  Matching's Run the Match/Prepare me, Portfolio's Regenerate content).
 *  Takes a plain `number` (not a CREDIT_COSTS literal type) so the
 *  singular/plural comparison isn't narrowed away by TypeScript at a call
 *  site where the cost happens to be a fixed literal. */
export function creditBadgeLabel(credits: number): string {
  return `${credits} CREDIT${credits === 1 ? '' : 'S'}`;
}

/** Rows for the "What uses credits" section on /pricing. */
export const CREDIT_USAGE: { action: string; credits: number; note: string }[] = [
  { action: 'Profile analysis', credits: CREDIT_COSTS.profile_analyze, note: 'Free the first time. After that, re-analyzing your resume costs credits' },
  { action: 'Job Scan', credits: CREDIT_COSTS.match, note: 'Match your resume against a specific job description' },
  { action: 'Create resume', credits: CREDIT_COSTS.resume_create, note: 'Generate your tailored resume. It\'s saved, so re-opening it later is free' },
  { action: 'Prep Guide', credits: CREDIT_COSTS.teach, note: 'Interview Prep notes for every project on your resume, with diagrams' },
  { action: 'Portfolio regenerate', credits: CREDIT_COSTS.portfolio_regen, note: 'Your first portfolio is free. Regenerating it later costs 1' },
];

/**
 * Referral program rewards (2026-07-28, phase 1). Granted ONCE per referred
 * user, by the Razorpay webhook, when the referred user's FIRST purchase
 * (plan or top-up) completes — never at signup. Uncapped per referrer by
 * design: every reward requires a real ≥₹299 purchase behind it.
 *
 * Sizing rationale: retail value per credit is ₹42–60 across the catalog
 * (topup_5 ₹299/5 … max ₹2499/60) while marginal model cost is ≈₹6–12, so
 * 3+3 bonus credits on even the smallest purchase (₹299) costs ≤₹72 at full
 * utilization — margin stays >75% on the worst case. 3 credits is a real,
 * usable reward (one Job Scan + one Prep Guide).
 */
export const REFERRAL_REWARDS = {
  /** Credits granted to the referrer when a referred user first purchases. */
  referrer: 3,
  /** Bonus credits bundled into the referred user's first purchase. */
  referred: 3,
} as const;

/** Rows for the "Included without credits" section on /pricing. */
export const INCLUDED_FEATURES: { feature: string; cap: string }[] = [
  { feature: 'Profile analysis', cap: 'Free first time' },
  { feature: '30-day Roadmap', cap: 'Available in paid plans, Re-Evaluate after 30 days' },
  { feature: 'LinkedIn & Job Portals tabs', cap: 'Paid plans · free, auto-generated whenever your profile updates' },
  { feature: 'Portfolio site hosting', cap: 'Free with watermark.' },
  { feature: 'Portfolio without watermark + download', cap: 'Available in paid plans' },
];

export interface Tier {
  id: TierId;
  name: string;
  priceInr: number; // one-time price for a 30-day plan (0 for free)
  credits: number; // per-plan credit pool, granted per purchase (one-time, no monthly reset)
  billing: 'lifetime' | 'pass';
  blurb: string;
}

export const TIERS: Record<TierId, Tier> = {
  free: {
    id: 'free',
    name: 'Free',
    priceInr: 0,
    credits: 4,
    billing: 'lifetime', // one-time trial; never resets
    blurb: 'Try the full product once. No card required.',
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    priceInr: 449,
    credits: 8,
    billing: 'pass',
    blurb: 'For a focused search: a handful of targeted applications a month.',
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceInr: 999,
    credits: 20,
    billing: 'pass',
    blurb: 'For an active search: tailor every application, prep every interview.',
  },
  max: {
    id: 'max',
    name: 'Max',
    priceInr: 2499,
    credits: 60,
    billing: 'pass',
    blurb: 'For a full-throttle search across many roles at once.',
  },
};

/**
 * @deprecated RETIRED FROM SALE (2026-07-16). The premium 30-day "pass"
 * products (Pro ₹1099 / Max ₹2699) are superseded by the unified one-time
 * plan catalog: a "plan" is now simply a paid TIER purchased for 30 days at
 * the tier's own price (Starter ₹449 / Pro ₹999 / Max ₹2499 — updated
 * 2026-07-23, previously ₹1000/₹2500), with new-purchase / extension /
 * upgrade / downgrade rules in
 * lib/billing/planChange.ts. The live checkout/webhook path no longer touches
 * PASSES/getPass — the ONLY remaining reference is the disabled, 403-gated
 * legacy stub app/api/billing/subscribe/route.ts (ENABLE_STUB_BILLING only),
 * kept compiling here until that stub is removed. Do NOT reintroduce these in
 * new code — use the plan catalog (TIERS + planChange) instead.
 */
export interface Pass {
  id: string;
  name: string;
  tier: TierId;
  priceInr: number;
  days: number;
}

/** @deprecated Retired from sale — see the Pass docblock above. */
export const PASSES: Pass[] = [
  { id: 'pro_pass', name: 'Pro 30-Day Pass', tier: 'pro', priceInr: 1099, days: 30 },
  { id: 'max_pass', name: 'Max 30-Day Pass', tier: 'max', priceInr: 2699, days: 30 },
];

/** Top-ups: add credits on top of the current balance mid-cycle. */
export interface TopUp {
  id: string;
  name: string;
  credits: number;
  priceInr: number;
}

export const TOP_UPS: TopUp[] = [
  { id: 'topup_5', name: '5-Credit Top-up', credits: 5, priceInr: 299 },
  { id: 'topup_15', name: '15-Credit Top-up', credits: 15, priceInr: 849 },
];

/**
 * The one model that serves every AI call (see lib/ai.ts's `modelFor()`).
 * Override via the GEMINI_MODEL env var for a model swap without a code
 * change; the literal string below is the stable default.
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

/**
 * USD→INR conversion used only to turn lib/aiUsage.ts's illustrative
 * per-call USD cost estimate into an illustrative INR figure for ai_usage
 * rows — not a live/billed exchange rate. Override via env var if it drifts
 * noticeably; the literal below is a stable, roughly-current default.
 */
export const USD_TO_INR = Number(process.env.USD_TO_INR) || 87;

export function getTier(id: string): Tier | undefined {
  return TIERS[id as TierId];
}

/** @deprecated Retired from sale — see the Pass docblock above. */
export function getPass(id: string): Pass | undefined {
  return PASSES.find((p) => p.id === id);
}

export function getTopUp(id: string): TopUp | undefined {
  return TOP_UPS.find((t) => t.id === id);
}
