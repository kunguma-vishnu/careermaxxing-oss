# DECISIONS.md — Careermaxxing

Format: Date · Decision · Reason · Status (decided / inferred / pending). "Inferred" entries are this audit's interpretation of the codebase, not an explicit statement found verbatim — flagged so they can be corrected.

---

- **Date**: 2026-07-07
  **Decision**: Ship v1 without password reset, monthly credit-reset cron, or a run-history view.
  **Reason**: Explicitly stated in README's "Out of scope for v1" section, to ship faster.
  **Status**: decided (a run-history view was later built anyway — see 2026-07-09 entry below; password reset and the reset cron remain out of scope as of this audit)

- **Date**: 2026-07-07
  **Decision**: Billing is stubbed for v1 — subscribing/buying credits grants instantly, no real payment collected, `credit_purchases.status = 'pending_stub'`.
  **Reason**: README states the real Razorpay integration will "create an order, redirect to Checkout, and grant credits only from a signature-verified `payment.captured` webhook" — schema already anticipates this (`razorpay_customer_id`, `razorpay_payment_id`, `status` enum).
  **Status**: decided

- **Date**: 2026-07-08
  **Decision**: Job-posting URLs are fetched server-side with a browser User-Agent; when a board blocks scraping (LinkedIn, Glassdoor, ZipRecruiter), switch to manual paste as a first-class path, not an error state.
  **Reason**: These boards reliably serve login walls to bots; treating it as an error would create a confusing dead-end UX.
  **Status**: decided

- **Date**: 2026-07-08
  **Decision**: Rebrand product from "Scan" to "Careermaxxing"; light blue/gray theme (later: full light/dark CSS-variable theme system).
  **Reason**: Product/brand decision by the user; git repo, Vercel project, and `package.json` name were left as `scan` (not renamed) — noted as a cosmetic-only gap.
  **Status**: decided

- **Date**: 2026-07-08
  **Decision**: Demo mode via a sentinel string (`careermaxxing_demo`) in resume text, short-circuiting every AI route to canned data with no credit spend.
  **Reason**: Enables full-app QA when the free-tier model quota is exhausted or a provider is down, without needing separate feature flags per route.
  **Status**: decided

- **Date**: 2026-07-09
  **Decision**: Roadmap architecture = static curriculum (`lib/roadmap/curriculum.ts`) + one small AI call that only selects module ids and writes short personalized framing, rather than having the model author full content.
  **Reason**: Token economy (~1k tokens/user/month vs 6-8k) and content quality (the model would otherwise invent or mis-cite LeetCode-style links).
  **Status**: decided (documented explicitly in `docs/PROPOSAL-2026-07-09.md` §6)

- **Date**: 2026-07-09
  **Decision**: Roadmap updates are user-triggered with a 30-day minimum between generations, no forced refresh, no upper cap; included free on all paid tiers (no extra credit cost).
  **Reason**: Estimated at ~₹1-2/user/month in model cost — negligible against subscription price, and removing a hard cap avoids penalizing engaged users.
  **Status**: decided

- **Date**: 2026-07-09
  **Decision**: Portfolio site is free for all users (with a "Made with Careermaxxing" branded footer); paid tiers get an unbranded version + self-hosted HTML export.
  **Reason**: The branded footer on links users put into job applications/LinkedIn bios is treated as a growth/distribution loop; free-with-branding maximizes reach while the clean version is a real upgrade incentive.
  **Status**: decided (revised from an earlier "bundle into Pro/Max" idea in the same proposal doc)

- **Date**: 2026-07-09
  **Decision**: Discard Remotion entirely for interview-prep visuals; Mermaid diagrams only.
  **Reason**: Remotion-authored video requires server-side rendering infrastructure and has high AI failure/retry rates (3,000-6,000 tokens per attempt vs 150-300 for Mermaid); not worth the infra + reliability cost.
  **Status**: decided

- **Date**: 2026-07-09
  **Decision**: Rename "Explain me" → Interview Prep, "Boost pack" → Top-up, internal credit types "match"/"teach" → user-facing "Job Scans"/"Prep Guides".
  **Reason**: Plain-language audit found the original terms confusing or too jargon-y for the target user (a mid-level India-market candidate, not a Silicon Valley native) — documented in `docs/PROPOSAL-2026-07-09.md` §14.
  **Status**: decided

- **Date**: 2026-07-09
  **Decision**: Unify all credit types into a single `credits.balance`/`balance_limit`, with per-action costs (`CREDIT_COSTS` in `lib/pricing.ts`) instead of separate match/teach pools.
  **Reason**: Simplifies the mental model as more paid features (roadmap, LinkedIn/Portals, portfolio) were added, each with different natural costs; a single pool with per-action pricing scales better than adding a new credit type per feature.
  **Status**: decided

- **Date**: 2026-07-09
  **Decision**: LinkedIn and Job Portals content generation made free for paid tiers (removed from `CREDIT_COSTS`), auto-triggered fire-and-forget after each profile audit.
  **Reason**: Per commit history ("wave 4"), positioned as an always-fresh perk of paid tiers rather than a metered action; credit_events ledger still logs it (amount 0) so History shows it happened.
  **Status**: decided — **flagged as a cost-risk gap in `docs/AI_USAGE.md`**, worth revisiting before scale

- **Date**: 2026-07-09 (inferred from code, not a written proposal)
  **Decision**: Standalone profile analysis ("audit") is free the first time per user (determined by counting existing `audit_runs` rows, not a stored flag), then costs 1 credit per re-run.
  **Reason (inferred)**: Gives every new user a genuinely free, complete product experience before asking for credits — consistent with the landing page's "Free profile analysis" framing.
  **Status**: inferred from `app/api/audit/route.ts` logic; treat as decided unless contradicted

- **Date**: 2026-07-09 (inferred)
  **Decision**: A created/tailored resume is free to reopen once generated for a given source run (match or audit); only a fresh generation or explicit `force: true` regenerate spends a credit.
  **Reason (inferred)**: Avoids charging the user again just for viewing/exporting something they already paid to create.
  **Status**: inferred from the reuse guard in `app/api/rewrite/route.ts`; treat as decided

- **Date**: 2026-07-09
  **Decision**: Pre-Razorpay lock, approved by the user in a single batch ahead of implementation:
  1. Use **Razorpay Orders** for MVP, not Razorpay Subscriptions — paid plans are app-managed 30-day passes (one-off Order per purchase/renewal), not Razorpay's recurring-billing primitive.
  2. Paid plans are **30-day passes**, not auto-renew subscriptions — no saved payment method, no automatic re-charge; the user re-purchases (or is prompted to) when the pass lapses.
  3. A verified payment (webhook `payment.captured`) grants **tier + credits + `profiles.tier_renews_at = now() + 30 days`** in one atomic step.
  4. Top-ups remain **one-time credit purchases**, unrelated to the 30-day pass cycle.
  5. Keep existing `lib/pricing.ts` values for launch, unchanged: Free 4 lifetime credits · Starter ₹449/8 credits · Pro ₹1000/20 credits · Max ₹2500/60 credits · Top-ups ₹179/5 credits and ₹449/15 credits. The ₹499/₹799 alternate price points raised earlier are **not adopted**.
  6. **Refund policy for MVP**: manual, support-handled refunds only. The app records refund status (`credit_purchases.status = 'refunded'`) when Razorpay reports it, but there is no automatic credit clawback in MVP — that remains a deliberate gap, not an oversight.
  7. **Data retention for MVP**: no automatic purge or self-serve account deletion yet. Required before public launch: a data-retention/privacy policy page. Not required for the Razorpay MVP itself — do not build account deletion as part of this work.
  8. `supabase/schema.sql` consolidation is **postponed** until after the Razorpay migration lands, to avoid rebasing a schema doc mid-migration.
  9. `package-lock.json` stays **uncommitted for now**. A clean lockfile must be regenerated and committed after the Razorpay SDK is installed, from a stable local (non-sandbox) environment — see the note left in `docs/PROJECT_STATE.md`.
  10. **Email communication**: no custom transactional email system in MVP — do not add Resend/Postmark/SMTP or any email-sending dependency in this phase. Payment success/failure/activation state is shown **inside the app UI** (the polling/status state already scoped in `docs/plans/RAZORPAY_ENTITLEMENT_PLAN.md`), not via email. Email communication (receipts, renewal reminders, failed-payment nudges) is a **post-MVP task**. One exception: before public launch, a visible support/contact email address must exist on policy pages (refund policy, retention policy) — that's a static contact detail, not a transactional email system, and is required regardless of the email-system deferral.
  **Reason**: Orders (vs. Subscriptions) avoids Razorpay-managed recurring billing complexity (saved cards, mandate flows, `subscription.*` webhook set) while the product is still an MVP with no billing history — a simple "renew = new Order" model is easier to reason about and matches the app's existing `tier_renews_at` field, which was already designed for an app-managed renewal check rather than a subscription-object callback. Pricing is kept as-is because it was already implemented, commented with margin estimates, and re-litigating it would block the whole Razorpay track for a question orthogonal to Orders vs. Subscriptions. Refund/retention are scoped narrowly (manual-only, policy-page-only) so they don't expand this phase into building clawback logic or account deletion, both of which are separable follow-on work. Email is deferred because standing up a transactional-email provider (deliverability, templates, a new env-var/secret surface) is real scope that isn't required for a working MVP checkout flow — in-app UI state (polling for the webhook-driven grant) already covers the "did my payment go through" need; a support contact email is kept as the one non-negotiable exception since users need *some* recourse path before real money is involved.
  **Status**: decided — this entry supersedes the "Razorpay Orders vs. Subscriptions" and pricing-validation items previously listed under "Pending decisions" below.

---

## Pending decisions needed before launch

- **Refund policy — clawback mechanics**: MVP refund handling (manual support-only, status recorded but no automatic clawback) is now decided — see 2026-07-09 entry above. Still pending, for a later phase: whether/how to automatically claw back ungranted credits or downgrade tier on a processed refund, and whether a self-service refund request flow is ever built. Status: pending (post-MVP).

- **Data retention/deletion**: MVP scope is now decided (no automatic purge, no account-deletion feature yet; a retention/privacy policy page is required before public launch — see 2026-07-09 entry above). Still pending: the actual policy text/page, and whether a user-facing "delete my account" feature gets built pre- or post-launch. Status: pending.

- **AI usage limits**: Credits themselves are the de facto usage limit for metered features, but LinkedIn/Portals optimization is currently unmetered (free, auto-fired) with no cooldown — see the flagged gap in `docs/AI_USAGE.md`. Whether to add a rate limit/cooldown independent of credits is pending. Status: pending.

- **Free tier limits**: Free tier is a one-time lifetime allotment of 4 credits (`billing: 'lifetime'`, never resets) — confirmed in code and now locked for launch (see 2026-07-09 pricing lock above), but whether 4 credits is the right onboarding size to drive conversion has not been validated with real users/payment. Status: pending validation, not pending definition.

- **Credit system vs. subscription-only**: Already decided as credit-based (unified balance + per-action costs) — see above. Not pending; documented for completeness since the prompt explicitly asked about it.

- **Transactional email system**: Deferred to post-MVP (decided — see 2026-07-09 entry above). Pending, for that later phase: which provider (Resend/Postmark/SES/etc.), which events trigger email (payment receipt, renewal reminder, failed-payment nudge, refund confirmation), and whether it's required before public launch or can genuinely ship after. The one non-deferred piece — a visible support/contact email on policy pages — is a pre-public-launch requirement, not optional. Status: pending (provider/scope), partially decided (support email is required).
