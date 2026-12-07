/**
 * Focused, deterministic tests for the roadmap_strategy truncation fix
 * (2026-07-19 production incident): the strategy call was hitting the 2048-token cap
 * on the strategy schema (5 milestone entries + several arrays routinely
 * need more than that), and every one of the 3 bounded same-provider
 * retries repeated the SAME 2048-token cap — a guaranteed-to-fail retry
 * loop, not a genuine second chance.
 *
 * Fix: raise the cap to 4096, tighten the prompt to explicitly target
 * ~1000-1500 output tokens, and make `truncated_response` non-retryable for
 * THIS operation only (via AIError's new `retryableOverride`) since there is
 * no higher-cap retry to fall back to — every other retryable category, and
 * every other caller's truncated_response handling, is unaffected.
 *
 * Real functional tests against withProviderRetry (controlled AIError
 * throws, no network calls, mirrors tests/ai-reliability.test.ts's own
 * convention) plus static source checks for the cap/prompt/wiring. Run with:
 * npm test (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { withProviderRetry } from '../lib/aiRetry.ts';
import { AIError } from '../lib/aiErrors.ts';
import { MILESTONES_V4, validateRoadmapStrategy, type RoadmapStrategy } from '../lib/roadmap/validate.ts';
import { getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const aiSrc = readFileSync(path.join(__dirname, '..', 'lib', 'ai.ts'), 'utf8');

function extractFunctionBody(src: string, exportSignature: string): string {
  const start = src.indexOf(exportSignature);
  assert.ok(start >= 0, `could not find "${exportSignature}" in lib/ai.ts`);
  const rest = src.slice(start + exportSignature.length);
  const boundary = rest.match(/\n(?:export |const |function |\/\*\*)/);
  return boundary ? rest.slice(0, boundary.index) : rest;
}

// ============================ 1. Output cap is 4096 ============================

describe('roadmap_strategy uses a 4096-token output cap', () => {
  test('ROADMAP_STRATEGY_MAX_OUTPUT_TOKENS is 4096', () => {
    assert.match(aiSrc, /const ROADMAP_STRATEGY_MAX_OUTPUT_TOKENS = 4096;/);
  });

  test('runRoadmapStrategy passes maxOutputTokens: ROADMAP_STRATEGY_MAX_OUTPUT_TOKENS to complete()', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runRoadmapStrategy(');
    assert.ok(body.includes('maxOutputTokens: ROADMAP_STRATEGY_MAX_OUTPUT_TOKENS'));
  });
});

// ============================ 2. Prompt asks for concise output ============================

describe('the strategy prompt explicitly asks for concise structured output', () => {
  const systemStart = aiSrc.indexOf('const ROADMAP_STRATEGY_SYSTEM');
  const systemPrompt = aiSrc.slice(systemStart, systemStart + 4000);

  test('states a concrete output-token target', () => {
    assert.match(systemPrompt, /1000-1500 output tokens/);
  });

  test('caps array/list length explicitly', () => {
    assert.match(systemPrompt, /at most 2-4 short items/i);
  });

  test('forbids repeated explanations, filler, and daily tasks', () => {
    assert.match(systemPrompt, /never repeated explanations/i);
    assert.match(systemPrompt, /no motivational language/i);
    assert.match(systemPrompt, /never any actual daily tasks/i);
  });
});

// ============================ 3. Truncation no longer triggers repeated identical retries ============================

describe('truncated_response no longer causes 3 identical same-cap retries for roadmap_strategy', () => {
  test('runRoadmapStrategy source catches truncated_response and rethrows with retryableOverride: false', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runRoadmapStrategy(');
    assert.ok(body.includes("err.category === 'truncated_response'"), 'must specifically detect truncated_response');
    assert.ok(body.includes('retryableOverride: false'), 'must force it non-retryable for this operation');
    // Not a repair call — the catch block must not invoke complete()/parseModelJson again.
    const catchBlockStart = body.indexOf("err.category === 'truncated_response'");
    const catchBlockEnd = body.indexOf('throw err;', catchBlockStart);
    const catchBlock = body.slice(catchBlockStart, catchBlockEnd);
    assert.ok(!catchBlock.includes('complete('), 'the truncation handler must not make a second model call');
  });

  test('functional: a hardened (retryableOverride: false) truncated_response stops after exactly ONE attempt', async () => {
    let attempts = 0;
    await assert.rejects(
      () =>
        withProviderRetry({ operation: 'roadmap_strategy', provider: 'gemini', model: 'gemini-3.6-flash' }, async () => {
          attempts++;
          // Mirrors runRoadmapStrategy's catch-and-rethrow exactly.
          throw new AIError({ category: 'truncated_response', message: 'max_tokens', retryableOverride: false });
        }),
      (err: unknown) => err instanceof AIError && err.category === 'truncated_response'
    );
    assert.equal(attempts, 1, `expected exactly 1 attempt (no repeated identical retries), got ${attempts}`);
  });

  test('control: an UNOVERRIDDEN truncated_response still retries normally elsewhere (global default unaffected)', async () => {
    let attempts = 0;
    await assert.rejects(
      () =>
        withProviderRetry({ operation: 'some_other_feature', provider: 'gemini', model: 'gemini-3.6-flash' }, async () => {
          attempts++;
          throw new AIError({ category: 'truncated_response', message: 'max_tokens', retryAfterMs: 5 });
        }),
      (err: unknown) => err instanceof AIError && err.category === 'truncated_response'
    );
    assert.equal(attempts, 3, `every OTHER truncated_response caller must keep its full 3-attempt bounded retry budget, got ${attempts}`);
  });

  test('AIError.retryable reflects retryableOverride precisely', () => {
    assert.equal(new AIError({ category: 'truncated_response', message: 'x' }).retryable, true);
    assert.equal(new AIError({ category: 'truncated_response', message: 'x', retryableOverride: false }).retryable, false);
    // Overriding the other direction also works (not used today, but proves the mechanism is a real override, not a one-way flag).
    assert.equal(new AIError({ category: 'auth_error', message: 'x', retryableOverride: true }).retryable, true);
  });
});

// ============================ 4. No fallback added ============================

describe('no provider fallback was added for roadmap_strategy', () => {
  test('runRoadmapStrategy never uses withProviderFallbackRetry — single-provider lock preserved', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runRoadmapStrategy(');
    assert.ok(!body.includes('withProviderFallbackRetry'));
    assert.match(body, /withProviderRetry\(\{ operation: 'roadmap_strategy', provider: strategyProvider, model: strategyModel \}/);
  });

  test('the single provider is gemini on the complex profile, never a fallback chain', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runRoadmapStrategy(');
    assert.match(body, /const strategyProvider: Provider = 'gemini';/);
    assert.match(body, /const strategyModel = modelFor\(strategyProvider, 'complex'\);/);
    assert.match(body, /providerOverride: strategyProvider,/);
  });

  test('runRoadmapStrategy still calls complete() exactly once (no second/repair call, no retry-with-higher-cap call)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runRoadmapStrategy(');
    const calls = (body.match(/complete\(/g) ?? []).length;
    assert.equal(calls, 1, `expected exactly 1 complete() call, found ${calls}`);
  });
});

// ============================ 5. A valid (now more concise) strategy still validates ============================

describe('a valid, concise strategy fixture still passes schema validation', () => {
  test('validateRoadmapStrategy accepts short arrays matching the tightened prompt style', () => {
    const roleId = 'backend_engineer';
    const trackIds = getPracticeConfig(roleId)!.tracks.map((t) => t.id);
    const strategy: RoadmapStrategy = {
      strategy_schema_version: 1,
      proven_strengths: ['Shipped a production API'],
      strongest_capabilities: ['SQL', 'Caching'],
      weakest_capabilities: ['System design'],
      skip_list: [],
      difficulty_profile: { experience_band: '1-3', overall_difficulty: 'balanced', notes: 'Balanced.' },
      track_weighting: trackIds.map((id) => ({ track_id: id, weight: 1 })),
      interview_priorities: ['System design basics'],
      milestone_strategy: MILESTONES_V4.map((m) => ({
        milestone: m.id,
        focus: 'Short focus.',
        expected_proof_outcomes: ['One proof point'],
      })),
      task_emphasis: 'Balance DSA and design.',
      rationale: 'Fits a mid-level backend candidate.',
    };
    const result = validateRoadmapStrategy(strategy, roleId);
    assert.equal(result.ok, true, result.reason);
  });
});

// ============================ 6/7. Gemini Interview Sprint + Project Sprint untouched BY THIS FIX ============================
//
// Project Sprint generation itself was later deliberately redesigned (v4
// sub-task based — see runUpskillingProjectV4 and tests/roadmap-v4.test.ts)
// by a separate, explicitly-approved correction — that is NOT a regression
// of this truncation fix's scope. These tests only assert that the
// truncation fix did not touch Interview Sprint v4's or Project Sprint
// v4's own output cap / retry mechanism, using whichever function is
// currently wired into runDualRoadmapV4.

describe('Gemini Interview Sprint v4 and Project Sprint generation are untouched by this fix', () => {
  test('runInterviewSprintV4 retry mechanism is unchanged by this fix (withAIRetry, geminiResponseSchema, no fallback)', () => {
    // The output cap itself was later deliberately raised (8192 -> 16384) by
    // a separate correction adding richer per-task fields (question/topic/
    // why_asked/complexities/hint/resource_id) — that's not a regression of
    // THIS truncation fix's scope, so this test only asserts the retry
    // mechanism (what this fix actually touched) stayed the same. The
    // schema itself was later turned into a per-call builder function
    // (buildInterviewSprintV4ResponseSchema) by the track_id enum-
    // constraint fix — also not a regression of this truncation fix.
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprintV4(');
    assert.ok(body.includes("withAIRetry('roadmap_interview_sprint_v4'"));
    assert.ok(body.includes('geminiResponseSchema: buildInterviewSprintV4ResponseSchema('));
    assert.ok(!body.includes('withProviderFallbackRetry'));
    const calls = (body.match(/complete\(/g) ?? []).length;
    assert.equal(calls, 1);
  });

  test('runUpskillingProjectV4 (Project Sprint) retry mechanism is not cross-provider (unaffected by this fix)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runUpskillingProjectV4(');
    assert.ok(body.includes("withAIRetry('roadmap_upskilling_project_v4'"));
    assert.ok(body.includes('geminiResponseSchema: UPSKILLING_PROJECT_V4_RESPONSE_SCHEMA'));
    assert.ok(!body.includes('withProviderFallbackRetry'));
    const calls = (body.match(/complete\(/g) ?? []).length;
    assert.equal(calls, 1);
  });

  test('runDualRoadmapV4 still calls each of the 3 pipeline functions exactly once', () => {
    // The project generator is runProjectSprintBlueprintV4 since the 5-day-
    // block redesign (2026-07-19) — still exactly one Gemini project call
    // per generation, same retry mechanism.
    const body = extractFunctionBody(aiSrc, 'export async function runDualRoadmapV4(');
    assert.equal((body.match(/runRoadmapStrategy\(/g) ?? []).length, 1);
    assert.equal((body.match(/runInterviewSprintV4\(/g) ?? []).length, 1);
    assert.equal((body.match(/runProjectSprintBlueprintV4\(/g) ?? []).length, 1);
  });
});
