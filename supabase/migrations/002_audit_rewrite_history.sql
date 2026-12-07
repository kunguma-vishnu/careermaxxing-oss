-- Migration 002: standalone resume audit, resume rewrites, richer match analysis.
-- Run once in the Supabase SQL editor (after schema.sql).

-- Extra match analysis (gaps, missing keywords, ATS/spelling checks).
alter table public.match_runs add column if not exists analysis jsonb;

-- ---------- audit_runs (standalone resume audit; FREE for now — no credit type) ----------
create table public.audit_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  content jsonb, -- full structured audit output
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.audit_runs enable row level security;
create policy "own audit runs" on public.audit_runs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- resume_rewrites (rewritten resume content; FREE for now) ----------
create table public.resume_rewrites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  match_run_id uuid not null references public.match_runs (id) on delete cascade,
  content jsonb, -- structured resume (headline, summary, skills, experience...)
  created_at timestamptz not null default now()
);

alter table public.resume_rewrites enable row level security;
create policy "own rewrites" on public.resume_rewrites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
