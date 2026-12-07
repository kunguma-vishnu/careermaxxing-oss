-- Migration 2026-07-09 (3rd): Razorpay Orders MVP — schema only.
-- Phase 1 of docs/plans/RAZORPAY_ENTITLEMENT_PLAN.md. No route/webhook code
-- depends on this yet; this migration just adds the columns/table so Phase 2
-- (checkout + webhook routes) has somewhere to write.
--
-- Locked decisions this migration is built against (see docs/DECISIONS.md,
-- 2026-07-09 Razorpay entry): Orders API only (no Subscriptions), paid plans
-- are app-managed 30-day passes, manual/support-only refunds (no clawback).
--
-- Run in the Supabase SQL editor.

-- ========== 1) credit_purchases: Razorpay order/payment tracking ==========
alter table public.credit_purchases add column if not exists razorpay_order_id text;
-- razorpay_payment_id already exists on this table (schema.sql) and is reused as-is.
alter table public.credit_purchases add column if not exists razorpay_signature text;
alter table public.credit_purchases add column if not exists webhook_event_id text;

-- Distinguishes stub-era rows (granted instantly, no payment) from rows that
-- will be granted by a verified Razorpay webhook once Phase 2 lands.
alter table public.credit_purchases add column if not exists source text not null default 'stub';
alter table public.credit_purchases drop constraint if exists credit_purchases_source_check;
alter table public.credit_purchases add constraint credit_purchases_source_check
  check (source in ('stub', 'razorpay'));

-- Idempotency: once a webhook event grants a purchase, its event id is
-- recorded here so a Razorpay retry of the same event can't double-process
-- this row. Defense-in-depth alongside the razorpay_webhook_events table
-- below, which is the primary dedupe mechanism.
create unique index if not exists credit_purchases_webhook_event_id_key
  on public.credit_purchases (webhook_event_id)
  where webhook_event_id is not null;

-- Add 'created' (order created, not yet paid) as a valid pre-payment status,
-- ahead of 'paid'. Existing rows are all 'pending_stub' and unaffected.
alter table public.credit_purchases drop constraint if exists credit_purchases_status_check;
alter table public.credit_purchases add constraint credit_purchases_status_check
  check (status in ('created', 'pending_stub', 'paid', 'failed', 'refunded'));

-- ========== 2) profiles: entitlement/payment tracking ==========
-- Entitlement today is inferred only from tier != 'free'. subscription_status
-- gives a place to represent a lapsed/failed renewal once the webhook (Phase
-- 2+) and a renewal job (Phase 3+) exist; 'none' is the default for anyone
-- who has never held a paid tier, including all current users.
alter table public.profiles add column if not exists subscription_status text not null default 'none';
alter table public.profiles drop constraint if exists profiles_subscription_status_check;
alter table public.profiles add constraint profiles_subscription_status_check
  check (subscription_status in ('active', 'past_due', 'canceled', 'none'));

-- Denormalized pointer to the credit_purchases row that most recently
-- confirmed the user's current tier/credits — for support/debugging, not
-- used in any authorization check.
alter table public.profiles add column if not exists last_payment_id uuid
  references public.credit_purchases (id) on delete set null;

-- ========== 3) razorpay_webhook_events: idempotency log ==========
-- Primary defense against Razorpay's at-least-once webhook delivery:
-- insert-or-ignore on razorpay_event_id before processing an event; if the
-- insert conflicts, the event was already handled and this is a no-op 200.
create table if not exists public.razorpay_webhook_events (
  id uuid primary key default gen_random_uuid(),
  razorpay_event_id text not null unique,
  event_type text not null,
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.razorpay_webhook_events enable row level security;
-- No select/insert/update policies for anon or authenticated roles: this
-- table is written and read exclusively by the webhook route via the
-- service-role client (bypasses RLS by design), mirroring the pattern
-- already used for the public portfolio page in app/p/[slug]/page.tsx.
