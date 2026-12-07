-- Migration 2026-07-17: Target-State Resume variant support.
-- Run once in the Supabase SQL editor. Not applied automatically.
--
-- Lets a single match_run have BOTH a standard (current-evidence) resume and
-- a Target-State Resume (generated after 50%+ project transformations exist)
-- coexist as separate rows, instead of the standard "one resume per source
-- run" reuse behavior colliding them together.
--
-- Verified before writing this migration: resume_rewrites has no unique
-- constraint on match_run_id/audit_run_id today (only the primary key on
-- `id` and the resume_rewrites_source_check CHECK added in
-- 2026-07-09-roadmap-and-rewrites.sql) — the existing "one resume per match"
-- behavior is purely an app-level convention (SELECT ... ORDER BY
-- created_at DESC LIMIT 1 in app/api/rewrite/route.ts), not DB-enforced.
-- Adding `variant` and filtering that same lookup by it is therefore
-- sufficient and does not conflict with any existing constraint.

alter table public.resume_rewrites
  add column if not exists variant text not null default 'standard';

alter table public.resume_rewrites
  drop constraint if exists resume_rewrites_variant_check;
alter table public.resume_rewrites
  add constraint resume_rewrites_variant_check
  check (variant in ('standard', 'target_state'));
