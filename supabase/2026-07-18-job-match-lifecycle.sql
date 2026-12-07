-- Migration 2026-07-18: Job Match (/api/scan) durable lifecycle + navigation
-- recovery. Run in the Supabase SQL editor AFTER all prior migrations.
--
-- Context: previously the match_runs row was only INSERTed once the model
-- call finished. If the browser navigated away from /job-matching while the
-- request was still in flight, the server-side generation completed fine
-- (log evidence), but there was no row for the client to discover a match
-- was even running — returning to the page showed a blank workspace, and
-- clicking "Run the match" again would call the model and spend a credit a
-- SECOND time for the same job. See app/api/scan/route.ts and
-- app/api/job-session/route.ts.
--
-- Adds:
--   1. match_runs.status ('pending' | 'completed' | 'failed'), default
--      'completed' so every EXISTING row (all of which already have real
--      results) is unaffected by this migration. 'pending' covers both
--      "queued" and "actively generating" — this route has no separate
--      queueing step (same simplification teach_runs already made:
--      pending/completed, no distinct "processing" stage), so a dedicated
--      'processing' state would carry no additional information here.
--   2. match_runs.error_message text — set when a run fails, so a restored
--      failed match can show a recoverable reason instead of looking like a
--      blank, never-started workspace.
--   3. A partial unique index: at most one 'pending' match_runs row per
--      (user_id, resume_id, job_description_id). The route inserts a
--      'pending' placeholder row BEFORE spending credits or calling the
--      model — that INSERT is both the durable identity (recoverable by the
--      client immediately, unlike before) and the lock. A second concurrent
--      request for the same resume+job (double-click, a second tab, the user
--      returning mid-generation and clicking again) hits a unique violation
--      and is handed back the SAME in-flight run instead of starting another
--      one or spending a second credit.
--
-- match_score/summary/rewritten_bullets/analysis all stay nullable (already
-- were), so the pending placeholder can be inserted with all of them null,
-- then updated once generation succeeds. `model` is NOT NULL — the pending
-- insert uses the planned primary provider's model name as a placeholder,
-- overwritten with whichever provider actually served the request once the
-- call completes (same as before this migration).
--
-- On failure, the row is updated to status='failed' with error_message set —
-- deliberately NOT deleted (unlike teach_runs' pending-row cleanup): a
-- failed Job Match must still be recoverable by the client as a distinct,
-- visible state (never as an indistinguishable blank workspace), and the
-- unique index only blocks a second 'pending' row, so a retry after failure
-- is unaffected.
--
-- Preflight check — if this returns any rows, resolve them manually before
-- running the CREATE UNIQUE INDEX below, or it will fail:
--   select user_id, resume_id, job_description_id, count(*) from public.match_runs
--    where status = 'pending' group by user_id, resume_id, job_description_id having count(*) > 1;
-- (Will never return rows on a fresh migration since every existing row
-- defaults to 'completed' — relevant only if this migration is re-run.)

alter table public.match_runs add column if not exists status text not null default 'completed';
alter table public.match_runs drop constraint if exists match_runs_status_check;
alter table public.match_runs add constraint match_runs_status_check
  check (status in ('pending', 'completed', 'failed'));
alter table public.match_runs add column if not exists error_message text;

create unique index if not exists match_runs_one_pending_per_input
  on public.match_runs (user_id, resume_id, job_description_id)
  where status = 'pending';
