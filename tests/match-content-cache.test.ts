/**
 * Determinism + content-hash caching for Job Match (2026-07-19) —
 * lib/ai.ts (temperature: 0 for runAudit/runMatch), lib/matchCache.ts
 * (normalization + hash), app/api/scan/route.ts (cache lookup),
 * supabase/2026-07-19-job-match-content-cache.sql.
 *
 * Bug fixed: identical resume text (Profile Analysis) and identical
 * resume+JD text (Job Match) produced different scores on repeated runs
 * (observed 88/90/92 on the same input) because neither call pinned
 * sampling temperature. Job Match additionally gets a per-user content-hash
 * cache so a genuinely-identical re-run reuses the prior result instead of
 * spending a credit and calling the model again. Profile Analysis
 * deliberately does NOT get caching — re-analysis always costs credits, a
 * prior product decision documented in app/api/audit/route.ts.
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { normalizeForHash, computeMatchContentHash } from '../lib/matchCache';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

/** Slices out the full runAudit function body — from its declaration to the next top-level section marker. */
function runAuditBody(src: string): string {
  const start = src.indexOf('export async function runAudit');
  const end = src.indexOf('// ============================== RESUME REWRITE', start);
  return src.slice(start, end === -1 ? undefined : end);
}

/** Slices out the full runPortfolioContent function body — it's the last function in the file, so no end marker needed. */
function runPortfolioContentBody(src: string): string {
  const start = src.indexOf('export async function runPortfolioContent');
  return src.slice(start);
}

/** Slices out the full runMatch function body — from its declaration to the next top-level section marker. */
function runMatchBody(src: string): string {
  const start = src.indexOf('export async function runMatch');
  const end = src.indexOf('// ============================== TEACH', start);
  return src.slice(start, end === -1 ? undefined : end);
}

describe('lib/matchCache.ts — normalizeForHash', () => {
  test('collapses whitespace and lowercases', () => {
    assert.equal(normalizeForHash('Built  the\n\nThing'), 'built the thing');
  });

  test('strips leading bullet glyphs regardless of style', () => {
    const a = normalizeForHash('• Built the thing\n- Shipped it\n* Tested it');
    const b = normalizeForHash('– Built the thing\n— Shipped it\n· Tested it');
    assert.equal(a, 'built the thing shipped it tested it');
    assert.equal(a, b);
  });

  test('normalizes smart quotes and dashes to plain ASCII', () => {
    assert.equal(normalizeForHash('“Owner’s” project – v2'), '"owner\'s" project - v2');
  });

  test('trims and NFKC-normalizes without altering real content differences', () => {
    assert.notEqual(normalizeForHash('Built API'), normalizeForHash('Built APIs'));
  });
});

describe('lib/matchCache.ts — computeMatchContentHash', () => {
  test('identical resume+JD text produces the same hash', () => {
    const h1 = computeMatchContentHash('My resume text', 'The job description');
    const h2 = computeMatchContentHash('My resume text', 'The job description');
    assert.equal(h1, h2);
  });

  test('cosmetically different but semantically identical text hashes the same', () => {
    const h1 = computeMatchContentHash('• Built X\n• Shipped Y', 'Looking for a Backend Engineer');
    const h2 = computeMatchContentHash('- Built X\n- Shipped Y', 'looking for a   backend engineer');
    assert.equal(h1, h2);
  });

  test('a real content change produces a different hash', () => {
    const h1 = computeMatchContentHash('Built X', 'Backend Engineer role');
    const h2 = computeMatchContentHash('Built Y', 'Backend Engineer role');
    assert.notEqual(h1, h2);
  });

  test('resume/job text cannot collide across the boundary via naive concatenation', () => {
    const h1 = computeMatchContentHash('a', 'bc');
    const h2 = computeMatchContentHash('ab', 'c');
    assert.notEqual(h1, h2);
  });

  test('is per-input, not order-independent (resume vs job text are distinguishable roles)', () => {
    const h1 = computeMatchContentHash('foo', 'bar');
    const h2 = computeMatchContentHash('bar', 'foo');
    assert.notEqual(h1, h2);
  });
});

describe('lib/ai.ts — deterministic sampling and Gemini 3 high-thinking routing', () => {
  const src = readSrc('../lib/ai.ts');

  test('the single Gemini request path forwards temperature except on the fast profile', () => {
    // Every call goes to one Gemini model. The 'fast' profile runs with high
    // thinking and never sends temperature; the other profiles forward it
    // whenever a caller sets one.
    assert.match(src, /temperature !== undefined && geminiTier !== 'fast'/);
    const occurrences = src.match(/temperature !== undefined/g) ?? [];
    assert.equal(occurrences.length, 1, 'temperature should be decided in exactly one place');
  });

  test('runAudit pins attempt 1 to temperature 0', () => {
    const region = runAuditBody(src);
    assert.match(region, /temperature: attempt === 1 \? 0 : 0\.2/);
  });

  test('runMatch pins Flash analysis and focused planning to high thinking without temperature', () => {
    const region = runMatchBody(src);
    assert.match(region, /geminiTier: 'fast'/);
    assert.match(region, /thinkingLevel: 'high'/);
    assert.doesNotMatch(region, /temperature:/);
    const planner = src.slice(src.indexOf('async function runTailorMadePlanning('), src.indexOf('export async function runMatch('));
    assert.match(planner, /\['gemini'\]/);
    assert.match(planner, /geminiTier: 'fast'/);
    assert.match(planner, /thinkingLevel: 'high'/);
  });

  test('runPortfolioContent pins attempt 1 to temperature 0', () => {
    // 2026-07-26: measured against a dense resume fixture that the default
    // GEMINI_LIGHT_MAX_OUTPUT_TOKENS cap truncates on nearly every first
    // attempt — a same-temperature retry after a truncated/malformed
    // response reproduces the same broken output, so this needed the same
    // fix as runAudit/runMatch. See PORTFOLIO_SYSTEM's "CONCISENESS IS
    // MANDATORY" paragraph for the actual truncation fix (a token-cap
    // increase was tried and measured to not help — see lib/ai.ts).
    const region = runPortfolioContentBody(src);
    assert.match(region, /temperature: attempt === 1 \? 0 : 0\.2/);
  });

  test('exactly the 6 remaining sanctioned call sites vary temperature by attempt', () => {
    // runAudit, runMatch (2026-07-19 audit fix) + runProjectSprintBlueprintV4,
    // runProjectSprintBlockV4 (2026-07-19 teaching redesign follow-up) +
    // runPortfolioContent (2026-07-26 truncation fix) + runStructureResume
    // (2026-07-29 pre-generation canvas structure-only parse) +
    // runAuditBulletTopUp (2026-07-29 paid-tier bullet-flag scaling — same
    // reasoning: a same-temperature retry after a schema-invalid response
    // would fail identically) — extending this policy to a new call site is
    // a deliberate decision, not a default; see
    // tests/roadmap-project-schema-required.test.ts.
    const temperatureSites = [...src.matchAll(/temperature: attempt === 1 \? 0 : 0\.2/g)];
    assert.equal(
      temperatureSites.length,
      6,
      'only runAudit/project blueprint/project block/portfolio content/structure resume/audit bullet top-up should vary temperature by attempt'
    );
  });
});

describe('lib/aiRetry.ts + lib/ai.ts — runAudit/runMatch use a 2-attempt budget, everything else keeps 3', () => {
  const retrySrc = readSrc('../lib/aiRetry.ts');
  const aiSrc = readSrc('../lib/ai.ts');

  test('withProviderRetry and withProviderFallbackRetry both accept a maxAttempts override, defaulting to MAX_ATTEMPTS', () => {
    assert.match(retrySrc, /const maxAttempts = opts\.maxAttempts \?\? MAX_ATTEMPTS;/);
    assert.match(retrySrc, /const maxAttemptsPerProvider = opts\.maxAttempts \?\? MAX_ATTEMPTS;/);
  });

  test('runAudit requests only 2 attempts', () => {
    const region = runAuditBody(aiSrc);
    assert.match(region, /\{ maxAttempts: 2 \}/);
  });

  test('runMatch requests only 2 attempts per provider', () => {
    const region = runMatchBody(aiSrc);
    assert.match(region, /\{ maxAttempts: 2 \}/);
  });

  test('exactly the 8 sanctioned call sites override maxAttempts (everyone else keeps the default 3)', () => {
    // Same sanctioned set as the temperature test above, minus
    // runPortfolioContent (which varies temperature but keeps the default
    // 3 attempts) — see that test's own comment. runIntakeResume (guided
    // "No Resume" builder) added 2026-08-31: same light-tier, bounded-retry
    // rationale as structure resume — see its own doc comment in lib/ai.ts.
    // Tailor-Made planning also runs a 2-attempt budget on the single model.
    const overrideSites = [...aiSrc.matchAll(/\{ maxAttempts: 2 \}/g)];
    assert.equal(
      overrideSites.length,
      8,
      'only runAudit/runMatch/tailor-made planning/project blueprint/project block/structure resume/audit bullet top-up/intake resume should override maxAttempts'
    );
  });
});

describe('lib/ai.ts — AUDIT_RESPONSE_SCHEMA constrains Gemini structured output for audit, like Job Match already does', () => {
  const src = readSrc('../lib/ai.ts');

  test('runAudit passes geminiResponseSchema: AUDIT_RESPONSE_SCHEMA', () => {
    const region = runAuditBody(src);
    assert.match(region, /geminiResponseSchema: AUDIT_RESPONSE_SCHEMA/);
  });

  test('AUDIT_RESPONSE_SCHEMA requires every top-level section — Gemini structured output omits non-required properties (observed dropping problems/job_matching/profile_optimizations)', () => {
    const start = src.indexOf('const AUDIT_RESPONSE_SCHEMA');
    const end = src.indexOf('export async function runAudit');
    const region = src.slice(start, end);
    // The top-level required list is the LAST `required:` in the schema
    // (nested objects each have their own). Grab it and assert all 9 keys.
    const requiredLists = region.match(/required: \[[^\]]*\]/gs);
    assert.ok(requiredLists && requiredLists.length > 0, 'no required: lists found in AUDIT_RESPONSE_SCHEMA');
    const topLevel = requiredLists[requiredLists.length - 1];
    for (const key of ['header', 'profile', 'scores', 'problems', 'improvements', 'suggestions', 'job_matching', 'verdict', 'profile_optimizations']) {
      assert.match(topLevel, new RegExp(`'${key}'`), `top-level required is missing '${key}'`);
    }
  });

  test('AUDIT_RESPONSE_SCHEMA declares every property the prompt actually requests (not just the 3 validated ones), so Gemini structured output never silently drops header/problems/suggestions/job_matching/profile_optimizations', () => {
    const start = src.indexOf('const AUDIT_RESPONSE_SCHEMA');
    const end = src.indexOf('export async function runAudit');
    const region = src.slice(start, end);
    for (const key of ['header', 'profile', 'scores', 'problems', 'improvements', 'suggestions', 'job_matching', 'verdict', 'profile_optimizations']) {
      assert.match(region, new RegExp(`\\b${key}: \\{`), `AUDIT_RESPONSE_SCHEMA is missing a "${key}" property declaration`);
    }
  });
});

describe('lib/ai.ts — the "missing audit sections" failure now names which field(s) were missing', () => {
  const src = readSrc('../lib/ai.ts');

  test('collects missingSections and reports them by name instead of a generic message', () => {
    const region = runAuditBody(src);
    assert.match(region, /missingSections: string\[\] = \[\]/);
    assert.match(region, /missingSections\.push\('profile'\)/);
    assert.match(region, /missingSections\.push\('scores'\)/);
    assert.match(region, /missingSections\.push\('verdict'\)/);
    assert.match(region, /Model output missing required audit section\(s\): \$\{missingSections\.join\(', '\)\}/);
  });
});

describe('app/api/audit/route.ts — repeat-analysis rules (2026-07-25 sanctioned change to the old always-charge rule)', () => {
  // The old rule ("no content-hash mechanism at all in this route") was
  // deliberately replaced — see the REPEAT-ANALYSIS RULES comment in the
  // route and tests/resume-signature.test.ts for the full behavior. What must
  // still NEVER happen: silently serving a cached result in place of a
  // charged analysis (the reverted-patch failure mode this suite guarded).
  const src = readSrc('../app/api/audit/route.ts');

  test('uses the single-text signature helper, never matchCache’s resume+JD pair hash', () => {
    assert.match(src, /import \{ computeTextSignature \} from '@\/lib\/resumeSignature'/);
    assert.doesNotMatch(src, /computeMatchContentHash/);
  });

  test('no silent reuse: the only non-charging outcomes are the explicit system-resume short-circuit and the 409 repeat block', () => {
    // Unlike /api/scan there is still no `reused` cached-result response —
    // a repeat either short-circuits with an explicit system_generated
    // payload, or is unconditionally blocked with a 409. Neither ever
    // charges or calls the model.
    assert.doesNotMatch(src, /reused/);
    assert.match(src, /system_generated: true/);
    assert.match(src, /error: 'repeat_analysis'/);
  });

  test('2026-07-25: the repeat block has no client-side override — no confirm_repeat CODE reference remains', () => {
    // The route's own doc comment mentions "confirm_repeat" in prose (to
    // explain that it was removed and must not come back) — so this checks
    // for actual CODE usage (reading it off the request body or branching on
    // it), not the substring anywhere in the file.
    assert.doesNotMatch(src, /body\?\.confirm_repeat/);
    assert.doesNotMatch(src, /confirmRepeat/);
    assert.doesNotMatch(src, /confirm_repeat === true/);
  });

  test('both repeat checks return before the pending lock and any credit spend — a detected repeat can never reach spend_credits under any input', () => {
    const shortCircuitIdx = src.indexOf('system_generated: true');
    const repeatIdx = src.indexOf("error: 'repeat_analysis'");
    const pendingLockIdx = src.indexOf("status: 'pending'");
    const spendIdx = src.indexOf("rpc('spend_credits'");
    assert.ok(shortCircuitIdx > -1 && repeatIdx > -1 && pendingLockIdx > -1 && spendIdx > -1);
    assert.ok(shortCircuitIdx < pendingLockIdx, 'short-circuit must precede the lock');
    assert.ok(repeatIdx < pendingLockIdx, 'repeat block must precede the lock');
    assert.ok(pendingLockIdx < spendIdx, 'lock still precedes the spend');
    // The repeat branch is an unconditional `if (prior?.content) { return
    // NextResponse.json(...) }` — no boolean in scope routes execution past
    // it toward spend_credits.
    const guardIdx = src.indexOf('if (prior?.content) {');
    assert.ok(guardIdx > -1 && guardIdx < repeatIdx, 'expected an unconditional if (prior?.content) guard');
    const repeatBlockRegion = src.slice(guardIdx, repeatIdx + 200);
    assert.match(repeatBlockRegion, /return NextResponse\.json/, 'the repeat block must return immediately, not fall through');
  });

  test('a resume whose content does NOT match any prior signature/hash reaches the normal charge path completely unaffected', () => {
    // Genuinely new content: neither the signature lookup nor the repeat
    // lookup finds a row, so `signed`/`prior` are both falsy and execution
    // falls through the `if (contentHash) { ... }` block straight into the
    // unchanged free-first-run count + spend_credits logic below it.
    const blockEnd = src.indexOf("  // First analysis is free");
    assert.ok(blockEnd > -1);
    const afterBlock = src.slice(blockEnd, blockEnd + 700);
    assert.match(afterBlock, /priorAudits/);
    assert.match(afterBlock, /CREDIT_COSTS\.profile_analyze/);
  });
});

describe('app/api/scan/route.ts — content-hash cache checked before the credit spend, per-user scoped', () => {
  const src = readSrc('../app/api/scan/route.ts');

  test('imports computeMatchContentHash from lib/matchCache', () => {
    assert.match(src, /import \{ computeMatchContentHash \} from '@\/lib\/matchCache'/);
  });

  test('the cache lookup filters by user_id, content_hash, and status=completed', () => {
    const idx = src.indexOf('cachedRun');
    assert.ok(idx > -1);
    const region = src.slice(idx, idx + 400);
    assert.match(region, /\.eq\('user_id', user\.id\)/);
    assert.match(region, /\.eq\('content_hash', contentHash\)/);
    assert.match(region, /\.eq\('status', 'completed'\)/);
  });

  test('cache lookup happens before the pending-row lock and credit spend', () => {
    const cacheIdx = src.indexOf('computeMatchContentHash(resume.raw_text, job.raw_text)');
    const pendingLockIdx = src.indexOf('fetchPendingRun(supabase, user.id, resume.id, job.id)');
    const spendIdx = src.indexOf("spend_credits");
    assert.ok(cacheIdx > -1 && pendingLockIdx > -1 && spendIdx > -1);
    assert.ok(cacheIdx < pendingLockIdx, 'cache check must run before the duplicate-in-flight lock');
    assert.ok(cacheIdx < spendIdx, 'cache check must run before any credit is spent');
  });

  test('a cache hit inserts a fresh completed row and does not call spend_credits or runMatch', () => {
    const cacheIdx = src.indexOf('if (cachedRun) {');
    const nextSectionIdx = src.indexOf('Duplicate protection');
    assert.ok(cacheIdx > -1 && nextSectionIdx > -1 && cacheIdx < nextSectionIdx);
    const region = src.slice(cacheIdx, nextSectionIdx);
    assert.match(region, /status: 'completed'/);
    assert.doesNotMatch(region, /spend_credits/);
    assert.doesNotMatch(region, /await runMatch\(/);
  });

  test('a successful fresh run stamps content_hash so future identical inputs can hit the cache', () => {
    const updateIdx = src.indexOf('model: modelFor(servedByProvider as Provider');
    assert.ok(updateIdx > -1);
    const region = src.slice(updateIdx, updateIdx + 700);
    assert.match(region, /content_hash: contentHash/);
  });
});
