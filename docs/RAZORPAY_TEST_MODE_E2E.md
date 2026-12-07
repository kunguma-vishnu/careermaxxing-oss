# Razorpay Test Mode — Minimal Manual E2E

Condensed, payment-minimized version of `RELEASE_CHECKLIST.md` §B's manual QA.
Everything the automated suite (`npm test`) already proves at the logic level is
**not** repeated here; this covers only what genuinely needs a live Razorpay +
Supabase round-trip. Run these **after** §B's dashboard/env configuration is
done (Test Mode keys, webhook registered for `payment.captured` /
`payment.failed` / `refund.processed`, `RAZORPAY_WEBHOOK_SECRET` set, redeployed).

Test Mode payments don't move real money, but each one is still manual effort
(dashboard test-card flow, waiting on the webhook, checking the DB), so this
plan uses the fewest payments that still give real confidence, and leans on
**DB inspection** and a **webhook replay** (both free, no card needed) instead
of a fresh payment wherever a scenario can be proven that way.

Use a [Razorpay test card](https://razorpay.com/docs/payments/payments/test-card-upi-details/).
Do **not** touch the dashboard Test/Live toggle — stay in Test Mode.

---

## Tier 1 — Mandatory before controlled beta

**1 real payment**, plus one free webhook replay and two free UI checks.

### Payment 1 — Failed attempt → successful Pro pass (covers A)

Proves the stale-callback / no-flicker fix on the real flow, and that a real
`payment.captured` event lands a correct grant. This is the one payment this
plan asks you to actually run; every other scenario below reuses its result
or is checked without a new charge.

- **Starting account state:** Free tier, note the current credit balance (call it `B0`).
- **Action:**
  1. `/pricing` → **Get Pro** → in Razorpay Checkout, use a **failing** test
     card (or cancel/close the modal) so the first attempt does not complete.
  2. Without reloading, click **Get Pro** again and pay with a **succeeding**
     test card.
- **Expected UI:**
  - After step 1: a "Payment failed. No charge was completed" (card decline) or
    "Payment cancelled. No charge was made." (dismiss) notice — **never** a
    false success.
  - After step 2: "Payment processing…" → **stable** "Payment confirmed"
    (no confirmed → processing → confirmed flicker), and the failure notice
    from step 1 is gone. Credits shown reflect **B0 + 20** exactly once.
- **Expected DB/account result (inspect directly, don't re-run a payment to check):**
  `profiles.tier = 'pro'`, `plan_kind = 'pass'`, `tier_renews_at ≈ now + 30d`
  (call it `E1`); `credits.balance = B0 + 20`, `balance_limit` also up by 20;
  two `credit_purchases` rows for this order pair — the failed attempt's row
  `failed` (or still `created` if merely dismissed), the successful one `paid`
  with a `razorpay_payment_id`.
- **Expected webhook result:** one `payment.failed` (if a real decline) and one
  `payment.captured`; `razorpay_webhook_events` has a `processed_at`-stamped row
  for the captured event.
- **Stop condition:** balance is `B0 + 20` (added once, not twice), tier is Pro,
  `E1` is ~30 days out.

### Duplicate webhook — replay (covers F, no payment)

- **Starting account state:** immediately after Payment 1.
- **Action:** Razorpay dashboard → Webhooks → the delivered `payment.captured`
  event for Payment 1 → **Resend**.
- **Expected DB/account result:** **no change** — balance and expiry stay
  exactly where Payment 1 left them. No second grant.
- **Expected webhook result:** the resend hits the `already_processed` /
  `processed_at`-set path and returns 200 as a duplicate no-op; no new
  credits/expiry mutation.
- **Stop condition:** balance/expiry identical before and after the resend.

### Delayed activation — safe polling (covers E, no payment)

Do **not** force this with a destructive change. Two non-destructive checks:

- **Manual recheck is a safe read-only no-op:** on any confirmed order, if the
  "Activation delayed" state appears (or by leaving a slow tab), click
  **Check again** — it must never charge again and must resolve to "Payment
  confirmed" without adding credits a second time (it's a GET to
  `/api/billing/status`).
- **Signature rejection:** send a tampered/invalid webhook body (dashboard
  replay with an altered payload) → the webhook returns a 4xx and grants
  nothing.

> The delayed-timeout → "delayed" transition, the "network error ≠ failure"
> rule, and "confirm fires exactly once" are all covered deterministically by
> `tests/payment-status-lifecycle.test.ts`, so no artificial webhook delay is
> required in Test Mode.

**Tier 1 exit criteria:** Payment 1 lands correctly in the DB, the replay is a
true no-op, manual recheck never double-grants, and a tampered signature is
rejected. That's sufficient evidence to open a controlled beta — the
additive-topup and pass-stacking *arithmetic* are already covered by
`tests/payment-entitlement.test.ts`'s `isEntitled` gate tests; what Tier 1
adds is proof the real webhook → RPC → DB path works at all, once.

---

## Tier 2 — Can be tested shortly after beta (non-blocking)

Run these once beta traffic is flowing, using real or seeded beta accounts —
they don't need to happen before beta opens, since Tier 1 already proves the
grant path is live and correct for one payment.

### Payment 2 — Top-up on the existing balance (covers B)

Exercises the **top-up** grant path (`grant_razorpay_topup`, `kind = boost_pack`)
— a different RPC than the pass path — and proves additivity on a real row.

- **Starting account state:** any Pro/beta account with a known balance `B0`.
- **Action:** `/pricing` → **Top-ups** → buy the **5-Credit Top-up** → pay with
  a succeeding test card.
- **Expected DB/account result:** `credits.balance = B0 + 5` (added, not
  overwritten); `tier_renews_at` **unchanged** (a top-up must not move
  expiry); a `boost_pack` `credit_purchases` row `paid`.
- **Stop condition:** balance increased by exactly 5; expiry unchanged.

### Payment 3 — Second Pro pass: expiry stacking + browser-close recovery (covers C and D)

One payment, two guarantees: stacking arithmetic on a real row, and that the
grant lands without the client present.

- **Starting account state:** an account with an active future pass expiry `E1`.
- **Action:** `/pricing` → **Get Pro** → pay with a succeeding test card → the
  **moment** Razorpay shows success, **close the browser tab/window** (before
  the confirmed panel settles).
- **Expected UI (on reopen):** open `/profile` in a fresh session — no reliance
  on the checkout tab. Credits and Pro tier reflect the grant.
- **Expected DB/account result:** `tier_renews_at = E1 + 30d` (stacked onto the
  remaining time, **not** reset to `now + 30d`); balance up by the pass's
  credit amount; the second pass `credit_purchases` row `paid`.
- **Stop condition:** expiry ≈ `E1 + 30d` (stacked), balance increased once.

---

## Tier 3 — Required only before Live Mode

Not needed for the controlled beta (which stays in Test Mode throughout).
Before flipping the Razorpay dashboard Test/Live toggle (a separate,
deliberate decision — see `RELEASE_CHECKLIST.md` §C):

- Re-run Tier 1's Payment 1 scenario (failed → succeeded pass) with **Live
  Mode keys** and a real low-value card, confirming the webhook is registered
  against the live endpoint with the live `RAZORPAY_WEBHOOK_SECRET`, and that
  `NEXT_PUBLIC_SITE_URL`/env vars in Vercel are the production values.
- Re-confirm pass-stacking (Tier 2's Payment 3) once with a real account,
  since real money and real support tickets are now on the line if the
  arithmetic is wrong.
- Re-check signature rejection against the live webhook secret specifically
  (Test Mode and Live Mode secrets are different values).
- Confirm refund handling (`refund.processed`) against a real refund at least
  once, since Tier 1/2 don't exercise it.

---

## Coverage map

| Manual test | Tier | Payments used | What only-live proves |
|---|---|---|---|
| A. Failed→success, no flicker, once | 1 (mandatory) | Payment 1 | real Razorpay callback ordering + navbar refresh |
| F. Duplicate webhook | 1 (mandatory) | — (replay) | `already_processed` / `processed_at` idempotency |
| E. Delayed / safe polling | 1 (mandatory) | — (no payment) | read-only recheck + signature rejection |
| B. Additive credits | 2 (post-beta) | Payment 2 | `grant_razorpay_topup` additivity in real DB |
| C. Pass expiry stacking | 2 (post-beta) | Payment 3 | `greatest(expiry, now)+days` on a real row |
| D. Browser-close recovery | 2 (post-beta) | Payment 3 | grant without client present |
| Live Mode re-verification | 3 (pre-Live only) | 2 (repeat) | live keys, live webhook secret, live refund path |
