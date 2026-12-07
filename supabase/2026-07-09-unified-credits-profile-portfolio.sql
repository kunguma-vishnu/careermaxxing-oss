-- Migration 2026-07-09 (2nd): unified credits, profile optimization, portfolio.
-- Run in the Supabase SQL editor.

-- ========== 1) Unified credit balance ==========
-- Legacy match/teach columns stay (harmless) but stop being used.
alter table public.credits add column if not exists balance int not null default 0;
alter table public.credits add column if not exists balance_limit int not null default 0;

alter table public.credits drop constraint if exists credits_balance_nonneg;
alter table public.credits add constraint credits_balance_nonneg check (balance >= 0);

-- Convert existing balances: 1 match = 1 credit, 1 teach = 2 credits.
update public.credits
   set balance = match_remaining + 2 * teach_remaining,
       balance_limit = match_limit + 2 * teach_limit
 where balance = 0 and balance_limit = 0;

-- New signups: free tier = 4 credits.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, tier, plan_kind) values (new.id, 'free', 'free');
  insert into public.credits (user_id, balance, balance_limit, match_remaining, teach_remaining, match_limit, teach_limit)
  values (new.id, 4, 4, 0, 0, 0, 0);
  return new;
end;
$$;

-- Atomic spend of N credits: single check-and-decrement UPDATE, so two
-- simultaneous requests can never overspend. Returns true if spent.
create or replace function public.spend_credits(p_amount int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  spent boolean := false;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_amount <= 0 then
    raise exception 'invalid amount: %', p_amount;
  end if;

  update public.credits
     set balance = balance - p_amount, updated_at = now()
   where user_id = auth.uid() and balance >= p_amount
  returning true into spent;

  return coalesce(spent, false);
end;
$$;

create or replace function public.refund_credits(p_amount int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_amount <= 0 then
    raise exception 'invalid amount: %', p_amount;
  end if;

  update public.credits
     set balance = balance + p_amount, updated_at = now()
   where user_id = auth.uid();
end;
$$;

revoke all on function public.spend_credits(int) from public;
revoke all on function public.refund_credits(int) from public;
grant execute on function public.spend_credits(int) to authenticated;
grant execute on function public.refund_credits(int) to authenticated;

-- ========== 2) LinkedIn + Naukri profile optimization ==========
create table if not exists public.profile_optimizations (
  user_id uuid primary key references auth.users (id) on delete cascade,
  content jsonb not null,
  generated_at timestamptz not null default now()
);

alter table public.profile_optimizations enable row level security;

drop policy if exists "own profile_optimizations" on public.profile_optimizations;
create policy "own profile_optimizations" on public.profile_optimizations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ========== 3) Portfolio sites ==========
create table if not exists public.portfolios (
  user_id uuid primary key references auth.users (id) on delete cascade,
  slug text not null unique,
  template text not null default 'aurora' check (template in ('aurora', 'mono', 'slate')),
  content jsonb not null,
  photo_path text,
  updated_at timestamptz not null default now()
);

alter table public.portfolios enable row level security;

drop policy if exists "own portfolios write" on public.portfolios;
create policy "own portfolios write" on public.portfolios
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- The portfolio page is public by design (it's a personal website).
drop policy if exists "public portfolio read" on public.portfolios;
create policy "public portfolio read" on public.portfolios
  for select using (true);

-- ========== 4) Portrait storage ==========
insert into storage.buckets (id, name, public)
values ('portraits', 'portraits', true)
on conflict (id) do nothing;

drop policy if exists "portrait upload own folder" on storage.objects;
create policy "portrait upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "portrait update own folder" on storage.objects;
create policy "portrait update own folder" on storage.objects
  for update to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "portrait public read" on storage.objects;
create policy "portrait public read" on storage.objects
  for select to public
  using (bucket_id = 'portraits');
