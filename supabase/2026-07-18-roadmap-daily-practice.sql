-- Roadmap schema v4 "daily practice" upgrade.
-- Run this in the Supabase SQL editor — it does not apply itself.
-- Wrapped in BEGIN/COMMIT so the whole migration rolls back atomically if
-- any statement fails partway through.
-- 1. Strategy storage on the existing roadmaps table.
-- 2. New roadmap_evidence table for structured per-day, per-track Interview
--    Sprint practice evidence, kept separate from roadmaps.content
--    (generated plan) and roadmaps.progress (legacy toggles, still used by
--    schema v3-and-earlier rows). RLS policies are dropped-then-recreated
--    so this file is safe to rerun.
-- 3. set_roadmap_progress_flag(): an atomic single-statement Postgres
--    function for toggling one Build a Project completion unit (a
--    sub-task, the expected-artefact confirmation, or the
--    definition-of-done confirmation) inside roadmaps.progress — no new
--    table/column, reuses the existing jsonb column. Exists so the API
--    route never does an app-level read-modify-write of the whole
--    `progress` value (which could lose a concurrent quick second toggle);
--    the JSONB merge happens server-side in ONE UPDATE statement instead.
--
-- Pre-flight confirmations (verified against the current schema/app code,
-- not something this migration needs to change):
--   - public.roadmaps.user_id is `primary key` (see
--     supabase/2026-07-09-roadmap-and-rewrites.sql / supabase/schema.sql)
--     — inherently unique and not null, which is what lets
--     set_roadmap_progress_flag()'s `where user_id = auth.uid()` update
--     at most one row.
--   - app/api/roadmap/project-progress/route.ts calls this RPC through
--     `createClient()` (the anon-key + user-cookies session client from
--     lib/supabase/server.ts), never `createServiceClient()` — so the
--     function runs under the caller's own authenticated role/RLS context,
--     not an elevated service-role connection.

begin;

alter table public.roadmaps
  add column if not exists strategy jsonb;

comment on column public.roadmaps.strategy is
  'Strategy output (schema v1) that drove Interview Sprint generation for roadmap_schema_version 4+. Null for legacy rows (schema version 3 and earlier).';

create table if not exists public.roadmap_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day integer not null check (day between 1 and 30),
  track_id text not null,
  fields jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day, track_id)
);

comment on table public.roadmap_evidence is
  'Per-day, per-track practice evidence for the Interview Sprint daily-practice system. Kept separate from roadmaps.content (generated plan) and roadmaps.progress (legacy toggles, still used by schema v3 and the unchanged Project Sprint) so saving evidence never touches generated content.';

alter table public.roadmap_evidence enable row level security;

-- Dropped-then-recreated so this file is safe to rerun without erroring on
-- "policy already exists".
drop policy if exists "own roadmap evidence select" on public.roadmap_evidence;
create policy "own roadmap evidence select" on public.roadmap_evidence
  for select using (auth.uid() = user_id);

drop policy if exists "own roadmap evidence insert" on public.roadmap_evidence;
create policy "own roadmap evidence insert" on public.roadmap_evidence
  for insert with check (auth.uid() = user_id);

drop policy if exists "own roadmap evidence update" on public.roadmap_evidence;
create policy "own roadmap evidence update" on public.roadmap_evidence
  for update using (auth.uid() = user_id);

drop policy if exists "own roadmap evidence delete" on public.roadmap_evidence;
create policy "own roadmap evidence delete" on public.roadmap_evidence
  for delete using (auth.uid() = user_id);

create index if not exists roadmap_evidence_user_day_idx
  on public.roadmap_evidence (user_id, day);

-- 3. Atomic Build a Project progress toggle (sub-task / artefact / DoD).
-- Concurrency-safe by construction: the UPDATE below is a single SQL
-- statement, so Postgres takes a row lock for its duration — two rapid
-- PATCH requests toggling different units on the same roadmap row are
-- serialized by the database (the second sees the first's committed
-- result), never lost to an app-level read-modify-write race. Runs as
-- SECURITY INVOKER (the default — stated explicitly) so the caller's own
-- RLS context applies; `auth.uid()` (not a client-supplied user id) scopes
-- the write, so a caller can never target another user's row even if the
-- "own roadmaps update" RLS policy were ever misconfigured. `search_path`
-- is locked to empty so every object must be schema-qualified (already
-- true here) — this closes the standard search-path-hijack hole where a
-- caller-controlled schema earlier in a mutable search_path could shadow
-- an unqualified reference; built-ins (jsonb_set, coalesce, etc.) still
-- resolve via the always-implicit pg_catalog.
create or replace function public.set_roadmap_progress_flag(
  p_top_key text,
  p_sub_key text,
  p_value boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_progress jsonb;
begin
  if p_top_key is null or p_sub_key is null or p_value is null then
    raise exception 'set_roadmap_progress_flag: arguments must not be null';
  end if;

  if p_top_key not in ('project_subtasks', 'project_artefacts', 'project_dod') then
    raise exception 'set_roadmap_progress_flag: invalid top_key %', p_top_key;
  end if;

  if btrim(p_sub_key) = '' then
    raise exception 'set_roadmap_progress_flag: sub_key must not be blank';
  end if;

  -- project_subtasks keys are "<day>:<subtaskId>" (day 1-30, non-blank/
  -- non-whitespace subtask id); project_artefacts/project_dod keys are
  -- just "<day>" (1-30). Reject anything else as malformed rather than
  -- silently writing an unexpected shape into progress.
  if p_top_key = 'project_subtasks' then
    if p_sub_key !~ '^([1-9]|[12][0-9]|30):\S+$' then
      raise exception 'set_roadmap_progress_flag: malformed subtask key %', p_sub_key;
    end if;
  else
    if p_sub_key !~ '^([1-9]|[12][0-9]|30)$' then
      raise exception 'set_roadmap_progress_flag: malformed day key %', p_sub_key;
    end if;
  end if;

  update public.roadmaps
  set progress = jsonb_set(
    coalesce(progress, '{}'::jsonb) || jsonb_build_object(p_top_key, coalesce(progress -> p_top_key, '{}'::jsonb)),
    array[p_top_key, p_sub_key],
    to_jsonb(p_value),
    true
  )
  where user_id = auth.uid()
  returning progress into v_progress;

  return v_progress;
end;
$$;

comment on function public.set_roadmap_progress_flag(text, text, boolean) is
  'Atomically sets progress[p_top_key][p_sub_key] = p_value for the calling user''s own roadmap row in one UPDATE statement. p_top_key is restricted to the three Build a Project (schema v4) progress keys; p_sub_key format is "<day>:<subtaskId>" for project_subtasks or "<day>" for project_artefacts/project_dod. Rejects null arguments, unknown top keys, and malformed sub keys. Returns the full updated progress column, or NULL if the caller has no roadmap row.';

-- Functions default to PUBLIC-executable in Postgres — explicitly revoke
-- that (and any anon grant) before granting only to authenticated users,
-- so an unauthenticated request can never even attempt this write (it
-- would fail on `where user_id = auth.uid()` returning no rows anyway, but
-- this removes the execute privilege entirely as a first line of defense).
revoke all on function public.set_roadmap_progress_flag(text, text, boolean) from public;
revoke all on function public.set_roadmap_progress_flag(text, text, boolean) from anon;
grant execute on function public.set_roadmap_progress_flag(text, text, boolean) to authenticated;

commit;
