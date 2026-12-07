-- Migration 2026-07-19: AI reliability protection batch.
-- Run once in the Supabase SQL editor AFTER all prior migrations.
--
-- Three independent pieces, bundled in one file since they ship together:
--
-- 1) rate_limit_hits — per-user/per-operation request counter backing
--    lib/rateLimit.ts. A route inserts one row per accepted request BEFORE
--    doing any work; the check is a plain count of rows in the trailing
--    window. RLS enabled, zero policies (service-role-only writes/reads),
--    same pattern as analytics_events (2026-07-10) — this is infra
--    telemetry, not user-owned business data. No TTL/cleanup job yet; if
--    this table grows large, add a periodic delete of rows older than a day
--    later (not needed for correctness, only storage).
--
-- 2) ai_usage — durable, queryable per-model-call history (token counts,
--    provider/model, attempt count, USD/INR cost estimate), extending
--    lib/aiUsage.ts's existing logAIUsage() so every call also lands a row
--    here (previously usage only lived inside analytics_events.metadata,
--    and only for 3 of 7 AI-triggering routes). Same RLS/access pattern as
--    rate_limit_hits above. No dashboard reads this yet — capture only.
--
-- 3) Duplicate-request locks for the four AI routes that had no concurrency
--    protection (audit, rewrite, roadmap, portfolio) — Job Match/Interview
--    Prep/project-block already have this (see 2026-07-17-teach-idempotency,
--    2026-07-18-job-match-lifecycle, 2026-07-18-roadmap-daily-practice).
--
--    3a. audit_runs: add status ('pending'|'completed'), default
--        'completed' so all existing rows are unaffected. A partial unique
--        index allows at most one 'pending' row per user_id — the route
--        inserts a 'pending' placeholder BEFORE spending credits/calling the
--        model, exactly like teach_runs. This does NOT change the product
--        rule that repeated (sequential) audits are allowed and charged
--        every time — it only blocks two CONCURRENT audits for the same
--        user from both spending and both calling the model.
--
--    3b. resume_rewrites: same idea. A row is identified by
--        (user_id, variant, match_run_id, audit_run_id) — match_run_id and
--        audit_run_id are mutually exclusive (one is always null), so the
--        index expression coalesces each to a fixed sentinel uuid first
--        (Postgres treats NULL <> NULL in unique indexes, which would
--        otherwise let two concurrent audit-sourced rewrites both acquire
--        a "pending" lock).
--
--    3c. generation_locks: a small shared table for the two single-row-
--        per-user resources (roadmaps, portfolios — both `user_id primary
--        key`, both with NOT NULL content columns that can't hold a
--        placeholder pending row the way audit_runs/resume_rewrites can).
--        INSERT is the lock (PK on (user_id, resource)); the route deletes
--        its row when generation finishes (success or failure). Owned by
--        the caller (RLS: auth.uid() = user_id), so the existing
--        user-scoped Supabase client can acquire/release it directly,
--        matching every other route's auth pattern — no service-role use
--        needed here.
--
-- Preflight checks — if either returns rows, resolve manually before running
-- the CREATE UNIQUE INDEX statements below (will never happen on a fresh
-- migration, since every existing row defaults to 'completed'):
--   select user_id, count(*) from public.audit_runs where status = 'pending' group by user_id having count(*) > 1;
--   select user_id, variant, match_run_id, audit_run_id, count(*) from public.resume_rewrites
--    where status = 'pending' group by user_id, variant, match_run_id, audit_run_id having count(*) > 1;

-- ========== 1) rate_limit_hits ==========
create table if not exists public.rate_limit_hits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  operation text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_hits_user_operation_created_idx
  on public.rate_limit_hits (user_id, operation, created_at desc);

alter table public.rate_limit_hits enable row level security;
-- No policies — service-role only (see lib/rateLimit.ts), same as analytics_events.

-- ========== 2) ai_usage ==========
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  operation text not null,
  provider text not null,
  model text not null,
  input_tokens integer,
  output_tokens integer,
  attempt_count integer not null default 1,
  status text not null check (status in ('success', 'failure')),
  cost_usd numeric(10, 6),
  cost_inr numeric(10, 4),
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_user_operation_created_idx
  on public.ai_usage (user_id, operation, created_at desc);

alter table public.ai_usage enable row level security;
-- No policies — service-role only (see lib/aiUsage.ts), same as analytics_events.

-- ========== 3a) audit_runs pending lock ==========
alter table public.audit_runs add column if not exists status text not null default 'completed';
alter table public.audit_runs drop constraint if exists audit_runs_status_check;
alter table public.audit_runs add constraint audit_runs_status_check
  check (status in ('pending', 'completed'));

create unique index if not exists audit_runs_one_pending_per_user
  on public.audit_runs (user_id)
  where status = 'pending';

-- ========== 3b) resume_rewrites pending lock ==========
alter table public.resume_rewrites add column if not exists status text not null default 'completed';
alter table public.resume_rewrites drop constraint if exists resume_rewrites_status_check;
alter table public.resume_rewrites add constraint resume_rewrites_status_check
  check (status in ('pending', 'completed'));

create unique index if not exists resume_rewrites_one_pending_per_source
  on public.resume_rewrites (
    user_id,
    variant,
    coalesce(match_run_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(audit_run_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  where status = 'pending';

-- ========== 3c) generation_locks (roadmap + portfolio) ==========
create table if not exists public.generation_locks (
  user_id uuid not null references auth.users (id) on delete cascade,
  resource text not null check (resource in ('roadmap', 'portfolio')),
  locked_at timestamptz not null default now(),
  primary key (user_id, resource)
);

alter table public.generation_locks enable row level security;
drop policy if exists "own generation locks" on public.generation_locks;
create policy "own generation locks" on public.generation_locks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
