-- Migration 2026-07-09: paid Roadmap feature + audit-based resume creation.
-- Run in the Supabase SQL editor (same as schema.sql was applied).

-- 1) Roadmaps: one per user, regenerable after a 30-day minimum.
create table if not exists public.roadmaps (
  user_id uuid primary key references auth.users (id) on delete cascade,
  target_company text not null,
  content jsonb not null,
  generated_at timestamptz not null default now()
);

alter table public.roadmaps enable row level security;

drop policy if exists "own roadmaps select" on public.roadmaps;
create policy "own roadmaps select" on public.roadmaps
  for select using (auth.uid() = user_id);

drop policy if exists "own roadmaps insert" on public.roadmaps;
create policy "own roadmaps insert" on public.roadmaps
  for insert with check (auth.uid() = user_id);

drop policy if exists "own roadmaps update" on public.roadmaps;
create policy "own roadmaps update" on public.roadmaps
  for update using (auth.uid() = user_id);

-- 2) Resume rewrites can now come from a profile audit (no job attached):
--    match_run_id becomes nullable and audit_run_id is added.
alter table public.resume_rewrites
  alter column match_run_id drop not null;

alter table public.resume_rewrites
  add column if not exists audit_run_id uuid references public.audit_runs (id) on delete set null;

-- Every rewrite must trace back to SOME source run.
alter table public.resume_rewrites
  drop constraint if exists resume_rewrites_source_check;
alter table public.resume_rewrites
  add constraint resume_rewrites_source_check
  check (match_run_id is not null or audit_run_id is not null);
