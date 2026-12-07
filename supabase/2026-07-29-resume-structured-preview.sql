-- Migration 2026-07-29: cached structure-only parse of an uploaded resume —
-- storage for the Optimize tab's PRE-generation canvas (shows the original
-- resume, Classic template, before the user has spent a credit on
-- "Create Optimized Resume"). Run in the Supabase SQL editor. Does not
-- apply itself.
--
-- Context: runStructureResume (lib/ai.ts) converts resumes.raw_text into a
-- RewrittenResume-shaped JSON via a "parse, don't improve" prompt — verified
-- against 12 real resumes at 100% verbatim fidelity (no rewording/invention)
-- before this was built, see the 2026-07-28 investigation. This is a light,
-- CREDIT-FREE call (not spend_credits-gated) — resumes are immutable once
-- uploaded, so the result is cached here and reused on every later Optimize
-- tab visit instead of re-calling the model.
--
-- Additive/nullable, same precedent as content_hash in
-- 2026-07-25-repeat-analysis-guard.sql: pre-existing rows get NULL and the
-- Optimize tab lazily populates it on first visit (POST /api/resume/structure)
-- — no backfill needed.

alter table public.resumes add column if not exists structured_preview jsonb;
