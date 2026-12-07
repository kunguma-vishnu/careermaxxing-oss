-- Migration 2026-07-31: checkout-abandonment cancel mechanism.
-- Run in the Supabase SQL editor AFTER 2026-07-30-razorpay-failed-attempt-grant.sql.
--
-- Bug: closing the Razorpay Checkout modal (PricingClient.tsx `ondismiss`)
-- cancelled nothing server-side. The credit_purchases row stayed 'created',
-- and the one-open-plan-order unique index + the checkout route's own
-- pre-check (app/api/billing/checkout/route.ts) returned a 409
-- PENDING_PLAN_ORDER for up to PLAN_ORDER_TTL_MINUTES (15) with no way for
-- the user to cancel and start a fresh attempt. Top-ups have no such unique
-- index, so they were never blocked this way.
--
-- Fix: a new terminal status 'cancelled', set by the new
-- POST /api/billing/checkout/cancel route when the user dismisses the modal.
-- 'cancelled' is deliberately distinct from 'expired' — 'expired' is the
-- existing server-side TTL sweep (a row nobody touched in 15+ minutes);
-- 'cancelled' is an explicit user action and can happen immediately.
--
-- Race safety (mirrors the 2026-07-30 failed-attempt-grant precedent
-- exactly): the cancel route only flips a row FROM 'created' (conditional
-- UPDATE), so it can never regress an already-'paid'/'superseded' row. But a
-- signature-verified payment.captured can still legitimately arrive AFTER a
-- row was marked 'cancelled' (e.g. a redirect-based payment method that
-- completes after the user already closed the modal) — that is real money
-- and must be granted, not stranded. So both grant RPCs below, and the
-- webhook route's app-level status gate, now treat 'cancelled' exactly like
-- 'failed': grantable, but only from 'created'/'failed'/'cancelled', never
-- from any other status.
--
-- Deploy the code (app/api/billing/webhook/route.ts's handlePaymentCaptured,
-- app/api/billing/checkout/cancel/route.ts) AFTER applying this migration —
-- old code + new functions is safe (route still rejects 'cancelled' until
-- deployed); new code + old functions just means 'cancelled' isn't yet a
-- valid credit_purchases.status value, so the cancel route's UPDATE would
-- fail the check constraint (a clear DB error, not silent data corruption).

-- ========== 1) credit_purchases: allow 'cancelled' status ==========
alter table public.credit_purchases drop constraint if exists credit_purchases_status_check;
alter table public.credit_purchases add constraint credit_purchases_status_check
  check (status in ('created', 'pending_stub', 'paid', 'failed', 'refunded', 'expired', 'superseded', 'cancelled'));

-- ========== 2) grant_razorpay_plan: allow 'cancelled' -> 'paid' ==========
-- Identical to the 2026-07-30-razorpay-failed-attempt-grant.sql definition
-- except the status precondition (see header above).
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

  -- 'failed' and 'cancelled' are both grantable alongside 'created': neither
  -- can mean anything except "an earlier client-side outcome on this same
  -- open order" (see migration headers) — a signature-verified capture
  -- overrides both. Anything else ('refunded', 'pending_stub', ...) is still
  -- an anomaly.
  if v_purchase.status not in ('created', 'failed', 'cancelled') then
    raise exception 'grant_razorpay_plan: purchase % has status %, expected created, failed, or cancelled', p_purchase_id, v_purchase.status;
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

  return 'granted';
end;
$$;

revoke all on function public.grant_razorpay_plan(uuid, text, text, uuid) from public;
grant execute on function public.grant_razorpay_plan(uuid, text, text, uuid) to service_role;

-- ========== 3) grant_razorpay_topup: allow 'cancelled' -> 'paid' ==========
-- Identical to the 2026-07-30-razorpay-failed-attempt-grant.sql definition
-- except the status precondition (see header above).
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

  -- 'failed' and 'cancelled' are both grantable alongside 'created' — see
  -- migration headers. Anything else is still an anomaly.
  if v_purchase.status not in ('created', 'failed', 'cancelled') then
    raise exception 'grant_razorpay_topup: purchase % has status %, expected created, failed, or cancelled', p_purchase_id, v_purchase.status;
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

  return 'granted';
end;
$$;

revoke all on function public.grant_razorpay_topup(uuid, text, text, uuid, int) from public;
grant execute on function public.grant_razorpay_topup(uuid, text, text, uuid, int) to service_role;
