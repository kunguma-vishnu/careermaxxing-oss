-- Migration 2026-07-28: Referral program (phase 1 — core mechanism).
-- Run in the Supabase SQL editor. MUST be applied BEFORE deploying the code
-- that references it: app/api/billing/webhook/route.ts starts calling
-- apply_referral_reward() on every payment.captured, and a missing function
-- would make webhook processing fail (grants themselves are idempotent and
-- Razorpay retries, but don't create that window knowingly).
--
-- Design (agreed 2026-07-28):
--   * Reward fires on the REFERRED USER'S FIRST PURCHASE (plan or top-up),
--     never on signup — fraud-resistant by construction, so rewarded
--     referrals per referrer are deliberately uncapped.
--   * Referrer gets REFERRAL_REWARDS.referrer credits (lib/pricing.ts),
--     referred user gets REFERRAL_REWARDS.referred bonus credits bundled with
--     the purchase. Amounts are passed in by the webhook (single source of
--     truth stays lib/pricing.ts) and bounds-checked here.
--   * Exactly-once: the referrals row's pending -> rewarded transition under
--     FOR UPDATE is the anchor. It does NOT rely on the webhook's event dedup;
--     duplicate deliveries, retries after partial failure, and concurrent
--     deliveries all serialize on the row lock and no-op after the first
--     transition. The webhook calls this on BOTH 'granted' and
--     'already_processed' grant results so a retry after a crash between
--     grant and reward still lands the reward.
--   * Attribution is one row per referred user EVER (primary key), inserted
--     server-side at signup (app/auth/callback/route.ts) — first link wins,
--     never re-attributed. Self-referral is blocked in the route AND by the
--     check constraint below.

begin;

-- ========== 1) Referral codes: one per user, generated lazily ==========
-- Alphabet is Crockford-style base32 (no O/0/I/1/L lookalikes) — keep the
-- check in sync with REFERRAL_CODE_ALPHABET in lib/referral.ts.
create table if not exists public.referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJKMNP-TV-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

alter table public.referral_codes enable row level security;

drop policy if exists "own referral code select" on public.referral_codes;
create policy "own referral code select" on public.referral_codes
  for select using (auth.uid() = user_id);
-- No insert/update/delete policies: writes are service-role only (the code is
-- generated server-side in app/referrals/page.tsx; the code -> owner lookup at
-- attribution time is also service-role, so no anon read policy either).

-- ========== 2) Attribution: one row per referred user, EVER ==========
create table if not exists public.referrals (
  referred_user_id uuid primary key references auth.users(id) on delete cascade,
  referrer_user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  status text not null default 'pending' check (status in ('pending', 'rewarded')),
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  rewarded_purchase_id uuid references public.credit_purchases(id),
  referrer_credits int,
  referred_credits int,
  constraint referrals_no_self_referral check (referred_user_id <> referrer_user_id)
);

create index if not exists referrals_referrer_idx on public.referrals (referrer_user_id);

alter table public.referrals enable row level security;

drop policy if exists "own referrals as referrer select" on public.referrals;
create policy "own referrals as referrer select" on public.referrals
  for select using (auth.uid() = referrer_user_id);
-- Writes are service-role only: attribution insert (auth callback) and the
-- pending -> rewarded transition (apply_referral_reward below).

-- ========== 3) Atomic, exactly-once reward ==========
create or replace function public.apply_referral_reward(
  p_referred_user_id uuid,
  p_purchase_id uuid,
  p_referrer_credits int,
  p_referred_credits int
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref record;
begin
  if p_referred_user_id is null or p_purchase_id is null then
    raise exception 'apply_referral_reward: missing required argument';
  end if;
  -- Bounds check: amounts come from lib/pricing.ts via the webhook; anything
  -- outside a sane band means a caller bug, never grant it.
  if p_referrer_credits is null or p_referred_credits is null
     or p_referrer_credits < 0 or p_referred_credits < 0
     or p_referrer_credits > 50 or p_referred_credits > 50 then
    raise exception 'apply_referral_reward: reward amounts out of bounds (% / %)',
      p_referrer_credits, p_referred_credits;
  end if;

  -- Serialize concurrent webhook deliveries on the single attribution row.
  select * into v_ref
    from public.referrals
   where referred_user_id = p_referred_user_id
   for update;

  if not found then
    return 'no_referral';
  end if;
  if v_ref.status = 'rewarded' then
    return 'already_rewarded';  -- exactly-once anchor
  end if;

  update public.credits
     set balance = balance + p_referrer_credits,
         balance_limit = balance_limit + p_referrer_credits,
         updated_at = now()
   where user_id = v_ref.referrer_user_id;
  if not found then
    raise exception 'apply_referral_reward: credits row for referrer % not found', v_ref.referrer_user_id;
  end if;

  update public.credits
     set balance = balance + p_referred_credits,
         balance_limit = balance_limit + p_referred_credits,
         updated_at = now()
   where user_id = p_referred_user_id;
  if not found then
    raise exception 'apply_referral_reward: credits row for referred user % not found', p_referred_user_id;
  end if;

  update public.referrals
     set status = 'rewarded',
         rewarded_at = now(),
         rewarded_purchase_id = p_purchase_id,
         referrer_credits = p_referrer_credits,
         referred_credits = p_referred_credits
   where referred_user_id = p_referred_user_id;

  return 'rewarded';
end;
$$;

revoke all on function public.apply_referral_reward(uuid, uuid, int, int) from public, anon, authenticated;
grant execute on function public.apply_referral_reward(uuid, uuid, int, int) to service_role;

commit;
