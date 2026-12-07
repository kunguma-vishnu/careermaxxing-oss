/**
 * Cookie consent — client-side only (a cookie, not Supabase), because the
 * decision has to apply to anonymous visitors before they ever sign up, and
 * a per-user DB row would miss that traffic entirely. Deliberately separate
 * from the ToS/Privacy checkbox in AuthForm.tsx (legal signup consent, a
 * different concern) — do not merge the two.
 *
 * Read from both a client component (components/GoogleAnalytics.tsx,
 * components/CookieConsentBanner.tsx via document.cookie) — never from a
 * server component. Reading via next/headers `cookies()` would mark every
 * route that composes GoogleAnalytics (i.e. the whole app, via app/layout.tsx)
 * as dynamic — see memory `static-rendering-fix`/PR #11, the same class of
 * regression this repo already paid down once for app/not-found.tsx.
 */

export const CONSENT_COOKIE = 'cm_consent';
export const CONSENT_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year

/** Fired on <body> whenever the stored decision changes, so any mounted
 * component (GoogleAnalytics) can react without a page reload. */
export const CONSENT_CHANGED_EVENT = 'cm:consent-changed';
/** Fired by the footer's "Cookie preferences" control to re-show the banner. */
export const CONSENT_REOPEN_EVENT = 'cm:consent-reopen';

export interface ConsentValue {
  analytics: boolean;
}

export function parseConsentCookie(raw: string | undefined | null): ConsentValue | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.analytics === 'boolean') {
      return { analytics: parsed.analytics };
    }
  } catch {
    // malformed/legacy cookie value — treat as no decision yet
  }
  return null;
}

export function readConsentCookieClient(): ConsentValue | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)cm_consent=([^;]*)/);
  if (!match) return null;
  try {
    return parseConsentCookie(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

export function writeConsentCookieClient(value: ConsentValue): void {
  if (typeof document === 'undefined') return;
  const encoded = encodeURIComponent(JSON.stringify(value));
  document.cookie = `${CONSENT_COOKIE}=${encoded}; max-age=${CONSENT_COOKIE_MAX_AGE_SECONDS}; path=/; SameSite=Lax`;
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}
