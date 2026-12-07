/**
 * Interview Prep single-shot generation + idempotency (added 2026-07-17) —
 * lib/ai.ts (validateTeachSection/validateTeachProject via runTeach's
 * exported surface), app/api/teach/route.ts, components/TeachResultView.tsx.
 *
 * Responsibility of THIS file: prove (a) the complete guide — every project,
 * every section, every diagram — is produced in ONE model call, never a
 * follow-up "expand"/"explain" request, (b) project/section counts are
 * capped and malformed entries are dropped rather than failing the whole
 * run, and (c) the route is genuinely DB-backed idempotent (pending-row
 * lock, unique-violation handling, stale-lock reclaim, refund-and-release on
 * failure) rather than relying only on a disabled frontend button.
 * Structural guards over the source, matching the pattern already used by
 * tests/cover-letter.test.ts / tests/teach-export.test.ts — this repo has no
 * DOM/React test harness by design. Run with: npm test
 *
 * The display layer (accordion, closed by default, zero AI calls on open) is
 * covered separately in tests/teach-accordion.test.ts (2026-07-17) — this
 * file used to assert the OPPOSITE (no accordion, everything always open);
 * that assertion was superseded by the shortlist-readiness-era patch that
 * reintroduced a closed-by-default accordion over the same fully
 * pre-generated content.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  INTERVIEW_PREP_ROLE_PROFILES,
  resolveInterviewPrepRole,
} from '../lib/interviewPrepRoles.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('TEACH_SYSTEM prompt — one-shot generation, diagrams inline, no follow-up call', () => {
  const src = readSrc('../lib/ai.ts');

  test('states this is the complete, one-shot generation with no follow-up call', () => {
    assert.match(src, /COMPLETE, ONE-SHOT Interview Prep generation/);
    assert.match(src, /there is no follow-up call/);
  });

  test('instructs the model to include a likely-interview-questions section', () => {
    assert.match(src, /likely interview questions/i);
  });

  test('instructs diagrams to be generated in the SAME response, never a separate call', () => {
    assert.match(src, /DIAGRAMS/);
    assert.match(src, /generated in this SAME response/);
  });

  test('the diagram schema in the prompt matches lib/ai.ts\'s StructuredDiagram shape', () => {
    assert.match(src, /"direction": "horizontal" \| "vertical"/);
    assert.match(src, /"nodes":/);
    assert.match(src, /"edges":/);
    assert.match(src, /"client" \| "service" \| "database" \| "cache" \| "queue" \| "external" \| "component"/);
  });

  test('caps diagram size in the instructions (schema-reduction fix tightened this from ~10-12 nodes/~15 edges to ~8-10 nodes/~12 edges)', () => {
    assert.match(src, /8-10 nodes/);
    assert.match(src, /12 edges/);
  });

  test('states the schema/output-token reduction: one block per proposed POC, at most 6 sections each, ~5,000-7,000 output tokens', () => {
    assert.match(src, /EXACTLY ONE top-level preparation block for EVERY listed proposed POC/);
    assert.match(src, /at most 6 "sections"/);
    assert.match(src, /5,000-7,000 tokens/);
  });

  test('instructs against duplicated overview/detail content across sections', () => {
    assert.match(src, /Never restate the same fact in two different sections/);
  });

  test('requires a single top-level JSON array, never wrapped in an object, never a trailing comma', () => {
    assert.match(src, /never wrapped in an object like \{"projects": \[\.\.\.\]\}/);
    assert.match(src, /never with a trailing comma/);
  });

  test('generates only from proposed POCs and never from normal real-experience rewrites', () => {
    assert.match(src, /EXACTLY ONE top-level preparation block for EVERY listed proposed POC/);
    assert.match(src, /Normal real-experience rewrites must never receive Interview Preparation blocks/);
    assert.match(src, /regardless of whether the user accepted, edited, rejected, or never reviewed it for resume inclusion/);
    assert.match(src, /A resume-review rejection must never remove or suppress a proposed POC from Interview Preparation/);
    assert.match(src, /title MUST start with "Independent POC"/);
    assert.match(src, /"source_bullet_kind": "proposed_poc"/);
    assert.doesNotMatch(src, /"source_bullet_kind": "real_experience" \| "proposed_poc"/);
  });

  test('explicitly forbids forcing software sections onto non-technical roles', () => {
    assert.match(src, /Never force HLD, LLD, APIs, database design, pseudocode, or software architecture onto a non-technical role/);
  });
});

describe('central role-aware Interview Preparation mapping', () => {
  const cases = [
    ['software_engineering', 'Senior Software Engineer', 'software_engineering'],
    ['testing_sdet', 'SDET', 'testing_sdet'],
    ['data', 'Data Analyst', 'data_analyst'],
    ['data', 'Business Analyst', 'business_analyst'],
    ['data', 'Data Engineer', 'data_engineering'],
    ['product', 'Product Manager', 'product_management'],
    ['software_engineering', 'Forward Deployed Engineer', 'forward_deployed_engineer'],
    ['design', 'UI/UX Designer', 'ui_ux_design'],
    ['video_editing', 'Video Editor', 'video_editing'],
    ['content_writing', 'Content Writer', 'content_writing'],
    ['marketing', 'Digital Marketing Manager', 'digital_marketing'],
    ['sales', 'B2B Account Executive', 'b2b_sales'],
    ['finance', 'Financial Analyst', 'financial_analysis'],
    ['other', 'Executive Assistant', 'generic_white_collar'],
  ] as const;

  for (const [family, title, expected] of cases) {
    test(`${title} resolves to ${expected}`, () => {
      assert.equal(resolveInterviewPrepRole(family, title).id, expected);
    });
  }

  test('non-technical profiles contain no forced HLD, LLD, API, or database section', () => {
    const nonTechnical = [
      'data_analyst',
      'business_analyst',
      'product_management',
      'ui_ux_design',
      'video_editing',
      'content_writing',
      'digital_marketing',
      'b2b_sales',
      'financial_analysis',
      'generic_white_collar',
    ] as const;
    for (const id of nonTechnical) {
      const text = INTERVIEW_PREP_ROLE_PROFILES[id].sections.join(' ');
      assert.doesNotMatch(text, /\bHLD\b|\bLLD\b|\bAPIs?\b|database design/i, id);
    }
  });
});

describe('runTeach — single model call, capped/validated output', () => {
  const src = readSrc('../lib/ai.ts');

  test('runTeach makes exactly one `complete(` call', () => {
    const start = src.indexOf('export async function runTeach');
    const end = src.indexOf('// =======================', start + 1);
    const body = src.slice(start, end);
    const matches = body.match(/\bawait complete\(/g) ?? [];
    assert.equal(matches.length, 1, 'runTeach must call the model exactly once for the complete guide');
  });

  test('validateTeachProject caps sections per project at 6 (MAX_TEACH_SECTIONS_PER_PROJECT, reduced from the old 10 by the schema-reduction fix)', () => {
    assert.match(src, /const MAX_TEACH_SECTIONS_PER_PROJECT = 6;/);
    assert.match(src, /sections\.length >= MAX_TEACH_SECTIONS_PER_PROJECT/);
  });

  test('covers every proposed POC and has no fallback that selects ordinary resume projects', () => {
    assert.match(src, /arrayCandidate\.length !== proposedPocs\.length/);
    assert.match(src, /for \(const poc of proposedPocs\)/);
    assert.match(src, /if \(proposedPocs\.length === 0\) return \[\]/);
    assert.doesNotMatch(src, /const MAX_TEACH_PROJECTS/);
    assert.doesNotMatch(src, /legacy project\/work-item selection path/);
  });

  test('an individually malformed section is dropped while proposed-POC metadata remains strict', () => {
    assert.match(src, /const validated = validateTeachSection\(sectionsRaw\[i\]/);
    assert.match(src, /const validated = candidate \? validateTeachProject\(candidate\.raw, candidate\.index, poc\)/);
  });

  test('TEACH_MAX_OUTPUT_TOKENS was reduced from the old 16,384 ceiling to 8192 (targets ~5,000-7,000 output tokens)', () => {
    assert.match(src, /const TEACH_MAX_OUTPUT_TOKENS = 8192;/);
  });
});

describe('runTeach — a COMPLETE (non-truncated) response that fails validation is a deterministic schema_mismatch, never a 3x-retried temporary failure', () => {
  const src = readSrc('../lib/ai.ts');

  test('a JSON parse failure gets exactly one deterministic repair attempt (attemptTeachJsonRepair) before failing', () => {
    const start = src.indexOf('export async function runTeach(');
    const end = src.indexOf('  onProviderMeta?.(', start);
    const body = src.slice(start, end);
    assert.match(body, /catch \{\s*\n\s*arrayCandidate = attemptTeachJsonRepair\(raw\);/);
  });

  test('every runTeach-level validation failure throws schema_mismatch, never the old retryable malformed_response/invalidModelOutput path', () => {
    const start = src.indexOf('export async function runTeach(');
    const end = src.indexOf('  onProviderMeta?.(', start);
    const body = src.slice(start, end);
    const schemaMismatchThrows = [...body.matchAll(/category: 'schema_mismatch'/g)];
    assert.equal(
      schemaMismatchThrows.length,
      5,
      'expected parse/shape validation plus exact proposed-POC coverage/metadata failures to use schema_mismatch',
    );
    assert.doesNotMatch(body, /invalidModelOutput\(/);
  });

  test('Interview Prep response shape is unwrapped from a single-key wrapper object if the model ignores the "never wrapped" instruction', () => {
    assert.match(src, /function unwrapTeachProjectsArray/);
    assert.match(src, /arrays\.length === 1/);
  });
});

describe('dev-only Interview Prep validation logging — structural facts only, never resume/prompt/generated content', () => {
  const src = readSrc('../lib/ai.ts');

  test('logTeachValidationIssue is gated on IS_DEV and logs only path/expected/received/json_parsed', () => {
    const start = src.indexOf('function logTeachValidationIssue(');
    const end = src.indexOf('\n}', start);
    const body = src.slice(start, end);
    assert.match(body, /if \(!IS_DEV\) return;/);
    assert.match(body, /path: info\.path/);
    assert.match(body, /expected: info\.expected/);
    assert.match(body, /received: info\.received/);
    assert.match(body, /json_parsed: info\.jsonParsed/);
  });

  test('validateTeachProject/validateTeachSection/validateStructuredDiagram all call the logger on a validation drop, never logging raw content', () => {
    for (const fnName of ['validateTeachProject', 'validateTeachSection', 'validateStructuredDiagram']) {
      const start = src.indexOf(`function ${fnName}(`);
      assert.ok(start > -1, `expected to find function ${fnName}`);
      const end = src.indexOf('\n}\n', start);
      const body = src.slice(start, end);
      assert.match(body, /logTeachValidationIssue\(/, `expected ${fnName} to call logTeachValidationIssue on a drop`);
    }
  });
});

describe('app/api/teach/route.ts — DB-backed idempotency, not just a disabled button', () => {
  const src = readSrc('../app/api/teach/route.ts');

  test('a completed row for this match_run_id is returned as-is — no regeneration', () => {
    assert.match(src, /existing\.status === 'completed'/);
    assert.match(src, /return NextResponse\.json\(\{ id: existing\.id, projects: existing\.content \}\)/);
  });

  test('acquires a lock by inserting a "pending" row BEFORE spending credits or calling the model', () => {
    const pendingInsertIndex = src.indexOf("status: 'pending'");
    const spendIndex = src.indexOf('spend_credits');
    const runTeachIndex = src.indexOf('await runTeach(');
    assert.ok(pendingInsertIndex > -1 && spendIndex > -1 && runTeachIndex > -1);
    assert.ok(pendingInsertIndex < spendIndex, 'the pending-row lock must be acquired before spending credits');
    assert.ok(spendIndex < runTeachIndex, 'credits must be spent before the model is called');
  });

  test('handles a unique-violation (23505) on the lock insert — the losing request never spends or generates', () => {
    assert.match(src, /insertError\.code === '23505'/);
  });

  test('a losing/duplicate request polls briefly for the winner, then returns a safe 409 if still pending', () => {
    assert.match(src, /pollForCompletion/);
    assert.match(src, /status: 409/);
    assert.match(src, /generation_in_progress/);
  });

  test('a stale pending row (crashed/timed-out prior attempt) is reclaimed rather than locking the user out forever', () => {
    assert.match(src, /STALE_PENDING_MS/);
    assert.match(src, /ageMs > STALE_PENDING_MS/);
  });

  test('a failed generation refunds credits AND releases the lock (deletes the pending row)', () => {
    const catchBlockStart = src.indexOf('} catch (err) {');
    const catchBlock = src.slice(catchBlockStart);
    assert.match(catchBlock, /refund_credits/);
    assert.match(catchBlock, /\.delete\(\)\.eq\('id', pendingId\)/);
  });

  test('a spend_credits failure also releases the lock (never leaves a pending row with nothing charged)', () => {
    const spendBlockStart = src.indexOf("const { data: spent, error: spendError }");
    const spendBlockEnd = src.indexOf('interview_prep_started');
    const block = src.slice(spendBlockStart, spendBlockEnd);
    assert.match(block, /\.delete\(\)\.eq\('id', pendingId\)/);
  });

  test('demo mode never persists a pending lock — it inserts a completed row directly', () => {
    const demoBlockStart = src.indexOf('if (demo) {');
    const demoBlockEnd = src.indexOf('// Acquire the lock');
    const block = src.slice(demoBlockStart, demoBlockEnd);
    assert.match(block, /status: 'completed'/);
  });

  test('rejects an abusive payload size before doing any work', () => {
    assert.match(src, /checkPayloadSize/);
  });

  test('duplicate-request rejection is monitored via a structured event', () => {
    assert.match(src, /interview_prep_duplicate_rejected/);
  });

  test('reads proposed POCs directly from the Job Match and considers reviews from both resume variants', () => {
    assert.match(src, /validateProjectTransformations\(analysis\?\.project_transformations\)/);
    assert.match(src, /buildPlannedBullets\(\s*\[\],\s*\[\],/);
    assert.match(src, /\.from\('resume_rewrites'\)[\s\S]*\.eq\('match_run_id', run\.id\)[\s\S]*\.eq\('status', 'completed'\)/);
    assert.doesNotMatch(src, /\.eq\('variant', 'target_state'\)/);
    assert.match(src, /const reviewedSnapshots = \(rewriteReviews \?\? \[\]\)\.flatMap/);
    assert.match(src, /const proposedPocs = selectInterviewPrepPocs\(plannedPocs, reviewedSnapshots\)/);
    assert.match(src, /roleProfile,[\s\S]*proposedPocs/);
  });

  test('no resume generation remains valid because review snapshots are optional', () => {
    assert.match(src, /if \(!candidate \|\| !Array\.isArray\(candidate\.reviewed_bullets\)\) return null/);
    assert.match(src, /\(rewriteReviews \?\? \[\]\)\.flatMap/);
  });

  test('a Job Match with no proposed POCs stops before spending credits or calling the model', () => {
    const noPocsIndex = src.indexOf('if (proposedPocs.length === 0)');
    const spendIndex = src.indexOf('spend_credits');
    const runTeachIndex = src.indexOf('await runTeach(');
    assert.ok(noPocsIndex > -1);
    assert.ok(noPocsIndex < spendIndex);
    assert.ok(noPocsIndex < runTeachIndex);
  });
});

// The display layer's own tests (accordion, closed by default, no
// per-section AI call on open, diagram-before-body placement) moved to
// tests/teach-accordion.test.ts — see that file's doc comment for why the
// "accordion removed" assertion this block used to make no longer holds.

describe('components/JobMatching.tsx — Prepare Me loading/disabled/recovery behavior', () => {
  const src = readSrc('../components/JobMatching.tsx');

  // 2026-07-25: the old `|| !!teach` clause was removed — the button no
  // longer merely disables once saved Interview Prep exists, it stops
  // rendering entirely (see tests/ui-action-disabling.test.ts test 4). This
  // file keeps just the "in flight" half of the assertion, which still
  // applies whenever the button IS rendered.
  test('the button disables while a request of any kind is in flight', () => {
    assert.match(src, /disabled=\{busy !== null\}/);
  });

  test('shows a distinct loading label while preparing', () => {
    assert.match(src, /busy === 'teach' \? 'Preparing…' : 'Prepare me'/);
  });

  test('busy is always cleared on every non-success path — a failed request can never leave the button stuck (2026-07-25: success now leaves busy set on purpose, for LoadingBar\'s flash, cleared via its onDone instead of a blanket finally)', () => {
    const fnStart = src.indexOf('async function runTeach()');
    const fnEnd = src.indexOf('\n  }\n', fnStart);
    const body = src.slice(fnStart, fnEnd);
    assert.match(body, /if \(outcome !== 'completed'\) setBusy\(null\);/);
    // Every branch that doesn't succeed sets/leaves outcome as 'error' —
    // confirm the credits/server-error branches never flip it to 'completed'.
    assert.match(body, /let outcome: 'completed' \| 'error' = 'error';/);
    assert.match(body, /outcome = 'completed';/);
  });
});
