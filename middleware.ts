import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  normalizeReferralCode,
  REFERRAL_COOKIE,
  REFERRAL_COOKIE_MAX_AGE_SECONDS,
} from '@/lib/referral';
import {
  normalizeAffiliateCode,
  AFFILIATE_COOKIE,
  AFFILIATE_COOKIE_MAX_AGE_SECONDS,
} from '@/lib/affiliate';

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Referral capture: a visit with ?ref=CODE (share links point at
 * `/?ref=CODE`) stashes the code in a 30-day cookie so it survives the whole
 * signup flow; app/auth/callback/route.ts reads it after a successful
 * exchange and records the attribution. First-touch wins: an existing cookie
 * is not overwritten, matching referrals' one-attribution-per-user PK.
 * Not httpOnly on purpose — AuthForm also reads it client-side to stash the
 * code in signup user metadata (cross-browser email-confirmation fallback).
 */
function captureReferralCookie(request: NextRequest, response: NextResponse): void {
  const code = normalizeReferralCode(request.nextUrl.searchParams.get('ref'));
  if (!code) return;
  if (request.cookies.get(REFERRAL_COOKIE)?.value) return;
  response.cookies.set(REFERRAL_COOKIE, code, {
    maxAge: REFERRAL_COOKIE_MAX_AGE_SECONDS,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
}

/**
 * Affiliate/partner capture: a visit with ?aff=CODE stashes the code in a
 * 90-day cookie so it survives the whole signup flow; app/auth/callback/
 * route.ts reads it after a successful exchange and sets
 * profiles.affiliate_code once (never overwritten). Deliberately parallel to
 * captureReferralCookie, not built on top of it — see lib/affiliate.ts.
 */
function captureAffiliateCookie(request: NextRequest, response: NextResponse): void {
  const code = normalizeAffiliateCode(request.nextUrl.searchParams.get('aff'));
  if (!code) return;
  if (request.cookies.get(AFFILIATE_COOKIE)?.value) return;
  response.cookies.set(AFFILIATE_COOKIE, code, {
    maxAge: AFFILIATE_COOKIE_MAX_AGE_SECONDS,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // /job-matching is deliberately absent: signed-out visitors (and crawlers)
  // get a public marketing page there instead of a /login bounce — see
  // app/job-matching/page.tsx. It stays in the matcher below only for session
  // refresh + referral/affiliate cookie capture.
  const isProtected =
    path.startsWith('/profile') ||
    path.startsWith('/myroadmap') ||
    path.startsWith('/history') ||
    path.startsWith('/referrals') ||
    path.startsWith('/workshop') ||
    path.startsWith('/counselling') ||
    // /admin is signed-in-required at minimum; the finer-grained
    // ADMIN_USER_IDS allowlist check happens server-side in
    // app/admin/analytics/page.tsx itself (lib/admin.ts) — this matcher
    // entry only gets the session refreshed and bounces signed-out visitors
    // to /login, same as every other protected route. It is NOT the
    // authorization boundary; the page-level check is.
    path.startsWith('/admin');
  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    const redirect = NextResponse.redirect(url);
    captureReferralCookie(request, redirect);
    captureAffiliateCookie(request, redirect);
    return redirect;
  }
  // "/" included: the landing page is statically prerendered (no server-side
  // session read of its own), so the signed-in → /profile redirect it used to
  // do in app/page.tsx lives here instead, same as /login and /signup.
  if (user && (path === '/' || path === '/login' || path === '/signup')) {
    const url = request.nextUrl.clone();
    url.pathname = '/profile';
    const redirect = NextResponse.redirect(url);
    captureReferralCookie(request, redirect);
    captureAffiliateCookie(request, redirect);
    return redirect;
  }

  captureReferralCookie(request, response);
  captureAffiliateCookie(request, response);
  return response;
}

export const config = {
  matcher: [
    '/profile/:path*',
    '/job-matching/:path*',
    '/myroadmap/:path*',
    '/history/:path*',
    '/referrals/:path*',
    '/workshop/:path*',
    '/counselling/:path*',
    '/admin/:path*',
    '/login',
    '/signup',
    '/',
  ],
};
