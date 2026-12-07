/**
 * Expiry-aware entitlement resolution — the single place that decides
 * whether a user currently has paid access.
 *
 * Why this exists: `profiles.tier` alone is NOT enough to gate paid
 * features. `grant_razorpay_pass` (supabase/2026-07-11-credit-accumulation-
 * and-expiry.sql) sets `tier` to the purchased pass's tier and
 * `tier_renews_at` to when that pass expires, but nothing downgrades `tier`
 * back to 'free' when a pass lapses — it just sits there stale. Every call
 * site that used to check `tier !== 'free'` was therefore granting paid
 * access FOREVER to anyone who ever bought a 30-day pass. See
 * MVP_RELEASE_BUGFIX_PLAN.md §2 Bug 1 ("latent companion defect") / §6a.
 *
 * Use `isEntitled(profile)` (or `effectiveTier(profile)` for display)
 * everywhere a route or component decides whether to grant/show paid
 * functionality. Do not compare `profile.tier !== 'free'` directly for that
 * purpose anymore — that comparison is still fine for purely cosmetic
 * labels (e.g. "Pro" badge text) that don't gate access.
 */

export interface EntitlementProfile {
  tier: string | null | undefined;
  /** 'free' | 'subscription' | 'pass' — see supabase/schema.sql check constraint. */
  plan_kind?: string | null;
  /** Expiry for `plan_kind = 'pass'`; also written (but not enforced) for subscriptions. */
  tier_renews_at?: string | null;
  /** 'active' | 'past_due' | 'canceled' | 'none' — see supabase/2026-07-09-razorpay-orders-mvp.sql. */
  subscription_status?: string | null;
}

/**
 * True if `profile` currently grants paid access, right now.
 *
 * Rules:
 * - No `tier`, or `tier === 'free'` -> never entitled.
 * - `subscription_status` explicitly 'canceled' or 'past_due' -> not
 *   entitled, regardless of `tier`/expiry (defensive: nothing sets these
 *   today, but a future cancellation/dunning flow should be able to flip
 *   this one field and have every gate honor it immediately).
 * - `plan_kind !== 'pass'` (i.e. 'subscription', or missing/legacy rows
 *   without the column) -> entitled purely on `tier`. Monthly subscription
 *   renewal/lapse enforcement is explicitly out of scope for this project
 *   (no cron resets `tier_renews_at` for subscriptions yet — see
 *   docs/PROJECT_STATE.md "Missing launch blockers" #5); don't invent
 *   expiry semantics for a lifecycle that doesn't exist yet.
 * - `plan_kind === 'pass'` -> entitled only while `tier_renews_at` parses to
 *   a real timestamp in the future. Null, unparseable, or past -> NOT
 *   entitled (an expired or malformed-date pass behaves exactly like free).
 */
export function isEntitled(profile: EntitlementProfile | null | undefined): boolean {
  if (!profile?.tier || profile.tier === 'free') return false;
  if (profile.subscription_status === 'canceled' || profile.subscription_status === 'past_due') {
    return false;
  }

  if (profile.plan_kind !== 'pass') return true;

  if (!profile.tier_renews_at) return false;
  const renewsAt = new Date(profile.tier_renews_at);
  if (Number.isNaN(renewsAt.getTime())) return false;
  return renewsAt.getTime() > Date.now();
}

/** Effective tier id for gating/display — 'free' once a pass has lapsed. */
export function effectiveTier(profile: EntitlementProfile | null | undefined): string {
  return isEntitled(profile) ? (profile!.tier as string) : 'free';
}
