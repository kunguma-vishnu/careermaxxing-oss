-- Migration 2026-08-25: UTM attribution columns on analytics_events.
-- Run once in the Supabase SQL editor (after all prior migrations).
--
-- Why: campaign attribution was invisible — the client tracker only ever
-- sent window.location.pathname (query string stripped), so utm_* params
-- never reached the server and zero of the 20k+ existing rows carry any
-- UTM trace. Dedicated columns instead of metadata jsonb keys for two
-- reasons: (1) directly queryable/groupable for funnel-by-source queries,
-- and (2) lib/analytics/sanitize.ts's blocklist drops any metadata key
-- matching /content/i, which would silently eat `utm_content`.
--
-- Values are captured first-touch per browser session client-side
-- (lib/analytics/client.ts), validated/truncated server-side
-- (app/api/analytics/track/route.ts), and written by
-- lib/analytics/server.ts's trackServerEvent. Nullable: server-originated
-- events (webhooks, roadmap generation) have no browser and stay null.

alter table public.analytics_events add column if not exists utm_source text;
alter table public.analytics_events add column if not exists utm_medium text;
alter table public.analytics_events add column if not exists utm_campaign text;
alter table public.analytics_events add column if not exists utm_content text;

-- Partial index: the overwhelming majority of rows have no UTM; only
-- attributed rows are worth indexing for "sessions by source" queries.
create index if not exists analytics_events_utm_source_created_at_idx
  on public.analytics_events (utm_source, created_at desc)
  where utm_source is not null;
