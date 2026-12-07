# RELEASE_CHECKLIST.md — Careermaxxing

Concrete, checkbox-level release gate. Grouped by how close to real money/real
users each stage is. See `docs/PROJECT_STATE.md` for the narrative status and
`docs/DECISIONS.md` for the locked business/product decisions behind some of
these items.

---

## A. Required before controlled beta (trusted testers, no real payments)

- [ ] All Supabase migrations applied in the SQL editor, in order:
      `supabase/migrations/002_audit_rewrite_history.sql`,
      `supabase/2026-07-09-*.sql` (3 files), `supabase/2026-07-10-analytics-events.sql`,
      `supabase/2026-07-10-razorpay-phase3-atomic-grants.sql`,
      `supabase/2026-07-11-credit-accumulation-and-expiry.sql`,
      `supabase/2026-07-11-admin-analytics-aggregates.sql` (new — read-only
      SQL functions for `/admin/analytics`; does not touch `analytics_events`
      ingestion, RLS, or policies). Confirm via a quick `select` against
      `credits.balance`, `analytics_events`, `razorpay_webhook_events`, and
      `select public.admin_event_counts(now() - interval '1 day')` existing.
- [ ] Analytics migration verified — `analytics_events` table exists, RLS
      enabled with zero policies (deny-all for anon/user clients), only the
      service-role-based `/api/analytics/track` route can write.
- [ ] `ADMIN_USER_IDS` set in Vercel (server-only, NOT `NEXT_PUBLIC_*`) to the
      comma-separated Supabase user UUID(s) of whoever should see
      `/admin/analytics` — see `.env.example` for how to find a UUID safely.
      Leaving it unset denies everyone (fails closed, not open). Confirm:
      signed-out → redirected to `/login`; signed-in non-admin → generic 404;
      the allowlisted admin id → dashboard loads.
- [ ] Credit accumulation/expiry migration verified — `grant_razorpay_pass` is
      additive with stacking expiry (re-run the migration file's own header
      comment as a sanity check against a test row if possible).
- [ ] Production environment variables configured in Vercel (see the "Exact
      environment variables" list — names only, no values here).
- [ ] Canonical site URL (`NEXT_PUBLIC_SITE_URL`) set to the real production
      domain (or confirmed the fallback in `lib/site.ts` is still correct if
      left unset).
- [ ] Support contact (`NEXT_PUBLIC_SUPPORT_EMAIL`) configured — until then,
      Help/Privacy/Terms/Refund pages show a "not configured yet" placeholder
      instead of a fabricated address.
- [ ] `DEBUG_ERRORS` unset (or `0`) in the production Vercel environment.
- [ ] `npm test` passes (148/148 as of the 2026-07-11 admin-dashboard /
      payment-modal / pricing-navbar release — was 14 before analytics/
      payment/roadmap testing landed across several sprints).
- [ ] `npx tsc --noEmit` passes with zero errors.
- [ ] Production build passes — **verify on Vercel**, not just locally; this
      sandbox cannot reliably run `next build` to completion (see Task 6
      results in the sprint report — known, pre-existing limitation).
- [ ] Payment modal smoke test: start a Test Mode checkout, confirm the
      processing/confirmed states render as an accessible modal
      (`role="dialog"`), closing during "processing" doesn't cancel the
      purchase, and a deliberately failed/cancelled attempt shows "Retry
      Payment" and successfully restarts checkout.
- [ ] Pricing-page smoke test: signed-in visit to `/pricing` shows the same
      NavBar as `/profile` (nav links, tier badge, credits, logout); signed-
      out visit still shows the minimal public header with "Log in".
- [ ] Profile Roadmap-tab removal confirmed: `/profile`'s tab bar has no
      "Roadmap" tab (Overview/Optimize/Best Fit Jobs/LinkedIn/Job
      Portals/Portfolio Site only); the sidebar "Roadmap" summary card and
      tab-bar link both still navigate to the standalone `/roadmap` page,
      which still works and is still middleware-protected.
- [ ] `package-lock.json` committed and `npm ci` verified from a clean
      install (done this sprint — see report; re-verify if dependencies
      change again).
- [ ] Vercel deployment healthy (preview or production) after these changes,
      including the 4 new routes (`/help`, `/privacy`, `/terms`,
      `/refund-policy`) and the Next.js version bump (14.2.21 → 14.2.35).
- [ ] Auth redirect smoke test: email/password login, Google OAuth, GitHub
      OAuth, an OAuth failure path (bad/cancelled), and confirm `/profile`,
      `/job-matching`, `/roadmap`, `/history` still redirect unauthenticated
      visitors to `/login`, and `/login`/`/signup` redirect signed-in users
      to `/profile`.
- [ ] Resume upload/analyze smoke test (PDF, DOCX, and plain text).
- [ ] Job matching smoke test (pasted job text, and a URL from a
      non-walled board).
- [ ] Rewrite + DOCX export smoke test.
- [ ] Portfolio photo gate test (portfolio generation requires a photo).
- [ ] Roadmap aspiring-role relevance test (roadmap reflects the stated
      aspiring role, not the candidate's current role).
- [ ] Roadmap 30-day lock test (regeneration blocked before 30 days, legacy
      one-time bypass works exactly once).
- [ ] Manually resolve the stale `.git/index.lock` found during this sprint
      (see report) — delete it from a local Terminal outside this sandbox
      before attempting any `git add`/`git commit`.

## B. Required before first real paid transaction (Razorpay Test Mode)

**Code status (2026-07-10, Phase 4): done.** `components/PricingClient.tsx` is
wired to `/api/billing/checkout` + Razorpay Checkout.js +
`components/PaymentStatus.tsx` (polls the new `/api/billing/status` route
until the webhook confirms). The stub `/api/billing/subscribe` and
`/api/billing/boost` routes now 403 by default (`ENABLE_STUB_BILLING` gate). Everything below this line is dashboard/env
configuration and manual QA, not code.

- [ ] Razorpay **Test Mode** account created (Test/Live toggle in the
      Razorpay dashboard left on **Test Mode** — do not touch Live Mode here).
- [ ] `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` configured in Vercel (all
      environments you intend to test in) from Dashboard → Settings → API
      Keys, **Test Mode** keys only (`rzp_test_...` / their matching secret).
- [ ] Webhook registered in the Razorpay dashboard (Dashboard → Settings →
      Webhooks → Add New Webhook) pointing at
      `<your-site-url>/api/billing/webhook`, with **Active Events**:
      `payment.captured`, `payment.failed`, `refund.processed` (only these
      three — the app does not use Subscriptions webhooks; see
      `docs/plans/RAZORPAY_ENTITLEMENT_PLAN.md`).
- [ ] `RAZORPAY_WEBHOOK_SECRET` set in Vercel to the **Webhook Secret** shown
      when creating that webhook (this is a different value from
      `RAZORPAY_KEY_SECRET` — don't confuse the two).
- [ ] Redeploy on Vercel after setting the three env vars above (env var
      changes require a redeploy to take effect).
- [ ] Razorpay Test Mode checkout completes end-to-end: `/pricing` → "Get
      Pro"/"Get Max" or a top-up → Razorpay Checkout opens → pay with a
      [Razorpay test card](https://razorpay.com/docs/payments/payments/test-card-upi-details/)
      → `<PaymentStatus>` shows "Payment processing…" then "Payment
      confirmed" → `payment.captured` webhook fires → credits/tier update in
      the navbar without a manual page reload.
- [ ] Webhook signature verification confirmed rejecting an invalid/missing
      signature (send a deliberately-bad test payload, e.g. via the Razorpay
      dashboard's webhook test/replay tool with a tampered body).
- [ ] Additive credit test: purchase a pass/top-up while a balance already
      exists; confirm the balance adds rather than overwrites.
- [ ] Duplicate webhook test: replay the same `payment.captured` event id
      (Razorpay dashboard → Webhooks → the delivered event → Resend); confirm
      no double-grant (the `already_processed`/`processed_at` path).
- [ ] Delayed webhook test: simulate a webhook arriving after the
      client-side checkout flow has already timed out/closed; confirm the
      grant still lands correctly when the webhook eventually arrives, and
      that `<PaymentStatus>`'s "Check again" button on the delayed state
      picks it up.
- [ ] Payment success / browser-close / polling-recovery test: close the
      browser mid-checkout after payment succeeds on Razorpay's side, then
      reload the app and confirm the entitlement still appears once the
      webhook has processed (no reliance on the client being present).
- [ ] Failed-payment path test (`payment.failed`) marks the purchase row
      `failed` without granting anything, and `<PaymentStatus>` shows the
      "Payment did not go through" state.
- [x] Stubbed `/api/billing/subscribe` and `/api/billing/boost` routes are
      gated (`ENABLE_STUB_BILLING` env var, default off → 403) — done
      2026-07-10. Do not remove the routes entirely until every checkbox
      above has passed at least once.

## C. Required before public launch

- [ ] Legal placeholders finalized: legal entity/owner name, jurisdiction,
      business address, and support email are filled in on `/privacy`,
      `/terms`, and `/refund-policy` (currently marked with explicit
      `[... to be finalized before public launch]` placeholders — see sprint
      report for the full list).
- [ ] `NEXT_PUBLIC_SUPPORT_EMAIL` is a real, monitored inbox.
- [ ] One controlled Razorpay **Live Mode** payment completed successfully
      before opening to the public (real card, real webhook, real grant,
      confirmed end to end).
- [ ] Data retention/deletion contact process is actually staffed (the
      policy currently says "contact us to request deletion" — someone must
      be ready to handle that request manually).
- [ ] Reconfirm `DEBUG_ERRORS` is off in production one more time.
- [ ] Reconfirm no secrets are present in tracked git history (this sprint's
      scan found none — re-run before every major release as a habit, not
      just once).

## D. Post-launch monitoring

- [ ] Watch Vercel function logs for `[ai_telemetry]` failure spikes
      (`ai_provider_failed` events) — signals a provider outage or quota
      exhaustion.
- [ ] Watch for `credit_refund_failed` / `credit_spend_failed` analytics
      events — these indicate the atomic RPC path itself is erroring, which
      is higher-severity than a normal AI failure.
- [ ] Watch `razorpay_webhook_events` for rows with `processed_at IS NULL`
      older than a few minutes — indicates a webhook that logged but never
      finished processing (should auto-heal on Razorpay's retry, but a
      persistent backlog means something is actually broken).
- [ ] Periodically check `credit_purchases` for any row stuck in `created`
      status for an unusually long time (payment attempted, never resolved
      either way).
- [ ] Re-run `npm outdated` / dependency audit periodically — this sprint
      found and patched one shipped CVE (Next.js 14.2.21 → 14.2.35, see
      report); framework/security patches don't apply themselves.
