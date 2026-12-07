/**
 * runMatch Gemini-path hardening (2026-07-25) — lib/ai.ts, lib/pricing.ts,
 * lib/aiUsage.ts, lib/generationLock.ts, app/api/roadmap/route.ts,
 * components/roadmap/RoadmapOnboarding.tsx, components/RoadmapClient.tsx.
 *
 * Three live-failure root causes fixed, plus the previously-unimplemented
 * reliability items (runMatch cap raise + retry escalation, Roadmap
 * navigate-away polling):
 *
 * 1. TRUNCATION: two real runs hit finishReason MAX_TOKENS at only 2,062
 *    and 2,417 VISIBLE output tokens under the old 4096 cap — because on
 *    Gemini 3.x, THINKING tokens draw from the same maxOutputTokens budget
 *    (verified live: a 15-token structured answer cost 355 thought tokens).
 *    Fix: cap 4096 -> 8192, and attempt 2 escalates to 12288 so a
 *    truncation retry is never a guaranteed-identical repeat (the
 *    2026-07-19 Roadmap Strategy incident class).
 * 2. MISSING FIELD: a finishReason STOP response omitted
 *    capability_potential_after_proof and failed runMatch's band validation.
 *    Root cause: the field was nullable but NOT in the Gemini schema's
 *    `required` — constrained decoding treats non-required fields as freely
 *    omittable (the documented AUDIT_RESPONSE_SCHEMA bug class). Fix:
 *    required + nullable.
 * 3. MODEL: gemini-3.6-flash, verified by a real generateContent call
 *    against the app's exact request shape (candidates/parts/finishReason/
 *    usageMetadata, required/nullable/enum all honored).
 *
 * Structural guards over the source, matching this repo's established
 * pattern. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');
const aiSrc = readSrc('../lib/ai.ts');

describe('1. truncation: raised cap + attempt-2 escalation', () => {
  test('MATCH_MAX_OUTPUT_TOKENS is 12288 — front-loaded (2026-07-25 second telemetry round: a real FIRST attempt hit the 8192 wall at 5,790 visible tokens), so most calls succeed in one attempt instead of paying for a retry', () => {
    assert.match(aiSrc, /const MATCH_MAX_OUTPUT_TOKENS = 12288;/);
  });

  test('MATCH_RETRY_MAX_OUTPUT_TOKENS (16384) exists and is strictly larger — a rarer safety net, no longer the workhorse', () => {
    assert.match(aiSrc, /const MATCH_RETRY_MAX_OUTPUT_TOKENS = 16384;/);
  });

  test('runMatch escalates the cap on attempt 2 — a truncation retry is never an identical repeat', () => {
    const start = aiSrc.indexOf('export async function runMatch(');
    const end = aiSrc.indexOf('// ============================== TEACH', start);
    const region = aiSrc.slice(start, end);
    assert.match(region, /maxOutputTokens: attempt === 1 \? MATCH_MAX_OUTPUT_TOKENS : MATCH_RETRY_MAX_OUTPUT_TOKENS,/);
  });

  test('the Gemini truncation error now reports thoughts_tokens and the cap — a MAX_TOKENS at low visible/high thoughts is diagnosable as a budget problem from the log alone', () => {
    assert.match(aiSrc, /thoughts_tokens: \$\{data\?\.usageMetadata\?\.thoughtsTokenCount \?\? 'unknown'\}/);
    assert.match(aiSrc, /cap: \$\{geminiMaxOutputTokens\}/);
  });

  test('truncated MAX_TOKENS responses are still rejected outright — the raise never re-enables silent acceptance', () => {
    assert.match(aiSrc, /if \(hitMaxTokens\) \{/);
    assert.match(aiSrc, /category: 'truncated_response',/);
  });
});

describe('2. missing field: potential scores now schema-required (required + nullable)', () => {
  const schemaStart = aiSrc.indexOf('const MATCH_RESPONSE_SCHEMA = {');
  const schemaEnd = aiSrc.indexOf('const MATCH_SYSTEM =', schemaStart);
  const schema = aiSrc.slice(schemaStart, schemaEnd);

  test('both potential scores stay nullable (band rules genuinely produce null below their band)', () => {
    assert.match(schema, /resume_positioning_potential: \{ type: 'INTEGER', nullable: true \}/);
    assert.match(schema, /capability_potential_after_proof: \{ type: 'INTEGER', nullable: true \}/);
  });

  test('both potential scores AND cover_letter are now in the top-level required array — Gemini must always EMIT the key (null allowed, omission not)', () => {
    const requiredMatch = schema.match(/required: \[[\s\S]*?\],\n\};/);
    assert.ok(requiredMatch, 'expected the top-level required array');
    assert.match(requiredMatch![0], /'resume_positioning_potential'/);
    assert.match(requiredMatch![0], /'capability_potential_after_proof'/);
    // Added after the first live verification round on gemini-3.6-flash: an
    // 88% apply_now match omitted the letter entirely — same mechanism,
    // silent loss of a promised >=50% feature rather than a hard failure.
    assert.match(requiredMatch![0], /'cover_letter'/);
  });

  test('a non-null cover_letter must carry all four parts (inner required) — an empty {} letter is prevented at generation time, not just dropped after', () => {
    const clStart = schema.indexOf('cover_letter: {');
    const clRegion = schema.slice(clStart, schema.indexOf('},\n  },', clStart));
    assert.match(clRegion, /required: \['greeting', 'body', 'closing', 'full_text'\]/);
  });

  test('proof_assignments/project_transformations stay optional — empty arrays are their legitimate common case, never a failure', () => {
    const requiredMatch = schema.match(/required: \[[\s\S]*?\],\n\};/);
    assert.doesNotMatch(requiredMatch![0], /'proof_assignments'|'project_transformations'/);
  });

  test('runMatch\'s code-side band validation is UNCHANGED — still a code-side backstop behind the Gemini schema', () => {
    assert.match(aiSrc, /if \(needsCapability && capabilityRaw === null\) \{/);
    assert.match(aiSrc, /if \(needsPositioning && positioningRaw === null\) \{/);
  });
});

describe('3. model bump: gemini-3.6-flash', () => {
  test('GEMINI_MODEL defaults to gemini-3.6-flash (env-overridable)', () => {
    const pricingSrc = readSrc('../lib/pricing.ts');
    assert.match(pricingSrc, /export const GEMINI_MODEL = process\.env\.GEMINI_MODEL \|\| 'gemini-3\.6-flash';/);
  });

  test('aiUsage pricing has an entry for gemini-3.6-flash', () => {
    const usageSrc = readSrc('../lib/aiUsage.ts');
    assert.match(usageSrc, /'gemini-3\.6-flash': \{ input: 0\.0003, output: 0\.0025 \}/);
  });
});

describe('Roadmap navigate-away polling (previously-unimplemented reliability item)', () => {
  const lockSrc = readSrc('../lib/generationLock.ts');
  const routeSrc = readSrc('../app/api/roadmap/route.ts');
  const onboardingSrc = readSrc('../components/roadmap/RoadmapOnboarding.tsx');
  const clientSrc = readSrc('../components/RoadmapClient.tsx');

  test('isGenerationInProgress is read-only (select only, never insert/delete) and respects the same stale-lock window as acquire', () => {
    const start = lockSrc.indexOf('export async function isGenerationInProgress(');
    const body = lockSrc.slice(start);
    assert.match(body, /\.select\('locked_at'\)/);
    assert.doesNotMatch(body, /\.insert\(|\.delete\(/);
    assert.match(body, /STALE_LOCK_MS/);
  });

  test('GET /api/roadmap reports `generating` from the lock — read-only, alongside the existing parallel reads', () => {
    assert.match(routeSrc, /isGenerationInProgress\(supabase, user\.id, 'roadmap'\)/);
    assert.match(routeSrc, /generating,\n  \}\);/);
  });

  test('a 409 generation_in_progress from POST now attaches-and-polls instead of surfacing a dead-end error', () => {
    assert.match(onboardingSrc, /res\.status === 409 && data\?\.error === 'generation_in_progress'/);
    assert.match(onboardingSrc, /await attachToInFlightGeneration\(\);/);
  });

  test('mount-time attach when GET reported a generation already in flight (navigate-away-and-return)', () => {
    assert.match(onboardingSrc, /if \(initialGenerating\) void attachToInFlightGeneration\(\);/);
    assert.match(clientSrc, /initialGenerating=\{rm\.generating === true\}/);
  });

  test('the attach loop is strictly read-only — it only ever GETs /api/roadmap, never re-POSTs (can never double-generate or double-clear evidence)', () => {
    const start = onboardingSrc.indexOf('async function attachToInFlightGeneration()');
    const end = onboardingSrc.indexOf('async function generate()', start);
    const body = onboardingSrc.slice(start, end);
    assert.match(body, /fetch\('\/api\/roadmap'\)/);
    assert.doesNotMatch(body, /method: 'POST'/);
  });

  test('poll timing: 5s interval, 4-minute hard timeout (a margin over the 3-minute stale-lock window) — bounded, never forever', () => {
    assert.match(onboardingSrc, /const ROADMAP_POLL_INTERVAL_MS = 5000;/);
    assert.match(onboardingSrc, /const ROADMAP_POLL_TIMEOUT_MS = 4 \* 60 \* 1000;/);
    const start = onboardingSrc.indexOf('async function attachToInFlightGeneration()');
    const body = onboardingSrc.slice(start, onboardingSrc.indexOf('async function generate()', start));
    assert.match(body, /ROADMAP_POLL_TIMEOUT_MS/);
    assert.match(body, /ROADMAP_POLL_INTERVAL_MS/);
  });

  test('a result only counts once generated_at moves past the attach-time baseline — a lock clearing WITHOUT a new roadmap surfaces a retryable failure, not the stale row as "success"', () => {
    const start = onboardingSrc.indexOf('async function attachToInFlightGeneration()');
    const body = onboardingSrc.slice(start, onboardingSrc.indexOf('async function generate()', start));
    assert.match(body, /baselineGeneratedAt/);
    assert.match(body, /data\.generated_at !== baselineGeneratedAt/);
    assert.match(body, /did not complete/);
  });

  test('the poll loop cancels on unmount — a navigated-away tab never keeps polling in the background', () => {
    assert.match(onboardingSrc, /pollCancelledRef\.current = true;/);
    const start = onboardingSrc.indexOf('async function attachToInFlightGeneration()');
    const body = onboardingSrc.slice(start, onboardingSrc.indexOf('async function generate()', start));
    assert.match(body, /while \(!pollCancelledRef\.current\)/);
  });
});
