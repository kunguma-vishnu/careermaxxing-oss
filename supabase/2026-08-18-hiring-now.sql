-- 2026-08-18 — /hiring-now: real job openings from employers' public ATS
-- feeds (Greenhouse / Lever / Ashby job-board APIs).
--
-- Three tables:
--   companies           — one row per verified employer
--   company_job_sources — one row per verified public board (provider+token);
--                         a company could in principle have more than one
--   job_openings        — one row per posting, upserted on
--                         (source_id, external_id); rows are deactivated
--                         (never deleted) when a SUCCESSFUL fetch no longer
--                         includes them, so history survives and a failed
--                         fetch can never mass-close jobs
--
-- Writes happen only via the CRON_SECRET-protected sync route
-- (app/api/hiring/sync/route.ts) using the service-role client, so there
-- are NO insert/update policies. The public /hiring-now page reads
-- companies + active job_openings with the anon key, hence the two
-- public SELECT policies — this is public jobs data by nature (it comes
-- from the employers' own public feeds). company_job_sources has no
-- public policy; nothing client-facing needs board tokens.
--
-- Run this in the Supabase SQL editor — it does NOT apply itself.

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  website text,
  created_at timestamptz not null default now()
);

create table if not exists public.company_job_sources (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  provider text not null check (provider in ('greenhouse', 'lever', 'ashby')),
  board_token text not null,
  active boolean not null default true,
  last_synced_at timestamptz,
  last_sync_status text,
  created_at timestamptz not null default now(),
  unique (provider, board_token)
);

create table if not exists public.job_openings (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.company_job_sources(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  external_id text not null,
  title text not null,
  role_family text,                -- published role slug or null (uncategorized)
  location_raw text not null default '',
  location_bucket text not null check (location_bucket in (
    'bangalore', 'hyderabad', 'chennai', 'pune', 'gurgaon_noida', 'mumbai',
    'other_india', 'remote_india', 'global_remote', 'non_india'
  )),
  remote_type text not null default 'unknown'
    check (remote_type in ('onsite', 'remote', 'hybrid', 'unknown')),
  apply_url text not null,
  source_url text,
  posted_at timestamptz,           -- provider-reported publish date, when exposed
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  active boolean not null default true,
  unique (source_id, external_id)
);

-- The page reads: active + India-relevant, grouped by company.
create index if not exists job_openings_active_bucket_idx
  on public.job_openings (active, location_bucket);
create index if not exists job_openings_active_role_idx
  on public.job_openings (active, role_family);
create index if not exists job_openings_company_active_idx
  on public.job_openings (company_id, active);
-- The sync's deactivation pass: source + active + last_seen_at cutoff.
create index if not exists job_openings_source_seen_idx
  on public.job_openings (source_id, active, last_seen_at);
create index if not exists job_openings_posted_idx
  on public.job_openings (posted_at desc nulls last);

alter table public.companies enable row level security;
alter table public.company_job_sources enable row level security;
alter table public.job_openings enable row level security;

-- Public jobs data: anyone (anon key included) may read companies and
-- ACTIVE openings. No write policies anywhere — the sync route uses the
-- service role.
drop policy if exists "companies public select" on public.companies;
create policy "companies public select"
  on public.companies for select
  using (true);

drop policy if exists "job openings public select" on public.job_openings;
create policy "job openings public select"
  on public.job_openings for select
  using (active);
