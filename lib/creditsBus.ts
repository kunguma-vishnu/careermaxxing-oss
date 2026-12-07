'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  initialCreditState,
  reduceCredits,
  resolveSpendableBalance,
  type LiveCreditState,
} from '@/lib/credits/creditSource';

/**
 * Cross-component credit-balance sync.
 *
 * The navbar's balance is owned locally by whichever top-level *Client
 * component rendered it (ProfileClient, JobMatching, HistoryClient), while
 * credit spend/refund actually happens all over the tree — RewritePanel
 * (create/regenerate resume), PortfolioTab (regenerate content), the audit
 * run in ProfileClient itself, the scan/teach runs in JobMatching. Rather
 * than drilling a "credits changed" callback down through every layer,
 * any component that spends or refunds credits calls `notifyCreditsChanged()`,
 * and any component displaying a balance calls `useLiveCredits(initial)`.
 *
 * SOURCE OF TRUTH: the authoritative balance is always `credits.balance` read
 * from `/api/credits` (served `no-store`). The server-rendered `initial` prop
 * is only a first-paint seed — it can be STALE, because navigating back to an
 * already-visited page serves that page's props from the Next.js Router Cache
 * (and a hard browser Back can serve them from bfcache). To make every surface
 * converge on the database value regardless of caching, this hook:
 *   1. fetches /api/credits on mount (every navigation reconciles with the DB),
 *   2. re-fetches whenever `notifyCreditsChanged()` fires (spend/refund/purchase),
 *   3. re-fetches on tab focus / visibility / bfcache restore (multi-tab and
 *      browser-Back convergence),
 * and, crucially, once an authoritative value has been fetched it NEVER lets a
 * stale `initial` prop overwrite it (see reduceCredits in lib/credits/creditSource.ts).
 */

const EVENT = 'careermaxxing:credits-changed';

/** Call after any request that may have spent, refunded, or granted credits resolves. */
export function notifyCreditsChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

/**
 * Returns the live credit balance. Seeded from the server-rendered `initial`
 * value for first paint, then kept in sync with the authoritative
 * `/api/credits` balance on mount, on `notifyCreditsChanged()`, and on tab
 * focus / bfcache restore.
 */
export function useLiveCredits(initial: { balance: number }): { balance: number } {
  const [state, setState] = useState<LiveCreditState>(() => initialCreditState(initial.balance));

  const refresh = useCallback(async () => {
    try {
      // no-store: the balance must never be served from the browser HTTP cache
      // (the route also sends Cache-Control: no-store, belt-and-suspenders).
      const res = await fetch('/api/credits', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data?.credits) return;
      const balance = resolveSpendableBalance(data.credits);
      setState((s) => reduceCredits(s, { source: 'authoritative', balance }));
    } catch {
      // Network hiccup — keep showing the last known balance rather than blanking it.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (!cancelled) void refresh();
    };

    // 1) On mount / client-side navigation: reconcile with the DB immediately,
    //    so a stale Router-Cache `initial` prop is corrected within one round-trip.
    run();
    // 2) On any spend/refund/purchase broadcast in this tab.
    window.addEventListener(EVENT, run);
    // 3) On regained focus / visibility / bfcache restore — converges a
    //    background tab, and fixes browser Back restoring a frozen old value.
    window.addEventListener('focus', run);
    window.addEventListener('pageshow', run);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', run);
    }

    return () => {
      cancelled = true;
      window.removeEventListener(EVENT, run);
      window.removeEventListener('focus', run);
      window.removeEventListener('pageshow', run);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', run);
      }
    };
  }, [refresh]);

  // A fresh server prop (e.g. from router.refresh() on THIS page) is applied
  // only until the first authoritative fetch; afterwards reduceCredits ignores
  // it, so an old cached prop can never clobber a newer fetched balance.
  useEffect(() => {
    setState((s) => reduceCredits(s, { source: 'seed', balance: initial.balance }));
  }, [initial.balance]);

  return { balance: state.balance };
}
