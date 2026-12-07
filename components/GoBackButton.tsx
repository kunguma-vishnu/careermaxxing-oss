'use client';

import { notFound } from '@/content';

/**
 * Tiny client island for app/not-found.tsx — history.back() is client-only,
 * kept as its own file so the 404 page itself can stay a static server
 * component (see the not-found.tsx header comment for why that matters).
 */
export default function GoBackButton() {
  return (
    <button
      type="button"
      onClick={() => window.history.back()}
      className="rounded-lg border border-hairline px-5 py-2.5 text-sm font-medium text-slate hover:border-primary hover:text-primary"
    >
      {notFound.goBack}
    </button>
  );
}
