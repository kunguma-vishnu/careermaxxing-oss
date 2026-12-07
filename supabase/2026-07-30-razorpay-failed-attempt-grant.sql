-- Migration 2026-07-30: accept a signature-verified capture on a purchase row
-- already marked 'failed' (failed-attempt-then-success on the SAME order).
-- Run in the Supabase SQL editor AFTER 2026-07-16-plan-upgrades.sql.
--
-- Why: Razorpay Checkout allows more than one payment attempt against a
-- single order. If attempt 1 fails, the payment.failed webhook marks the
-- credit_purchases row status = 'failed'. If a later attempt on the SAME
-- order then succeeds (Checkout's native in-modal retry — now also disabled
-- client-side in components/PricingClient.tsx, this migration is the
-- defense-in-depth layer), the payment.captured webhook arrives against a row
-- whose status is 'failed' — and both grant functions below previously
-- required status = 'created' and raised, so every retry of the delivery
-- failed too: the customer was CHARGED but never granted, forever.
--
-- The fix: treat 'failed' exactly like 'created' when a capture arrives. A
-- signature-verified payment.captured event is authoritative proof of payment
-- regardless of whether an earlier attempt on the order failed first.
--
-- Why this is safe:
--   * 'failed' is only ever set by the webhook's payment.failed handler, and
--     ONLY from 'created' (conditional UPDATE ... where status = 'created',
--     app/api/billing/webhook/route.ts handlePaymentFailed) — so a 'failed'
--     row means precisely "an earlier attempt on this open order failed",
--     never "a paid/refunded/expired order regressed".
--   * Out-of-order delivery (captured first, failed second) cannot undo a
--     grant: the failed handler's UPDATE matches status = 'created' only, so
--     it no-ops against a 'paid' row.
--   * Every other invariant is preserved verbatim: FOR UPDATE row lock,
--     already_processed same-payment idempotency, different-payment-id
--     anomaly raise, source/kind/user guards, superseded/expired handling and
--     the MONOTONIC never-downgrade guard (grant_razorpay_plan), additive
--     single-UPDATE credits. The ONLY change in each function is the final
--     status precondition: status <> 'created' -> status not in
--     ('created', 'failed').
--
-- Paired with the same-day webhook route change (handlePaymentCaptured's
-- route-level status gate learns the same 'failed' acceptance) — deploy the
-- code AFTER applying this migration; the old code + new functions is safe
-- (route still rejects 'failed' earlier), new code + old functions just
-- keeps the current failure mode until this runs.
--
-- grant_razorpay_pass (legacy, 2026-07-11 definition) is deliberately NOT
-- touched: the live webhook path fulfils kind='pass' via grant_razorpay_plan
-- only; the pass function is kept untouched for rollback.

-- ========== 1) grant_razorpay_plan: allow 'failed' -> 'paid' ==========
-- Identical to the 2026-07-16-plan-upgrades.sql definition except the status
-- precondition (see header).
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

  -- 'failed' is grantable alongside 'created': it can only mean an earlier
  -- attempt on this same open order failed (see migration header). Anything
  -- else ('refunded', 'pending_stub', ...) is still an anomaly.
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

-- ========== 2) grant_razorpay_topup: allow 'failed' -> 'paid' ==========
-- Identical to the 2026-07-10-razorpay-phase3-atomic-grants.sql definition
-- except the status precondition (see header).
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

  -- 'failed' is grantable alongside 'created': it can only mean an earlier
  -- attempt on this same open order failed (see migration header). Anything
  -- else is still an anomaly.
  if v_purchase.status not in ('created', 'failed') then
    raise exception 'grant_razorpay_topup: purchase % has status %, expected created or failed', p_purchase_id, v_purchase.status;
  end if;

  -- Single UPDATE ... SET balance = balance + n. Postgres takes the row
  -- lock for this UPDATE itself, so two concurrent top-ups for the same
  -- user serialize against each other here even though they lock different
  -- credit_purchases rows above — neither can read a stale balance.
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
