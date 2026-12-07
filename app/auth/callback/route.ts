import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import type { User } from '@supabase/supabase-js';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { trackServerEvent } from '@/lib/analytics/server';
import { canAttributeReferral, normalizeReferralCode, REFERRAL_COOKIE } from '@/lib/referral';
import { normalizeAffiliateCode, AFFILIATE_COOKIE } from '@/lib/affiliate';

/**
 * Supabase gives no explicit "this session is a brand-new signup" flag for
 * an OAuth exchange — only `created_at`/`last_sign_in_at` on the user row.
 * For a genuinely new account those two timestamps are set in the same
 * request and are effectively identical; for a returning user
 * `last_sign_in_at` moves to "now" while `created_at` stays at the original
 * signup time. A 10-second window comfortably separates the two without
 * false-positiving on a fast return visit.
 */
const NEW_USER_WINDOW_MS = 10_000;

export const runtime = 'nodejs';

/**
 * OAuth code exchange (Google sign-in lands here).
 *
 * Two distinct failure shapes land here:
 *  1. Supabase's own /auth/v1/authorize -> provider exchange fails (e.g. bad
 *     client secret, redirect URI mismatch) BEFORE it ever reaches us — in
 *     that case Supabase redirects straight to this URL with no `code`, but
 *     WITH error/error_description as a URL *hash* fragment, which browsers
 *     never send to the server. We can't recover that text server-side, so
 *     we forward a generic marker and let the client read the hash itself.
 *  2. `code` is present but exchangeCodeForSession() fails here (expired/
 *     reused code, clock skew, etc.) — that error message we DO have, so we
 *     forward it explicitly instead of discarding it.
 */
/**
 * `next` must resolve to a same-site path only. It arrives on a public URL
 * (the OAuth redirect target), so it's user-controlled input — accepting an
 * absolute or protocol-relative value here would be an open-redirect
 * vulnerability (e.g. `?next=https://evil.example` or `?next=//evil.example`).
 * Anything that isn't a single leading-slash relative path falls back to
 * `/profile`.
 */
function safeNextPath(next: string | null): string {
  if (!next) return '/profile';
  if (!next.startsWith('/')) return '/profile';
  if (next.startsWith('//')) return '/profile';
  if (next.includes('://')) return '/profile';
  return next;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeNextPath(searchParams.get('next'));

  if (code) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const user = data.user;
      if (user?.created_at && user.last_sign_in_at) {
        const gapMs = Math.abs(
          new Date(user.last_sign_in_at).getTime() - new Date(user.created_at).getTime()
        );
        if (gapMs < NEW_USER_WINDOW_MS) {
          await trackServerEvent({ eventName: 'signup_complete', userId: user.id, metadata: { method: 'oauth' } });
        }
      }
      const redirect = NextResponse.redirect(`${origin}${next}`);
      if (user) {
        await recordReferralAttribution(user, redirect);
        await recordAffiliateAttribution(user, redirect);
      }
      return redirect;
    }
    // PKCE requires the code_verifier stored (in a cookie) on the SAME
    // browser that originated the request — e.g. a password-reset or
    // signup-confirmation link opened in a different browser/device than
    // the one that requested it. Give a specific, actionable message
    // instead of the generic exchange-failure text in that one case.
    if (error.code === 'pkce_code_verifier_not_found') {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(
          'This link only works in the browser you requested it from. Open it there, or request a new one.'
        )}`
      );
    }
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(error.message)}`
    );
  }

  // No code: the failure (if any) is in a hash fragment the server never saw.
  // Redirect to /login and let the client-side hash reader in AuthForm surface it.
  return NextResponse.redirect(`${origin}/login?error=oauth_provider`);
}

/**
 * Referral attribution (2026-07-28, phase 1). Every new account funnels
 * through this route exactly once — OAuth exchanges AND email-confirmation
 * links both land here with a ?code= — so this is the one place a referred
 * signup is recorded (as a PENDING `referrals` row; the reward only fires
 * later, from the billing webhook, on the referred user's first purchase).
 *
 * The referral code arrives from either:
 *   - the REFERRAL_COOKIE middleware set when the visitor landed with
 *     ?ref=CODE (OAuth + same-browser email confirmations), or
 *   - signup user metadata stashed by AuthForm (the fallback for an email
 *     confirmation link opened in a DIFFERENT browser, where the cookie
 *     doesn't exist).
 *
 * Guards (lib/referral.ts canAttributeReferral): code owner ≠ this user
 * (self-referral), account created within 72h (an established account can't
 * be attributed by clicking a friend's link), and no already-'paid' purchase.
 * The referrals PK (one row per referred user, ever) makes the insert
 * first-link-wins idempotent — a 23505 conflict is a silent no-op.
 *
 * Strictly best-effort: any unexpected failure is logged and NEVER blocks
 * login (the cookie is kept in that one case so a later exchange can retry;
 * on every handled outcome — attributed or permanently ineligible — the
 * cookie is cleared).
 */
async function recordReferralAttribution(user: User, response: NextResponse): Promise<void> {
  try {
    const cookieCode = normalizeReferralCode(cookies().get(REFERRAL_COOKIE)?.value);
    const metadataCode = normalizeReferralCode(
      typeof user.user_metadata?.referral_code === 'string' ? user.user_metadata.referral_code : null
    );
    const code = cookieCode ?? metadataCode;
    if (!code) return;

    const clearCookie = () => {
      if (cookieCode) response.cookies.delete(REFERRAL_COOKIE);
    };

    // Service role: identity is already established by the successful code
    // exchange above, and these reads/writes (code -> owner lookup, pending
    // attribution insert) are deliberately not exposed via RLS policies.
    const admin = createServiceClient();

    const { data: codeRow, error: codeError } = await admin
      .from('referral_codes')
      .select('user_id')
      .eq('code', code)
      .maybeSingle<{ user_id: string }>();
    if (codeError) {
      console.error('referral attribution failed: code lookup error:', codeError);
      return; // keep cookie — transient, a later exchange can retry
    }
    if (!codeRow) {
      clearCookie(); // nonexistent code — permanently ineligible
      return;
    }

    const { data: paidRows, error: paidError } = await admin
      .from('credit_purchases')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'paid')
      .limit(1);
    if (paidError) {
      console.error('referral attribution failed: paid-purchase check error:', paidError);
      return; // keep cookie — transient
    }

    const decision = canAttributeReferral({
      codeOwnerId: codeRow.user_id,
      userId: user.id,
      userCreatedAt: user.created_at,
      hasPaidPurchase: (paidRows?.length ?? 0) > 0,
    });
    if (!decision.ok) {
      clearCookie(); // ineligible for good — don't keep re-checking
      return;
    }

    const { error: insertError } = await admin.from('referrals').insert({
      referred_user_id: user.id,
      referrer_user_id: codeRow.user_id,
      code,
    });
    if (insertError) {
      // 23505 = already attributed (first link won) — a handled outcome.
      if ((insertError as { code?: string }).code !== '23505') {
        console.error('referral attribution failed: insert error:', insertError);
        return; // keep cookie — transient
      }
    } else {
      await trackServerEvent({
        eventName: 'referral_attributed',
        userId: user.id,
        metadata: { via: cookieCode ? 'cookie' : 'metadata' },
      });
    }
    clearCookie();
  } catch (err) {
    // Never let referral bookkeeping break login.
    console.error('referral attribution failed:', err);
  }
}

/**
 * Affiliate/partner attribution (2026-08-05). Deliberately separate from
 * recordReferralAttribution above — no generated-code lookup table, no
 * attribution window, no reward. Reads the cm_aff cookie set by
 * middleware.ts's captureAffiliateCookie, and sets profiles.affiliate_code
 * exactly once (the `is null` guard makes this idempotent and set-once —
 * first link a user ever lands with wins, permanently, for manual revenue
 * settlement with the partner). Strictly best-effort: never blocks login.
 */
async function recordAffiliateAttribution(user: User, response: NextResponse): Promise<void> {
  try {
    const code = normalizeAffiliateCode(cookies().get(AFFILIATE_COOKIE)?.value);
    if (!code) return;

    // Service role: this write has no RLS insert/update policy by design
    // (profiles.affiliate_code is set server-side only).
    const admin = createServiceClient();
    const { error } = await admin
      .from('profiles')
      .update({ affiliate_code: code })
      .eq('id', user.id)
      .is('affiliate_code', null);
    if (error) {
      console.error('affiliate attribution failed: update error:', error);
      return; // keep cookie — transient, a later exchange can retry
    }

    response.cookies.delete(AFFILIATE_COOKIE);
  } catch (err) {
    // Never let affiliate bookkeeping break login.
    console.error('affiliate attribution failed:', err);
  }
}
