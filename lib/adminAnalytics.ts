/**
 * Pure, dependency-free helpers for the private admin analytics dashboard
 * (app/admin/analytics). Kept separate from the page's data-fetching so the
 * query-parameter validation rules — the part most worth getting right and
 * easiest to get subtly wrong — can be unit tested with `node`/`tsx --test`,
 * no Supabase/DOM harness required. See tests/admin-analytics.test.ts.
 *
 * Every event name referenced here is one that already exists in the
 * codebase (see docs/ARCHITECTURE.md "Analytics foundation") — nothing here
 * invents a new event or changes what lib/analytics/* actually records.
 */

export type TimeRangeId = '24h' | '7d' | '30d';

export const TIME_RANGES: { id: TimeRangeId; label: string; hours: number }[] = [
  { id: '24h', label: 'Last 24 hours', hours: 24 },
  { id: '7d', label: 'Last 7 days', hours: 24 * 7 },
  { id: '30d', label: 'Last 30 days', hours: 24 * 30 },
];

export const DEFAULT_RANGE: TimeRangeId = '7d';

/** Validates a raw `?range=` query value; anything unrecognized falls back
 * to the default rather than erroring, so a bad/old bookmarked URL degrades
 * gracefully instead of 500ing or showing an empty dashboard. */
export function resolveRange(raw: string | string[] | undefined | null): TimeRangeId {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const found = TIME_RANGES.find((r) => r.id === value);
  return found ? found.id : DEFAULT_RANGE;
}

export function rangeHours(range: TimeRangeId): number {
  return TIME_RANGES.find((r) => r.id === range)!.hours;
}

/** ISO timestamp `hours` before `now` — the lower bound for a range query. */
export function sinceIso(hours: number, now: Date = new Date()): string {
  return new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString();
}

export function rangeSinceIso(range: TimeRangeId, now: Date = new Date()): string {
  return sinceIso(rangeHours(range), now);
}

/**
 * Every analytics_events `event_name` actually emitted anywhere in the
 * codebase today (client: lib/analytics/client.ts call sites; server:
 * lib/analytics/server.ts call sites in the API routes + lib/aiTelemetry.ts).
 * The admin dashboard's event-type filter is validated against this list —
 * do not add a name here that isn't a real `trackEvent`/`trackServerEvent`
 * call site, and keep this in sync if a new one is added.
 */
export const KNOWN_EVENT_NAMES = [
  'page_view',
  'pricing_cta_clicked',
  'resume_upload_started',
  'resume_upload_failed_client',
  'analyze_clicked',
  'job_scan_clicked',
  'rewrite_clicked',
  'insufficient_credits_shown',
  'error_modal_shown',
  'resume_upload_succeeded',
  'resume_upload_failed',
  'analyze_started',
  'analyze_succeeded',
  'analyze_failed',
  'job_scan_started',
  'job_scan_succeeded',
  'job_scan_failed',
  'rewrite_started',
  'rewrite_succeeded',
  'rewrite_failed',
  'credit_spend_succeeded',
  'credit_spend_failed',
  'credit_refund_succeeded',
  'credit_refund_failed',
  'ai_provider_failed',
  'ai_provider_retried',
  // Previously missing despite being live call sites in app/api/teach/route.ts,
  // app/api/scan/route.ts, components/JobMatching.tsx, lib/aiUsage.ts, and
  // lib/exportMonitoring.ts.
  'interview_prep_started',
  'interview_prep_succeeded',
  'interview_prep_failed',
  'interview_prep_duplicate_rejected',
  'job_scan_duplicate_rejected',
  'job_matching_workspace_cleared',
  'ai_usage_recorded',
  'export_failure',
  // Funnel gap-fill (GA4 integration, 2026-07-19) — see docs/ARCHITECTURE.md.
  'signup_complete',
  'roadmap_generated',
  'paywall_viewed',
  'checkout_started',
  'purchase_complete',
  // Workshop/Counselling demand-validation pages.
  'workshop_page_viewed',
  'workshop_interest_clicked',
  'counselling_page_viewed',
  'counselling_interest_clicked',
  // Free-to-paid funnel gap-fill (2026-07-21) — see docs/ARCHITECTURE.md.
  'feature_opened',
  'roadmap_started',
  'portfolio_started',
  'portfolio_succeeded',
  'upgrade_prompt_shown',
  // Site-content editor (/admin/content) — see docs/plans/SITE_CONTENT_SYSTEM_PLAN.md.
  'content_published',
  'content_publish_failed',
  // Referral program (2026-07-28) — attribution at signup (auth callback),
  // reward on the referred user's first purchase (billing webhook).
  'referral_attributed',
  'referral_rewarded',
  // Razorpay live-readiness alerting (2026-07-31) — durable tracking for
  // webhook failures and the manual-refund-required 'superseded' outcome,
  // see app/api/billing/webhook/route.ts.
  'billing_webhook_failed',
  'billing_purchase_superseded',
  // Public /hiring-now page (2026-08-18) — components/hiring/HiringNowClient.tsx.
  'hiring_public_page_viewed',
  'hiring_filter_changed',
  'hiring_job_opened',
  'hiring_signup_cta_clicked',
  // Paid /companies "Companies Hiring For You" (2026-08-19) —
  // components/companies/CompaniesClient.tsx. `upgrade_prompt_shown` (above)
  // is also fired there with surface: 'companies'.
  'companies_page_viewed',
  'company_opened',
  'job_opened_from_company',
  'job_match_started_from_company',
  'company_board_opened',
  'upgrade_cta_clicked',
] as const;

export type KnownEventName = (typeof KNOWN_EVENT_NAMES)[number];

/** Validates a raw `?event=` query value against the known-event allowlist.
 * `'all'` (or anything unrecognized) means "no filter". */
export function resolveEventFilter(raw: string | string[] | undefined | null): KnownEventName | 'all' {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || value === 'all') return 'all';
  return (KNOWN_EVENT_NAMES as readonly string[]).includes(value) ? (value as KnownEventName) : 'all';
}

/** Hard ceiling on the "recent activity" table — never fetch/render more
 * than this many rows, regardless of what a caller asks for. */
export const RECENT_ACTIVITY_LIMIT = 50;

export function clampRecentActivityLimit(requested?: number | null): number {
  if (typeof requested !== 'number' || !Number.isFinite(requested) || requested <= 0) {
    return RECENT_ACTIVITY_LIMIT;
  }
  return Math.min(Math.floor(requested), RECENT_ACTIVITY_LIMIT);
}

/** Privacy-safe display identifier: the first 8 chars of the UUID (or
 * "anonymous" for pre-signup/anonymous events) — never the full user id,
 * never an email. */
export function truncateUserId(userId: string | null | undefined): string {
  if (!userId) return 'anonymous';
  return userId.slice(0, 8);
}

/** The funnel steps the dashboard displays, in order. The first four map
 * directly to real analytics_events event_names; "payment activated" has no
 * dedicated event (billing routes are not instrumented — see
 * docs/ARCHITECTURE.md) and must be derived server-side from
 * `credit_purchases.status = 'paid'` instead, per the task's own
 * instruction not to invent an event. */
export const FUNNEL_EVENT_STEPS: { key: string; label: string; eventName: KnownEventName | null }[] = [
  { key: 'page_viewed', label: 'Page viewed', eventName: 'page_view' },
  { key: 'resume_uploaded', label: 'Resume uploaded', eventName: 'resume_upload_succeeded' },
  { key: 'resume_analyzed', label: 'Resume analyzed', eventName: 'analyze_succeeded' },
  { key: 'pricing_cta_clicked', label: 'Pricing CTA clicked', eventName: 'pricing_cta_clicked' },
  { key: 'payment_activated', label: 'Payment activated', eventName: null },
];
