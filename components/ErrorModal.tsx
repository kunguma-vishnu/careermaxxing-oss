'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertIcon } from '@/components/icons';
import { trackEvent } from '@/lib/analytics/client';

/**
 * Reusable modal for surfacing critical-action failures immediately (no
 * scrolling to find a top-of-page banner). Four kinds cover the recurring
 * failure shapes across the app:
 *
 *  - 'server'  — AI/provider/server failure. Fixed friendly copy per product
 *                spec: "It's not you — our service is temporarily failing."
 *  - 'parse'   — resume upload/extraction failure. Fixed copy per product
 *                spec: "We couldn't read this resume properly…"
 *  - 'credits' — insufficient credits. Always includes a CTA to /pricing.
 *  - 'generic' — anything else; `detail` becomes the body copy verbatim.
 *
 * `detail`, when provided, renders as a smaller secondary line under the
 * fixed headline copy — e.g. the specific API error message (icon-heavy PDF,
 * timed out, etc.) — so the required friendly copy stays intact while more
 * specific guidance isn't thrown away.
 */
export type ErrorModalKind = 'server' | 'parse' | 'credits' | 'generic';

const COPY: Record<Exclude<ErrorModalKind, 'generic'>, { title: string; message: string }> = {
  server: {
    title: 'Something went wrong',
    message: "It's not you. Our service is having trouble right now. Please try again in a few minutes.",
  },
  parse: {
    title: "We couldn't read your resume",
    message: 'We couldn’t read this resume properly. Try exporting it as a simpler PDF or DOCX.',
  },
  credits: {
    title: "You're out of credits",
    message: 'Top up or upgrade your plan to keep going.',
  },
};

export default function ErrorModal({
  open,
  kind,
  detail,
  onClose,
}: {
  open: boolean;
  kind: ErrorModalKind;
  /** Extra specific detail (e.g. the API's own error text). Optional. */
  detail?: string | null;
  onClose: () => void;
}) {
  // Single instrumentation point for every error modal in the app (audit,
  // scan, teach, rewrite, upload all share this component) — covers
  // error_modal_shown everywhere, and insufficient_credits_shown for the one
  // kind that specifically means "out of credits".
  useEffect(() => {
    if (!open) return;
    trackEvent('error_modal_shown', { kind });
    if (kind === 'credits') trackEvent('insufficient_credits_shown');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kind]);

  if (!open) return null;

  const title = kind === 'generic' ? 'Something went wrong' : COPY[kind].title;
  const message = kind === 'generic' ? detail ?? 'Please try again.' : COPY[kind].message;
  const showDetail = kind !== 'generic' && detail && detail.trim() !== message.trim();

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="error-modal-title"
        className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-10 w-10 flex-none place-items-center rounded-full bg-danger/10 text-danger">
            <AlertIcon className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h3 id="error-modal-title" className="text-base font-semibold text-ink">
              {title}
            </h3>
            <p className="mt-1.5 text-sm text-slate">{message}</p>
            {showDetail && <p className="mt-2 text-xs text-mist">{detail}</p>}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          {kind === 'credits' ? (
            <>
              <button onClick={onClose} className="text-sm text-slate hover:text-ink">
                Not now
              </button>
              <Link
                href="/pricing"
                onClick={onClose}
                className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
              >
                View pricing
              </Link>
            </>
          ) : (
            <button
              onClick={onClose}
              className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
            >
              Got it
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
