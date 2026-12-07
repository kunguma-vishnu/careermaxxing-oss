# Git-backed editable site content — design plan

Status: **design only, nothing implemented.** Written 2026-07-27 against the repo as it
actually exists on `main` (plus the uncommitted working-tree changes listed in
`git status`). Review this before any implementation session starts.

Goal restated: move user-visible UI text out of React components into a small number of
content files that are imported **at build time** (so nothing becomes a runtime DB lookup
and the statically-prerendered pages stay static), and give a non-developer an admin UI to
browse/search/edit that text. Saving commits to GitHub, which triggers the existing Vercel
auto-deploy. The rebuild delay is accepted.

---

## 0. Constraints this design has to respect (from the actual codebase)

These are not preferences, they are things already true in this repo that the design must
not break.

1. **Static prerendering is load-bearing.** `app/not-found.tsx` carries an explicit comment
   that it must stay free of dynamic APIs because the root not-found boundary is composed
   into every route tree, and any dynamic usage forces the whole app — including the public
   `/roadmap/*` SEO pages — into per-request rendering. `components/SiteNav.tsx` is
   deliberately "static-safe by construction" and resolves auth on the client after mount
   for the same reason. **Consequence: content must be a plain module import
   (`import home from '@/content/public/home.json'`), never `fetch()`, never `cookies()`,
   never a Supabase read.** A JSON import is inlined into the bundle at build time and works
   identically in server components, client components, and static pages.
   `resolveJsonModule` is already `true` in `tsconfig.json`, so this works today with no
   config change.

2. **`npx tsc --noEmit` is the verification gate** (`next build` is documented as unreliable
   in this sandbox). So the content layer must be *type-checked*, not merely parsed: a
   missing or renamed key should be a compile error, not a blank space in production.

3. **Existing single-sources-of-truth must not be swallowed.** The project conventions make several of
   these hard architectural rules. The content system must sit *beside* them, never absorb
   them:
   - `lib/pricing.ts` — tiers, prices, credit costs, model names, tier `blurb`s.
   - `lib/site.ts` — `SITE_URL`, `SUPPORT_EMAIL` (nullable by design).
   - `lib/ai.ts` — every model prompt.
   - `lib/aiLoadingStages.ts` — stage messages paired with `minMs` + icons.
   - `lib/roadmap/practiceConfig.ts`, `phaseContent.ts`, `publicRoleDirectory.ts`,
     `roles.ts`.
   - `lib/portfolio/templates.ts` — template labels/hints (the landing page derives carousel
     copy from these on purpose).

4. **An admin authorization primitive already exists and should be reused verbatim.**
   `lib/admin.ts` (`ADMIN_USER_IDS`, comma-separated Supabase user UUIDs, non-`NEXT_PUBLIC`,
   fail-closed) plus the page pattern in `app/admin/analytics/page.tsx`:
   `createClient()` → `auth.getUser()` → `redirect('/login')` → `isAdminUser(user.id)` →
   `notFound()` (generic 404, never "access denied"). `middleware.ts` already matches
   `/admin/:path*`, so `/admin/content` needs no middleware change.

5. **Repo/deploy facts.** Remote is `https://github.com/kunguma-vishnu/Careermaxxing.git`,
   default branch `main`, Vercel auto-deploys on push to `main`. There is **no GitHub SDK
   dependency** and the project convention is hand-rolled REST via `fetch` (that is how
   Gemini is called). Do not add Octokit.

6. **Reusable infrastructure that should be wired in rather than reinvented:**
   `lib/rateLimit.ts` (per-user/per-operation, fails open), `lib/withTimeout.ts`,
   `lib/debug.ts` `withDetail()`, `lib/analytics/server.ts` `trackServerEvent`, and the
   standard route shape (`runtime = 'nodejs'`, `maxDuration`, body parse with
   `.catch(() => null)`).

---

## 1. Content file structure and schema

### 1.1 The four-level mapping

```
content/<audience>/<file>.json   →   { section: { block: { field: "string" } } }
             │         │                  │        │        │
        public|app|  page or          section   optional  the leaf
        shared       feature          on that   grouping   string
                                       page
```

Full addressable key: `public.home.hero.headline`. Four levels total, and that is the cap.

- **Level 1 — audience (directory).** `public/` = visible signed-out, `app/` = behind
  `middleware.ts`'s protected matcher, `shared/` = chrome rendered on both. The directory is
  the *single* source of truth for the public-vs-authenticated dimension; the manifest
  derives it from the file path rather than declaring it a second time.
- **Level 2 — file = one page or one cohesive feature.** Files stay small enough to read in
  one screen and to diff cleanly in a commit.
- **Level 3 — section.** Maps to a visual section on the page (`hero`, `howItWorks`, `faq`).
  This is what the admin UI groups by.
- **Level 4 — field.** A single string. Leaves are **always strings**. Never numbers, never
  booleans, never nested arrays of strings.

### 1.2 Hard schema rules

- **Leaves are strings only.** Anything numeric, structural, or behavioural stays in code.
  Rationale: the writer API can then enforce "the path must already resolve to a string" and
  a buggy or hostile admin client can never restructure a file.
- **No arrays.** Repeated items are modeled as **keyed objects**, and the component owns the
  order and the icon:

  ```jsonc
  // content/public/home.json
  "howItWorks": {
    "heading": "How it works",
    "subheading": "The real free-analysis flow, in order.",
    "steps": {
      "upload":  { "title": "Upload your resume", "description": "PDF, DOCX, or plain text." },
      "analyze": { "title": "We analyze it",      "description": "Your ATS score and every red flag holding you back." },
      "fix":     { "title": "We suggest fixes",   "description": "Rewritten headline, summary, bullets & skills." },
      "match":   { "title": "Match against a real job", "description": "A match score, your gaps, and a tailored resume & cover letter." }
    }
  }
  ```

  ```tsx
  // app/page.tsx — order + icons stay in code, only text comes from JSON
  const HOW_IT_WORKS_STEPS = [
    { key: 'upload',  Icon: UploadIcon },
    { key: 'analyze', Icon: SearchIcon },
    { key: 'fix',     Icon: EditIcon },
    { key: 'match',   Icon: TargetIcon },
  ] as const;
  ```

  This is the rule that keeps the whole thing from collapsing. `app/page.tsx` already has
  `HOW_IT_WORKS_STEPS`, `REWRITE_EXAMPLES`, `FAQ_ITEMS`, `MATCH_BANDS` as arrays of objects
  containing **JSX icon components**. Icons cannot live in JSON. Splitting text-from-JSON /
  icons-and-order-from-code is the only version of this that works, and it has the useful
  side effect that a non-developer cannot reorder or delete a section by accident.

- **Keys are permanent identifiers.** Rename the copy freely; never rename the key. A key
  rename is a code change plus a manifest change plus a JSON change in one commit.
- **Depth is capped at `section.block.field`** inside a file (i.e. 3 levels of JSON nesting).
  If something needs a fourth, it is really a new file.

### 1.3 Interpolation tokens

Several real strings on the site embed live values. From `app/page.tsx`:

> `...for ${CREDIT_COSTS.match} credit.`

and `app/free/page.tsx` interpolates a computed `roleCount`, and `app/help/page.tsx`
interpolates `CREDIT_COSTS`, `TIERS`, `TOP_UPS`, and `SUPPORT_EMAIL`.

Moving those sentences to JSON either freezes the number (a silent lie the moment pricing
changes, and a direct violation of the `lib/pricing.ts` single-source-of-truth rule) or
forces the sentence to be split across three JSX nodes the editor can't see whole.

**Design: a closed, allowlisted token set**, resolved at render by a tiny pure function.

```jsonc
"a": "Paste in a job posting… for {{credits.match}} credit."
```

```ts
// content/tokens.ts — the ONLY tokens that exist. Adding one is a code change.
export const CONTENT_TOKENS = {
  'credits.match':     () => String(CREDIT_COSTS.match),
  'credits.teach':     () => String(CREDIT_COSTS.teach),
  'credits.rewrite':   () => String(CREDIT_COSTS.rewrite),
  'credits.portfolio': () => String(CREDIT_COSTS.portfolio),
  'support.email':     () => SUPPORT_EMAIL ?? 'our support address',
  'site.url':          () => SITE_URL,
} as const;
```

Rules: unknown token → the admin API **rejects the save** (it is validated server-side
against this map, not silently rendered as literal `{{…}}`); the renderer is pure string
replacement with **no HTML and no JSX** (see §6 risk on markup). `support.email` must have a
non-null fallback because `SUPPORT_EMAIL` is `string | null` by design.

### 1.4 Types, accessor, and the drift test

Three files hold the system together:

```
content/
  types.ts       # interfaces, one per file — hand-written
  index.ts       # imports each JSON, assigns to its typed const, re-exports
  manifest.ts    # per-key editing metadata for the admin UI (see §3.2)
  tokens.ts      # the token allowlist above
```

`index.ts` gets compile-time safety for free without an `as` cast:

```ts
import homeJson from './public/home.json';
import type { HomeContent } from './types';

// Plain annotated assignment, NOT `as HomeContent`: a missing or mistyped key
// is a `tsc --noEmit` failure, which is this repo's verification gate.
export const home: HomeContent = homeJson;
```

Components then use **property access**, not a stringly-typed `t('a.b.c')` helper:

```tsx
import { home } from '@/content';
<h2>{home.howItWorks.heading}</h2>
```

Property access is type-checked and survives refactors; a `t('public.home.hero.headline')`
string key is not checked at all without template-literal type machinery that is not worth
it at this scale. The admin UI still needs dotted keys — those live in `manifest.ts`, and a
test binds the two together.

**`tests/content-manifest.test.ts`** (Node's built-in runner, `node --test`, dependency-free
— matching the existing convention) asserts:

1. Every leaf in every content JSON has a `manifest.ts` entry.
2. Every manifest entry resolves to an existing leaf.
3. Every leaf is a non-empty string.
4. Every `{{token}}` appearing in any leaf exists in `CONTENT_TOKENS`.
5. Every manifest `route` is a real route, and its audience matches its directory
   (`app/**` routes must be in `middleware.ts`'s protected list; `public/**` must not be).

Note `tsconfig.json` excludes `tests/`, so this is a runtime test, not a type test — which
is correct, since it is checking data/metadata agreement, not types.

### 1.5 One file or several? — several

One file loses on every axis that matters here: git diffs become unreadable, the write path
serializes and rewrites the whole site's copy on every save, two editors touching unrelated
pages always conflict, and the bundle can no longer tree-shake by page. Several small files
mean a save touches one file, a conflict is scoped to one page, and `git log -- content/public/home.json`
is a real changelog for the landing page.

---

## 2. Concrete taxonomy for this app

Grounded in the actual route list (`app/**/page.tsx`), `middleware.ts`'s protected matcher,
and the components in `app/layout.tsx`.

### 2.1 `content/shared/` — rendered to everyone

| File | Source component(s) | Contents |
|---|---|---|
| `nav.json` | `components/SiteNav.tsx` | Brand wordmark, `Job Matching` / `Roadmap` / `Pricing` / `Free Resources` link labels, `More` menu items (`Career Roadmaps`, `Profile`, `Current plan`, `History`, `Help`), `Sign in` / `Sign up` CTAs, `CREDITS_TIP` tooltip, `Theme`, sign-out label |
| `footer.json` | `components/Footer.tsx` | `Help` / `Privacy` / `Terms` / `Refund Policy` labels + the tagline line |
| `notFound.json` | `app/not-found.tsx`, `NotFoundPrimaryAction`, `GoBackButton` | 404 eyebrow, heading, body, button labels |
| `comingSoon.json` | `components/ComingSoonFeature.tsx` call sites | `workshop.*` and `counselling.*` eyebrow/title/description + the two button states. These are **already props**, so this is the single cheapest migration in the whole plan |

### 2.2 `content/public/` — signed-out surface

| File | Source | Contents |
|---|---|---|
| `home.json` | `app/page.tsx` (712 lines, the highest-value target) | `hero` (badge, headline, headlineAccent, subhead, primaryCta, secondaryCta, 3 trust chips), `howItWorks` (heading, subheading, 4 keyed steps), `rewrite` (heading, subheading, `Before`/`After` labels; the three example bullets are founder-approved fixtures — see §5 caveat), `jobMatch` (heading, subheading, band labels, the two footnotes), `interviewPrep` (glimpse header, `Project picked` / `Tradeoff worth mentioning` labels), `roadmap`, `portfolio`, `faq` (heading + 6 keyed Q/A, **uses `{{credits.match}}`**), `finalCta` |
| `pricing.json` | `components/PricingClient.tsx` chrome only | Page heading/subheading, section headings, the top-ups intro, the "Plans are temporarily unavailable" notice, the payment-failure notices, FAQ/disclaimer. **Not** tier names, prices, credit counts, or `blurb`s — those stay in `lib/pricing.ts` |
| `help.json` | `app/help/page.tsx` | Page heading + intro, TOC labels, and the 9 section bodies (`whatIsIt`, `uploadAnalyze`, `credits`, `aiReview`, `passes`, `docx`, `roadmap`, `troubleshooting`, `contact`). Long-form, changes as the product changes — the second-best ROI after `home.json`. Needs tokens |
| `free.json` | `app/free/page.tsx` | Heading, subhead, the three resource card titles/descriptions, footer CTA. `roleCount` stays computed |
| `auth.json` | `components/AuthForm.tsx`, `ForgotPasswordForm`, `ResetPasswordForm` | Sign-in/sign-up headings, field labels, submit labels, mode-switch links, forgot/reset flow copy. **Excludes** the failure strings (see §5) |
| `roadmapHub.json` | `app/roadmap/page.tsx`, `components/roadmap/RoadmapExplorer.tsx` | Hub heading, intro, filter labels, empty state. **Not** the 24 individual role pages (see §5) |

### 2.3 `content/app/` — authenticated surface

Everything under `middleware.ts`'s protected list: `/profile`, `/job-matching`,
`/myroadmap`, `/history`, `/workshop`, `/counselling`.

| File | Source | Contents |
|---|---|---|
| `profile.json` | `components/ProfileClient.tsx`, `ProfileDashboard.tsx` (1113 lines) | The six tab labels (`Overview`, `Optimize`, `Best Fit Jobs`, `LinkedIn`, `Job Portals`, `Portfolio Site`), upload/re-analyze CTA labels, section headings within Overview, empty states, the paid-gate upsell copy |
| `jobMatching.json` | `components/JobMatching.tsx` (1153 lines) | Page heading/intro, URL-vs-paste labels and hints, `Run the Match` / `Interview Prep` CTA labels, the walled-job-board explanation, `Expand all` / `Collapse all`, empty states |
| `rewrite.json` | `components/RewritePanel.tsx` (1109 lines) | Panel headings, `Create resume` CTA, template-picker labels, download labels, empty states |
| `roadmap.json` | `components/RoadmapClient.tsx`, `roadmap/RoadmapOnboarding.tsx`, `DualRoadmapViewV4.tsx` | Onboarding step copy, the two sprint tab labels (`Interview Ready` / `Build a Project`), the 30-day-lock explanation, evidence-form intro. **Not** `practiceConfig.ts` track/phase labels |
| `history.json` | `components/HistoryClient.tsx` | Heading, grouping labels, empty state |

### 2.4 Explicitly outside the system

`content/admin/` **does not exist**. The admin content editor's own strings stay hardcoded,
so the editor can never brick the tool they are editing with.

`/p/[slug]` (public portfolio pages) is user-generated candidate content, not site copy —
completely out of scope, and `SiteNav`/`Footer` already hide themselves there.

---

## 3. Admin UI shape

### 3.1 Route, auth, rendering

- `app/admin/content/page.tsx` — server component. Already covered by `middleware.ts`'s
  `/admin/:path*` matcher, so no middleware change.
- Auth: copy `app/admin/analytics/page.tsx` line for line —
  `createClient()` → `auth.getUser()` → `redirect('/login')` if absent →
  `isAdminUser(user.id)` → `notFound()` if not. Generic 404, never an "access denied" page.
- `export const dynamic = 'force-dynamic'` — this page reads live from GitHub, and it is
  admin-only so it costs nothing at the edge.
- The server component fetches the content files from GitHub and passes
  `{ files, headSha, manifest }` down to a `<ContentEditorClient>` client component — the
  thin-server-page / fat-client-component pattern used everywhere else in this repo.

**Critical: the editor reads from GitHub, not from its own bundled `@/content` import.**
Otherwise, for the 1–3 minutes a Vercel build takes, the editor sees their own just-saved
change apparently missing and re-saves it, causing a second build and a needless conflict.

### 3.2 The manifest — what the UI renders from

`content/manifest.ts` is code (typed, not editable by the admin UI). One entry per leaf:

```ts
export interface ContentEntry {
  key: string;              // 'public.home.hero.headline' — stable identifier
  label: string;            // 'Hero headline' — human-facing
  where: string;            // 'Landing page, first line under the badge'
  route: string;            // '/' — powers the "View on site" link
  anchor?: string;          // '#how' — deep link where one exists
  multiline: boolean;       // textarea vs input
  maxLength: number;        // enforced server-side AND shown as a counter
  tokens?: readonly (keyof typeof CONTENT_TOKENS)[];  // allowed here
}
```

Audience (`public` / `app` / `shared`) and section are **derived from the key**, not
declared — one source of truth, and the drift test enforces it.

### 3.3 Layout

- **Left rail (filters):** audience — All / Public / Signed-in / Shared, with live counts.
  Below it, a page → section tree (`Landing page › Hero, How it works, FAQ…`), also with
  counts. Selecting a node filters the list.
- **Top bar (search):** a single input, **autofocused on load**, matching over
  key + label + `where` + **the current value**. Searching values is the primary interaction
  — the editor's mental model is "find the sentence that says *No pep talk*", not "find key
  `public.home.hero.subhead`". Highlight matches in the value.
- **Main list:** one row per entry — human label, dotted key in small monospace, the current
  value, and the `where` hint. Click to expand into edit mode. Rows carry a `public` /
  `signed-in` / `shared` pill so the audience is visible even when the filter is off.
- **Edit affordance:** input or textarea per `multiline`; a character counter against
  `maxLength`; unknown-`{{token}}` flagged inline before save is even possible; a small
  "View on site ↗" link built from `route` + `anchor`.
- **Dirty tray:** sticky bottom bar — *"3 unsaved changes · Review & publish"*. Editing does
  not commit. This batching is deliberate (see §6.2).
- **Review modal:** per-key before/after diff, an optional commit-message field (defaulting
  to something generated), and the Publish button.
- **Post-publish:** success panel with the commit SHA + a link to the commit on GitHub, and
  the honest line *"Live in about 2 minutes, after the site rebuilds."* Then re-fetch from
  GitHub so the baseline is current.
- **Conflict state:** on 409, a banner — *"Someone else changed content since you opened
  this page"* — plus a Reload button. Unsaved edits are held in client state across the
  reload so nothing is lost.
- **Guardrails:** `beforeunload` warning while dirty. **No add / delete / reorder UI at
  all** — structure is code, by design.

### 3.4 Explicitly not in v1

Rich-text/markdown editing, image or asset management, adding or reordering FAQ/step items,
scheduled publishing, a draft environment separate from the batch tray, and a revert UI.
Revert-from-commit-history is the strongest v1.1 candidate — the data is already there.

---

## 4. GitHub commit-on-save

### 4.1 Credentials

Three new server-only env vars (add to `.env.example` and Vercel; **none** are
`NEXT_PUBLIC_`):

```
GITHUB_CONTENT_TOKEN=     # fine-grained PAT, kunguma-vishnu/Careermaxxing only, Contents: Read and write
GITHUB_CONTENT_REPO=      # kunguma-vishnu/Careermaxxing
GITHUB_CONTENT_BRANCH=    # main
```

Use a **fine-grained** PAT scoped to this one repository with exactly the `Contents:
Read and write` permission — not a classic `repo` token, which would also grant issues,
actions, packages, and every other repo the account can reach. Fine-grained PATs expire
(see §6.6). Every GitHub call is server-side; the token never reaches the browser in any
form, including error messages.

### 4.2 Read path

`GET /api/admin/content` (admin-gated, `runtime = 'nodejs'`):

```
GET /repos/{owner}/{repo}/contents/{path}?ref={branch}
Authorization: Bearer <token>
Accept: application/vnd.github+json
X-GitHub-Api-Version: 2022-11-28
```

Returns `{ content: <base64>, sha }` per file. Also read the branch head:

```
GET /repos/{owner}/{repo}/git/ref/heads/{branch}   →  { object: { sha } }
```

Response to the client: `{ files: { [path]: parsedJson }, headSha }`. The `headSha` is the
concurrency token the client hands back on save.

### 4.3 Write path

`PATCH /api/admin/content`, body:

```jsonc
{
  "headSha": "abc123…",
  "message": "optional custom commit message",
  "changes": [
    { "key": "public.home.hero.headline", "value": "…" },
    { "key": "shared.nav.links.pricing",  "value": "…" }
  ]
}
```

Server-side sequence, in order:

1. Admin auth (same gate as the page).
2. Rate limit via `lib/rateLimit.ts` with a new `content_publish` config — suggested
   `{ windowSeconds: 3600, maxRequests: 10 }`. This is not abuse protection so much as a
   ceiling on Vercel build minutes.
3. **Re-read the files fresh from GitHub.** Never trust the client's copy of file contents.
4. For each change: look up the key in `manifest.ts` (**not present → 400, no exceptions**);
   resolve the dotted path in the freshly-read JSON; assert it resolves to an **existing
   string**; validate non-empty, `<= maxLength`, and that every `{{token}}` it contains is
   in `CONTENT_TOKENS` and permitted for that key.
5. Apply the leaf writes in memory.
6. Serialize with `JSON.stringify(obj, null, 2) + '\n'` — a fixed, stable format so diffs
   show only the changed line.
7. Commit (§4.4).
8. `trackServerEvent('content_published', { keys, commit_sha, file_count })` for an audit
   trail — the `analytics_events` table already exists.
9. Return `{ commitSha, commitUrl, headSha: <new head> }`.

**The route never accepts a whole-file body.** Only `{ key, value }` pairs against
manifest-known paths. That single decision means no client bug and no compromised admin
session can restructure, truncate, or delete a content file.

### 4.4 Commit mechanism — Git Data API

Because a batch may span files, use the Git Data API for one atomic commit:

```
POST /repos/{o}/{r}/git/blobs        (one per changed file)  → blob sha
POST /repos/{o}/{r}/git/trees        { base_tree: <headTreeSha>, tree: [...] } → tree sha
POST /repos/{o}/{r}/git/commits      { message, tree, parents: [headSha] } → commit sha
PATCH /repos/{o}/{r}/git/refs/heads/{branch}  { sha: <commit>, force: false }
```

The final `PATCH` with `force: false` **is** the concurrency guard: it fails if the branch
moved since `headSha` was read. That covers both a second editor and a developer pushing
code in the meantime.

The simpler `PUT /contents/{path}` (which takes the blob `sha` and 409s on mismatch) is a
valid cheaper v0, but it can only write **one file per commit** — a batch spanning `home.json`
and `nav.json` becomes two commits and therefore two builds, and a partial failure leaves
the site half-updated. **Recommendation: Git Data API from the start.** It is roughly four
extra `fetch` calls and it is the version that does not need reworking.

Commit message convention: `content: <n> change(s) — <first key>` (plus a body listing every
key). Keeping the `content:` prefix and confining these commits to `content/**` paths means
`git log -- content/` is a clean editorial changelog, and a `git revert` of a feature commit
never drags copy with it.

### 4.5 Error handling

| Failure | Response to editor | Server behaviour |
|---|---|---|
| 401 / 403 from GitHub | "Publishing isn't configured right now. Contact the developer." | `console.error` with the real error; **never** echo the token or its prefix. Merge `withDetail()` only under `DEBUG_ERRORS=1` |
| 404 (repo/path/branch wrong) | Same config-error message | Log loudly — this is a misconfiguration, not a user error |
| 409 / 422 on the ref update | Auto-retry **once**: re-read files, re-apply the same leaf edits onto fresh content, rebuild the commit. Safe precisely because edits are leaf-scoped, not whole-file. If it fails again → conflict banner + Reload | Log both attempts |
| GitHub 5xx / network / timeout | "Couldn't reach GitHub. Nothing was saved — try again." | Wrap in `lib/withTimeout.ts`; short bounded backoff following `lib/dbRetry.ts`'s shape |
| Partial failure mid-sequence (blob created, ref not updated) | Treated as a clean failure | Harmless: orphan blobs/trees with no ref are garbage-collected by GitHub. **This is the reason for the Git Data API over N sequential Contents calls** — with the latter, a mid-batch failure leaves a genuinely half-published site |
| Validation failure (unknown key, non-string target, over `maxLength`, bad token) | Per-field inline error, nothing published | 400 before any GitHub call is made |

Any failure must leave the client's unsaved edits intact. Never optimistically clear the
dirty tray.

### 4.6 What is *not* verified

The API confirms **the commit**, not **the deploy**. Verifying the deploy needs a Vercel API
token and deployment polling — out of scope for v1. The UI says "live in about 2 minutes"
and links the commit; it must not claim the change is live.

---

## 5. Migration order

Sequenced so that the riskiest unknown (the full save → commit → build → live loop) is
proven on the lowest-stakes copy first.

### Wave 0 — infrastructure, zero copy moved

`content/` skeleton, `types.ts`, `index.ts`, `manifest.ts`, `tokens.ts`, the drift test, the
GitHub read client, and `/admin/content` as a **read-only viewer with no save button**.
Ship and confirm the list renders and `tsc --noEmit` passes. Nothing user-visible changes.

### Wave 1 — shared chrome (smallest surface, widest visibility)

`shared/footer.json` (5 strings), `shared/notFound.json`, `shared/comingSoon.json`
(Workshop + Counselling — already passed as props to `ComingSoonFeature`, so this is
literally moving three prop values per page), then `shared/nav.json` (~13 strings).

Why first: tiny, entirely static, no interpolation, no conditional rendering, and visible on
every page — so a broken deploy is obvious in seconds. Enable saving at the **end** of this
wave and use the footer tagline as the first live end-to-end publish test.

`not-found.tsx` needs care: it must stay free of dynamic APIs. A JSON import is static, so
this is safe — but verify the page still prerenders after the change.

### Wave 2 — the landing page (the actual reason to build this)

`public/home.json`. Largest single copy surface (~712 lines, dozens of user-visible strings)
and the one a non-developer most plausibly wants to iterate on weekly. This wave is where
the token mechanism gets its first real use (`{{credits.match}}` in the FAQ) and where the
keyed-object-instead-of-array rule gets exercised against `HOW_IT_WORKS_STEPS`,
`FAQ_ITEMS`, and `MATCH_BANDS`.

Two things on this page must **stay computed and must not be copied into JSON**:
`heroDashboardData()` (real `buildDashboard(mockAudit())` output — the numbers are genuine
fixture output, and the file's comments say so explicitly), and `MATCH_BANDS`' `width`
values (the actual `computeMatchBand` thresholds from `lib/ai.ts`). Only the band *labels*
move, and even those are noted in-file as mirroring `MatchResultView`'s `BAND_LABELS` — so
either leave them in code or migrate both call sites together.

Add `public/free.json` in the same wave; it is small and adjacent.

### Wave 3 — Pricing chrome + Help

`public/pricing.json` (page chrome only, never `TIERS`) and `public/help.json`. Help is
long-form, genuinely goes stale as the product changes, and is exactly the kind of thing a
non-developer should be able to fix without a PR. Both need tokens.

### Wave 4 — authenticated surface, selectively

`app/profile.json` (tab labels, section headings, empty states, upsell copy),
`app/jobMatching.json`, `app/history.json`, `app/roadmap.json`. Deliberately **not** every
string in these 1000+ line files — see the exclusions below.

### Wave 5 — optional, decide after Wave 4

`public/auth.json` and `app/rewrite.json`. Low volume, low churn; worth doing only if Waves
1–4 have felt smooth.

### 5.1 What should NOT go into this system — with reasons

**AI loading-stage messages** (`lib/aiLoadingStages.ts`) — **never.** Each message is paired
with a `minMs` and an icon, and the file's own comment states the list mirrors what the
corresponding `lib/ai.ts` prompt actually asks the model to produce. Editing the text
without editing the prompt makes the UI describe work that isn't happening. Each message is
on screen for 3–8 seconds. Editing value is near zero; the correctness risk is real.

**Error and failure copy** (`components/ErrorModal.tsx` and the inline `catch`-block strings
across `JobMatching`, `ProfileClient`, `RewritePanel`, `PricingClient`) — **never.** Several
of these are contractual statements about money: *"Your credit was refunded."* That sentence
is only true because the route actually called `refund_credits` in its `catch`. A
non-developer editing it can make the product lie about a financial operation. The three
static `ErrorModal` `COPY` entries are the only defensible exception, and even there the
gain is small enough that leaving all of it in code is the better call.

**The 24 public role roadmap pages** (`app/roadmap/<role>/page.tsx`, ~460–540 lines each) —
**never in this system.** Four independent reasons: (a) `app/roadmap/backend-engineer/page.tsx`
records an explicit architectural decision — *"All content below is hand-authored directly in
this file, per the 'no shared content schema' decision"* — and this proposal should not
quietly reverse a deliberate decision; (b) the content is `RoadmapDiagramNode[]` with **JSX
icon elements embedded per node**, which cannot survive a JSON round-trip; (c) at ~130
user-visible strings per page × 24 pages, these alone would be roughly 10× the rest of the
system combined and would dominate the admin UI's list, burying the copy people actually
edit; (d) they are documents, not UI labels, and are founder-authored to a house style. If
editing them ever becomes necessary, that is a separate MDX-shaped project.

**Legal page bodies** (`/privacy`, `/terms`, `/refund-policy`) — **not in v1.** They contain
deliberate `[... to be finalized before public launch]` placeholders, and
they are legally operative text. An admin UI that publishes directly to `main` with no review
is precisely the wrong risk profile for altering terms of service. If they are ever
migrated, they should route through a branch + PR, not direct-to-main — a different write
path, and therefore a different project.

**`lib/pricing.ts` content** — **never.** Prices, credit costs, and model names are a hard
project rule. Tier `blurb`s are arguably marketing copy, but splitting one struct across
two sources of truth invites exactly the drift the rule exists to prevent. Leave `TIERS`
whole.

**Deeply-nested conditional microcopy** — **selectively, not wholesale.** `ProfileDashboard.tsx`
(1113 lines), `JobMatching.tsx` (1153), and `RewritePanel.tsx` (1109) contain a long tail of
hints that only render inside a specific state branch. Migrate the strings that are
*reachable in the ordinary flow and stable*: tab labels, section headings, primary CTA
labels, empty states. Leave the branch-conditional hints hardcoded. The reason is
editability, not effort: an editor who finds a string in the admin list but cannot reproduce
the state that displays it can't tell whether their edit is right. A key nobody can preview
is worse than no key.

**Anything interpolating live user data** — user names, credit balances, computed counts like
`free/page.tsx`'s `roleCount`, dates. Either keep the sentence in code or express it as a
token; never freeze the number in JSON.

**`alt` text, `aria-label`s, analytics event names, route strings, template ids** — no.
High key count, near-zero editorial value, and event names/ids would break analytics or
routing if edited.

---

## 6. Risks and tradeoffs

### 6.1 The content editor gets the analytics dashboard too
`lib/admin.ts` is a single flat allowlist. Adding a non-developer's UUID to `ADMIN_USER_IDS`
to let them edit copy also hands them `/admin/analytics` — user counts, revenue-adjacent
event data, and per-user activity rows. Decide now: accept it, or add a second env var
(`CONTENT_EDITOR_USER_IDS`) with `isContentEditor()` alongside `isAdminUser()`. Retrofitting
role separation after the fact is annoying, and it is nearly free to build in on day one.
**Recommendation: separate allowlist from the start**, with admins implicitly included.

### 6.2 Every save is a production deploy
A one-word typo fix costs a full Vercel build (~1–3 minutes plus build minutes), and the
change is invisible until it lands. Left unbatched, an editor doing a copy pass across the
landing page fires fifteen builds in twenty minutes; Vercel cancels superseded ones, but the
minutes and the confusion are real. **This is the single design choice most expensive to
retrofit**, because batching changes the API shape (an array of changes, one commit), the
concurrency model, and the entire UI (dirty tray + review modal instead of per-field save).
Build it batched from the start. §3.3 and §4.3 already assume this.

### 6.3 The editor's view goes stale during a build
Covered in §3.1 — the admin page must read from the GitHub API, never from its own bundled
`@/content` import. Getting this wrong produces a confusing, self-reinforcing failure mode:
the editor's change appears to vanish, they re-save, and now there are two builds and a
conflict.

### 6.4 The local working tree silently diverges from remote `main`
This repo has had uncommitted local changes sit alongside committed ones across sessions. Content saves commit **directly to remote `main`** without
ever touching the local checkout. So after any content edit, the local `main` is behind, and
a developer who later edits a content file locally and pushes will hit a conflict — or worse,
force past it and silently revert the editor's work. Mitigations: confine content commits to
`content/**` (nothing else is ever touched), keep the `content:` message prefix so they are
easy to spot, and document the rule: **`git pull` before touching
anything under `content/`**.

### 6.5 A valid-but-wrong edit still deploys
Malformed JSON can't reach production — the build fails and Vercel keeps the last good
deployment, which is a genuine safety property of this design worth stating out loud. But a
*structurally valid* bad edit (an empty string, a 400-character headline that destroys the
hero layout, a typo in the primary CTA) deploys perfectly. Mitigations: `maxLength` and
non-empty enforced server-side from the manifest, character counters in the UI, and a
revert-from-history feature as the first follow-up.

### 6.6 Token expiry and rotation
Fine-grained PATs expire (up to one year, or a custom date). When it expires, saving breaks
with a 403 and the failure surfaces only when the editor next tries to publish. Options:
set a calendar reminder and accept it, or use a GitHub App installation token (no expiry,
more setup, more code). **Recommendation: fine-grained PAT for v1**, with the expiry date
recorded in `docs/PROJECT_STATE.md` and a clear "publishing isn't configured" error that
names the likely cause in the server log.

### 6.7 This looks like i18n but is not
One string per key, no locale dimension. If localization is ever wanted, the schema needs a
new axis and the `public/` vs `app/` directory split starts fighting a `en/` vs `xx/` split.
Adding a speculative locale level now would make every key one segment longer and every
component access one hop deeper for a requirement that does not exist. **Recommendation:
don't build it — but record the decision here** so a future session knows it was considered
and deliberately declined, not overlooked.

### 6.8 Unwind cost if the design is wrong
Roughly two hundred call sites will end up reading from `@/content`. If the approach has to
be abandoned, reversing it means editing every one back. Two things keep that cheap:
(a) the uniform access shape — `content.<file>.<section>.<field>` and nothing else, so a
codemod can inline every value mechanically; and (b) migrating in waves, so an abandon
decision after Wave 1 costs an hour, not a week. Avoid mixing access patterns (a `t()`
helper *and* property access) — that is what makes a mechanical reversal impossible.

### 6.9 Markup inside content
Some existing copy is not a flat string: the landing hero splits its headline across a
`<span className="text-primary">` accent, and several sentences contain inline `<Link>`s and
HTML entities (`&#8212;`, `&apos;`). Rendering content JSON through `dangerouslySetInnerHTML`
to preserve that would turn every content key into an XSS vector reachable by anyone with
admin access. **Do not.** Instead: split such strings into separate keys the component
composes (`hero.headline` + `hero.headlineAccent` is already how §2.2 lists it), and keep
inline links in code. Accept that a few sentences will be split across two or three keys.
This constrains the schema in a way worth understanding before writing it, not after.

### 6.10 Search quality decides whether this gets used
The system fails quietly if a non-developer can't find the string they want to change. That
makes value-search (§3.3) and the `where` field in the manifest load-bearing product
features, not polish. Budget real effort for the `where` descriptions during each migration
wave — writing them is part of migrating a key, not a cleanup task afterward.

---

## 7. Open questions for you before implementation

1. **Role separation** (§6.1) — separate `CONTENT_EDITOR_USER_IDS`, or reuse `ADMIN_USER_IDS`
   and accept that the editor also sees analytics?
2. **Commit target** — direct to `main` (as briefed, edits go live after a rebuild), or
   branch + PR for a review step? Direct-to-main is assumed throughout this document.
3. **Waves 4–5 scope** — is editable copy on the authenticated surface actually wanted, or is
   the real need marketing/public pages only? If the latter, the plan stops after Wave 3 and
   `content/app/` never gets created.
4. **Legal pages** (§5.1) — confirm they stay out of v1.
5. **Git Data API vs single-file Contents API** (§4.4) — this document recommends Git Data;
   confirm the extra ~4 API calls are acceptable in exchange for atomic multi-file batches.
