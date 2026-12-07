import { SITE_URL } from '@/lib/site';

/**
 * Referral program (phase 1) — pure helpers shared by the middleware cookie
 * capture, the auth-callback attribution, the /referrals page, and tests.
 *
 * Design contract (see supabase/2026-07-28-referral-program.sql):
 *   - one code per user, generated lazily, server-side only;
 *   - attribution = one `referrals` row per referred user EVER, inserted at
 *     signup in a 'pending' state;
 *   - the reward fires on the referred user's first completed purchase, from
 *     the Razorpay webhook, via the atomic apply_referral_reward() RPC.
 *
 * Everything here is deterministic and dependency-free so the guards can be
 * unit-tested without a DB (tests/referral.test.ts). EDGE-SAFE ON PURPOSE:
 * middleware.ts imports this module, so it must never pull in a Node-only
 * builtin (e.g. node:crypto) — randomness comes from the Web Crypto global,
 * available in both the Edge runtime and Node 19+.
 */

/**
 * Crockford-style base32: no O/0, I/1/L, and no U (swear-word hedge, per
 * Crockford). MUST stay in sync with the `code` check constraint regex
 * `^[A-HJKMNP-TV-Z2-9]{8}$` in supabase/2026-07-28-referral-program.sql.
 */
export const REFERRAL_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const REFERRAL_CODE_LENGTH = 8;

/** Mirrors the DB check constraint — a code that fails this never hits the DB. */
export const REFERRAL_CODE_REGEX = /^[A-HJKMNP-TV-Z2-9]{8}$/;

/** Cookie set by middleware when a visitor lands with ?ref=CODE. Not httpOnly
 *  — AuthForm reads it client-side to stash the code in signup user metadata
 *  as the cross-browser email-confirmation fallback. Not sensitive. */
export const REFERRAL_COOKIE = 'cm_ref';
export const REFERRAL_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

/**
 * Attribution is only recorded for accounts created within this window —
 * blocks a long-established account from being attributed by clicking a
 * friend's link (and, with the owner check, closes self-attribution).
 */
export const ATTRIBUTION_WINDOW_MS = 72 * 60 * 60 * 1000; // 72 hours

function webCryptoRandomBytes(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

/**
 * Generate one candidate code (~39 bits of entropy). Uniqueness is enforced
 * by the DB unique constraint — on a 23505 conflict the caller regenerates
 * and retries (see ensure-code logic in app/referrals/page.tsx).
 * `rng` is injectable for deterministic tests.
 */
export function generateReferralCode(rng: (n: number) => Uint8Array = webCryptoRandomBytes): string {
  const bytes = rng(REFERRAL_CODE_LENGTH);
  let code = '';
  for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) {
    code += REFERRAL_CODE_ALPHABET[bytes[i] % REFERRAL_CODE_ALPHABET.length];
  }
  return code;
}

/**
 * Normalize raw user-supplied input (?ref= param, cookie value) to a
 * canonical candidate code, or null if it can't be one. Uppercases so links
 * survive being lowercased by chat apps.
 */
export function normalizeReferralCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return REFERRAL_CODE_REGEX.test(code) ? code : null;
}

/** The link a referrer shares. Lands on the public landing page, where
 *  middleware captures the code into the REFERRAL_COOKIE. */
export function buildReferralLink(code: string): string {
  return `${SITE_URL}/?ref=${code}`;
}

export type AttributionDecision =
  | { ok: true }
  | {
      ok: false;
      reason: 'self_referral' | 'account_too_old' | 'already_purchased' | 'invalid_created_at';
    };

/**
 * The attribution guards, as one pure decision function (the caller —
 * app/auth/callback/route.ts — supplies the facts, this decides).
 * "Code exists" and "not already attributed" are enforced by the caller's
 * lookup and the referrals primary key respectively, not here.
 */
export function canAttributeReferral(input: {
  codeOwnerId: string;
  userId: string;
  /** auth.users.created_at of the signing-in user (ISO string). */
  userCreatedAt: string | null | undefined;
  /** Count (or boolean) of the user's already-'paid' purchases. */
  hasPaidPurchase: boolean;
  now?: number;
}): AttributionDecision {
  if (input.codeOwnerId === input.userId) {
    return { ok: false, reason: 'self_referral' };
  }
  const createdMs = input.userCreatedAt ? Date.parse(input.userCreatedAt) : NaN;
  if (!Number.isFinite(createdMs)) {
    return { ok: false, reason: 'invalid_created_at' };
  }
  const now = input.now ?? Date.now();
  if (now - createdMs > ATTRIBUTION_WINDOW_MS) {
    return { ok: false, reason: 'account_too_old' };
  }
  if (input.hasPaidPurchase) {
    return { ok: false, reason: 'already_purchased' };
  }
  return { ok: true };
}
