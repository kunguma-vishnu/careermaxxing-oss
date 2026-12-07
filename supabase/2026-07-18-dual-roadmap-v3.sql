-- Migration 2026-07-18: dual 30-day roadmap (Interview-Ready Sprint +
-- Upskilling Project Sprint), schema v3.
-- Run in the Supabase SQL editor (same as every prior migration).
--
-- Narrowly extends the existing `roadmaps` table (still one row per user,
-- upserted on `user_id`). Backward compatible: the new column has a safe
-- default and existing v2/legacy rows are left completely untouched — they
-- keep rendering via the existing legacy UI path. The new dual-plan content
-- shape's version tag lives at `content.roadmap_schema_version === 3`
-- inside the existing `content` jsonb column, consistent with the current
-- in-jsonb versioning convention (v2 used `content.plan.roadmap_schema_version`
-- the same way) — no DB column is needed for that either.

alter table public.roadmaps
  add column if not exists progress jsonb not null default '{}'::jsonb;

comment on column public.roadmaps.progress is
  'Per-day completion state for the dual 30-day roadmap (schema v3), kept separate from `content` so marking a day complete never touches generated content or triggers regeneration. Shape: { interview: { "<day>": true }, project: { "<day>": true } }.';
