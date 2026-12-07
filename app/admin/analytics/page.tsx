import { redirect, notFound } from 'next/navigation';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/admin';
import {
  resolveRange,
  resolveEventFilter,
  rangeSinceIso,
  sinceIso,
  RECENT_ACTIVITY_LIMIT,
  FUNNEL_EVENT_STEPS,
  KNOWN_EVENT_NAMES,
} from '@/lib/adminAnalytics';
import AdminAnalyticsView, { type RecentActivityRow } from '@/components/AdminAnalyticsView';

export const dynamic = 'force-dynamic';

const SUMMARY_EVENT_KEYS = [
  'resume_upload_succeeded',
  'analyze_succeeded',
  'job_scan_succeeded',
  'rewrite_succeeded',
  'pricing_cta_clicked',
  'ai_provider_failed',
  'ai_provider_retried',
] as const;

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: { range?: string; event?: string };
}) {
  // ---------- authorization (must happen BEFORE any service-role query) ----------
  const supabase = createClient(); // RLS-respecting, user-scoped
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  if (!isAdminUser(user.id)) notFound(); // generic 404 — no analytics data, no "you're not an admin" tell

  // ---------- validated query params ----------
  const range = resolveRange(searchParams.range);
  const eventFilter = resolveEventFilter(searchParams.event);
  const sinceRange = rangeSinceIso(range);
  const since24h = sinceIso(24);
  const since7d = sinceIso(24 * 7);

  // Only reached after admin authorization above — service role bypasses
  // RLS by design (same pattern as every other service-role-only table in
  // this project; see lib/supabase/server.ts).
  const admin = createServiceClient();

  const recentActivityQuery = admin
    .from('analytics_events')
    .select('created_at, event_name, user_id, route, component, action, status, metadata')
    .gte('created_at', sinceRange)
    .order('created_at', { ascending: false })
    .limit(RECENT_ACTIVITY_LIMIT);
  if (eventFilter !== 'all') recentActivityQuery.eq('event_name', eventFilter);

  const [
    totalUsersRes,
    active24hRes,
    active7dRes,
    eventCountsRes,
    funnelRes,
    paidPurchasesRes,
    paidUsersRes,
    recentActivityRes,
    supersededPurchasesRes,
  ] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }),
    admin.rpc('admin_distinct_active_users', { p_since: since24h }),
    admin.rpc('admin_distinct_active_users', { p_since: since7d }),
    admin.rpc('admin_event_counts', { p_since: sinceRange }),
    admin.rpc('admin_event_funnel', {
      p_since: sinceRange,
      p_event_names: FUNNEL_EVENT_STEPS.map((s) => s.eventName).filter((n): n is NonNullable<typeof n> => !!n),
    }),
    admin.from('credit_purchases').select('id', { count: 'exact', head: true }).eq('status', 'paid').gte('created_at', sinceRange),
    // credit_purchases is small/bounded (one row per checkout attempt, not a
    // firehose event log) — a capped raw fetch + de-dupe in Node for the
    // "distinct paying users" funnel step is fine here, unlike
    // analytics_events which is why that table gets dedicated SQL functions.
    admin.from('credit_purchases').select('user_id').eq('status', 'paid').gte('created_at', sinceRange).limit(5000),
    recentActivityQuery,
    // Deliberately NOT time-windowed: a superseded purchase (money captured,
    // never applied — manual refund required, see webhook route's
    // handlePaymentCaptured) stays actionable until someone resolves it,
    // regardless of the selected range or the analytics_events retention
    // window. This is the durable counterpart to the billing_purchase_superseded
    // event above.
    admin.from('credit_purchases').select('id', { count: 'exact', head: true }).eq('status', 'superseded'),
  ]);

  const eventCounts = new Map<string, number>();
  for (const row of eventCountsRes.data ?? []) eventCounts.set(row.event_name, Number(row.cnt));

  const totalEvents = Array.from(eventCounts.values()).reduce((a, b) => a + b, 0);

  const funnelDistinct = new Map<string, number>();
  for (const row of funnelRes.data ?? []) funnelDistinct.set(row.event_name, Number(row.distinct_users));
  const paidDistinctUsers = new Set((paidUsersRes.data ?? []).map((r) => r.user_id).filter(Boolean)).size;

  const funnel = FUNNEL_EVENT_STEPS.map((step) => ({
    key: step.key,
    label: step.label,
    value: step.eventName ? funnelDistinct.get(step.eventName) ?? 0 : paidDistinctUsers,
  }));

  const summary = {
    totalUsers: totalUsersRes.count ?? 0,
    active24h: typeof active24hRes.data === 'number' ? active24hRes.data : 0,
    active7d: typeof active7dRes.data === 'number' ? active7dRes.data : 0,
    totalEvents,
    resumeUploads: eventCounts.get('resume_upload_succeeded') ?? 0,
    analyses: eventCounts.get('analyze_succeeded') ?? 0,
    jobScans: eventCounts.get('job_scan_succeeded') ?? 0,
    rewrites: eventCounts.get('rewrite_succeeded') ?? 0,
    pricingCtaClicks: eventCounts.get('pricing_cta_clicked') ?? 0,
    paidPurchases: paidPurchasesRes.count ?? 0,
    aiFailures: eventCounts.get('ai_provider_failed') ?? 0,
    aiRetries: eventCounts.get('ai_provider_retried') ?? 0,
    supersededPurchases: supersededPurchasesRes.count ?? 0,
  };

  // Feature usage: every event that fired in range, grouped — excludes the
  // handful already broken out as dedicated summary cards above so the
  // breakdown isn't just a duplicate of the cards.
  const featureUsage = Array.from(eventCounts.entries())
    .filter(([name]) => !(SUMMARY_EVENT_KEYS as readonly string[]).includes(name))
    .sort((a, b) => b[1] - a[1])
    .map(([eventName, count]) => ({ eventName, count }));

  const recentActivity: RecentActivityRow[] = (recentActivityRes.data ?? []).map((row) => ({
    createdAt: row.created_at,
    eventName: row.event_name,
    userId: row.user_id,
    route: row.route,
    component: row.component,
    action: row.action,
    status: row.status,
    metadata: (row.metadata ?? {}) as Record<string, string | number | boolean>,
  }));

  const queryErrors = [
    totalUsersRes.error,
    active24hRes.error,
    active7dRes.error,
    eventCountsRes.error,
    funnelRes.error,
    paidPurchasesRes.error,
    paidUsersRes.error,
    recentActivityRes.error,
    supersededPurchasesRes.error,
  ].filter(Boolean);
  if (queryErrors.length) {
    // Never leak raw Supabase error text to the page — log server-side only
    // (same convention as every API route; see lib/debug.ts).
    console.error('admin analytics query failed:', queryErrors);
  }

  return (
    <AdminAnalyticsView
      range={range}
      eventFilter={eventFilter}
      knownEventNames={KNOWN_EVENT_NAMES}
      summary={summary}
      funnel={funnel}
      featureUsage={featureUsage}
      recentActivity={recentActivity}
      hasQueryError={queryErrors.length > 0}
    />
  );
}
