-- Migration 2026-07-11 (2nd): read-only aggregate helpers for the private
-- admin analytics dashboard (app/admin/analytics).
--
-- Why: analytics_events has RLS enabled with ZERO policies (see
-- supabase/2026-07-10-analytics-events.sql) — nothing changes about that
-- here. These functions exist so the dashboard can compute distinct-user
-- counts and grouped event counts IN Postgres instead of pulling raw event
-- rows into Node/the browser (see docs/ARCHITECTURE.md "Admin analytics
-- dashboard" and the task's performance requirements). They are additive and
-- read-only: nothing about analytics ingestion, the write path, or the
-- table's RLS/policies changes.
--
-- Security: these functions are `security definer` so they can read
-- analytics_events despite its zero-policy RLS, but that is safe ONLY
-- because the sole caller is app/admin/analytics/page.tsx via
-- createServiceClient() (service role — already bypasses RLS on every
-- table), AFTER that route has independently verified the caller's user id
-- against the ADMIN_USER_IDS allowlist (lib/admin.ts). These functions
-- perform no authorization of their own — do not grant execute to
-- `anon`/`authenticated`, and do not call them from any route that hasn't
-- already gated on isAdminUser().
--
-- Run once in the Supabase SQL editor, after all prior migrations.

create or replace function public.admin_distinct_active_users(p_since timestamptz)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(distinct user_id)
  from public.analytics_events
  where created_at >= p_since
    and user_id is not null;
$$;

-- Grouped event counts for a time window — feeds most of the dashboard's
-- summary cards and the "feature usage" breakdown in a single query instead
-- of one query per event name (avoids N+1).
create or replace function public.admin_event_counts(p_since timestamptz)
returns table (event_name text, cnt bigint)
language sql
stable
security definer
set search_path = public
as $$
  select event_name, count(*) as cnt
  from public.analytics_events
  where created_at >= p_since
  group by event_name
  order by cnt desc;
$$;

-- Distinct-user counts per funnel step (event name), for the conversion
-- funnel. p_event_names is a small, fixed, server-supplied array (see
-- lib/adminAnalytics.ts FUNNEL_EVENT_STEPS) — never user-supplied text.
create or replace function public.admin_event_funnel(p_since timestamptz, p_event_names text[])
returns table (event_name text, distinct_users bigint)
language sql
stable
security definer
set search_path = public
as $$
  select e.event_name, count(distinct ae.user_id)
  from unnest(p_event_names) as e(event_name)
  left join public.analytics_events ae
    on ae.event_name = e.event_name
   and ae.created_at >= p_since
   and ae.user_id is not null
  group by e.event_name;
$$;

-- Revoke from PUBLIC *and* explicitly from anon/authenticated: Supabase
-- projects commonly have `alter default privileges ... grant execute on
-- functions to anon, authenticated` configured at the project level, which
-- grants those roles EXECUTE directly (not via the PUBLIC pseudo-role) the
-- moment the function is created — `revoke all ... from public` alone does
-- NOT undo that direct grant. Match the explicit revoke+grant pattern
-- already used for every other security-definer function in this project
-- (spend_credits/refund_credits, grant_razorpay_pass/grant_razorpay_topup —
-- see supabase/2026-07-09-unified-credits-profile-portfolio.sql and
-- supabase/2026-07-10-razorpay-phase3-atomic-grants.sql) instead of relying
-- on an implicit/assumed default.
revoke all on function public.admin_distinct_active_users(timestamptz) from public, anon, authenticated;
revoke all on function public.admin_event_counts(timestamptz) from public, anon, authenticated;
revoke all on function public.admin_event_funnel(timestamptz, text[]) from public, anon, authenticated;

-- Only the service-role client calls these (after admin authorization has
-- already happened in application code) — grant execute explicitly rather
-- than relying on service_role's implicit privileges.
grant execute on function public.admin_distinct_active_users(timestamptz) to service_role;
grant execute on function public.admin_event_counts(timestamptz) to service_role;
grant execute on function public.admin_event_funnel(timestamptz, text[]) to service_role;
