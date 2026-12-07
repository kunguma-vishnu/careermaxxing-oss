'use client';

import { useEffect, useState } from 'react';
import { trackEvent } from '@/lib/analytics/client';
import { comingSoon } from '@/content';

/**
 * Shared body for demand-validation "coming soon" pages (Workshop,
 * Counselling). No email capture — the visitor is already authenticated, so
 * interest is tracked via analytics events tied to their user_id instead:
 * a page-view event on mount (can be accidental) and a separate click event
 * on the button (a real signal), per product decision.
 */
export default function ComingSoonFeature({
  eyebrow,
  title,
  description,
  viewEvent,
  clickEvent,
}: {
  eyebrow: string;
  title: string;
  description: string;
  viewEvent: string;
  clickEvent: string;
}) {
  const [interested, setInterested] = useState(false);

  useEffect(() => {
    trackEvent(viewEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleInterest() {
    if (interested) return;
    trackEvent(clickEvent);
    setInterested(true);
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-6 text-center">
      <span className="readout text-primary">{eyebrow}</span>
      <h1 className="mt-3 text-3xl font-semibold text-navy">{title}</h1>
      <p className="mt-4 text-base leading-relaxed text-slate">{description}</p>
      <button
        onClick={handleInterest}
        disabled={interested}
        className="mt-8 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-colors hover:brightness-110 disabled:opacity-60"
      >
        {interested ? comingSoon.interestedButton : comingSoon.interestButton}
      </button>
    </main>
  );
}
