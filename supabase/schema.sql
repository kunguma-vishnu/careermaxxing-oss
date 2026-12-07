-- ============================================================
-- Scan — Supabase schema. Run once in the SQL editor before first deploy.
-- Everything is RLS-scoped to the owning user (auth.uid()).
-- ============================================================

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'starter', 'pro', 'max')),
  -- 'free' | 'subscription' (auto-renews) | 'pass' (one-time 30-day, expires)
  plan_kind text not null default 'free' check (plan_kind in ('free', 'subscription', 'pass')),
  -- For subscriptions: next monthly credit reset. For passes: expiry date.
  -- The scheduled reset/expiry job is a v1 follow-up; the schema supports it.
  tier_renews_at timestamptz,
  razorpay_customer_id text, -- unused until real billing goes live
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "own profile select" on public.profiles
  for select using (auth.uid() = id);

-- No user update policy on tier: tier changes go through server-side billing
-- code using the service role. The anon key is public — an update policy here
-- would let anyone promote themselves.

-- ---------- credits ----------
create table public.credits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  match_remaining int not null default 0 check (match_remaining >= 0),
  teach_remaining int not null default 0 check (teach_remaining >= 0),
  match_limit int not null default 0,
  teach_limit int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.credits enable row level security;

create policy "own credits select" on public.credits
  for select using (auth.uid() = user_id);

-- No user insert/update policies: credits change only via the security-definer
-- functions below (spend/refund) or server-side billing code (service role).

-- ---------- resumes ----------
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  filename text not null,
  raw_text text not null,
  created_at timestamptz not null default now()
);

alter table public.resumes enable row level security;
create policy "own resumes" on public.resumes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- job_descriptions ----------
create table public.job_descriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_url text,
  title text,
  company text,
  raw_text text not null,
  fetch_method text not null check (fetch_method in ('url', 'manual')),
  created_at timestamptz not null default now()
);

alter table public.job_descriptions enable row level security;
create policy "own job descriptions" on public.job_descriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- match_runs ----------
create table public.match_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  job_description_id uuid not null references public.job_descriptions (id) on delete cascade,
  match_score int check (match_score between 0 and 100),
  summary text,
  rewritten_bullets jsonb, -- array of {original, rewritten, rationale}
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.match_runs enable row level security;
create policy "own match runs" on public.match_runs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- teach_runs ----------
create table public.teach_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  match_run_id uuid not null references public.match_runs (id) on delete cascade,
  content jsonb, -- array of {project, hld, lld, tradeoffs, goals}
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.teach_runs enable row level security;
create policy "own teach runs" on public.teach_runs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- credit_purchases ----------
create table public.credit_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('subscription', 'pass', 'boost_pack')),
  reference_id text not null, -- tier id, pass id, or boost pack id from lib/pricing.ts
  amount_inr int not null,
  status text not null check (status in ('pending_stub', 'paid', 'failed', 'refunded')),
  razorpay_payment_id text, -- null until real Razorpay integration
  created_at timestamptz not null default now()
);

alter table public.credit_purchases enable row level security;
create policy "own purchases select" on public.credit_purchases
  for select using (auth.uid() = user_id);

-- ---------- signup trigger ----------
-- Every new auth user gets a profile (free tier) and free-tier credits
-- (2 match / 1 teach). Done in the database so it can never be skipped.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, tier, plan_kind) values (new.id, 'free', 'free');
  insert into public.credits (user_id, match_remaining, teach_remaining, match_limit, teach_limit)
  values (new.id, 2, 1, 2, 1);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- atomic credit spend / refund ----------
-- Spending is a single check-and-decrement UPDATE, so two simultaneous
-- requests can never both spend the user's last credit. Returns true if a
-- credit was spent, false if the balance was already zero.
create or replace function public.spend_credit(p_kind text)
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

  if p_kind = 'match' then
    update public.credits
       set match_remaining = match_remaining - 1, updated_at = now()
     where user_id = auth.uid() and match_remaining > 0
    returning true into spent;
  elsif p_kind = 'teach' then
    update public.credits
       set teach_remaining = teach_remaining - 1, updated_at = now()
     where user_id = auth.uid() and teach_remaining > 0
    returning true into spent;
  else
    raise exception 'unknown credit kind: %', p_kind;
  end if;

  return coalesce(spent, false);
end;
$$;

-- Refund a credit (used when the model call fails after spend).
create or replace function public.refund_credit(p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_kind = 'match' then
    update public.credits
       set match_remaining = match_remaining + 1, updated_at = now()
     where user_id = auth.uid();
  elsif p_kind = 'teach' then
    update public.credits
       set teach_remaining = teach_remaining + 1, updated_at = now()
     where user_id = auth.uid();
  else
    raise exception 'unknown credit kind: %', p_kind;
  end if;
end;
$$;

revoke all on function public.spend_credit(text) from public;
revoke all on function public.refund_credit(text) from public;
grant execute on function public.spend_credit(text) to authenticated;
grant execute on function public.refund_credit(text) to authenticated;

-- ---------- future: background agent jobs (not built in v1) ----------
-- The next planned feature is an agent that finds matching jobs from the
-- resume and can auto-apply. That work is async, so it will run through a
-- jobs table read by a worker/cron rather than request/response:
--
-- create table public.agent_jobs (
--   id uuid primary key default gen_random_uuid(),
--   user_id uuid not null references auth.users (id) on delete cascade,
--   job_type text not null,            -- e.g. 'find_jobs', 'auto_apply'
--   status text not null default 'queued', -- queued | running | done | failed
--   input jsonb,
--   output jsonb,
--   created_at timestamptz not null default now(),
--   completed_at timestamptz
-- );
--
-- Credits for it become one more entry in CREDIT_TYPES in lib/pricing.ts.
