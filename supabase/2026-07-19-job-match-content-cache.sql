-- Migration 2026-07-19: Job Match content-hash cache. Run in the Supabase
-- SQL editor AFTER 2026-07-18-job-match-lifecycle.sql.
--
-- Context: identical (resume, job description) text was producing a
-- different match_score on repeated runs — fixed at the model layer with
-- temperature: 0 (lib/ai.ts's runMatch), and here with a per-user
-- content-hash cache so a genuinely-identical re-run reuses the prior result
-- instead of calling the model (and charging a credit) again. See
-- app/api/scan/route.ts and lib/matchCache.ts (hash/normalization).
--
-- Adds:
--   1. match_runs.content_hash text — sha256 of the normalized resume + job
--      description text (lib/matchCache.ts). NULL on existing rows (no
--      backfill; they simply never participate in the cache).
--   2. A non-unique index on (user_id, content_hash), scoped to
--      status = 'completed', supporting the cache lookup in
--      app/api/scan/route.ts. Not a uniqueness constraint — a cache hit
--      inserts its OWN new 'completed' row (for the requesting resume_id/
--      job_description_id) rather than reusing the matched row's id, so
--      multiple rows can legitimately share the same content_hash.
--
-- Per-user scoping: the existing "own match runs" RLS policy on match_runs
-- (auth.uid() = user_id) already prevents any cross-user row access; the
-- application code also explicitly filters by user_id on every cache
-- lookup — no schema change needed to keep the cache from leaking between
-- users.

alter table public.match_runs add column if not exists content_hash text;

create index if not exists match_runs_user_content_hash
  on public.match_runs (user_id, content_hash)
  where status = 'completed';
