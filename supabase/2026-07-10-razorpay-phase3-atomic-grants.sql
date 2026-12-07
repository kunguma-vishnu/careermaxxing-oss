-- Migration 2026-07-10: Razorpay Phase 3 — atomic entitlement grants.
-- Run in the Supabase SQL editor (after the three 2026-07-09 migrations).
--
-- Why: the webhook route previously granted a paid pass with three separate
-- UPDATEs (profiles, then credits, then credit_purchases), with only a
-- best-effort compensation on the credit_purchases row if a later step
-- failed. A crash between steps could leave profiles/credits inconsistent
-- with the purchase record. Top-ups used a read-then-write on
-- credits.balance, which can lose an increment if two paid top-ups for the
-- same user are processed concurrently. This migration moves both grants
-- into single SECURITY DEFINER Postgres functions so each grant is one
-- atomic transaction: it either fully applies or fully rolls back, and the
-- credits increment is a single UPDATE (no read-modify-write) so concurrent
-- top-ups can't clobber each other.
--
-- Both functions:
--   - lock the credit_purchases row (SELECT ... FOR UPDATE) so a concurrent
--     retry of the same webhook event serializes behind the first attempt
--     instead of racing it
--   - require source = 'razorpay' (never grant a stub-era row)
--   - if the purchase is already 'paid' with the SAME payment id, return
--     'already_processed' (idempotent no-op — the caller treats this as
--     success without granting twice)
--   - otherwise require status = 'created' before granting
--   - take tier id / credits / expiry / reference id as explicit
--     caller-supplied parameters, recomputed server-side by the webhook
--     route from lib/pricing.ts — never from Razorpay `notes`
--
-- Only the service_role should ever call these (the webhook route, via
-- createServiceClient()) — they take an arbitrary p_user_id/p_credits and
-- must never be reachable from the anon/authenticated Postgres roles.

-- ========== 1) Atomic 30-day pass grant ==========
create or replace function public.grant_razorpay_pass(
  p_purchase_id uuid,
  p_payment_id text,
  p_webhook_event_id text,
  p_user_id uuid,
  p_tier_id text,
  p_credits int,
  p_renews_at timestamptz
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
     or p_user_id is null or p_tier_id is null or p_credits is null or p_renews_at is null then
    raise exception 'grant_razorpay_pass: missing required argument';
  end if;
  if p_credits < 0 then
    raise exception 'grant_razorpay_pass: invalid credits %', p_credits;
  end if;

  -- Lock this purchase row for the rest of the transaction. A concurrent
  -- delivery of the same (or a retried) webhook event blocks here until
  -- this transaction commits or rolls back, then re-evaluates the checks
  -- below against the post-commit row — no lost updates, no double grant.
  select * into v_purchase
    from public.credit_purchases
   where id = p_purchase_id
   for update;

  if not found then
    raise exception 'grant_razorpay_pass: purchase % not found', p_purchase_id;
  end if;

  if v_purchase.source <> 'razorpay' then
    raise exception 'grant_razorpay_pass: purchase % has source %, expected razorpay', p_purchase_id, v_purchase.source;
  end if;

  if v_purchase.kind <> 'pass' then
    raise exception 'grant_razorpay_pass: purchase % has kind %, expected pass', p_purchase_id, v_purchase.kind;
  end if;

  if v_purchase.user_id <> p_user_id then
    raise exception 'grant_razorpay_pass: purchase % belongs to a different user than expected', p_purchase_id;
  end if;

  if v_purchase.status = 'paid' then
    if v_purchase.razorpay_payment_id = p_payment_id then
      return 'already_processed';
    end if;
    raise exception 'grant_razorpay_pass: purchase % already paid with a different payment id (% vs %)',
      p_purchase_id, v_purchase.razorpay_payment_id, p_payment_id;
  end if;

  if v_purchase.status <> 'created' then
    raise exception 'grant_razorpay_pass: purchase % has status %, expected created', p_purchase_id, v_purchase.status;
  end if;

  update public.profiles
     set tier = p_tier_id,
         plan_kind = 'pass',
         subscription_status = 'active',
         tier_renews_at = p_renews_at,
         last_payment_id = p_purchase_id
   where id = p_user_id;

  if not found then
    raise exception 'grant_razorpay_pass: profile for user % not found', p_user_id;
  end if;

  update public.credits
     set balance = p_credits,
         balance_limit = p_credits,
         updated_at = now()
   where user_id = p_user_id;

  if not found then
    raise exception 'grant_razorpay_pass: credits row for user % not found', p_user_id;
  end if;

  update public.credit_purchases
     set status = 'paid',
         razorpay_payment_id = p_payment_id,
         webhook_event_id = p_webhook_event_id
   where id = p_purchase_id;

  return 'granted';
end;
$$;

revoke all on function public.grant_razorpay_pass(uuid, text, text, uuid, text, int, timestamptz) from public;
grant execute on function public.grant_razorpay_pass(uuid, text, text, uuid, text, int, timestamptz) to service_role;

-- ========== 2) Atomic top-up grant ==========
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

  if v_purchase.status <> 'created' then
    raise exception 'grant_razorpay_topup: purchase % has status %, expected created', p_purchase_id, v_purchase.status;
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
