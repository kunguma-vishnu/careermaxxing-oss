/**
 * Job Match durable lifecycle + navigation recovery (added 2026-07-18) —
 * app/api/scan/route.ts, app/api/job-session/route.ts,
 * components/JobMatching.tsx, supabase/2026-07-18-job-match-lifecycle.sql.
 *
 * Bug fixed: a Job Match that finished generating on the server AFTER the
 * browser navigated away from /job-matching was invisible on return — the
 * credit was spent, the model call completed (server logs proved it), but
 * the client never learned the match_run_id (nothing was persisted until a
 * fetch `.then` ran against a component that no longer existed) and the
 * match_runs row itself didn't exist until the very end of generation, so
 * there was nothing in the database yet for a mid-flight restore to find
 * either. Returning to the page — or clicking "Run the match" again while
 * still mid-flight — could start a second AI call and spend a second credit.
 *
 * Responsibility of THIS file: structural guards over the source proving (a)
 * a durable 'pending' match_runs row is created BEFORE the credit spend or
 * the model call (not just at completion), (b) a concurrent/duplicate
 * request for the same resume+job attaches to that existing row instead of
 * starting another one, (c) the row is updated in place to 'completed' or
 * 'failed' — never re-inserted, never deleted on a post-spend failure, so it
 * stays recoverable, (d) GET /api/job-session surfaces pending/failed rows
 * (not just completed ones) for restore, and (e) the client persists the
 * match id imperatively (a plain function call, not one gated behind a React
 * effect that requires the component to still be mounted) and polls a
 * pending restore instead of resubmitting. This repo has no DOM/React test
 * harness by design (see tests/cover-letter.test.ts) — everything UI-shaped
 * is a structural guard over the source, matching
 * tests/job-matching-persistence.test.ts and tests/teach-generation.test.ts.
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('app/api/scan/route.ts — a durable identity exists before generation, not just at completion', () => {
  const src = readSrc('../app/api/scan/route.ts');

  test('resume/job ownership is checked explicitly (id AND user_id together), not just relying on RLS alone', () => {
    const resumeStart = src.indexOf("from('resumes')");
    const resumeRegion = src.slice(resumeStart, resumeStart + 150);
    assert.match(resumeRegion, /\.eq\('id', resumeId\)/);
    assert.match(resumeRegion, /\.eq\('user_id', user\.id\)/);
    const jobStart = src.indexOf("from('job_descriptions')");
    const jobRegion = src.slice(jobStart, jobStart + 150);
    assert.match(jobRegion, /\.eq\('id', jobId\)/);
    assert.match(jobRegion, /\.eq\('user_id', user\.id\)/);
  });

  test('a "pending" match_runs row is inserted BEFORE spending credits or calling the model', () => {
    const pendingInsertIdx = src.indexOf("status: 'pending', model: primaryModel");
    const spendIdx = src.indexOf('spend_credits');
    const runMatchIdx = src.indexOf('await runMatch(');
    assert.ok(pendingInsertIdx > -1 && spendIdx > -1 && runMatchIdx > -1);
    assert.ok(pendingInsertIdx < spendIdx, 'the pending row (durable identity + lock) must exist before the credit spend');
    assert.ok(spendIdx < runMatchIdx, 'credits must be spent before the model is called');
  });

  test('the pending row is never inserted a second time — completion/failure only ever UPDATEs the same row by id', () => {
    const insertMatches = [...src.matchAll(/\.from\('match_runs'\)\s*\n\s*\.insert\(/g)];
    // Exactly three structural inserts in the whole file: the demo-mode
    // direct 'completed' insert, the content-hash cache-hit 'completed'
    // insert (2026-07-19 — see tests/match-content-cache.test.ts), and the
    // single pending-row lock insert on the real (cache-miss) path —
    // completion/failure below all use .update(...).eq('id', pendingId), never
    // a second insert for the SAME pending row.
    assert.equal(insertMatches.length, 3, `expected exactly 3 .insert( call sites, found ${insertMatches.length}`);
    assert.match(src, /\.update\(\{\s*\n\s*status: 'completed',/);
    assert.match(src, /\.update\(\{ status: 'failed', error_message: errorMessage \}\)\.eq\('id', pendingId\)/);
  });

  test('a fresh in-flight run for the same (user, resume, job) is attached to, never duplicated', () => {
    assert.match(src, /fetchPendingRun\(supabase, user\.id, resume\.id, job\.id\)/);
    assert.match(src, /const ageMs = Date\.now\(\) - new Date\(existingPending\.created_at\)\.getTime\(\);/);
    assert.match(src, /pollForMatchCompletion\(supabase, existingPending\.id\)/);
  });

  test('a stale pending row (crashed/timed-out prior attempt) is reclaimed as failed rather than blocking every future match forever', () => {
    assert.match(src, /STALE_PENDING_MS/);
    assert.match(src, /ageMs <= STALE_PENDING_MS/);
    assert.match(src, /status: 'failed', error_message: 'timed_out'/);
  });

  test('a losing concurrent INSERT (23505 unique violation) attaches to the winner instead of spending/generating twice', () => {
    assert.match(src, /insertError\.code === '23505'/);
    const start = src.indexOf("insertError.code === '23505'");
    const region = src.slice(start, start + 500);
    assert.match(region, /fetchPendingRun\(/);
    assert.match(region, /pollForMatchCompletion\(/);
  });

  test('a spend_credits failure (before generation starts) deletes the lock outright — nothing was charged, nothing to recover', () => {
    const spendStart = src.indexOf("const { data: spent, error: spendError }");
    const spendEnd = src.indexOf('job_scan_started');
    const block = src.slice(spendStart, spendEnd);
    assert.match(block, /\.delete\(\)\.eq\('id', pendingId\)/g);
  });

  test('a post-spend generation failure refunds the credit AND marks the row failed (never deletes it) — it must stay recoverable', () => {
    const catchStart = src.indexOf('} catch (err) {');
    const catchBlock = src.slice(catchStart);
    assert.match(catchBlock, /refund_credits/);
    assert.match(catchBlock, /status: 'failed', error_message: errorMessage/);
    assert.doesNotMatch(catchBlock, /\.delete\(\)\.eq\('id', pendingId\)/);
  });

  test('duplicate-request rejection is monitored via a structured event', () => {
    assert.match(src, /job_scan_duplicate_rejected/);
  });
});

describe('app/api/job-session/route.ts — restores pending/failed matches, not just completed ones', () => {
  const src = readSrc('../app/api/job-session/route.ts');

  test('isValidRun no longer requires match_score to be a number — a pending/failed row has neither', () => {
    assert.match(src, /function isValidRun\(run: unknown\): run is MatchRunWithExtras \{/);
    const start = src.indexOf('function isValidRun');
    const body = src.slice(start, start + 300);
    assert.doesNotMatch(body, /typeof r\.match_score === 'number'/);
    assert.match(body, /typeof r\.status === 'string'/);
  });

  test('the bundled scan payload includes status and error_message so the client can decide poll/render/error', () => {
    assert.match(src, /status: run\.status,/);
    assert.match(src, /error_message: run\.error_message \?\? null,/);
  });

  test('still never calls a model or touches credits (read-only restore, unchanged invariant)', () => {
    const code = src.slice(src.indexOf('export async function GET('));
    assert.doesNotMatch(code, /runMatch\(|runTeach\(|runTargetStateResume\(|runRewrite\(|\bcomplete\(/);
    assert.doesNotMatch(src, /spend_credits|refund_credits/);
    assert.doesNotMatch(code, /\.insert\(|\.update\(|\.delete\(|\.upsert\(/);
  });
});

describe('components/JobMatching.tsx — the match id is persisted imperatively, not only via a React effect', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('performMatch writes the session directly in the fetch handler as soon as an id exists, before checking res.ok', () => {
    // performMatch is the shared POST /api/scan handler both "Run the Match"
    // paths funnel through post-redesign (job already saved → matches
    // directly; job not yet saved → runMatchFlow parses it first, then
    // calls this) — the imperative-persist-before-res.ok invariant now
    // lives here instead of the old standalone runScan().
    const start = src.indexOf('async function performMatch(jobId: string, jobPreviewText: string)');
    const end = src.indexOf('\n  async function runMatchFlow', start);
    const body = src.slice(start, end);
    const writeIdx = body.indexOf('writeJobMatchingSession({ resumeId: resume.id, jobDescriptionId: jobId, matchRunId: data.id })');
    const resOkIdx = body.indexOf('if (!res.ok)');
    assert.ok(writeIdx > -1 && resOkIdx > -1);
    assert.ok(writeIdx < resOkIdx, 'the id must be persisted BEFORE branching on success/failure — it must survive even if this component unmounts before res.ok is ever checked');
  });

  test('a "pending" response (a duplicate/concurrent request already running) is attached to via the poll effect, never resubmitted', () => {
    const start = src.indexOf('async function performMatch(jobId: string, jobPreviewText: string)');
    const end = src.indexOf('\n  async function runMatchFlow', start);
    const body = src.slice(start, end);
    assert.match(body, /data\.status === 'pending'/);
    assert.match(body, /setScan\(\{ id: data\.id, status: 'pending' \}\)/);
  });

  test('the poll effect only ever calls the read-only GET /api/job-session — never POST /api/scan again', () => {
    // Starts at the effect body itself (not the preceding doc comment, which
    // mentions "POST /api/scan" in prose to explain what it deliberately
    // never does).
    const start = src.indexOf('useEffect(() => {\n    if (!scan || scan.status');
    const end = src.indexOf('function requestClearWorkspace', start);
    const body = src.slice(start, end);
    assert.match(body, /fetch\(`\/api\/job-session\?match_run_id=/);
    assert.doesNotMatch(body, /\/api\/scan/);
  });

  test('the poll effect stops once status moves off "pending"', () => {
    const start = src.indexOf('// ---- Poll a still-generating match to completion ----');
    const end = src.indexOf('function requestClearWorkspace', start);
    const body = src.slice(start, end);
    assert.match(body, /if \(!scan \|\| scan\.status !== 'pending'\) return;/);
    assert.match(body, /data\.scan\.status === 'pending'\) return;/);
  });

  test('"Run the Match" is disabled while a match is pending — a return-mid-flight can never trigger a second run by clicking it', () => {
    // Post-redesign, "Run the Match" no longer requires `job` to already
    // exist (it parses inline via runMatchFlow when it doesn't) — but the
    // pending-dedupe guard is preserved unchanged. 2026-07-25: also disabled
    // once matchAlreadyCurrent() is true (already matched, content
    // unchanged — see tests/job-matching-rerun-guard.test.ts).
    assert.match(
      src,
      /disabled=\{!resume \|\| busy !== null \|\| scan\?\.status === 'pending' \|\| matchAlreadyCurrent\(\)\}/
    );
  });

  test('a restored "failed" match renders a recoverable inline error, never a blank workspace', () => {
    // Bounded by the next sibling block (`scan.status === 'completed'`)
    // rather than a fixed character count — a fixed-size slice (previously
    // start+600) silently stops matching whenever this block grows, which is
    // exactly what happened here (2026-08-04: content added earlier in the
    // block pushed "Try again" past the old window, failing this assertion
    // with no code-behavior change at all).
    const start = src.indexOf("scan && scan.status === 'failed'");
    const end = src.indexOf("scan && scan.status === 'completed'", start);
    assert.ok(start > -1);
    assert.ok(end > start, 'expected the completed-status block after the failed-status block');
    const region = src.slice(start, end);
    assert.match(region, /error_message/);
    assert.match(region, /Try again/);
  });

  test('a restored "completed" match still renders MatchResultView exactly as before', () => {
    assert.match(src, /scan && scan\.status === 'completed'/);
    // Post-redesign, the call also carries `startExpanded`/`key` (for the
    // page-level Expand all/Collapse all control) — the underlying
    // invariant (a completed scan always renders MatchResultView with the
    // real result, no re-derivation) is unchanged.
    assert.match(src, /<MatchResultView result=\{scan\} startExpanded=\{globalExpanded\} key=\{expandGen\} \/>/);
  });
});
