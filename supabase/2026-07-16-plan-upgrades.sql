-- Migration 2026-07-16: One-time plan new-purchase / extension / upgrade /
-- downgrade support. Run in the Supabase SQL editor AFTER
-- 2026-07-11-credit-accumulation-and-expiry.sql.
--
-- Context: CareerMaxxing plans are one-time 30-day passes (no auto-renew). A
-- "plan" is a paid TIER (starter/pro/max) bought for 30 days at the tier's own
-- price. This migration adds:
--   1. A transaction-record on credit_purchases: the EXACT values needed to
--      fulfil an order (type, target/source tier, amount in paise, discount,
--      duration, credits, active expiry before purchase, paid_at). The webhook
--      fulfils from THESE stored values — it never recalculates from the live
--      catalog after payment, so a price change between order creation and
--      payment can never change a pending order.
--   2. Two new terminal statuses: 'expired' (an abandoned unpaid order the next
--      checkout retired) and 'superseded' (an order whose payment arrived after
--      the account had already advanced past it — money captured but NOT
--      applied; flagged for a manual refund, never a silent downgrade).
--   3. A partial unique index enforcing AT MOST ONE open ('created') plan order
--      per user, so two concurrent/duplicate checkouts (two tabs, double-click)
--      can't create two payable orders.
--   4. grant_razorpay_plan(): the atomic, idempotent, MONOTONIC (never-
--      downgrade) fulfilment function, mirroring grant_razorpay_pass's
--      contract (FOR UPDATE lock, source/kind/user guards, paid+same-payment
--      idempotency) but reading tier/credits/duration from the stored row and
--      refusing to lower the user's tier.
--
-- The webhook route (app/api/billing/webhook/route.ts) is updated in the same
-- change to call grant_razorpay_plan for kind='pass' plan orders (topups still
-- use grant_razorpay_topup). grant_razorpay_pass is left in place, unused by
-- the live path, for safety/rollback.

-- ========== 0) Canonical tier rank (SQL mirror of lib/billing/planChange.ts
-- TIER_RANK). Used ONLY by the atomic monotonic guard below, which must run
-- inside the grant transaction and therefore cannot call the TS source. Keep
-- these two in sync; tests/plan-change.test.ts asserts they match. ==========
create or replace function public._careermaxxing_tier_rank(p_tier text)
returns int
language sql
immutable
set search_path = public
as $$
  select case p_tier
    when 'free' then 0
    when 'starter' then 1
    when 'pro' then 2
    when 'max' then 3
    else 0
  end;
$$;

-- ========== 1) credit_purchases: transaction record ==========
alter table public.credit_purchases add column if not exists purchase_type text;
alter table public.credit_purchases drop constraint if exists credit_purchases_purchase_type_check;
alter table public.credit_purchases add constraint credit_purchases_purchase_type_check
  check (purchase_type is null or purchase_type in ('new_plan', 'same_plan_extension', 'upgrade', 'topup'));

alter table public.credit_purchases add column if not exists target_tier text;
alter table public.credit_purchases add column if not exists source_tier text;
alter table public.credit_purchases add column if not exists target_rank int;
alter table public.credit_purchases add column if not exists amount_paise int;
alter table public.credit_purchases add column if not exists discount_paise int not null default 0;
alter table public.credit_purchases add column if not exists duration_days int;
alter table public.credit_purchases add column if not exists credits_to_grant int;
alter table public.credit_purchases add column if not exists expiry_before timestamptz;
alter table public.credit_purchases add column if not exists paid_at timestamptz;

-- Add 'expired' + 'superseded' to the allowed statuses.
alter table public.credit_purchases drop constraint if exists credit_purchases_status_check;
alter table public.credit_purchases add constraint credit_purchases_status_check
  check (status in ('created', 'pending_stub', 'paid', 'failed', 'refunded', 'expired', 'superseded'));

-- At most one OPEN (status='created') plan order (kind='pass') per user. Two
-- concurrent plan checkouts: the second INSERT hits this unique violation and
-- the checkout route returns 409 PENDING_PLAN_ORDER instead of opening a
-- second payable order. Topups (kind='boost_pack') are unconstrained.
-- NOTE: if any user already has >1 'created' pass row, retire the extras to
-- 'expired' before creating this index, e.g.:
--   update public.credit_purchases c set status='expired'
--    where status='created' and kind='pass'
--      and id <> (select id from public.credit_purchases c2
--                  where c2.user_id=c.user_id and c2.status='created' and c2.kind='pass'
--                  order by created_at desc limit 1);
create unique index if not exists credit_purchases_one_open_plan_order
  on public.credit_purchases (user_id)
  where status = 'created' and kind = 'pass';

-- ========== 2) Atomic plan grant (new-purchase / extension / upgrade) ==========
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

  -- Lock this purchase row for the rest of the transaction so a concurrent /
  -- retried delivery of the same webhook event serializes behind this attempt.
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

  -- Idempotent replays of an already-finalised purchase.
  if v_purchase.status = 'paid' then
    if v_purchase.razorpay_payment_id = p_payment_id then
      return 'already_processed';
    end if;
    raise exception 'grant_razorpay_plan: purchase % already paid with a different payment id (% vs %)',
      p_purchase_id, v_purchase.razorpay_payment_id, p_payment_id;
  end if;

  -- Money captured against an order that was invalidated (retired or
  -- superseded) before payment. Record the payment once (idempotently) for a
  -- manual refund, and NEVER grant — this is the stale-order protection.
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

  if v_purchase.status <> 'created' then
    raise exception 'grant_razorpay_plan: purchase % has status %, expected created', p_purchase_id, v_purchase.status;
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

  -- Lock the profile row and compute the CURRENT effective rank (expiry-aware:
  -- a lapsed pass collapses to free = rank 0). The FOR UPDATE serialises
  -- concurrent grants for the same user so two upgrades can't both read a
  -- stale rank and both apply.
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

  -- MONOTONIC GUARD: never downgrade. A stored target now below the user's
  -- current active tier means this order was superseded by a later change
  -- (e.g. an old lower-tier order paid after the account already advanced).
  -- Capture the payment for a manual refund; apply nothing.
  if v_purchase.target_rank < v_cur_rank then
    update public.credit_purchases
       set status = 'superseded',
           razorpay_payment_id = p_payment_id,
           webhook_event_id = p_webhook_event_id,
           paid_at = now()
     where id = p_purchase_id;
    return 'superseded';
  end if;

  -- Apply: tier -> target, expiry stacks (max(current, now) + days), credits
  -- add the full stored allocation on top (existing balance + top-ups kept).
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

  return 'granted';
end;
$$;

revoke all on function public.grant_razorpay_plan(uuid, text, text, uuid) from public;
grant execute on function public.grant_razorpay_plan(uuid, text, text, uuid) to service_role;
