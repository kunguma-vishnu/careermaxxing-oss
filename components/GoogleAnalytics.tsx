'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { CONSENT_CHANGED_EVENT, readConsentCookieClient } from '@/lib/consent';

/**
 * Loads gtag.js for GA4 — but ONLY after the visitor has accepted analytics
 * cookies via CookieConsentBanner. A client component (not server-rendered
 * off next/headers `cookies()`) for two reasons: (1) prior opt-in means we
 * can't know the decision until a client re-check anyway, since gtag.js
 * itself is what sets the tracking cookie, and (2) reading cookies() in a
 * server component composed into app/layout.tsx would mark every route in
 * the app dynamic — see lib/consent.ts's file header / memory
 * `static-rendering-fix`.
 *
 * Renders nothing when NEXT_PUBLIC_GA_MEASUREMENT_ID is unset — GA4 stays
 * fully optional, matching every other optional env var in this repo (see
 * .env.example). strategy="afterInteractive" per Next's own recommendation
 * for third-party analytics: loads after the page is interactive rather than
 * blocking initial render.
 *
 * `window.gtag` is read by lib/analytics/client.ts's trackEvent() as a second
 * destination for the SAME sanitized events already sent to our own
 * /api/analytics/track — see that file for why this isn't a parallel
 * tracking system. Before consent, `window.gtag` simply never exists, so
 * that call site's `window.gtag?.(...)` is already a safe no-op.
 */
export default function GoogleAnalytics() {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const [analyticsAllowed, setAnalyticsAllowed] = useState(false);

  useEffect(() => {
    const sync = () => setAnalyticsAllowed(readConsentCookieClient()?.analytics === true);
    sync();
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
  }, []);

  if (!measurementId || !analyticsAllowed) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${measurementId}');
        `}
      </Script>
    </>
  );
}
