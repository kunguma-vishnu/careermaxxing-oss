-- Migration 2026-07-09: credit-event ledger.
-- Run once in the Supabase SQL editor (after the other 2026-07-09 migrations).
--
-- Why: some paid actions (LinkedIn & Job Portals content, Portfolio site) are
-- stored as ONE upsert row per user, so re-generating overwrites the previous
-- content and History loses the older spends. This append-only ledger records
-- every credit spend regardless of whether the generated content is retained,
-- so History can always show how credits were spent.

create table if not exists public.credit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,           -- e.g. 'profile_optimize', 'portfolio_create', 'portfolio_regen'
  label text not null,            -- human-readable label shown in History
  amount int not null default 0,  -- credits spent (0 for included / first-free)
  meta jsonb,                     -- optional details (e.g. { "slug": "..." })
  created_at timestamptz not null default now()
);

alter table public.credit_events enable row level security;

drop policy if exists "own credit events" on public.credit_events;
create policy "own credit events" on public.credit_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists credit_events_user_created
  on public.credit_events (user_id, created_at desc);
