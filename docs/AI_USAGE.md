# AI_USAGE.md — Careermaxxing

Every AI/model call in the codebase. All calls are **non-streaming** (single `complete()` request/response in `lib/ai.ts`; no `stream: true` anywhere) and go to one model: Google Gemini `gemini-3.6-flash` (`GEMINI_MODEL` in `lib/pricing.ts`, env-overridable via `GEMINI_MODEL`). `GEMINI_API_KEY` must be set; `GEMINI_TRANSPORT` picks Vertex AI Express (default, `VERTEX_EXPRESS_API_KEY`) or AI Studio. `activeModel()` in `lib/ai.ts` reports the live model. Input is clipped to `MAX_INPUT_CHARS = 12,000` chars per document; the default output cap is 8,192 tokens unless a call sets its own. Token estimates below are approximate (chars/4 heuristic); real per-call token counts are recorded by `lib/aiUsage.ts` into the `ai_usage` table.

Every prompt lives in `lib/ai.ts` as a `const <NAME>_SYSTEM` string beside its `run*()` function — that file is the only place prompts are defined.

---

### Job meta extraction
- **File paths**: called from `app/api/job/route.ts`; defined in `lib/ai.ts` (`runJobMeta`, `JOB_META_SYSTEM`)
- **Provider/model**: Gemini (`gemini-3.6-flash`)
- **Input**: job posting text (clipped to 12k chars)
- **Output**: `{ role, company }` JSON
- **Streaming**: no
- **Approx tokens**: ~1,500–3,000 in / ~30 out
- **Cached?**: result written once onto `job_descriptions.title/company`; not regenerated unless a new job is saved
- **User-repeatable?**: yes, once per job description saved (only if title/company not already supplied)
- **Cost-risk**: low (tiny output, runs only on save)
- **Optimization**: none needed; already minimal

### Resume × job match ("Job Scan") — now includes a tailored cover letter
- **File paths**: `app/api/scan/route.ts`; `lib/ai.ts` (`runMatch`, `MATCH_SYSTEM`, `validateCoverLetter`)
- **Input**: resume text + job text (each clipped to 12k chars)
- **Output**: match score, summary, gaps, missing keywords, ATS/spelling issues, per-bullet rewrites, AND (added 2026-07-16, length requirements tightened same day) an optional `cover_letter` block (greeting/body/closing/full_text) — all in the SAME response, one model call. Stored inside `match_runs.analysis` alongside gaps/keywords/ats.
- **Streaming**: no
- **Approx tokens**: ~4,000–6,000 in / ~1,500–3,000 out for the pre-existing fields, **+ ~700 fixed prompt-overhead in** (instructions + schema, now longer — a detailed bullet list of writing rules) **+ ~180–270 out** for the cover letter itself (target 120-160 words, hard max 180 — tightened down from an earlier 250-400 word target). `validateCoverLetter` shallow-validates the block (word-count range 60-260, no bracketed placeholders, no banned generic-AI phrases) and nulls it out (never throws) if malformed — the rest of the match result is unaffected either way.
- **Cached?**: stored in `match_runs`, but every Scan is a new run (no reuse of a prior scan for the same resume+job pair)
- **User-repeatable?**: yes, unlimited, 1 credit each (or free/no-op in demo mode) — **unchanged**; the cover letter added zero extra model calls and zero extra credit cost
- **Cost-risk**: medium (largest routine input; run per job application)
- **Optimization**: none implemented; could truncate `bullets` output to only the bullets most relevant to gaps rather than "every substantive bullet" as the prompt currently requires

### Interview Prep ("teach")
- **File paths**: `app/api/teach/route.ts`; `lib/ai.ts` (`runTeach`, `TEACH_SYSTEM`)
- **Input**: resume text + job text + match summary
- **Output**: up to 4 projects × 5-8 role-adaptive sections (JSON)
- **Streaming**: no
- **Approx tokens**: ~5,000–7,000 in / ~3,000–6,000 out (largest single call in the app — output cap is the full 8192)
- **Cached?**: stored in `teach_runs`; not regenerated once created for a match run
- **User-repeatable?**: yes, 2 credits each
- **Cost-risk**: high (largest output size, runs at `maxDuration: 180`)
- **Optimization**: PROPOSAL doc (`docs/PROPOSAL-2026-07-09.md` §12) already specifies an unimplemented "outline-first, expand-on-demand" redesign plus a global cross-user concept cache — not yet built. Worth prioritizing given this is the single highest-token-cost feature.

### Interview Prep diagrams (lazy, per project)
- **File paths**: `app/api/teach/diagrams/route.ts`; `lib/ai.ts` (`runDiagrams`, `DIAGRAMS_SYSTEM`)
- **Input**: one project's prep sections (or legacy hld/lld fields)
- **Output**: 3 Mermaid diagrams as line arrays (JSON)
- **Streaming**: no
- **Approx tokens**: ~1,000–2,000 in / ~500–1,000 out
- **Cached?**: yes — written back onto the `teach_runs.content[index].diagrams`; a second request for the same project returns the cached copy (`cached: true`) with zero model calls
- **User-repeatable?**: yes, but effectively free after first view of each project (no separate credit charge — the Interview Prep credit already covers it, per code comment)
- **Cost-risk**: low (small, cached, on-demand only)
- **Optimization**: already well-optimized (lazy + cached)

### Standalone resume audit ("profile analysis") — now includes LinkedIn + Job Portals content
- **File paths**: `app/api/audit/route.ts`; `lib/ai.ts` (`runAudit`, `AUDIT_SYSTEM`, `validateAuditProfileOptimizations`)
- **Input**: resume text only
- **Output**: header, profile, 10 fixed scores, problems, improvements, suggestions, job_matching (incl. dynamic companies-to-target), 3-perspective verdict, AND (added 2026-07-16) an optional `profile_optimizations.{linkedin, portals}` block — the SAME shape `runLinkedInOptimize`/`runPortalsOptimize` used to produce, now generated in this one call instead of two separate ones (JSON — large schema, `profile_optimizations` is deliberately the LAST key so a truncated response loses this optional trailing block first, never the core audit fields)
- **Streaming**: no
- **Approx tokens**: ~2,500–3,500 in / ~2,500–4,000 out for the pre-existing audit fields, **+ ~1,200–1,800 out** for `profile_optimizations` (roughly what the two standalone LinkedIn/Portals calls used to cost combined, now folded into this one call instead of two). `validateAuditProfileOptimizations` requires BOTH linkedin and portals to be well-formed before upserting either (all-or-nothing), so a partially truncated block never overwrites previously-good stored content — and never fails the audit itself.
- **Cached?**: stored in `audit_runs`; the latest row IS "the profile" until the user re-analyzes (persistent, not per-view). `profile_optimizations`, when present and valid, is additionally upserted into `profile_optimizations` (one row per user, overwriting the prior generation) by `app/api/audit/route.ts` in the same request — best-effort, does not fail the audit response if the upsert itself errors.
- **User-repeatable?**: free the first time per user, then `CREDIT_COSTS.profile_analyze` (1 credit) — **unchanged**; profile_optimizations content is now a byproduct of this same call at zero extra cost, replacing the two separate always-on-demand calls described below
- **Cost-risk**: medium-high (large schema, but capped to one free + paid re-runs) — net LOWER total cost-risk than before this change, since the two extra always-callable LinkedIn/Portals endpoints are no longer wired to any AI call from the live UI
- **Optimization**: none implemented; the free-first-time gating already limits repeat cost meaningfully

### Resume rewrite ("Create resume")
- **File paths**: `app/api/rewrite/route.ts`; `lib/ai.ts` (`runRewrite`, `REWRITE_SYSTEM`)
- **Input**: original resume + target job (real or synthesized from audit) + diagnostic findings + user-confirmed changes
- **Output**: full structured resume (JSON)
- **Streaming**: no
- **Approx tokens**: ~4,000–6,000 in / ~2,000–3,500 out
- **Cached?**: yes — reuse guard returns the stored `resume_rewrites` row for the same source run for free; only `force: true` regenerates
- **User-repeatable?**: 1 credit per fresh/forced generation; free to reopen
- **Cost-risk**: medium (well-mitigated by the reuse guard)
- **Optimization**: already well-optimized (reuse guard is the key lever)

### 30-day Roadmap (paid) — role-aware v2
- **File paths**: `app/api/roadmap/route.ts`; `lib/ai.ts` (`runRoadmap`, `ROADMAP_SYSTEM`); `lib/roadmap/validate.ts` (schema/provenance/relevance checks before persistence); `lib/roadmap/curriculum.ts` (optional reference content only, not the curriculum source of truth)
- **Driven by aspiring role, not current role**: the roadmap is generated for the role the candidate is targeting next, never inferred from their current job title. `target_role` is a required POST field — the route 400s with "Tell us which role you are aspiring to." if it's missing (see `app/api/roadmap/route.ts`). This replaced a prior default that silently fell back to the candidate's existing profession.
- **Pipeline (schema v2)**: CURRENT CANDIDATE STATE (from the stored audit digest) → ASPIRING ROLE COMPETENCY PROFILE (`CompetencyProfile` — model-generated core competencies for the target role, no hardcoded occupation taxonomy) → CANDIDATE GAP ANALYSIS (`CandidateGap[]`, each traceable to a competency id) → PRIORITIZED 30-DAY PLAN (`RoadmapWeekV2[]` of `RoadmapTopic`, each topic traceable to a competency_id and/or gap_id). See `lib/roadmap/validate.ts` header comment for the full architecture diagram.
- **Input**: compact candidate digest + target role + target company (company tier lookup only — see `lib/roadmap/curriculum.ts` `companyTier`)
- **Output**: `RoadmapPlanV2` — competency profile, gaps, and exactly 4 weeks of topics with reasons and provenance sources
- **Validation gate**: `lib/roadmap/validate.ts` (`validateRoadmapPlan`) runs on every freshly-generated plan before it is persisted. It checks structural traceability only — every gap must reference a declared competency id, every topic must resolve to a competency_id or gap_id (min 80% of topics), weeks must number exactly 4, and any topic citing prep-catalog `module_ids` without provenance is rejected outright. It deliberately does NOT do keyword/role-family matching — that would turn into a brittle SWE/DSA blacklist (or an allowlist for any other profession). `targetRole` is accepted by the function signature for future use but is not used for strict string-equality gating, since models legitimately paraphrase role titles.
- **`lib/roadmap/curriculum.ts` is optional reference content only** — a static catalog of prep modules (Blind 75, LLD, HLD, behavioral) the model may cite via `module_ids` when a competency or gap genuinely calls for that kind of technical content. It is never a default and never the source of truth for what the roadmap teaches; for non-engineering aspiring roles it may go unused entirely.
- **Legacy roadmap handling**: a roadmap stored before v2 landed (or missing `roadmap_schema_version === 2` in its persisted `content.plan`) is "legacy" (`isLegacy()` in the route). Legacy roadmaps get exactly one free regeneration into v2 that bypasses the normal 30-day lock; once regenerated they are v2 and the standard lock applies again — this cannot be replayed for unlimited free regenerations.
- **Streaming**: no
- **Cached?**: stored in `roadmaps` (one row/user, upsert); regeneration blocked for 30 days from `generated_at` (except the one-time legacy regeneration above)
- **User-repeatable?**: yes, no credit cost, capped to once per 30 days minimum (or once immediately if legacy), no upper cap
- **Cost-risk**: low — still a single compact-digest AI call; the validation gate adds no extra model calls, only a local structural check
- **Optimization**: token-economical by design; the v2 provenance/traceability requirement is a correctness gate, not a token-cost concern

### 30-day Roadmap (paid) — CURRENT: schema v4 "daily practice" + 5-day project blocks (the v2 section above is retired)
- **File paths**: `app/api/roadmap/route.ts` (generation), `app/api/roadmap/project-block/route.ts` (progressive project blocks), `app/api/roadmap/evidence/route.ts`, `app/api/roadmap/project-progress/route.ts`; `lib/ai.ts` (`runDualRoadmapV4`, `runRoadmapStrategy`, `runInterviewSprintV4`, `runProjectSprintBlueprintV4`, `runProjectSprintBlockV4`); pure support in `lib/roadmap/` (`validate.ts`, `practiceConfig.ts`, `projectBlocks.ts`, `normalizeInterviewSprintV4.ts`, `normalizeProjectBlocks.ts`, `dayGroups.ts`)
- **Initial generation = 3 model calls, no fallback chain**: one strategy call (`runRoadmapStrategy`) + one Interview Sprint expansion (`runInterviewSprintV4`) + one project blueprint call (`runProjectSprintBlueprintV4` — blueprint + lightweight 30-day outline + detailed Days 1-5 only).
- **Interview learning order**: each role's `practiceConfig.phases` fixes the sequence (fundamentals → applied → advanced → behavioural → mixed mocks in `finalSimulation`; Backend: DSA 1-8, CS 9-13, LLD 14-18, HLD 19-24, Behavioural 25-27, mocks 28-30). The order is injected into the Gemini prompt (REQUIRED LEARNING ORDER) and enforced deterministically at generation time by `validateInterviewPhaseOrder` (broad median-day-per-phase check — lenient about individual stray days, rejects a shuffled plan). The strategy call calibrates difficulty/emphasis only, never the order.
- **Progressive project blocks**: `POST /api/roadmap/project-block { block }` generates Days 6-10/11-15/…/26-30 (one Gemini call each) ONLY when the user clicks "Generate Days X–Y" after fully completing the previous block. `canGenerateBlock` (pure, `lib/roadmap/projectBlocks.ts`) rejects duplicates/out-of-order requests before any model call; the DB write is conditional (block key still null + `generated_at` unchanged) so races no-op. Blueprint/outline are passed back verbatim — the project never changes mid-plan; completed-day context is summarized from stored progress with zero extra AI calls.
- **Schema-mismatch protection**: Gemini responses use constrained response schemas (`track_id` enum; optional fields nullable+not-required); known track-id aliases and wrapper keys are repaired locally; unknown optional `resource_id`s are dropped locally; optional teaching fields (`understand`/`common_mistakes`) can never fail a block. Deterministically repairable issues never trigger a regeneration.
- **Cost/credits**: paid-only, zero credits for generation, evidence, progress, and block generation; 30-day regeneration lock unchanged (legacy-for-v4 rows get one free bypass).
- **Backward compatibility**: same `roadmap_schema_version: 4`; `project_sprint` is a union — old full-30-day v4 rows render via the original gate, blocks-format rows via `ProjectSprintBlocksView`; v3 and pre-v3 rendering unchanged. No DB migration was needed (blocks live inside `roadmaps.content`).

### LinkedIn optimization (paid) — DEPRECATED standalone call, no longer used by the live UI
- **File paths**: `app/api/profile-optimize/route.ts` (POST — still present, backward-compat only); `lib/ai.ts` (`runLinkedInOptimize`, `LINKEDIN_OPTIMIZE_SYSTEM`)
- **Status (2026-07-16)**: LinkedIn content is now generated as part of the standalone resume audit call (`AUDIT_SYSTEM` → `profile_optimizations.linkedin`, see above), not by this separate call. `ProfileExtras.tsx`'s LinkedIn tab no longer has a Generate/Regenerate button and never triggers this route — it only does a read-only `GET /api/profile-optimize`. The POST handler and `runLinkedInOptimize`/`LINKEDIN_OPTIMIZE_SYSTEM` remain in the codebase for backward compatibility but are unreachable from the app; do not add new call sites for this function — extend `AUDIT_SYSTEM`'s `profile_optimizations.linkedin` schema instead.
- **Approx tokens (historical, when this WAS called)**: ~600 in / ~900–1,200 out per call

### Job Portals optimization (Naukri + Indeed, paid) — DEPRECATED standalone call, no longer used by the live UI
- **File paths**: `app/api/profile-optimize/route.ts` (POST — still present, backward-compat only); `lib/ai.ts` (`runPortalsOptimize`, `PORTALS_OPTIMIZE_SYSTEM`)
- **Status (2026-07-16)**: same change as LinkedIn above — Naukri/Indeed content now comes from `profile_optimizations.portals` in the same audit call. The Job Portals tab has no Generate/Regenerate button either.
- **Approx tokens (historical, when this WAS called)**: ~600 in / ~1,200–1,500 out per call

### Portfolio content generation
- **File paths**: `app/api/portfolio/route.ts`; `lib/ai.ts` (`runPortfolioContent`, `PORTFOLIO_SYSTEM`)
- **Input**: resume text only
- **Output**: name, headline, about, skills, experience summaries, project descriptions, contact (JSON, ~1k tokens total per in-code comment)
- **Streaming**: no
- **Approx tokens**: ~2,000–3,000 in / ~800–1,200 out
- **Cached?**: stored in `portfolios.content`; reused until explicit regenerate
- **User-repeatable?**: first generation free; regenerate costs `CREDIT_COSTS.portfolio_regen` (1)
- **Cost-risk**: low (metered regen, cheap output)
- **Optimization**: already reasonable

---

## Estimated API calls per major operation

| Operation | AI calls | Notes |
|---|---|---|
| Resume upload/parse/analyze | 1 (audit) | Upload itself is not an AI call (parsing is local: `unpdf`/`mammoth`). This one audit call also now produces `profile_optimizations` (LinkedIn + Job Portals) — no extra call. |
| Resume scoring (audit re-run) | 1 (audit) | Also refreshes `profile_optimizations` |
| Job description analysis (save) | 0–1 (job meta) | Only if title/company not already known |
| Resume tailoring for one job (full flow) | 2–3 | 1 match (scan, now also produces the cover letter) + 1 rewrite (create resume) + optionally 1 job-meta if new JD |
| Cover letter generation | 0 | Folded into the Job Scan (`runMatch`) call — no separate request; see "Resume × job match" above |
| PDF/DOCX resume export | 0 | Pure render of the already-saved `resume_rewrites` row — no LLM, no credits, either format |
| Interview Prep for one job | 1–4 | 1 teach call + up to 3 lazy diagram calls (one per viewed project, cached after first view) |
| LinkedIn/profile optimization | 0 | Folded into the audit (`runAudit`) call — the standalone `runLinkedInOptimize`/`runPortalsOptimize` calls this row used to describe are no longer reachable from the UI; see the deprecated sections above |
| Roadmap generation | 1 | Capped to once/30 days |
| Portfolio content | 0–1 | 0 if reusing existing content, 1 on first create or explicit regenerate |
| Dashboard/tracking AI summary | 0 | `lib/dashboard.ts` derives everything from the stored audit — no additional AI call |

## Current cost-visibility gaps

- **Cost estimates in this document are heuristic (chars/4).** Real per-call token counts and an illustrative cost are recorded in `ai_usage` (`lib/aiUsage.ts`), but the estimates above have not been reconciled against them.
- **No per-user or per-feature cost dashboard/table.** `credit_purchases` tracks intended revenue (currently all stubbed), not actual model spend.
- ~~LinkedIn/Portals optimization is unmetered and auto-triggers as a SEPARATE call on every paid-tier profile audit~~ — **resolved 2026-07-16**: `profile_optimizations` is now generated inside the audit call itself (one model call, not three), so there is no longer a second/third uncapped AI request per audit. The remaining exposure is unchanged from the audit's own gating: free-first-time-per-user, then `CREDIT_COSTS.profile_analyze` per re-run — re-running the audit is the only way to refresh LinkedIn/Portals content now, and that's already metered.
- **No alerting on provider quota exhaustion** beyond the user-facing 429 message; there is no operational dashboard/log alert for "we are about to run out of quota" before it happens.
- **No cost attribution by tier** — nothing currently answers "what does a Pro user cost us per month in model spend," which will matter for validating the unit-economics comments in `lib/pricing.ts` (e.g. "Job Scan ≈ ₹6–12") against reality.
