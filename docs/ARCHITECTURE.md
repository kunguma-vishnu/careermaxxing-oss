# ARCHITECTURE.md — Careermaxxing

How the app works, by flow. All paths are relative to the repo root.

## Folder structure overview

```
app/                        Next.js App Router
  admin/analytics/           Private admin-only analytics dashboard (ADMIN_USER_IDS-gated)
  api/                       API routes (all `runtime: 'nodejs'`)
    audit/                    POST — standalone resume analysis
    billing/{subscribe,boost} POST — STUBBED payment routes
    credits/                  GET  — current balance + tier
    job/                      POST — save job posting (URL fetch or manual paste)
    portfolio/, portfolio/export/  GET/POST — portfolio site content + HTML download
    profile-optimize/         GET/POST — LinkedIn + Job Portals content
    resume/                   POST — upload & parse resume file
    rewrite/, rewrite/export/ POST/PATCH/GET — tailored resume + docx export (DOCX-only)
    roadmap/                  GET/POST — paid 30-day roadmap
    scan/                     POST — resume × job match ("Job Scan")
    teach/, teach/diagrams/   POST — Interview Prep + lazy Mermaid diagrams
  auth/callback/             OAuth code-exchange route
  history/, job-matching/, login/, p/[slug]/, pricing/, profile/, roadmap/, signup/   page routes
  layout.tsx, page.tsx, globals.css
components/                  Client components (one per major UI surface)
  Modal.tsx                   Small reusable accessible dialog primitive (role="dialog", focus mgmt)
  PaymentModal.tsx             Payment lifecycle modal, built on Modal.tsx, wraps PaymentStatus.tsx
  AdminAnalyticsView.tsx       Presentational view for /admin/analytics (fed pre-aggregated server data)
lib/
  admin.ts                    ADMIN_USER_IDS allowlist check (server-only, never imported by a 'use client' file)
  adminAnalytics.ts            Pure query-param validation + constants for /admin/analytics
  ai.ts                      All LLM prompts + Gemini calls + JSON parsing
  credits.ts                 Append-only credit_events ledger writer
  dashboard.ts                Derives ProfileDashboard analytics from AuditResult (no AI)
  data/targetCompanies.ts     Static company/pay-band fallback data
  debug.ts                    DEBUG_ERRORS opt-in error detail plumbing
  entitlement.ts              Expiry-aware "is this user currently paid" gate — see below
  export/{docx,templates}.ts   Resume file export rendering (DOCX-only; PDF export removed)
  jobfetch.ts                 Server-side job-posting URL fetch + junk stripping
  mockData.ts                 Demo-mode canned responses for every AI feature
  portfolio/templates.ts      Portfolio site HTML/CSS templates (3 designs)
  pricing.ts                  Single source of truth: tiers, credit costs, models
  roadmap/curriculum.ts       Static interview-prep curriculum (Blind 75, LLD, HLD, behavioral) — optional reference content, not the curriculum source of truth
  roadmap/validate.ts         Role-aware roadmap v2: types + structural schema/provenance/relevance validation before persistence (dependency-free, unit-tested)
  supabase/{client,server}.ts Browser / server (+ service-role) Supabase clients
middleware.ts                Auth session refresh + route protection
supabase/                    schema.sql (v1) + migration files applied after it
docs/                        PROPOSAL-2026-07-09.md, DEMO-AND-DEBUGGING.md, this audit's output
```

## Frontend architecture

Next.js 14 App Router, no separate frontend framework. Pattern used everywhere: a server component `page.tsx` does the authenticated Supabase reads (parallelized with `Promise.all`), then passes plain serializable props into a `'use client'` component that owns all interactivity (`ProfileClient`, `JobMatching`, `HistoryClient`, `PricingClient`). `ProfileClient` renders `ProfileDashboard` (tabs: Overview/Optimize/Best Fit Jobs/LinkedIn/Job Portals/Portfolio Site) and `ProfileExtras` (LinkedIn/Portals/Portfolio tab bodies). Roadmap is **not** a Profile tab — it moved to its own route (`/roadmap`, see "Roadmap generation" below); the tab bar carries only a styled `<Link href="/roadmap">` alongside the real tabs, plus a summary card in the sidebar, so it stays reachable without being an in-page tab that could show a stale roadmap tied to an old resume. Shared UI: `NavBar.tsx` (rendered outside each page's content container so it's identical across routes — including `/pricing` for signed-in visitors, see "Pricing page" below), `ThemeToggle.tsx`, `CreditCost.tsx` (coin chip + tooltip at every credit-spending action), `ConfirmChangesModal.tsx` (shared by Optimize tab, Job Matching, History), `Modal.tsx` (small reusable accessible dialog primitive — role="dialog", focus management, Escape-to-close; used by `PaymentModal.tsx`), `TemplatePicker.tsx`, `Mermaid.tsx` (renders diagram strings), `icons.tsx` (inline SVGs, no icon library dependency).

Theming: CSS variables in `app/globals.css` under `:root` and `.dark`, Tailwind tokens defined as `rgb(var(--x)/<alpha>)` in `tailwind.config.ts`, `darkMode: 'class'`. A blocking inline script in `app/layout.tsx` sets the `.dark` class before first paint (reads `localStorage.theme`, falls back to `prefers-color-scheme`) to avoid a flash.

## Backend/API architecture

Every mutating/reading endpoint is a Next.js Route Handler under `app/api/**/route.ts`, `runtime: 'nodejs'` (needed for `unpdf`/`mammoth`/Buffer usage and longer `maxDuration`s: 120s for most AI calls, 180s for teach, 60s for export). Common shape: get the user-scoped Supabase client (`lib/supabase/server.ts` `createClient()`), call `auth.getUser()`, 401 if absent, parse/validate the body, do the DB/AI work, return typed JSON. No separate backend service — Vercel functions are the entire backend.

## Auth/session flow

Supabase Auth (`@supabase/ssr`). Two paths:
- **Email/password**: `components/AuthForm.tsx` calls `supabase.auth.signUp` / `signInWithPassword` client-side, then `router.push('/profile')`.
- **OAuth (Google/GitHub)**: `AuthForm` calls `supabase.auth.signInWithOAuth({ redirectTo: '/auth/callback?next=/profile' })`. `app/auth/callback/route.ts` exchanges the `code` for a session server-side and redirects to `/profile`, or redirects to `/login?error=...` on failure. A second failure mode — Supabase's own provider exchange failing before it reaches the app — arrives as a URL hash fragment (`#error=...`), which is server-invisible; `AuthForm`'s `useEffect` reads `window.location.hash` client-side to surface that case.

`middleware.ts` runs on every request matching `/profile/:path*`, `/job-matching/:path*`, `/roadmap/:path*`, `/history/:path*`, `/admin/:path*`, `/login`, `/signup`: refreshes the Supabase session cookie, redirects unauthenticated users away from protected routes to `/login`, and redirects authenticated users away from `/login`/`/signup` to `/profile`. `/admin/:path*` (added 2026-07-11) only gets the same signed-in-required treatment here — it is NOT where admin authorization happens; that's the `ADMIN_USER_IDS` allowlist check in `app/admin/analytics/page.tsx` itself (`lib/admin.ts`), which also independently resolves the user rather than trusting middleware's pass-through. `/help`, `/privacy`, `/terms`, `/refund-policy` are deliberately outside this matcher — public by default. No password-reset flow exists (deliberate v1 scope decision, per README).

The OAuth callback's `next` query param (where to land after a successful code exchange) is user-controlled input on a public URL, so `app/auth/callback/route.ts` validates it with `safeNextPath()` before using it in a redirect — only a same-site, single-leading-slash path is accepted; anything absolute or protocol-relative (`https://...`, `//...`) falls back to `/profile`. This closes an open-redirect vector found during the 2026-07-10 Release Essentials Sprint.

## Database/schema overview

Postgres via Supabase, RLS enabled on every table, scoped to `auth.uid()`. Schema is spread across `supabase/schema.sql` (original) plus 4 migrations applied later via the SQL editor — **read all of them**, `schema.sql` alone is stale (e.g., it still shows only legacy `match_remaining`/`teach_remaining` credit columns).

Core tables: `profiles` (tier, plan_kind, tier_renews_at, razorpay_customer_id — unused), `credits` (unified `balance`/`balance_limit` from the 2026-07-09 migration; legacy `match_remaining`/`teach_remaining`/`match_limit`/`teach_limit` retained but unused), `resumes`, `job_descriptions`, `match_runs` (+ `analysis` jsonb added in migration 002), `teach_runs`, `audit_runs` (migration 002), `resume_rewrites` (migration 002; `match_run_id` nullable + `audit_run_id` added in the roadmap migration so a rewrite can originate from either a match or a standalone audit), `roadmaps` (one row per user, upsert), `profile_optimizations` (one row per user, upsert, `{linkedin?, portals?}`), `portfolios` (public-readable by RLS policy, one row per user, unique `slug`), `credit_events` (append-only ledger for upsert-stored actions whose spend history would otherwise be lost on overwrite), `credit_purchases` (`status`: `pending_stub`/`paid`/`failed`/`refunded` — no row has ever reached `paid` via a real payment). Storage: public `portraits` bucket, RLS restricts upload/update to the user's own `{uid}/` folder, public read.

Credit mutation is exclusively through two security-definer RPCs: `spend_credits(p_amount)` (atomic check-and-decrement, returns `false` if insufficient — never overspends under concurrency) and `refund_credits(p_amount)`. A signup trigger (`handle_new_user`) gives every new user a free profile + 4 credits.

Paid-purchase grants are a separate pair of security-definer RPCs, `grant_razorpay_pass`/`grant_razorpay_topup` (`supabase/2026-07-10-razorpay-phase3-atomic-grants.sql`, pass grant redefined additively in `supabase/2026-07-11-credit-accumulation-and-expiry.sql`), callable only by the webhook route via `createServiceClient()`. Both are additive (`balance = balance + p_credits`, never overwrite); the pass grant also stacks `tier_renews_at` (`greatest(current, now()) + p_days`) in the same self-referencing `UPDATE`, so a repurchase while a pass is still active extends it instead of resetting it, and concurrent grants to the same user serialize on Postgres's row lock rather than racing a read-then-write. Neither RPC's idempotency contract (`FOR UPDATE` lock on `credit_purchases`, `already_processed` no-op) changed — only the arithmetic and the expiry computation did.

## Entitlement (paid-access gating)

`lib/entitlement.ts` `isEntitled(profile)` is the single place that decides whether a user currently has paid access — every route/component that gates a paid feature should call it instead of comparing `profile.tier !== 'free'` directly. This exists because `profiles.tier` is never automatically downgraded when a pass expires: `grant_razorpay_pass` sets `tier` to the purchased tier and `tier_renews_at` to its expiry, but nothing flips `tier` back to `'free'` afterward, so a stale `tier` alone would grant paid access forever.

Rule: `tier === 'free'` → never entitled. `plan_kind !== 'pass'` (i.e. `'subscription'`, which has no enforced expiry — see "Missing launch blockers" #5 in `docs/PROJECT_STATE.md`) → entitled purely on `tier`. `plan_kind === 'pass'` → entitled only while `tier_renews_at` parses to a timestamp in the future; null/unparseable/past all mean "behave like free." `subscription_status` of `'canceled'`/`'past_due'` also forces non-entitled (defensive — nothing sets these today, but a future cancellation flow should be able to flip one field and have every gate honor it).

Call sites (as of 2026-07-11): `/api/profile-optimize` (GET+POST), `/api/roadmap` (GET+POST), `/api/portfolio` (GET, the `paid` flag), `/api/portfolio/export` (the download gate), `/p/[slug]` (the branded-footer decision), and client-side the `paid` prop threaded from `app/profile/page.tsx` → `ProfileClient` → `ProfileDashboard` → `Roadmap`/`LinkedInTab`/`PortalsTab`/`PortfolioTab` (all now take a `paid: boolean` prop computed server-side, not a raw `tier` string). `profiles.tier` itself is still read/passed for purely cosmetic display (e.g. a plan-name badge) — those spots are intentionally untouched.

## Resume upload/parsing flow

`app/api/resume/route.ts`: accepts multipart form upload, max 8MB. PDF → `unpdf` (`extractText`/`getDocumentProxy`), DOCX → `mammoth.extractRawText`, TXT → decoded directly. Text is normalized (`\r\n`→`\n`, collapsed whitespace) and rejected if under 100 characters (likely a scanned/image PDF with no extractable text). Stored as a new row in `resumes` (one row per upload, no versioning/dedup). No OCR fallback exists for scanned PDFs.

## Resume analysis/scoring flow ("audit")

`app/api/audit/route.ts` → `lib/ai.ts` `runAudit()`. Free the first time per user (counted by existing `audit_runs` rows for that user, not a stored flag), `CREDIT_COSTS.profile_analyze` (1) after that. Spend happens before the model call; failure triggers an automatic refund. Output (`AuditResult`) includes an extracted `header` (name/role/company/contact — added 2026-07-09, older rows lack it), 10 fixed named scores, ranked problems, rewritten headline/summary/bullets, keyword/cert/project suggestions, job-matching data (including dynamically generated `companies_to_target`), and a verdict with 3 role-specific perspectives (ATS/HR/hiring-manager, added 2026-07-09; older rows only have `brutal_feedback`). Result is stored in `audit_runs.content` and becomes "the profile" shown on `/profile` until the user re-analyzes. `lib/dashboard.ts` derives all the extra `ProfileDashboard` analytics (health bars, percentiles, issue counts) purely from this stored JSON — zero additional AI calls.

## Job description analysis flow

`app/api/job/route.ts`: either fetches a URL server-side (`lib/jobfetch.ts` — blocks known walled hosts, strips HTML to text, detects sign-in-wall pages heuristically, trims trailing "similar jobs" junk, caps at 12k chars) or accepts manually pasted text (always available, and the fallback path whenever a fetch fails — fetch failure is treated as an expected, non-error outcome). If title/company aren't supplied, `runJobMeta()` (a small separate AI call) extracts them from the text. Stored in `job_descriptions`.

## Resume tailoring flow

Two related but distinct call sites, both landing in `lib/ai.ts` `runMatch()` / `runRewrite()`:
- **Job Scan** (`app/api/scan/route.ts`): `runMatch(resume, job)` → match score 0-100, summary, gaps (missing/partial), missing keywords, ATS/spelling issues, per-bullet rewrites. 1 credit. Persists parsed `job_title`/`company` back onto the `job_descriptions` row so History can title the run. Stored in `match_runs`.
- **Create resume** (`app/api/rewrite/route.ts`): `runRewrite()` produces a full structured resume (`RewrittenResume`) from either a `match_run_id` (job-tailored) or an `audit_run_id` (general ATS optimization using a synthesized pseudo-job-description from the audit's top roles). Costs `CREDIT_COSTS.resume_create` (1) for a fresh/forced generation; **reopening an already-created resume for the same source run is free** (reuse guard keyed on the most recent `resume_rewrites` row for that `match_run_id`/`audit_run_id`). `ConfirmedChanges` (bullets the user explicitly approved via `ConfirmChangesModal`) are passed into the prompt as binding instructions. `PATCH` on the same route saves manual user edits post-generation. Export to DOCX via `app/api/rewrite/export/route.ts` using `lib/export/{docx,templates}.ts` and one of 3 visual templates. **PDF export was removed** (`lib/export/pdf.ts` deleted, `pdf-lib` dependency dropped) — it broke the Next.js build (`Module not found: Can't resolve './api/index'`) and, for MVP, an editable DOCX is the preferred deliverable anyway. Export is DOCX-only until PDF is revisited post-MVP.

## Cover letter flow

Not present. No cover-letter feature exists anywhere in the codebase.

## Dashboard/tracking flow

`/profile` (`ProfileDashboard.tsx`) is the primary dashboard: sidebar (score ring, health bars, target role, issue counts, roadmap summary card) + tabbed main content (Overview/Optimize/Best Fit Jobs/LinkedIn/Portals/Portfolio — Roadmap is a link to `/roadmap`, not a tab; see "Frontend architecture" above), all derived from the latest `audit_runs` row via `lib/dashboard.ts`. `/history` (`HistoryClient.tsx`) is a unified chronological feed combining `match_runs`, `teach_runs`, `audit_runs`, `resume_rewrites`, `roadmaps`, and `credit_events` (the last needed because LinkedIn/Portals/Portfolio are single-row upserts whose per-spend history would otherwise be lost on regeneration), with per-type filters and a total-credits-spent counter.

## Error handling/logging

Every API route follows the same pattern: catch the error, `console.error('<action> failed:', err)` (visible in Vercel function logs), return a generic user-safe message (`NextResponse.json({ error: '...' }, { status })`), and — only if `DEBUG_ERRORS=1` — merge in a `detail` field carrying the real error message via `lib/debug.ts` `withDetail()`. Rate-limit/quota errors are detected via the normalized `AIError.category === 'rate_limited'` (falling back to the old 429/"tokens per day" text sniff only for non-`AIError` throws) and given a distinct user-facing message ("The free AI quota is used up for now...").

AI retry/error architecture (as of the 2026-07 retry rework) is split across three files:

- **`lib/aiErrors.ts`** — normalizes every Gemini REST failure into an `AIError` with one of a fixed set of categories (`rate_limited`, `provider_unavailable`, `provider_timeout`, `network_error`, `invalid_request`, `auth_error`, `safety_blocked`, `context_too_large`, `malformed_response`, `unknown_provider_error`). Each category has a fixed `retryable` flag. `AIError.publicMessage` is the only field ever safe to surface to a client; `AIError.message` may carry a short provider error snippet (status/quota/auth text — never resume/job content) for server logs and `DEBUG_ERRORS`.
- **`lib/aiRetry.ts`** — `withProviderRetry()` is the single centralized retry wrapper. Policy: initial attempt + 2 retries (3 attempts total), exponential backoff with jitter (capped at 4s, or up to 8s if the provider sends `Retry-After`), and only categories marked `retryable` in `lib/aiErrors.ts` are retried (auth/invalid-request/context-too-large/safety-blocked/unknown fail immediately). `malformed_response` (bad/truncated JSON) is retryable and folded into this same 3-attempt budget — there is no separate unconditional JSON-repair retry anymore. The function wrapped by `withProviderRetry` must be side-effect-free beyond the provider call + JSON parse (no DB writes, no credit spend/refund) so retries can't double-charge or double-insert.
- **`lib/aiTelemetry.ts`** — `logAITelemetry()` emits one `[ai_telemetry]`-prefixed JSON line per call (operation, provider, model, attempt count, latency, final status, failure category) to stdout. Deliberately narrow schema: no prompts, resume/job text, PII, API keys, or raw provider response bodies.

In `lib/ai.ts`, every `runX()` function wraps its body in `withAIRetry()` (a thin helper over `withProviderRetry` that fills in `{operation, provider, model}`). Gemini is called via plain `fetch()` REST calls, so there is no SDK-level retry to stack on top of `lib/aiRetry.ts`'s budget. `parseModelJson()` still handles markdown-fenced JSON and truncated-JSON repair, but a full parse failure now throws a retryable `AIError({ category: 'malformed_response' })` that goes through the same bounded retry loop rather than a separate ad hoc retry.

## Analytics foundation (Phase 1, 2026-07-10)

Privacy-safe event tracking for core product funnel visibility — upload →
analyze → job scan → create resume — plus AI provider reliability (failures,
retries). No admin dashboard consumes this yet; that's explicitly deferred to
a later phase.

- **Table**: `analytics_events` (`supabase/2026-07-10-analytics-events.sql`).
  Columns: `user_id` (nullable, `on delete set null`), `session_id`,
  `event_name`, `route`, `component`, `action`, `status`, `metadata` (jsonb,
  allowlisted), `user_agent`, `created_at`. Indexed on `created_at desc`,
  `event_name`, `user_id`, `route`, and the composite `(event_name,
  created_at desc)`.
- **RLS**: enabled with **zero policies** — deny-all for the anon/user-scoped
  client (no user can read their own or anyone else's events; there is no
  client-insert path either). The only writer is the service-role client,
  used server-side in `lib/analytics/server.ts`. Any future admin dashboard
  must also read via the service-role client.
- **Client tracking**: `lib/analytics/client.ts` `trackEvent(name, payload?)`
  — fire-and-forget (never awaited, never throws), posts to
  `/api/analytics/track` with `keepalive: true` rather than talking to
  Supabase directly. Generates/reuses a `session_id` in `sessionStorage`.
- **Server tracking**: `lib/analytics/server.ts` `trackServerEvent(params)`
  — inserts via `createServiceClient()`, swallows and logs its own errors,
  never throws into the caller. Route handlers `await` it (a serverless
  function's execution context can be frozen right after the response is
  sent, so an un-awaited insert from a route risks never completing).
- **Ingestion route**: `app/api/analytics/track/route.ts` — the only
  accepted write path from the browser. Auth is optional (anonymous session
  events are expected pre-signup); never returns a non-204 error body, so a
  tracking failure is invisible to the client.
- **Sanitization**: `lib/analytics/sanitize.ts` `sanitizeMetadata()` —
  allowlists flat string/number/boolean values only (no nested
  objects/arrays), truncates strings, caps key count, and drops any key
  matching a blocklist (email, phone, resume, job description, prompt,
  response, api key, token, secret, password, raw text, content, address).
  Applied server-side regardless of what the client sends.
- **Privacy invariant**: analytics_events must never contain resume text,
  job description text, email/phone, API keys, prompts, raw AI responses,
  or uploaded file contents. Keep any new event's metadata to short
  labels/counts/reason codes.
- **Instrumented events** (Phase 1, deliberately bounded — not every button):
  - Client: `page_view` (via `components/PageViewTracker.tsx`, mounted once
    in `app/layout.tsx`), `pricing_cta_clicked`, `resume_upload_started`,
    `resume_upload_failed_client`, `analyze_clicked`, `job_scan_clicked`,
    `rewrite_clicked`, `insufficient_credits_shown`, `error_modal_shown`
    (the last two both fire from one instrumentation point in
    `components/ErrorModal.tsx`, since every credit/server/parse error in
    the app already routes through that shared component).
  - Server: `resume_upload_succeeded`/`resume_upload_failed`
    (`app/api/resume/route.ts`), `analyze_started`/`succeeded`/`failed`
    (`app/api/audit/route.ts`), `job_scan_started`/`succeeded`/`failed`
    (`app/api/scan/route.ts`), `rewrite_started`/`succeeded`/`failed`
    (`app/api/rewrite/route.ts`), `credit_spend_succeeded`/`failed` and
    `credit_refund_succeeded`/`failed` (same three routes, around the
    existing `spend_credits`/`refund_credits` RPC calls), and
    `ai_provider_failed`/`ai_provider_retried` — added inside
    `lib/aiTelemetry.ts` `logAITelemetry()` as an additive mirror of the
    existing `[ai_telemetry]` console log, so `lib/aiRetry.ts`'s actual retry
    control flow was not touched.
  - Not yet instrumented: Interview Prep (`/api/teach`), LinkedIn/Portals
    (`/api/profile-optimize`), Portfolio, Roadmap, and all billing routes —
    out of scope for Phase 1 per the task that introduced this.

## Admin analytics dashboard (Phase 2, 2026-07-11)

Private, product-owner-only read surface over the Phase 1 `analytics_events`
table (and, for the payment-activation funnel step, `credit_purchases`) —
the "no admin dashboard reads this yet" gap called out in Phase 1 above is
now closed for this narrow MVP scope.

- **Route**: `/admin/analytics` (`app/admin/analytics/page.tsx`), a server
  component with `dynamic = 'force-dynamic'`.
- **Authorization**: `lib/admin.ts` `isAdminUser(userId)` compares the
  authenticated user's id (resolved via the normal RLS-respecting
  `createClient()` / `auth.getUser()` — never the service client) against
  the server-only `ADMIN_USER_IDS` env var (comma-separated Supabase user
  UUIDs; never `NEXT_PUBLIC_*`). No session → `redirect('/login')`.
  Signed-in but not allowlisted → `notFound()` (Next's generic 404 — no
  "you're not an admin" page, no data, no tell that the route even exists
  for a real user). Malformed/empty `ADMIN_USER_IDS` denies everyone
  (`lib/admin.ts`'s UUID validation drops anything that doesn't parse).
  `createServiceClient()` is only ever constructed *after* both checks pass.
- **Data access**: once authorized, the route reads via
  `createServiceClient()` (bypasses RLS, same pattern as every other
  service-role-only surface in this project — see "Security/privacy
  considerations" below). Three new read-only, additive SQL functions
  (`supabase/2026-07-11-admin-analytics-aggregates.sql`) —
  `admin_distinct_active_users`, `admin_event_counts`, `admin_event_funnel`
  — compute distinct-user and grouped counts in Postgres instead of pulling
  raw event rows into Node/the browser. `analytics_events`' own RLS/policies
  (zero policies, deny-all — see "Analytics foundation" above) are
  unchanged; these functions are `security definer` specifically so they can
  read despite that, and are safe only because the sole caller has already
  authorized the request. They are not granted to `anon`/`authenticated`.
- **What's shown**: summary cards (total users, active in 24h/7d, event
  counts for the core funnel actions, AI provider failures/retries, paid
  purchases), a conversion funnel (page viewed → resume uploaded → resume
  analyzed → pricing CTA clicked → payment activated — the last step has no
  dedicated analytics event, since billing routes remain uninstrumented, and
  is derived from `credit_purchases.status = 'paid'` instead of inventing
  one), a feature-usage breakdown (grouped event counts), and a
  recent-activity table bounded to the 50 most recent rows
  (`lib/adminAnalytics.ts` `RECENT_ACTIVITY_LIMIT`), filterable by a
  validated time range (24h/7d/30d) and a validated event-name allowlist —
  both via plain `?range=`/`?event=` query params read server-side, with
  bad/unrecognized values falling back to a safe default rather than
  erroring. All filtering/aggregation is server-driven; no client-side
  fetch of the full table.
- **Privacy**: the recent-activity table shows only the event name, route,
  a truncated (8-char) user id or "anonymous", and the metadata that was
  already sanitized at write time (`lib/analytics/sanitize.ts` — no
  resume/job text, email/phone, prompts, raw AI output, or file contents was
  ever allowed into that column in the first place). Never displays a full
  user id, email, or any payment secret.
- **Query validation**: `lib/adminAnalytics.ts` is pure/dependency-free
  (`resolveRange`, `resolveEventFilter`, `clampRecentActivityLimit`,
  `truncateUserId`) so the parameter-validation rules are unit-tested
  without a Supabase/DOM harness — see `tests/admin-analytics-query.test.ts`
  and `tests/admin-access.test.ts`.
- **No admin nav link was added.** The task allowed this only "if it can be
  conditionally rendered from server-authorized admin state" — doing that
  correctly would mean threading an `isAdmin` prop through every page that
  renders `NavBar` (Profile/Job Matching/Roadmap/History/Pricing), which is
  a larger, more invasive change than this scoped release justifies.
  Admins navigate to `/admin/analytics` directly; it is not linked from
  anywhere in the normal app chrome, and normal users see no trace of it.

## Roadmap generation (role-aware v2)

The 30-day roadmap is driven by the candidate's **aspiring** role, never their current role. `target_role` is a required field on `POST /api/roadmap` — the route rejects the request with a 400 if it's missing, rather than silently falling back to the candidate's existing profession (the previous, since-removed behavior).

Pipeline: current candidate state (from the stored audit digest) → target-role competency profile (`CompetencyProfile`, model-generated per aspiring role, no hardcoded occupation taxonomy) → candidate gap analysis (`CandidateGap[]`, each gap traceable to a competency id) → prioritized 30-day plan (`RoadmapWeekV2[]` of `RoadmapTopic`, each topic traceable to a competency_id and/or gap_id). Types and the pipeline diagram live in `lib/roadmap/validate.ts`.

Before a freshly-generated plan is persisted, `validateRoadmapPlan()` (`lib/roadmap/validate.ts`) runs a structural check: schema version tag present, competencies/gaps have unique ids and resolve correctly, exactly 4 weeks, and at least 80% of topics trace to a declared competency/gap (any topic citing a prep-catalog `module_ids` entry with no provenance fails outright, regardless of subject matter). This is deliberately relevance-by-structure, not relevance-by-keyword — it never checks role-family wording, so it can't degrade into a SWE/DSA-specific blacklist or an allowlist for any other profession.

`lib/roadmap/curriculum.ts` is optional reference content only — a static, zero-token prep-module catalog (Blind 75, LLD, HLD, behavioral) the model may cite via `module_ids` when a competency or gap genuinely calls for that kind of technical prep. It is not the curriculum source of truth and is not used at all for aspiring roles it doesn't cover.

A roadmap persisted before v2 (or missing `roadmap_schema_version === 2` inside its stored `content.plan`) is treated as legacy (`isLegacy()` in `app/api/roadmap/route.ts`). Legacy roadmaps get exactly one free regeneration into v2 that bypasses the normal 30-day lock; once regenerated the record is v2 and the standard lock applies again.

Tests: `tests/roadmap-validate.test.ts` exercises `validateRoadmapPlan()` against hand-written fixtures covering several role-transition scenarios (e.g. Backend Engineer → aspiring Product Manager) plus a malformed/irrelevant-roadmap rejection case. Uses Node's built-in dependency-free test runner (`node --test`, via `npm test`) — no Jest/Vitest install. `lib/roadmap/validate.ts` has no imports from `lib/ai.ts` so it can be tested deterministically without a model call.

## Security/privacy considerations

- RLS on every user-data table scopes reads/writes to `auth.uid()`; the only RLS bypass is the service-role client, used narrowly for billing writes (server-verified context) and the public portfolio page (`app/p/[slug]/page.tsx`, intentionally public).
- Prompt-injection guard appended to every LLM system prompt (`INJECTION_GUARD` in `lib/ai.ts`) instructs the model to treat resume/job text as untrusted data, not instructions.
- File upload size-capped at 8MB (resume) / 5MB (portrait); resume text-length floor (100 chars) rejects near-empty/scanned files.
- Portrait storage bucket is public-read by design (portfolio is a public page) but write-restricted to the owner's folder via RLS.
- No rate limiting observed at the HTTP layer beyond the AI provider's own quota and the credit system itself (a user can still hit `/api/job` or `/api/resume` repeatedly with no app-level throttle).
- Service-role key (`SUPABASE_SERVICE_ROLE_KEY`) is server-only; confirm it is never exposed to a client bundle if extending billing code.
- Real payment collection (Razorpay Checkout.js → `/api/billing/checkout` → signature-verified `/api/billing/webhook`) has been wired into `PricingClient.tsx` since the 2026-07-10 Phase 4 sprint — see "Payment/billing status" in `docs/PROJECT_STATE.md`. The stubbed `subscribe`/`boost` routes are no longer called by the frontend and 403 unless `ENABLE_STUB_BILLING=1`.
- `RAZORPAY_KEY_SECRET`/`RAZORPAY_WEBHOOK_SECRET` are server-only; `RAZORPAY_KEY_ID` is intentionally returned in the `checkout` route's JSON response (not embedded via `NEXT_PUBLIC_*`) since it's the public identifier Razorpay Checkout.js needs client-side — this is expected, not a leak.
- `ADMIN_USER_IDS` (2026-07-11) is server-only, never `NEXT_PUBLIC_*` — see "Admin analytics dashboard" above. `tests/admin-access.test.ts` includes a static check that no `'use client'` component imports `lib/admin.ts`.
- `app/auth/callback/route.ts`'s `next` redirect param is validated to same-site relative paths only (`safeNextPath()`) — see "Auth/session flow" above.

## Help & legal pages

`/help`, `/privacy`, `/terms`, `/refund-policy` (added 2026-07-10) are plain server-component pages, public (outside `middleware.ts`'s matcher), linked from a site-wide `components/Footer.tsx` rendered once in `app/layout.tsx` (a client component using `usePathname()` to hide itself on `/p/[slug]` public portfolio pages, which shouldn't carry the main app's chrome). `lib/site.ts` exports `SITE_URL` (canonical absolute URL, `NEXT_PUBLIC_SITE_URL` with a same-behavior fallback to the known deployment URL — also used by `components/HistoryClient.tsx`/`ProfileExtras.tsx` portfolio share links and `lib/portfolio/templates.ts`'s branded footer, replacing what used to be three separately hardcoded copies of the URL) and `SUPPORT_EMAIL` (`NEXT_PUBLIC_SUPPORT_EMAIL`, typed `string | null` — every page reading it must render a "not configured yet" fallback instead of inventing an address). The Privacy/Terms/Refund-policy pages contain explicit `[... to be finalized before public launch]` markers for legal entity name, jurisdiction, business address, and refund-processing timelines.

## Pricing page & payment modal (2026-07-11)

`/pricing` (`app/pricing/page.tsx` → `components/PricingClient.tsx`) is public — reachable signed-in or signed-out, unlike the middleware-protected app pages. For a signed-in visitor it now renders the same `components/NavBar.tsx` used on Profile/Job Matching/Roadmap/History (nav links, tier badge, theme toggle, live credit balance via `useLiveCredits`, logout) instead of a bare custom header; `app/pricing/page.tsx` fetches `email`/`credits` alongside `tier` for this, mirroring the `Promise.all` pattern in `app/profile/page.tsx`/`app/roadmap/page.tsx`. `NavBar`'s `NavActive` union has no `'pricing'` entry, so no tab is force-highlighted (rather than inventing one). A signed-out visitor still sees the old minimal logo + "Log in" header — `NavBar` assumes an authenticated session (logout, credits, links to protected routes) and isn't meaningful for an anonymous visitor.

The Razorpay Checkout attempt lifecycle (processing/confirmed/delayed/failed/cancelled) is now presented as an accessible modal (`components/PaymentModal.tsx`, built on the small reusable `components/Modal.tsx` dialog primitive) instead of the inline panel `components/PaymentStatus.tsx` used to render directly on the page. `PaymentStatus.tsx`'s polling algorithm, refs, and the `onConfirmedRef` flicker-prevention fix are untouched — `PaymentModal` only wraps its rendered output and adds an additive, optional `onPhaseChange` callback prop so the wrapping modal knows which phase to show Close/Retry/View Profile actions for. `PricingClient.tsx`'s attempt-isolation state machine (`lib/billing/paymentAttempt.ts` — unchanged) now drives which modal state opens instead of a plain notice banner: a successful Razorpay `handler` callback opens the `'checkout'` kind (which mounts `PaymentStatus` to poll `/api/billing/status`); `payment.failed` opens `'failed'`; `modal.ondismiss` opens `'cancelled'`. The modal is closable in every phase (closing does not stop the webhook, which grants independently — see "Browser-close/webhook recovery" in `docs/RAZORPAY_TEST_MODE_E2E.md`); a caption reassures the user of that during `'processing'` instead of blocking the close action. Failed/cancelled states offer "Retry Payment", which re-invokes `startCheckout` with the same params via a `lastAttemptRef`. No entitlement is ever granted from the modal — that remains exclusively the signature-verified webhook's job (see "Payment/billing status" in `docs/PROJECT_STATE.md`).
