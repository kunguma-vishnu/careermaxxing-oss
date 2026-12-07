-- Migration 2026-07-10: analytics foundation (Phase 1).
-- Run once in the Supabase SQL editor (after all prior migrations).
--
-- Why: no product/funnel visibility exists today — we can't see where users
-- drop off between upload -> analyze -> job scan -> create resume, or how
-- often AI calls fail/retry. This table is a privacy-safe event log, written
-- exclusively from the server (see app/api/analytics/track/route.ts and
-- lib/analytics/server.ts) — never directly from the browser.
--
-- Privacy: this table must NEVER contain resume text, job description text,
-- email/phone, API keys, prompts, raw AI responses, or uploaded file
-- contents. `metadata` is sanitized/allowlisted before insert
-- (lib/analytics/sanitize.ts) — treat any new event's metadata the same way.
--
-- No admin dashboard reads this yet (deliberately out of scope for Phase 1).

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  session_id text,
  event_name text not null,
  route text,
  component text,
  action text,
  status text,
  metadata jsonb not null default '{}'::jsonb,
  user_agent text,
  created_at timestamptz not null default now()
);

-- RLS: enabled with ZERO policies, which denies all access (select/insert/
-- update/delete) via the anon key or a user-scoped session client. This is
-- intentional, not an oversight:
--   - No user should ever be able to read another user's — or even their
--     own — raw event stream through the app's normal Supabase client.
--   - All writes go through app/api/analytics/track/route.ts, which uses
--     the service-role client (bypasses RLS) server-side, after sanitizing
--     metadata. The browser never talks to Supabase directly for analytics.
--   - Any future admin dashboard must read this table via the service-role
--     client too (see lib/supabase/server.ts createServiceClient()) — do
--     not add a permissive select policy just to make that easier.
alter table public.analytics_events enable row level security;

create index if not exists analytics_events_created_at_idx
  on public.analytics_events (created_at desc);
create index if not exists analytics_events_event_name_idx
  on public.analytics_events (event_name);
create index if not exists analytics_events_user_id_idx
  on public.analytics_events (user_id);
create index if not exists analytics_events_route_idx
  on public.analytics_events (route);
create index if not exists analytics_events_event_name_created_at_idx
  on public.analytics_events (event_name, created_at desc);
