/**
 * Affiliate/partner tracking (2026-08-05) — pure helpers shared by the
 * middleware cookie capture and the auth-callback attribution.
 *
 * NOT the referral-credit program (lib/referral.ts): that rewards users for
 * referring users, requires a registered referrer with a generated code, and
 * expires attribution after 72 hours. This is a fixed slug assigned by the
 * founder to an external partner (no account, no generated code, no reward),
 * captured via a separate ?aff= param / cm_aff cookie, and persisted on
 * profiles.affiliate_code once, permanently, for manual revenue-share
 * settlement — see supabase/2026-08-05-affiliate-code-tracking.sql.
 *
 * EDGE-SAFE ON PURPOSE: middleware.ts imports this module, so it must never
 * pull in a Node-only builtin.
 */

/** Lowercase slug, 3-24 chars. Keep in sync with the check constraint in
 *  supabase/2026-08-05-affiliate-code-tracking.sql. */
export const AFFILIATE_CODE_REGEX = /^[a-z0-9_-]{3,24}$/;

/** Cookie set by middleware when a visitor lands with ?aff=CODE. Not
 *  httpOnly — same rationale as REFERRAL_COOKIE (cross-browser email
 *  confirmation fallback reads it client-side). Not sensitive. */
export const AFFILIATE_COOKIE = 'cm_aff';
export const AFFILIATE_COOKIE_MAX_AGE_SECONDS = 90 * 24 * 60 * 60; // 90 days

/**
 * Normalize raw user-supplied input (?aff= param, cookie value) to a
 * canonical candidate code, or null if it can't be one.
 */
export function normalizeAffiliateCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toLowerCase();
  return AFFILIATE_CODE_REGEX.test(code) ? code : null;
}
