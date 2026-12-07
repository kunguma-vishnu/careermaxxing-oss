/**
 * Profile Analysis ("Analyse Profile" / "Update profile") — resume selection
 * guard ONLY (added 2026-07-18, corrected same day). app/api/audit/route.ts,
 * components/ProfileDashboard.tsx, components/ProfileClient.tsx.
 *
 * Product rule (explicit correction — an earlier version of this patch added
 * fingerprint-based idempotency/reuse here and was reverted): every
 * DELIBERATE Profile Analysis run — including analyzing the exact same
 * resume again and again — follows the normal credit rule (free the first
 * time, CREDIT_COSTS.profile_analyze after) and is NEVER deduped, cached, or
 * reused (no fingerprint, no "reused" response). The 2026-07-19 protection
 * batch (supabase/2026-07-19-protection-batch.sql) later added a pure
 * CONCURRENCY lock (status column + partial unique index + pending-row
 * insert-as-lock + polling) on top of this — it stops two simultaneous
 * requests from double-spending/double-calling the model, but does NOT
 * reintroduce content-based reuse: two sequential analyses still both charge
 * and both call the model. The other bug this file guards against is running
 * analysis with no explicitly selected resume, or with a resume_id that
 * doesn't currently belong to the caller (missing, deleted, stale, or
 * someone else's) — those must be rejected before any credit is touched, the
 * model is called, or an audit_runs row is created, with no silent fallback
 * to the user's latest/previous resume.
 *
 * This repo has no DOM/React test harness by design (see
 * tests/cover-letter.test.ts) — everything UI-shaped is a structural guard
 * over the source. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('components/ProfileDashboard.tsx — button disabled with no resume selected', () => {
  const src = readSrc('../components/ProfileDashboard.tsx');

  test('the "Update profile" button is disabled when canAnalyze is false (no resume selected), not just while busy', () => {
    assert.match(src, /disabled=\{!!busy \|\| !canAnalyze\}/);
  });

  test('canAnalyze defaults to true so every OTHER existing call site (which always has a resume) is unaffected', () => {
    assert.match(src, /canAnalyze = true,/);
  });

  test('the button title explains why it is disabled when there is no resume', () => {
    assert.match(src, /!canAnalyze\s*\n\s*\?\s*'Upload a resume before analyzing'/);
  });
});

describe('components/ProfileClient.tsx — no client request without an explicit resume_id, no fallback resume', () => {
  const src = readSrc('../components/ProfileClient.tsx');

  test('canAnalyze reflects the actual selected resume, not just non-empty local state', () => {
    assert.match(src, /canAnalyze=\{!!selected\}/);
  });

  test('run() returns before any fetch when there is no explicitly selected/passed resume id', () => {
    const start = src.indexOf('async function run(');
    const end = src.indexOf("fetch('/api/audit'", start);
    const body = src.slice(start, end);
    assert.match(body, /const id = resumeId \?\? selected;/);
    assert.match(body, /if \(!id\) return;/);
  });

  test('the request body sends exactly the resolved id — no other field, no server-side "current resume" lookup implied', () => {
    // 2026-07-25: the earlier confirm_repeat client override was REMOVED by
    // explicit product decision — a detected repeat is always blocked
    // server-side with no way to proceed, so the client never needs to send
    // anything beyond the resolved id.
    const start = src.indexOf("fetch('/api/audit'");
    const region = src.slice(start, start + 200);
    assert.match(region, /body: JSON\.stringify\(\{ resume_id: id \}\)/);
  });
});

describe('app/api/audit/route.ts — resume_required before any credit spend or AI call, no fallback', () => {
  const src = readSrc('../app/api/audit/route.ts');

  test('a missing/non-string resume_id is rejected with resume_required, 400, before anything else', () => {
    assert.match(src, /if \(!resumeId \|\| typeof resumeId !== 'string'\) \{/);
    assert.match(src, /error: 'resume_required' \}, \{ status: 400 \}/);
    const authIdx = src.indexOf('if (!user)');
    const missingCheckIdx = src.indexOf("if (!resumeId || typeof resumeId !== 'string')");
    const spendIdx = src.indexOf('spend_credits');
    const runAuditIdx = src.indexOf('runAudit(');
    assert.ok(authIdx > -1 && missingCheckIdx > -1 && spendIdx > -1 && runAuditIdx > -1);
    assert.ok(authIdx < missingCheckIdx, 'auth check must run before the resume_id check');
    assert.ok(missingCheckIdx < spendIdx, 'missing resume_id must be rejected before any credit spend');
    assert.ok(missingCheckIdx < runAuditIdx, 'missing resume_id must be rejected before the model is ever called');
  });

  test('the resume lookup is scoped by id AND user_id together — a stale/deleted/foreign resume_id is never trusted alone', () => {
    const start = src.indexOf("from('resumes')");
    const region = src.slice(start, start + 200);
    assert.match(region, /\.eq\('id', resumeId\)/);
    assert.match(region, /\.eq\('user_id', user\.id\)/);
    assert.match(region, /\.maybeSingle\(\)/);
  });

  test('a resume that does not belong to this user (or does not exist / was deleted) also gets resume_required — not a 404 confirming existence, not a fallback', () => {
    const start = src.indexOf('if (!resume)');
    const region = src.slice(start, start + 120);
    assert.match(region, /error: 'resume_required' \}, \{ status: 400 \}/);
  });

  test('the ownership check happens strictly before any credit spend or model call', () => {
    const ownershipCheckIdx = src.indexOf('if (!resume) return');
    const spendIdx = src.indexOf('spend_credits');
    const runAuditIdx = src.indexOf('runAudit(');
    assert.ok(ownershipCheckIdx > -1 && spendIdx > -1 && runAuditIdx > -1);
    assert.ok(ownershipCheckIdx < spendIdx, 'ownership must be verified before spending credits');
    assert.ok(ownershipCheckIdx < runAuditIdx, 'ownership must be verified before calling the model');
  });

  test('there is no fallback query for "latest" or "first" RESUME anywhere in the route', () => {
    // The 2026-07-25 repeat checks legitimately use ordered/limited lookups
    // on resume_rewrites/audit_runs — this guard is specifically about the
    // `resumes` table: exactly one lookup, by explicit id + user_id, with no
    // ordering/limit that could silently fall back to a different resume.
    const occurrences = src.match(/from\('resumes'\)/g) ?? [];
    assert.equal(occurrences.length, 1, 'exactly one resumes lookup');
    const start = src.indexOf("from('resumes')");
    const region = src.slice(start, start + 300);
    assert.doesNotMatch(region, /order\('created_at'/);
    assert.doesNotMatch(region, /\.limit\(/);
  });

  test('this route still has NO content-based reuse mechanism — no fingerprint, no "reused" response (a deliberate repeat is never deduped/served from cache)', () => {
    assert.doesNotMatch(src, /fingerprint/i);
    assert.doesNotMatch(src, /reused/);
  });

  test('the 2026-07-19 protection batch added a CONCURRENCY lock only (partial unique index on user_id where status=\'pending\') — this does not reintroduce content-based reuse: two SEQUENTIAL audits still both charge and both call the model, only two CONCURRENT requests for the same user are prevented from double-spending/double-calling', () => {
    assert.match(src, /status: 'pending'/, 'expected the pending-lock insert added by the protection batch');
    assert.match(src, /23505/, 'expected the unique-index conflict handling added by the protection batch');
    assert.match(src, /CONCURRENCY/, 'expected the doc comment to explain this is a concurrency-only lock, not content reuse');
    assert.match(src, /partial unique index/i);
  });

  test('the free-first-run cost rule is based on a plain count of audit_runs (no status filter in the COUNT itself)', () => {
    // The 2026-07-25 repeat lookups do filter status='completed' — but the
    // free-first-run count must stay a plain per-user count, unchanged.
    const countMatch = src.match(
      /const \{ count: priorAudits \} = await supabase\s*\n\s*\.from\('audit_runs'\)\s*\n\s*\.select\('id', \{ count: 'exact', head: true \}\)\s*\n\s*\.eq\('user_id', user\.id\);/
    );
    assert.ok(countMatch, 'the plain per-user count query must be unchanged');
    assert.doesNotMatch(countMatch![0], /status/);
  });

  test('a valid, explicitly-owned resume always proceeds to spend credits (when cost > 0) and call the model — a deliberate repeat is not special-cased', () => {
    const start = src.indexOf('if (cost > 0) {');
    const region = src.slice(start, start + 400);
    assert.match(region, /spend_credits/);
    const runAuditIdx = src.indexOf('runAudit(');
    assert.ok(runAuditIdx > start, 'the model must still be called on every valid request, including a repeat');
  });

  test('a successful non-demo run completes the pending lock row in place (UPDATE, never a second insert) — a demo run still inserts fresh since demo skips the lock entirely', () => {
    // Non-demo: the pending placeholder row (inserted as the lock, see the
    // concurrency test above) is completed via UPDATE — never a fresh
    // INSERT, which would defeat the whole point of the lock.
    assert.match(src, /\.from\('audit_runs'\)\s*\n\s*\.update\(\{ content: result, model: activeModel\(\), status: 'completed' \}\)/);
    // Demo: no lock is ever acquired (nothing costly happens), so it still
    // inserts a fresh row exactly like before this protection batch.
    assert.match(src, /\.from\('audit_runs'\)\s*\n\s*\.insert\(\{ user_id: user\.id, resume_id: resume\.id, content: result, model: activeModel\(\) \}\)/);
  });
});
