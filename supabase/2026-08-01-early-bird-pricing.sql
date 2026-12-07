-- Migration 2026-08-01: Early-bird pricing (first 25 users, 50% off).
-- Run in the Supabase SQL editor AFTER 2026-07-30-razorpay-failed-attempt-grant.sql.
--
-- Mechanics:
--   - profiles.early_bird: true once a user has completed ANY purchase
--     (plan or top-up) quoted at the early-bird price. Sticky forever —
--     never re-checked against the live counter once set (see
--     lib/billing/earlyBird.ts: locked-in users
--     get 50% off every FUTURE purchase too, keyed off this flag).
--   - profiles.early_bird_locked_price: integer PAISE actually paid on the
--     purchase that flipped the flag. Record-keeping only; not read by any
--     pricing/discount logic (every future purchase is independently halved
--     from ITS OWN full price via lib/billing/earlyBird.ts, not by re-using
--     this stored amount).
--   - credit_purchases.early_bird_discount: true when THIS purchase row was
--     quoted at the 50%-off early-bird price (either because the buyer was
--     already flagged, or the live count was still under the 25 cap at
--     order-creation time). The webhook grant functions read this column off
--     the locked purchase row (same pattern as target_tier/credits_to_grant
--     etc. — the stored transaction record, never recalculated) to decide
--     whether to flip profiles.early_bird on a successful grant.
--   - count_early_bird_users(): read-only helper so the public /pricing page
--     (anon-key client, including signed-out visitors) can show a live
--     "X of 25 claimed" count without going through the service-role client
--     (which the codebase reserves for billing/tier-grant code and the public
--     portfolio page only).
--
-- Race window (documented, not "fixed" with heavier locking): eligibility is
-- decided once at checkout/order-creation time from the live count, and the
-- quoted amount is then charged/fulfilled from the stored credit_purchases
-- row exactly like every other purchase type in this app — so if several
-- users start checkout concurrently while the count reads 24, more than one
-- may lock in the discounted price before any of them completes payment and
-- increments the count. This mirrors how every other quote in this billing
-- system already works (amount is fixed at order creation, never
-- re-validated at grant time) and is an acceptable, self-limiting overshoot
-- for a small promotional cap — it is not an unbounded/exploitable gap.

-- ========== 1) New columns ==========
alter table public.profiles add column if not exists early_bird boolean not null default false;
alter table public.profiles add column if not exists early_bird_locked_price int;

alter table public.credit_purchases add column if not exists early_bird_discount boolean not null default false;

-- ========== 2) Public read-only counter ==========
create or replace function public.count_early_bird_users()
returns int
language sql
security definer
set search_path = public
stable
as $$
  select count(*)::int from public.profiles where early_bird = true;
$$;

revoke all on function public.count_early_bird_users() from public;
grant execute on function public.count_early_bird_users() to anon, authenticated, service_role;

-- ========== 3) grant_razorpay_plan: flag early_bird on first discounted grant ==========
-- Identical to the 2026-07-30-razorpay-failed-attempt-grant.sql definition
-- (FOR UPDATE lock, already_processed idempotency, superseded/monotonic
-- guard, additive credits — all preserved verbatim) with ONE addition: right
-- before the final 'granted' return, if this purchase was quoted at the
-- early-bird price, flip profiles.early_bird (idempotent — only fires once,
-- guarded by `and early_bird = false`, so a webhook retry after an
-- already_processed replay never re-touches it — that path returns earlier
-- above and never reaches this block).
create or replace function public.grant_razorpay_plan(
  p_purchase_id uuid,
  p_payment_id text,
  p_webhook_event_id text,
  p_user_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase record;
  v_profile record;
  v_cur_rank int;
begin
  if p_purchase_id is null or p_payment_id is null or p_webhook_event_id is null or p_user_id is null then
    raise exception 'grant_razorpay_plan: missing required argument';
  end if;

  select * into v_purchase
    from public.credit_purchases
   where id = p_purchase_id
   for update;

  if not found then
    raise exception 'grant_razorpay_plan: purchase % not found', p_purchase_id;
  end if;
  if v_purchase.source <> 'razorpay' then
    raise exception 'grant_razorpay_plan: purchase % has source %, expected razorpay', p_purchase_id, v_purchase.source;
  end if;
  if v_purchase.kind <> 'pass' then
    raise exception 'grant_razorpay_plan: purchase % has kind %, expected pass', p_purchase_id, v_purchase.kind;
  end if;
  if v_purchase.user_id <> p_user_id then
    raise exception 'grant_razorpay_plan: purchase % belongs to a different user than expected', p_purchase_id;
  end if;

  if v_purchase.status = 'paid' then
    if v_purchase.razorpay_payment_id = p_payment_id then
      return 'already_processed';
    end if;
    raise exception 'grant_razorpay_plan: purchase % already paid with a different payment id (% vs %)',
      p_purchase_id, v_purchase.razorpay_payment_id, p_payment_id;
  end if;

  if v_purchase.status in ('superseded', 'expired') then
    if v_purchase.razorpay_payment_id is null then
      update public.credit_purchases
         set status = 'superseded',
             razorpay_payment_id = p_payment_id,
             webhook_event_id = p_webhook_event_id,
             paid_at = now()
       where id = p_purchase_id;
    end if;
    return 'superseded';
  end if;

  if v_purchase.status not in ('created', 'failed') then
    raise exception 'grant_razorpay_plan: purchase % has status %, expected created or failed', p_purchase_id, v_purchase.status;
  end if;

  if v_purchase.target_tier is null or v_purchase.target_rank is null
     or v_purchase.credits_to_grant is null or v_purchase.duration_days is null then
    raise exception 'grant_razorpay_plan: purchase % missing stored plan transaction fields', p_purchase_id;
  end if;
  if v_purchase.credits_to_grant < 0 then
    raise exception 'grant_razorpay_plan: purchase % invalid credits %', p_purchase_id, v_purchase.credits_to_grant;
  end if;
  if v_purchase.duration_days <= 0 then
    raise exception 'grant_razorpay_plan: purchase % invalid duration %', p_purchase_id, v_purchase.duration_days;
  end if;

  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'grant_razorpay_plan: profile for user % not found', p_user_id;
  end if;

  if v_profile.plan_kind = 'pass'
     and (v_profile.tier_renews_at is null or v_profile.tier_renews_at <= now()) then
    v_cur_rank := 0;
  else
    v_cur_rank := public._careermaxxing_tier_rank(v_profile.tier);
  end if;

  if v_purchase.target_rank < v_cur_rank then
    update public.credit_purchases
       set status = 'superseded',
           razorpay_payment_id = p_payment_id,
           webhook_event_id = p_webhook_event_id,
           paid_at = now()
     where id = p_purchase_id;
    return 'superseded';
  end if;

  update public.profiles
     set tier = v_purchase.target_tier,
         plan_kind = 'pass',
         subscription_status = 'active',
         tier_renews_at = greatest(coalesce(tier_renews_at, now()), now())
                          + (v_purchase.duration_days || ' days')::interval,
         last_payment_id = p_purchase_id
   where id = p_user_id;

  update public.credits
     set balance = balance + v_purchase.credits_to_grant,
         balance_limit = balance_limit + v_purchase.credits_to_grant,
         updated_at = now()
   where user_id = p_user_id;
  if not found then
    raise exception 'grant_razorpay_plan: credits row for user % not found', p_user_id;
  end if;

  update public.credit_purchases
     set status = 'paid',
         razorpay_payment_id = p_payment_id,
         webhook_event_id = p_webhook_event_id,
         paid_at = now()
   where id = p_purchase_id;

  -- Early-bird flag: sticky, set once. WHERE early_bird = false makes this a
  -- no-op on any row that's already flagged (including this same user
  -- qualifying again on a later purchase before this migration existed).
  if v_purchase.early_bird_discount then
    update public.profiles
       set early_bird = true,
           early_bird_locked_price = v_purchase.amount_paise
     where id = p_user_id and early_bird = false;
  end if;

  return 'granted';
end;
$$;

revoke all on function public.grant_razorpay_plan(uuid, text, text, uuid) from public;
grant execute on function public.grant_razorpay_plan(uuid, text, text, uuid) to service_role;

-- ========== 4) grant_razorpay_topup: flag early_bird on first discounted grant ==========
-- Identical to the 2026-07-30-razorpay-failed-attempt-grant.sql definition
-- with the same early-bird flagging addition as above.
create or replace function public.grant_razorpay_topup(
  p_purchase_id uuid,
  p_payment_id text,
  p_webhook_event_id text,
  p_user_id uuid,
  p_credits int
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase record;
begin
  if p_purchase_id is null or p_payment_id is null or p_webhook_event_id is null
     or p_user_id is null or p_credits is null then
    raise exception 'grant_razorpay_topup: missing required argument';
  end if;
  if p_credits <= 0 then
    raise exception 'grant_razorpay_topup: invalid credits %', p_credits;
  end if;

  select * into v_purchase
    from public.credit_purchases
   where id = p_purchase_id
   for update;

  if not found then
    raise exception 'grant_razorpay_topup: purchase % not found', p_purchase_id;
  end if;

  if v_purchase.source <> 'razorpay' then
    raise exception 'grant_razorpay_topup: purchase % has source %, expected razorpay', p_purchase_id, v_purchase.source;
  end if;

  if v_purchase.kind <> 'boost_pack' then
    raise exception 'grant_razorpay_topup: purchase % has kind %, expected boost_pack', p_purchase_id, v_purchase.kind;
  end if;

  if v_purchase.user_id <> p_user_id then
    raise exception 'grant_razorpay_topup: purchase % belongs to a different user than expected', p_purchase_id;
  end if;

  if v_purchase.status = 'paid' then
    if v_purchase.razorpay_payment_id = p_payment_id then
      return 'already_processed';
    end if;
    raise exception 'grant_razorpay_topup: purchase % already paid with a different payment id (% vs %)',
      p_purchase_id, v_purchase.razorpay_payment_id, p_payment_id;
  end if;

  if v_purchase.status not in ('created', 'failed') then
    raise exception 'grant_razorpay_topup: purchase % has status %, expected created or failed', p_purchase_id, v_purchase.status;
  end if;

  update public.credits
     set balance = balance + p_credits,
         updated_at = now()
   where user_id = p_user_id;

  if not found then
    raise exception 'grant_razorpay_topup: credits row for user % not found', p_user_id;
  end if;

  update public.credit_purchases
     set status = 'paid',
         razorpay_payment_id = p_payment_id,
         webhook_event_id = p_webhook_event_id
   where id = p_purchase_id;

  if v_purchase.early_bird_discount then
    update public.profiles
       set early_bird = true,
           early_bird_locked_price = v_purchase.amount_paise
     where id = p_user_id and early_bird = false;
  end if;

  return 'granted';
end;
$$;

revoke all on function public.grant_razorpay_topup(uuid, text, text, uuid, int) from public;
grant execute on function public.grant_razorpay_topup(uuid, text, text, uuid, int) to service_role;
