-- Migration 2026-07-27 (revert): drop the two Overview resume-scoring
-- columns from public.resumes. Run in the Supabase SQL editor. Does not
-- apply itself.
--
-- Context: the 2026-07-27/28 Overview resume-scoring feature (annotated
-- resume view, ATS-parseability checks, role-aware findings, target-role
-- capture) was retracted before ever reaching main. Its two forward
-- migrations — 2026-07-27-resume-parsed-structure.sql (parsed_structure
-- jsonb) and 2026-07-28-resume-target-role-family.sql (target_role_family
-- text + CHECK constraint) — had already been applied to the production
-- database ahead of the planned deploy, so this file reverses them. The
-- forward migration files were deleted from the repo along with the
-- feature code; this file is the record that the columns existed on the
-- live database and were dropped.
--
-- Data loss is acceptable by design: no code on main ever wrote either
-- column (the feature branch never merged), parsed_structure was computed
-- deterministically from resumes.raw_text (recomputable at any time), and
-- target_role_family was an optional user-stated value only writable from
-- the retracted upload path. A pre-drop row count confirmed the columns
-- were effectively empty.

begin;

alter table public.resumes drop constraint if exists resumes_target_role_family_check;
alter table public.resumes drop column if exists target_role_family;
alter table public.resumes drop column if exists parsed_structure;

commit;
