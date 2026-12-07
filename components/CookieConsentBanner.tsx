'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CONSENT_REOPEN_EVENT,
  readConsentCookieClient,
  writeConsentCookieClient,
} from '@/lib/consent';

/**
 * Bottom-of-viewport cookie consent prompt. Prior opt-in: GA4 (see
 * components/GoogleAnalytics.tsx) stays off until "Accept" is clicked here —
 * this banner is the only thing that can turn it on. Shows on first visit
 * (no decision cookie yet) and again whenever Footer's "Cookie preferences"
 * control dispatches CONSENT_REOPEN_EVENT, on every route including public
 * /p/[slug] portfolio pages (rendered site-wide in app/layout.tsx, same as
 * GoogleAnalytics/Analytics — unlike Footer, which hides there).
 *
 * Reject is not just a lesser button next to Accept — it's a real choice
 * that stores `{ analytics: false }`, same shape/path as Accept.
 */
export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(readConsentCookieClient() === null);
    const reopen = () => setVisible(true);
    window.addEventListener(CONSENT_REOPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_REOPEN_EVENT, reopen);
  }, []);

  if (!visible) return null;

  function decide(analytics: boolean) {
    writeConsentCookieClient({ analytics });
    setVisible(false);
  }

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-hairline bg-surface px-4 py-4 shadow-xl sm:px-6"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate">
          We use optional analytics cookies (Google Analytics) to understand product usage.
          Cookies necessary for sign-in and core functionality are always on regardless of your
          choice.{' '}
          <Link href="/privacy#cookies" className="text-primary hover:underline">
            Learn more
          </Link>
          .
        </p>
        <div className="flex flex-none items-center justify-end gap-4">
          <button
            type="button"
            onClick={() => decide(false)}
            className="text-sm text-slate hover:text-ink"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => decide(true)}
            className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
