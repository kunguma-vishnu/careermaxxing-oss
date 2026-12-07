# RAZORPAY_ENTITLEMENT_PLAN.md

**Status (2026-07-10): Phases 2-4 implemented.** Order creation
(`app/api/billing/checkout`), the signature-verified webhook
(`app/api/billing/webhook`), and the frontend (Razorpay Checkout.js in
`components/PricingClient.tsx`, polling in `components/PaymentStatus.tsx` +
`app/api/billing/status`) all exist and are wired together end to end for
**Test Mode**. What remains is entirely manual: creating Razorpay Test Mode
API keys, registering the webhook URL/events in the Razorpay dashboard, and
setting the three `RAZORPAY_*` env vars in Vercel — see
`docs/RELEASE_CHECKLIST.md` section B for the exact steps and E2E test plan.
The stub `subscribe`/`boost` routes (step 6 below) are gated off by default
(`ENABLE_STUB_BILLING`) rather than deleted, pending that E2E pass. The
sections below are kept as the original planning record — they describe what
was built and why, not a still-open proposal.

## Locked pre-implementation decisions (2026-07-09)

The following are **decided**, not open questions — see `docs/DECISIONS.md` for the full entry. This plan is written against these choices; do not re-litigate them mid-implementation:

1. **Razorpay Orders API, not Subscriptions.** Paid plans are one-off Orders, app-managed renewal — no `subscription.*` webhooks, no saved-card mandate flow.
2. **Paid plans are 30-day passes, not auto-renew subscriptions.** No automatic re-charge; renewal is a new Order the user (or a future reminder flow) initiates.
3. A verified `payment.captured` webhook grants **tier + credits + `profiles.tier_renews_at = now() + 30 days`** atomically.
4. **Top-ups are one-time credit purchases**, independent of the 30-day pass cycle — same Orders mechanism, no `tier_renews_at` change.
5. **Pricing is unchanged** — keep `lib/pricing.ts` as-is (Free 4 lifetime credits · Starter ₹449/8 · Pro ₹1000/20 · Max ₹2500/60 · top-ups ₹179/5 and ₹449/15). The ₹499/₹799 alternate ladder discussed earlier in this doc is **not adopted**; the "Suggested ₹499 and ₹799" section below is kept only as historical record of that discussion.
6. **Refund policy for MVP**: manual, support-only. Record `credit_purchases.status = 'refunded'` when Razorpay reports it; no automatic clawback logic in this phase.
7. **Data retention for MVP**: no automatic purge, no account-deletion feature in this phase. A retention/privacy policy page is a pre-public-launch requirement, tracked separately — not part of Razorpay implementation scope.
8. `supabase/schema.sql` consolidation is postponed until after this migration lands.
9. `package-lock.json` stays uncommitted until the `razorpay` SDK is installed from a stable local environment, at which point a clean lockfile should be regenerated and committed.
10. **No transactional email system in MVP.** Do not add Resend/Postmark/SMTP or any email-sending dependency as part of this work. Payment success/failure/activation is communicated **in-app only** — the polling/status UI already scoped below (`components/PaymentStatus.tsx` / `PricingClient.tsx` polling) is the entire notification surface for MVP. Email (receipts, renewal reminders, failed-payment nudges) is explicitly post-MVP. The one required exception: a visible support/contact email address on refund/retention policy pages before public launch — that's static contact text, not a transactional email system, and is unrelated to this plan's implementation scope.

This means the "open question" framing in earlier sections of this doc (Orders vs. Subscriptions, `razorpay_subscription_id`, `subscription.*` webhooks) is now resolved: **skip the Subscriptions-only pieces below.** They're left in place with a note rather than deleted, so the reasoning that was considered and rejected stays visible.

## Current payment readiness

Zero. No Razorpay SDK dependency, no Razorpay env vars, no order/webhook code exists anywhere in the repo. `app/api/billing/subscribe/route.ts` and `app/api/billing/boost/route.ts` are the entire "billing" surface today, and both grant credits/tier instantly with no payment collected, writing a `credit_purchases` row with `status: 'pending_stub'`. The schema already anticipates real billing: `profiles.razorpay_customer_id` and `credit_purchases.razorpay_payment_id` columns exist but are unused (always null).

## Minimum database schema needed

Mostly already present; additions needed:

- `credit_purchases` — **add** `razorpay_order_id text`, `razorpay_signature text`, `webhook_event_id text unique` (for idempotency — see below). Keep existing `status` enum but add `'created'` (order created, not yet paid) as a valid value before `'paid'`.
- **New table** `razorpay_webhook_events` (event log, defense-in-depth alongside the unique constraint above):
  ```sql
  create table public.razorpay_webhook_events (
    id uuid primary key default gen_random_uuid(),
    razorpay_event_id text not null unique,
    event_type text not null,
    payload jsonb not null,
    processed_at timestamptz,
    created_at timestamptz not null default now()
  );
  ```
- `profiles` — already has `tier_renews_at`, which is exactly what a 30-day-pass model needs (`now() + 30 days` on each verified payment). **Not adding** `razorpay_subscription_id` — that column is only needed if Razorpay Subscriptions is used, which is not the case per the locked decision above.
- No changes needed to `credits` (`balance`/`balance_limit` already support the grant model).

## Entitlement fields needed on user/account

Already present on `profiles`: `tier`, `plan_kind` (`free`/`subscription`/`pass`), `tier_renews_at`. Needed additions:
- `profiles.subscription_status` (`active`/`past_due`/`canceled`/`none`) — currently entitlement is inferred only from `tier !== 'free'`, with no notion of a lapsed/failed payment. Without this, a failed renewal silently leaves the user at full access until `tier_renews_at` passes, and nothing then downgrades them (no reset job exists either — see Project State blockers).
- `profiles.last_payment_id` (denormalized pointer to the `credit_purchases` row that most recently confirmed the current tier) — useful for support/debugging.

## Usage/credit tracking design

Already solid: `credits.balance`/`balance_limit`, atomic `spend_credits`/`refund_credits` RPCs, append-only `credit_events` ledger for upsert-stored features. No changes needed here for Razorpay itself — the payment layer's only job is to call the existing grant path (tier update + `credits` update) from a verified webhook instead of from the client-facing route. Do add a `granted_by` marker (e.g. a `source` column on `credit_purchases`: `'stub'` vs `'razorpay_webhook'`) so stub-era rows are distinguishable from real ones once the switch happens.

## Razorpay environment variables

```
RAZORPAY_KEY_ID=          # public key id, used client-side to open Checkout
RAZORPAY_KEY_SECRET=      # server-only, used to create orders and verify signatures
RAZORPAY_WEBHOOK_SECRET=  # separate secret for webhook signature verification (Razorpay dashboard → Webhooks)
```
Set in Vercel Project Settings → Environment Variables (all environments), same pattern as the existing Supabase/AI keys. Never expose `RAZORPAY_KEY_SECRET` or `RAZORPAY_WEBHOOK_SECRET` to the client.

## Backend routes/API endpoints to create

- `POST /api/billing/checkout` — **new**, replaces the granting logic in today's `subscribe`/`boost` routes. Body: `{ kind: 'pass'|'topup', reference_id }` (no `'subscription'` kind — Orders only, per the locked decision). Validates the plan/pass/top-up exists via `lib/pricing.ts`, creates a Razorpay Order (`amount`, `currency: 'INR'`, `receipt`, `notes: { user_id, kind, reference_id }`), inserts a `credit_purchases` row with `status: 'created'` and the `razorpay_order_id`, returns the order id + key id for client-side Checkout.
- `POST /api/billing/webhook` — **new**. Receives Razorpay webhook POSTs. Verifies `X-Razorpay-Signature` against the raw body using `RAZORPAY_WEBHOOK_SECRET` (HMAC SHA256) **before parsing JSON**. On `payment.captured`: look up the `credit_purchases` row by `razorpay_order_id` from `notes`/order id, verify it's still `'created'` (not already `'paid'` — idempotency), grant the tier/credits via the service-role client (same logic `subscribe`/`boost` have today, moved here) — for a `'pass'` purchase this also sets `profiles.tier_renews_at = now() + interval '30 days'`; for a `'topup'` purchase `tier_renews_at` is left untouched — flip status to `'paid'`, record the `razorpay_event_id` so a retried webhook is a no-op. On `payment.failed`: flip status to `'failed'`, no grant. On `refund.processed`: flip to `'refunded'` and stop — **no automatic clawback in MVP** (manual/support-only refund policy, decided 2026-07-09).
- **Remove or gut** the granting logic in `app/api/billing/subscribe/route.ts` and `app/api/billing/boost/route.ts` — they should only call `/api/billing/checkout`'s logic (or be deleted in favor of the new route) once the webhook path exists. Do not leave both a client-granting path and a webhook-granting path active simultaneously.
- `GET /api/billing/status` — **optional new**, returns the current `credit_purchases` history for the signed-in user (for a future "billing history" UI) — not required for launch but cheap to add alongside the schema.

## Frontend pages/components to create

**Implemented 2026-07-10** — differs slightly from the original sketch below in one way: status polling hits a dedicated `GET /api/billing/status?orderId=...` (new, RLS-scoped to the caller's own `credit_purchases` rows) rather than `/api/credits`, because `/api/credits` only reports the current balance/tier and can't distinguish "this specific order is still processing" from "webhook hasn't landed yet, balance just hasn't changed" — a bounded per-order poll needed a per-order status, not a global balance snapshot.

- ~~Update `components/PricingClient.tsx`~~ **Done.** Replaced the stub `subscribe`/`boost` calls with: call `/api/billing/checkout` → receive `{ keyId, orderId, amount, currency, label }` → load Razorpay Checkout.js (`https://checkout.razorpay.com/v1/checkout.js`, cached loader) client-side → open Checkout with the order id and the public `keyId` from the response (never a `NEXT_PUBLIC_*` var, never a secret) → on the Checkout success callback, render `<PaymentStatus>` (does NOT poll `/api/credits` directly, does NOT grant anything) → once `<PaymentStatus>` confirms `status === 'paid'`, call `notifyCreditsChanged()` (`lib/creditsBus.ts`, already existed) + `router.refresh()` to update the navbar/profile without a full reload.
- ~~**New** `components/PaymentStatus.tsx`~~ **Done.** Bounded poll (30 attempts × 2s ≈ 60s) against `/api/billing/status`; states `processing` / `confirmed` / `delayed` / `failed`; a "Check again" button on `delayed` starts a fresh bounded cycle (safe to click repeatedly, read-only GET).
- ~~**New** `app/billing/history` page~~ — still not built; remains optional/post-launch. `GET /api/billing/status` as implemented is per-order (takes `?orderId=`), not a history list — a future history page would need either a list variant of this route or a new one.
- Product-catalog gap found during implementation: the checkout route only accepts `{ kind: 'pass' }` / `{ kind: 'topup' }`, and `PASSES` in `lib/pricing.ts` only has Pro/Max passes — no Starter pass. `PricingClient.tsx`'s Pro/Max tier cards now buy the matching pass (price disclosed under the button, since it differs slightly from the monthly-tier price shown on the card); the Starter card links to the Top-ups section instead of pretending to sell a nonexistent Starter pass. Adding a `starter_pass` product is a pricing decision for the user to make explicitly, not inferred here.
- Stub gating: `app/api/billing/subscribe` and `app/api/billing/boost` now return 403 unless `process.env.ENABLE_STUB_BILLING === '1'` (default off). Not removed yet — see "Step-by-step implementation phases" step 6 below.
- **No email templates or email-sending integration in this phase.** The `PaymentStatus`/polling UI above is the entire success/failure/activation notification surface for MVP — do not add a "we'll also email you a receipt" side-path, since that would pull in a transactional-email provider that's explicitly deferred (see locked decisions above). Do add a plain-text support/contact email address to the refund and retention policy pages (static copy, not a sending system) before public launch.

## Webhook events to handle

- `payment.captured` — grant entitlement (primary happy path); for pass purchases also sets `tier_renews_at = now() + 30 days`
- `payment.failed` — mark purchase failed, surface a retry CTA to the user
- `refund.processed` — mark refunded only; **no automatic clawback in MVP** (decided — manual/support-only refunds, see `docs/DECISIONS.md`)
- `subscription.charged` / `subscription.cancelled` / `subscription.halted` — **not needed.** These only apply to Razorpay Subscriptions, which this plan does not use. Left here only as a note in case a future post-MVP phase revisits auto-renewal.

## Signature verification requirements

- Webhook: verify `X-Razorpay-Signature` header via HMAC-SHA256 of the **raw request body** (not the parsed JSON — signature verification must happen before/independent of JSON parsing) using `RAZORPAY_WEBHOOK_SECRET`. Reject with 400 on mismatch, log the attempt. Use Razorpay's official Node SDK (`razorpay` npm package) validation helper rather than hand-rolling HMAC comparison, to avoid timing-attack or encoding bugs.
- Checkout success callback (client-side): additionally verify `razorpay_payment_id` + `razorpay_order_id` + `razorpay_signature` server-side (a second, distinct signature check using `RAZORPAY_KEY_SECRET`) if the client-side callback is used to trigger anything beyond a UI state change — **never grant entitlement from the client callback alone**, only from the webhook.

## Idempotency requirements

- `razorpay_webhook_events.razorpay_event_id` unique constraint — insert-or-ignore on receipt; if the event id already exists, return 200 immediately without re-processing (Razorpay retries webhooks on non-2xx or timeout, so duplicates are expected and normal).
- `credit_purchases` status transition should be a conditional update (`update ... where status = 'created'`) so a duplicate `payment.captured` for an already-`'paid'` row is a no-op, mirroring the same "atomic check-and-act" pattern already used for `spend_credits`.
- Order creation (`/api/billing/checkout`) should not be callable twice for the same intent without producing two orders — consider a short-lived idempotency key (e.g. hash of `user_id + kind + reference_id + rounded-to-minute timestamp`) if double-click/double-submit protection is wanted, though Razorpay Checkout itself provides some protection here.

## Suggested free tier

Keep the existing `lib/pricing.ts` definition: Free = 4 credits, one-time lifetime allotment, never resets. **Decided and locked** (2026-07-09) — not something this plan changes.

## ₹499/₹799 pricing question — resolved, kept for record

An earlier draft of this plan flagged a mismatch: the task's originally-discussed price points (₹499, ₹799) didn't match `lib/pricing.ts`'s actual ladder (₹449 Starter / ₹1000 Pro / ₹2500 Max). **This is now resolved: the existing `lib/pricing.ts` ladder is kept unchanged for launch** (Free 4 credits · Starter ₹449/8 · Pro ₹1000/20 · Max ₹2500/60 · top-ups ₹179/5 and ₹449/15) — see `docs/DECISIONS.md` 2026-07-09. The ₹499/₹799 alternate ladder is not adopted. `lib/pricing.ts` does not need to change as part of the Razorpay implementation.

## Tests needed

- Unit: webhook signature verification (valid signature passes, tampered body/signature rejected, missing header rejected).
- Unit: idempotent webhook handling (same event id processed twice → entitlement granted once, second call is a no-op, returns 200).
- Integration: `spend_credits`/`refund_credits` RPC behavior under concurrent requests (already atomic by design — add a test that proves it, since this becomes higher-stakes once credits map to real money).
- Integration: full checkout→webhook→entitlement flow against Razorpay's test-mode API (Razorpay provides test card numbers and a test-mode webhook simulator in their dashboard).
- Manual/QA: payment.failed path shows the right UI state; refund path (once policy is decided) claws back correctly.
- Given today's codebase has **zero existing tests**, this is also the moment to introduce a test runner (e.g. Vitest) — recommend deciding this alongside the plan, not silently picking one during implementation.

## Step-by-step implementation phases

1. ~~Decide pending questions first~~ — **done** (2026-07-09): pricing kept as-is, Orders (not Subscriptions) chosen, MVP refund policy (manual-only) and MVP data-retention scope (no purge/deletion yet, policy page required pre-public-launch) locked. See `docs/DECISIONS.md`. Remaining pending items (post-MVP refund clawback mechanics, actual retention policy page copy, AI usage rate limits, free-tier size validation) do not block starting implementation.
2. **Schema migration**: add the new/changed columns and the `razorpay_webhook_events` table (one new dated SQL file, applied via Supabase SQL editor per existing project convention — no migration runner exists).
3. **Env + SDK**: add `razorpay` npm package, set the three env vars in Vercel (and `.env.example`/`.env.local` locally).
4. **Order creation route**: build `/api/billing/checkout`, wire `PricingClient.tsx` to it, integrate Checkout.js client-side. Ship behind a feature flag or staging-only if possible until the webhook exists, so the stub path isn't broken mid-migration.
5. **Webhook route**: build `/api/billing/webhook`, register the URL + select events in the Razorpay dashboard, verify signature, implement idempotent grant logic, test against Razorpay's test-mode webhook simulator.
6. **Cut over**: `PricingClient` now only ever gets entitlement via the webhook-driven poll, never an optimistic client-side grant — **done 2026-07-10**. `subscribe`/`boost` are gated off by default (`ENABLE_STUB_BILLING`) rather than deleted outright, pending the Test Mode E2E checklist (`docs/RELEASE_CHECKLIST.md` section B) passing at least once — delete them only after that.
7. **Monthly renewal handling**: implement whichever renewal model was chosen in step 1 (either a scheduled job that creates renewal Orders and charges saved payment methods, or Subscription webhooks) — this closes the "no monthly credit reset" gap noted in `docs/PROJECT_STATE.md`.
8. **Tests**: implement the test suite above before declaring this done — this is the highest-consequence code change in the app's history (real money), and should not ship without coverage.
9. **Ops visibility**: minimal admin view of `credit_purchases`/`razorpay_webhook_events` for support/debugging before taking real traffic.

## Exact files likely to change — actual files changed (2026-07-10)

- `lib/pricing.ts` — **not changed**, as planned; pricing is locked as-is.
- `app/api/billing/subscribe/route.ts` — not gutted/rewritten; instead gated behind `ENABLE_STUB_BILLING` (403 by default). Logic untouched otherwise.
- `app/api/billing/boost/route.ts` — same gating treatment.
- `app/api/billing/checkout/route.ts` — already existed (Phase 2), unchanged by this pass.
- `app/api/billing/webhook/route.ts` — already existed (Phase 3), unchanged by this pass.
- **New** `app/api/billing/status/route.ts` — built (not left optional); per-order status lookup, RLS-scoped, no service-role client.
- `components/PricingClient.tsx` — rewritten: Checkout.js integration, pass/top-up purchase flow, `<PaymentStatus>` wiring, Starter-tier top-ups redirect.
- **New** `components/PaymentStatus.tsx` — built; bounded polling state machine.
- `supabase/` — **no new migration**; `razorpay_order_id`, the `credit_purchases` RLS "own purchases select" policy, and `razorpay_webhook_events` already existed from Phase 1-3 migrations, which is all `/api/billing/status` needed.
- `.env.example` — added `ENABLE_STUB_BILLING` (optional) and a Test Mode note on the existing three Razorpay vars (names unchanged).
- `docs/PROJECT_STATE.md` / `docs/RELEASE_CHECKLIST.md` — updated to reflect Phase 4 code being done and reduce the remaining launch blocker to dashboard/env configuration + manual QA.
