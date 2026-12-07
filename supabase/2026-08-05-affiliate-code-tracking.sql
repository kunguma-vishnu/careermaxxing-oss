-- Migration 2026-08-05: Affiliate/partner referral tracking (manual payout).
-- Run in the Supabase SQL editor.
--
-- Purpose: track which signups came from a specific partner's link
-- (?aff=CODE) so total paid revenue attributable to that partner can be
-- queried on demand and settled manually (e.g. a flat % of billings). No
-- automated reward, no credit grant, no per-user generated code, no
-- attribution-window expiry.
--
-- Deliberately NOT the same mechanism as the referral-credit program
-- (referral_codes / referrals / apply_referral_reward, 2026-07-28): that
-- system rewards users for referring other users, requires the referrer to
-- be a registered user with a generated code, and has a 72-hour attribution
-- window. This is a fixed partner slug (assigned by the founder, not
-- generated), captured via a separate ?aff= param / cm_aff cookie, set once
-- on the referred user's profile and never overwritten, with no reward
-- logic attached at all.

begin;

alter table public.profiles
  add column if not exists affiliate_code text;

-- Defensive format check — lowercase slug, 3-24 chars. Keep in sync with
-- AFFILIATE_CODE_REGEX in lib/affiliate.ts if the shape ever changes.
alter table public.profiles
  drop constraint if exists profiles_affiliate_code_format;
alter table public.profiles
  add constraint profiles_affiliate_code_format
  check (affiliate_code is null or affiliate_code ~ '^[a-z0-9_-]{3,24}$');

create index if not exists profiles_affiliate_code_idx
  on public.profiles (affiliate_code) where affiliate_code is not null;

commit;
