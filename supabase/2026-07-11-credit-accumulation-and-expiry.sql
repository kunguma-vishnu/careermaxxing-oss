-- Migration 2026-07-11: Credit accumulation + pass-expiry enforcement (Phase 1).
-- Run in the Supabase SQL editor (after 2026-07-10-razorpay-phase3-atomic-grants.sql).
--
-- Why: `grant_razorpay_pass` (2026-07-10 migration) OVERWRITES the credit
-- balance (`balance = p_credits`) instead of adding to it, so a user with
-- leftover credits who buys a pass loses them. It also sets
-- `tier_renews_at = p_renews_at` unconditionally, so re-purchasing a pass
-- while one is still active RESETS the expiry to "now + N days" instead of
-- stacking on top of the remaining time, and nothing anywhere ever reads
-- `tier_renews_at` to gate access once it's in the past — a pass grants
-- paid access forever. See MVP_RELEASE_BUGFIX_PLAN.md §2 Bug 1 / §6a for the
-- full root-cause writeup.
--
-- This migration ONLY changes:
--   1. The credits UPDATE: `=` -> `+=` (additive, matches
--      `grant_razorpay_topup`'s already-correct pattern).
--   2. `balance_limit`: also additive (`balance_limit = balance_limit +
--      p_credits`), so it keeps tracking the cumulative pool rather than
--      being clobbered to the last purchase's face value.
--   3. Expiry: computed in SQL as
--      `greatest(coalesce(tier_renews_at, now()), now()) + (p_days || ' days')::interval`
--      so re-purchasing an active pass EXTENDS it, buying after expiry starts
--      a fresh `now() + days` window, and — because this is a single
--      self-referencing UPDATE statement (same pattern `grant_razorpay_topup`
--      already relies on for `balance = balance + n`) — concurrent grants to
--      the same user's profile row serialize on Postgres's row lock instead
--      of racing a read-then-write in application code.
--
-- To compute "current expiry + N days" in SQL (rather than "now + N days"
-- computed once in the webhook route, which cannot correctly stack), the
-- function needs the pass LENGTH, not just a precomputed target timestamp.
-- The `p_renews_at timestamptz` parameter is therefore replaced with
-- `p_days int`. Because Postgres identifies a function by its full
-- (name, argument-types) signature, `create or replace function` with a
-- different parameter list does NOT replace the old-signature function — it
-- would silently leave the old overwrite-semantics version callable
-- alongside the new one. The old-signature function is explicitly dropped
-- below before creating the new one.
--
-- Preserved unchanged (do not touch without re-reading
-- 2026-07-10-razorpay-phase3-atomic-grants.sql's contract comment first):
--   - `select ... for update` row lock on the credit_purchases row (blocks a
--     concurrent/retried delivery of the same webhook event).
--   - `source = 'razorpay'` / `kind = 'pass'` / `user_id` match guards.
--   - the `status = 'paid'` + same-payment-id -> 'already_processed' no-op,
--     and the "already paid with a DIFFERENT payment id" hard failure.
--   - the `status <> 'created'` hard failure.
--   - the credit_purchases row is still flipped to `status = 'paid'` with
--     `razorpay_payment_id` / `webhook_event_id` recorded, in the same place
--     in the transaction.
--   - only service_role may execute it.
-- The webhook route (`app/api/billing/webhook/route.ts`) is updated in the
-- same change to call this function with `p_days: pass.days` instead of a
-- precomputed `p_renews_at`; the row lock / idempotency / status-transition
-- logic in the route itself is untouched.

drop function if exists public.grant_razorpay_pass(uuid, text, text, uuid, text, int, timestamptz);

create or replace function public.grant_razorpay_pass(
  p_purchase_id uuid,
  p_payment_id text,
  p_webhook_event_id text,
  p_user_id uuid,
  p_tier_id text,
  p_credits int,
  p_days int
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
     or p_user_id is null or p_tier_id is null or p_credits is null or p_days is null then
    raise exception 'grant_razorpay_pass: missing required argument';
  end if;
  if p_credits < 0 then
    raise exception 'grant_razorpay_pass: invalid credits %', p_credits;
  end if;
  if p_days <= 0 then
    raise exception 'grant_razorpay_pass: invalid days %', p_days;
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

  -- Self-referencing UPDATE: `tier_renews_at` and the credits below are both
  -- read-and-written in ONE UPDATE statement each, so Postgres's row lock
  -- (taken by the UPDATE itself) makes concurrent grants to the same user
  -- serialize instead of racing a read-then-write. A lapsed/never-set expiry
  -- (`tier_renews_at` null or in the past) starts fresh from `now()`; a still
  -- -active pass extends from its current expiry.
  update public.profiles
     set tier = p_tier_id,
         plan_kind = 'pass',
         subscription_status = 'active',
         tier_renews_at = greatest(coalesce(tier_renews_at, now()), now()) + (p_days || ' days')::interval,
         last_payment_id = p_purchase_id
   where id = p_user_id;

  if not found then
    raise exception 'grant_razorpay_pass: profile for user % not found', p_user_id;
  end if;

  -- Additive, same pattern as grant_razorpay_topup: never overwrite leftover
  -- balance. balance_limit tracks the same cumulative pool.
  update public.credits
     set balance = balance + p_credits,
         balance_limit = balance_limit + p_credits,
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

revoke all on function public.grant_razorpay_pass(uuid, text, text, uuid, text, int, int) from public;
grant execute on function public.grant_razorpay_pass(uuid, text, text, uuid, text, int, int) to service_role;
