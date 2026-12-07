-- Migration 2026-07-17: Interview Prep generation idempotency.
-- Run in the Supabase SQL editor AFTER all prior migrations.
--
-- Context: the "Prepare Me" flow must generate the complete Interview Prep
-- guide exactly once per Job Match, deduct 2 credits exactly once, and
-- survive double-clicks, a refresh mid-generation, two open tabs, and
-- request retries without ever regenerating or double-charging. That needs
-- a real DB-backed lock, not just a disabled frontend button — see
-- app/api/teach/route.ts.
--
-- Adds:
--   1. teach_runs.status ('pending' | 'completed'), default 'completed' so
--      every EXISTING row (all of which already have real content) is
--      unaffected by this migration.
--   2. A partial unique index: at most one teach_runs row per match_run_id.
--      The route inserts a 'pending' placeholder row BEFORE spending credits
--      or calling the model — that INSERT is the lock. A second concurrent
--      request's INSERT for the same match_run_id hits a unique violation;
--      the loser re-fetches the winner's row (waiting briefly for it to
--      complete) instead of creating a duplicate or spending credits.
--
-- `content` stays nullable (it already was — supabase/schema.sql never
-- marked it NOT NULL), so the pending placeholder can be inserted with
-- content=null, then updated to content=<result>, status='completed' once
-- generation succeeds. If generation fails, the route DELETES the pending
-- row so a retry can insert a fresh one — a 'failed' status is deliberately
-- NOT introduced: a never-completed pending row isn't a financial record
-- worth keeping (unlike credit_purchases), and deleting it is what lets the
-- unique index allow an immediate clean retry. A stale pending row left by a
-- crashed/timed-out function (never reaching its own cleanup) is reclaimed
-- by the route itself once older than its own maxDuration budget.
--
-- Preflight check — if this returns any rows, resolve them manually
-- (e.g. delete or merge extras, keeping the most recent per match_run_id)
-- BEFORE running the CREATE UNIQUE INDEX below, or it will fail:
--   select match_run_id, count(*) from public.teach_runs
--    where match_run_id is not null group by match_run_id having count(*) > 1;

alter table public.teach_runs add column if not exists status text not null default 'completed';
alter table public.teach_runs drop constraint if exists teach_runs_status_check;
alter table public.teach_runs add constraint teach_runs_status_check
  check (status in ('pending', 'completed'));

create unique index if not exists teach_runs_one_per_match_run
  on public.teach_runs (match_run_id)
  where match_run_id is not null;
