'use client';

import { sanitizeMetadata } from '@/lib/analytics/sanitize';

/**
 * Client-side event tracking. Fire-and-forget: never throws, never awaited
 * by the caller, never delays the UI it's called from. Posts to our own
 * server route (never directly to Supabase — see
 * supabase/2026-07-10-analytics-events.sql for why) which re-sanitizes
 * metadata server-side regardless of what's passed here.
 *
 * Only pass small, non-sensitive fields in `payload` — no resume/job text,
 * no email/phone, no raw AI output. See lib/analytics/sanitize.ts for the
 * full blocklist; this file doesn't re-implement it for the server hop (the
 * route does), but DOES apply it before the gtag() call below, since that
 * send goes directly to Google with no server hop to catch it.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const SESSION_KEY = 'careermaxxing:analytics-session-id';
const UTM_KEY = 'careermaxxing:analytics-utm';
const UTM_PARAM_NAMES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const;

function getSessionId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    // sessionStorage can throw in some private-browsing modes — degrade to
    // "no session id" rather than breaking the calling component.
    return null;
  }
}

/**
 * First-touch UTM capture, same lifetime as the session id above: the params
 * only exist in the URL of the page the visitor landed on (client-side
 * navigation strips the query string before most events ever fire), so the
 * first sighting is stashed in sessionStorage and reused for every event in
 * this browser session. Persisted server-side as dedicated columns on
 * analytics_events — NOT via `metadata`, whose sanitizer would drop
 * `utm_content` (blocked /content/i key pattern).
 */
function getUtmParams(): Record<string, string> | null {
  try {
    const stored = window.sessionStorage.getItem(UTM_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as unknown;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, string>)
        : null;
    }
    const search = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    for (const name of UTM_PARAM_NAMES) {
      const value = search.get(name)?.trim();
      if (value) utm[name] = value.slice(0, 100);
    }
    if (Object.keys(utm).length === 0) return null;
    window.sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));
    return utm;
  } catch {
    // Same private-browsing degradation as getSessionId().
    return null;
  }
}

export function trackEvent(eventName: string, payload?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    const body = JSON.stringify({
      event_name: eventName,
      session_id: getSessionId(),
      route: window.location.pathname,
      utm: getUtmParams(),
      metadata: payload ?? {},
    });
    // `keepalive` lets the request survive a navigation/unload that happens
    // right after a click (e.g. tracking a CTA that immediately routes away).
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      // Analytics must never surface an error to the user.
    });
  } catch {
    // Same — swallow anything (JSON.stringify throwing on a weird payload,
    // fetch not existing, etc.) rather than letting tracking break the app.
  }

  // Second destination: GA4, only when the script actually loaded (absent
  // when NEXT_PUBLIC_GA_MEASUREMENT_ID is unset — see GoogleAnalytics.tsx).
  // Same event name, sanitized the same way, entirely best-effort.
  //
  // 'page_view' is deliberately NOT mirrored here: gtag('config', ...) in
  // GoogleAnalytics.tsx already makes GA4 auto-collect page_view (initial
  // load AND client-side route changes, via Enhanced Measurement's history
  // listener) under that exact same event name. Forwarding our own
  // page_view too double-counted every pageview in GA4. Our own
  // /api/analytics/track destination above is unaffected — that's a
  // separate table (analytics_events) with its own "page_view" rows that
  // lib/adminAnalytics.ts's internal dashboard already relies on.
  if (eventName === 'page_view') return;
  try {
    window.gtag?.('event', eventName, sanitizeMetadata(payload));
  } catch {
    // Never let GA4 break the app either.
  }
}

/**
 * Resolves GA4's own client_id (the id in the `_ga` cookie GA4 uses to tie
 * events to a browser/session) via gtag's `get` command. Used ONLY to attach
 * real GA4 attribution to a purchase before it's persisted server-side — see
 * app/api/billing/checkout/route.ts and lib/analytics/server.ts's
 * sendServerEventToGA4. Resolves null (never throws) when gtag hasn't loaded
 * (no consent yet, or NEXT_PUBLIC_GA_MEASUREMENT_ID unset) or doesn't answer
 * within the timeout.
 */
export function getGaClientId(): Promise<string | null> {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  if (typeof window === 'undefined' || !window.gtag || !measurementId) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value: string | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = setTimeout(() => settle(null), 500);
    try {
      window.gtag!('get', measurementId, 'client_id', (clientId: unknown) => {
        clearTimeout(timer);
        settle(typeof clientId === 'string' && clientId ? clientId : null);
      });
    } catch {
      clearTimeout(timer);
      settle(null);
    }
  });
}
