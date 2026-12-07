# Careermaxxing — Resume × Job Match Diagnostic

(Repo/package name is still `scan` — cosmetic leftover from before the
rebrand, not a bug. See `docs/ARCHITECTURE.md` for how the app is put
together; this README is a quick-start only.)

Upload your resume for a free ATS/profile analysis, match it against a
specific job posting, generate a tailored resume (DOCX download), and prep
for the interview with a role-adaptive Interview Prep flow. Paid plans add a
30-day roadmap driven by your aspiring role, LinkedIn/job-portal content, and
a hosted portfolio site.

Stack: Next.js 14 (App Router, TypeScript, Tailwind) · Supabase (auth,
Postgres, RLS) · Google Gemini (`gemini-3.6-flash`) · Razorpay (payment processing) · Vercel.

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run `supabase/schema.sql`, then every migration file
   under `supabase/` **in filename/date order** — `schema.sql` alone is
   stale relative to the live schema). As of this writing that's `migrations/002_audit_rewrite_history.sql`
   followed by the four `2026-07-*.sql` files at the top level of `supabase/`.
3. In Authentication → Providers, enable Email (and Google/GitHub if you
   want OAuth sign-in) — disable "Confirm email" for the smoothest first-run
   local experience, or leave it on and confirm via email.
4. Grab from Settings → API: the project URL, the `anon` key, and the
   `service_role` key.

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in at least: Supabase URL/anon
key/service-role key, and `GEMINI_API_KEY` (plus `VERTEX_EXPRESS_API_KEY` unless you
set `GEMINI_TRANSPORT=ai_studio`). Razorpay keys, `NEXT_PUBLIC_SITE_URL`, and
`NEXT_PUBLIC_SUPPORT_EMAIL` are optional locally but required before a real
launch — see `.env.example` for what each one does and `docs/RELEASE_CHECKLIST.md`
for the full pre-launch gate.

### 3. Run locally

```
npm install
npm run dev
```

### 4. Deploy on Vercel

Import the GitHub repo into a new Vercel project, set the same environment
variables in Project Settings → Environment Variables, and deploy.

## How it works

`lib/pricing.ts` is the single source of truth for tiers, credit costs, pass
and top-up prices, and the active model names — the UI and every API route
import from it, never hardcode a price/cost/model elsewhere.

Credit spending is atomic: `spend_credits`/`refund_credits` are
security-definer Postgres RPCs, so concurrent requests can't double-spend a
last credit. If a model call fails after a spend, the route refunds the
credit automatically.

Job-posting URLs are fetched server-side; when a board blocks scraping
(LinkedIn, Glassdoor, ZipRecruiter, and similar), the UI switches to a
first-class manual-paste path — not an error state.

Help, Privacy, Terms, and Refund Policy pages live at `/help`, `/privacy`,
`/terms`, `/refund-policy` and are linked from the site-wide footer
(`components/Footer.tsx`, rendered in `app/layout.tsx`; hidden on public
portfolio pages).

## Billing status

Real Razorpay order-creation (`app/api/billing/checkout`) and a
signature-verified webhook (`app/api/billing/webhook`) exist and are the
only place real entitlements are ever granted. They are **not yet wired to
the Pricing page frontend** — `PricingClient.tsx` still calls the stubbed
`app/api/billing/subscribe` / `app/api/billing/boost` routes, which grant
tier/credits instantly with zero payment collected (explicitly marked
`TEMPORARY` in-code). See `docs/plans/RAZORPAY_ENTITLEMENT_PLAN.md` and
`docs/RELEASE_CHECKLIST.md` section B for what's left before real money can
move.

## Out of scope for v1 (deliberately)

- Password reset / magic-link flows
- Automatic monthly credit reset for paid tiers (the schema supports it via
  `tier_renews_at`; the scheduled job is a follow-up)
- Self-service account deletion (manual, support-handled for now — see
  `/privacy`)
- Transactional email (payment/receipt/renewal emails) — all payment status
  is surfaced in-app

## License

Careermaxxing is source-available under the [Business Source License 1.1](LICENSE).

- You can read, copy, modify and run the code for personal, educational and
  internal non-commercial use.
- Selling it, or hosting it as a service for other people, needs a commercial
  license from the author. Ask via
  [careermaxxing.kungumavishnu.com/help](https://careermaxxing.kungumavishnu.com/help).
- On 2030-12-07 this version converts to the Apache License 2.0.

The Careermaxxing name, logo and domain are not covered by the license. See
[TRADEMARKS.md](TRADEMARKS.md).
