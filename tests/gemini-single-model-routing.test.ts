/**
 * Single-model AI routing: every AI feature is served by one Gemini model
 * (GEMINI_MODEL in lib/pricing.ts, default gemini-3.6-flash) through one of
 * two switchable Gemini transports. Covers:
 *  - provider/model resolution (real functional calls against env vars),
 *  - per-call tier choices (which only pick output caps / temperature),
 *  - per-feature output-token caps,
 *  - bounded retry behaviour on transient vs permanent failures,
 *  - credits spent/refunded exactly once per operation,
 *  - usage tracking records the served model,
 *  - no other provider, model, SDK, or env var remains in the codebase.
 *
 * Env mutations are isolated: node's test runner runs each file in its own
 * child process, and every mutation below is restored in a finally block.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { withProviderFallbackRetry } from '../lib/aiRetry.ts';
import { AIError, classifyHttpFailure } from '../lib/aiErrors.ts';
import {
  activeModel,
  complexFeatureProviders,
  configuredProviders,
  geminiTransport,
  modelFor,
} from '../lib/ai.ts';
import { GEMINI_MODEL } from '../lib/pricing.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');
const aiSrc = readSrc('../lib/ai.ts');
const pricingSrc = readSrc('../lib/pricing.ts');

/** Runs `fn` with GEMINI_API_KEY set to `value` (or deleted when undefined), then restores it. */
function withGeminiKey(value: string | undefined, fn: () => void): void {
  const saved = process.env.GEMINI_API_KEY;
  try {
    if (value === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = value;
    fn();
  } finally {
    if (saved === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = saved;
  }
}

describe('one provider, one model', () => {
  test('GEMINI_MODEL defaults to gemini-3.6-flash and is env-overridable', () => {
    assert.match(pricingSrc, /export const GEMINI_MODEL = process\.env\.GEMINI_MODEL \|\| 'gemini-3\.6-flash';/);
    if (!process.env.GEMINI_MODEL) assert.equal(GEMINI_MODEL, 'gemini-3.6-flash');
  });

  test('modelFor() resolves to GEMINI_MODEL for every tier, including the default', () => {
    assert.equal(modelFor(), GEMINI_MODEL);
    for (const tier of ['light', 'complex', 'fast'] as const) {
      assert.equal(modelFor('gemini', tier), GEMINI_MODEL);
    }
  });

  test('activeModel() resolves to GEMINI_MODEL when GEMINI_API_KEY is set', () => {
    withGeminiKey('k', () => {
      assert.equal(activeModel(), GEMINI_MODEL);
      assert.equal(activeModel('complex'), GEMINI_MODEL);
    });
  });

  test('without GEMINI_API_KEY, activeModel() throws an auth_error and no provider is configured', () => {
    withGeminiKey(undefined, () => {
      assert.throws(() => activeModel(), (err: unknown) => err instanceof AIError && err.category === 'auth_error');
      assert.deepEqual(configuredProviders(), []);
      assert.deepEqual(complexFeatureProviders(), []);
    });
  });

  test('configuredProviders() and complexFeatureProviders() are both exactly ["gemini"] when the key is set', () => {
    withGeminiKey('k', () => {
      assert.deepEqual(configuredProviders(), ['gemini']);
      assert.deepEqual(complexFeatureProviders(), ['gemini']);
    });
  });

  test('the Provider type has exactly one member', () => {
    assert.match(aiSrc, /export type Provider = 'gemini';/);
  });

  test('GeminiTier only selects a call profile, never a different model', () => {
    assert.match(aiSrc, /export type GeminiTier = 'complex' \| 'light' \| 'fast';/);
    const start = aiSrc.indexOf('export function modelFor(');
    const region = aiSrc.slice(start, aiSrc.indexOf('\n}\n', start));
    assert.match(region, /return GEMINI_MODEL;/);
  });

  test('complete() defaults geminiTier to "light" when the caller omits it', () => {
    assert.match(aiSrc, /geminiTier = 'light',/);
  });
});

describe('no other provider, model, SDK, or env var remains', () => {
  const OTHER_PROVIDERS = /anthropic|groq|claude|sonnet|llama|openai\b/i;
  const OTHER_MODEL_IDS = /gemini-(?!3\.6-flash)[0-9][0-9a-z.-]*/i;

  for (const rel of ['../lib/ai.ts', '../lib/pricing.ts', '../lib/aiUsage.ts', '../lib/aiErrors.ts', '../lib/aiRetry.ts', '../.env.example']) {
    test(`${rel.slice(3)} names no other provider or model`, () => {
      const src = readSrc(rel);
      assert.doesNotMatch(src, OTHER_PROVIDERS);
      assert.doesNotMatch(src, OTHER_MODEL_IDS);
    });
  }

  test('package.json has no other model-provider SDK', () => {
    const pkg = JSON.parse(readSrc('../package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    assert.equal(deps.some((d) => /anthropic|groq|openai/i.test(d)), false, `unexpected provider SDK in ${deps.join(', ')}`);
  });

  test('.env.example documents the Gemini settings only', () => {
    const env = readSrc('../.env.example');
    for (const key of ['GEMINI_API_KEY=', 'GEMINI_MODEL=', 'VERTEX_EXPRESS_API_KEY=', 'GEMINI_TRANSPORT=']) {
      assert.ok(env.includes(key), `expected .env.example to document ${key}`);
    }
    assert.doesNotMatch(env, /GEMINI_(COMPLEX|LIGHT|FAST|REASONING)_MODEL|FORCE_GEMINI_FOR_COMPLEX/);
  });

  test('aiUsage pricing has a non-zero estimate for the one model, so cost is never silently zero', () => {
    const src = readSrc('../lib/aiUsage.ts');
    const match = src.match(/'gemini-3\.6-flash': \{ input: ([0-9.]+), output: ([0-9.]+) \}/);
    assert.ok(match, 'expected a gemini-3.6-flash pricing entry');
    assert.ok(Number(match![1]) > 0 && Number(match![2]) > 0);
  });
});

describe('call profiles: complex features request the complex tier, light features never do', () => {
  test('runTargetStateResume, runTeach, and runRoadmapStrategy pass geminiTier: \'complex\'', () => {
    for (const [start, end] of [
      ['export async function runTargetStateResume(', '// ============================== ROADMAP'],
      ['export async function runTeach(', '// ======================= TEACH DIAGRAMS'],
      ['export async function runRoadmapStrategy(', 'function strategyDigest('],
    ] as const) {
      const s = aiSrc.indexOf(start);
      const region = aiSrc.slice(s, aiSrc.indexOf(end, s));
      assert.match(region, /geminiTier: 'complex'/, `${start} should request the complex tier`);
    }
  });

  test('exactly three call sites request the complex tier', () => {
    assert.equal([...aiSrc.matchAll(/geminiTier: 'complex',/g)].length, 3);
  });

  test('runMatch and Tailor-Made planning use the high-thinking fast profile', () => {
    const matchStart = aiSrc.indexOf('export async function runMatch(');
    const matchRegion = aiSrc.slice(matchStart, aiSrc.indexOf('// ============================== TEACH', matchStart));
    assert.match(matchRegion, /geminiTier: 'fast'/);
    assert.match(matchRegion, /thinkingLevel: 'high'/);
    const planStart = aiSrc.indexOf('async function runTailorMadePlanning(');
    const planRegion = aiSrc.slice(planStart, matchStart);
    assert.match(planRegion, /\['gemini'\]/);
    assert.match(planRegion, /geminiTier: 'fast'/);
    assert.match(planRegion, /thinkingLevel: 'high'/);
    assert.match(planRegion, /\{ maxAttempts: 2 \}/);
  });

  test('high-thinking (fast) calls never send temperature', () => {
    assert.match(aiSrc, /\.\.\.\(temperature !== undefined && geminiTier !== 'fast'/);
  });

  test('runAudit, runPortfolioContent, and runRewrite never request a tier (light default)', () => {
    for (const [start, end] of [
      ['export async function runAudit(', '// ============================== RESUME REWRITE'],
      ['export async function runRewrite(', '// ---- Tailor-made Resume ----'],
    ] as const) {
      const s = aiSrc.indexOf(start);
      assert.doesNotMatch(aiSrc.slice(s, aiSrc.indexOf(end, s)), /geminiTier/);
    }
    assert.doesNotMatch(aiSrc.slice(aiSrc.indexOf('export async function runPortfolioContent(')), /geminiTier/);
  });

  test('light features do not use the complex-feature retry wrapper', () => {
    for (const [start, end] of [
      ['export async function runAudit(', '// ============================== RESUME REWRITE'],
      ['export async function runRewrite(', '// ---- Tailor-made Resume ----'],
    ] as const) {
      const s = aiSrc.indexOf(start);
      const region = aiSrc.slice(s, aiSrc.indexOf(end, s));
      assert.doesNotMatch(region, /complexFeatureProviders|withProviderFallbackRetry/);
    }
  });
});

describe('output-token caps', () => {
  test('GEMINI_LIGHT_MAX_OUTPUT_TOKENS is distinct from the per-feature complex caps', () => {
    assert.match(aiSrc, /const GEMINI_LIGHT_MAX_OUTPUT_TOKENS = 8192;/);
    assert.match(aiSrc, /const MATCH_MAX_OUTPUT_TOKENS = 12288;/);
    assert.match(aiSrc, /const TARGET_STATE_RESUME_MAX_OUTPUT_TOKENS = 6144;/);
    assert.match(aiSrc, /const TEACH_MAX_OUTPUT_TOKENS = 8192;/);
  });

  test('the request resolves its cap from the caller\'s explicit maxOutputTokens, falling back to a tier-based default', () => {
    const start = aiSrc.indexOf('// Gemini REST API');
    const region = aiSrc.slice(start, start + 2500);
    assert.match(
      region,
      /const geminiMaxOutputTokens =\s*\n?\s*maxOutputTokens \?\? \(geminiTier === 'complex' \? TEACH_MAX_OUTPUT_TOKENS : GEMINI_LIGHT_MAX_OUTPUT_TOKENS\);/,
    );
    assert.match(region, /maxOutputTokens: geminiMaxOutputTokens,/);
  });

  test('each complex feature passes its own explicit maxOutputTokens', () => {
    const cases: Array<[string, string, RegExp]> = [
      ['export async function runMatch(', '// ============================== TEACH', /maxOutputTokens: attempt === 1 \? MATCH_MAX_OUTPUT_TOKENS : MATCH_RETRY_MAX_OUTPUT_TOKENS,/],
      ['export async function runTargetStateResume(', '// ============================== ROADMAP', /maxOutputTokens: TARGET_STATE_RESUME_MAX_OUTPUT_TOKENS,/],
      ['export async function runTeach(', '// ======================= TEACH DIAGRAMS', /maxOutputTokens: TEACH_MAX_OUTPUT_TOKENS,/],
    ];
    for (const [start, end, expected] of cases) {
      const s = aiSrc.indexOf(start);
      assert.match(aiSrc.slice(s, aiSrc.indexOf(end, s)), expected, `expected ${start} to pass its own cap`);
    }
  });
});

describe('Gemini transports', () => {
  test('VERTEX_EXPRESS_API_KEY is read in exactly one place, the vertex_express transport URL', () => {
    assert.equal([...aiSrc.matchAll(/process\.env\.VERTEX_EXPRESS_API_KEY/g)].length, 1);
  });

  test('GEMINI_API_KEY is read in a small, stable number of places', () => {
    const count = [...aiSrc.matchAll(/process\.env\.GEMINI_API_KEY/g)].length;
    assert.ok(count >= 2 && count <= 3, `expected 2-3 GEMINI_API_KEY reads, got ${count}`);
  });

  test('geminiTransport() defaults to vertex_express; only the literal "ai_studio" opts into the other path', () => {
    const saved = process.env.GEMINI_TRANSPORT;
    try {
      delete process.env.GEMINI_TRANSPORT;
      assert.equal(geminiTransport(), 'vertex_express');
      process.env.GEMINI_TRANSPORT = 'ai_studio';
      assert.equal(geminiTransport(), 'ai_studio');
      process.env.GEMINI_TRANSPORT = 'something_else';
      assert.equal(geminiTransport(), 'vertex_express');
    } finally {
      if (saved === undefined) delete process.env.GEMINI_TRANSPORT;
      else process.env.GEMINI_TRANSPORT = saved;
    }
  });

  test('both transport URLs interpolate the model', () => {
    assert.match(
      aiSrc,
      /https:\/\/aiplatform\.googleapis\.com\/v1\/publishers\/google\/models\/\$\{geminiModel\}:generateContent\?key=\$\{process\.env\.VERTEX_EXPRESS_API_KEY\}/,
    );
    assert.match(aiSrc, /https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/\$\{geminiModel\}:generateContent/);
  });

  test('dev/preview diagnostics expose only safe model metadata', () => {
    const start = aiSrc.indexOf('function logDevCompletion(');
    const region = aiSrc.slice(start, aiSrc.indexOf('\n}\n', start) + 2);
    assert.match(aiSrc, /LOG_SAFE_COMPLETION_METADATA = IS_DEV \|\| process\.env\.VERCEL_ENV === 'preview'/);
    assert.match(region, /model: info\.model/);
    assert.doesNotMatch(region, /resume|jobDescription|systemPrompt|apiKey|responseText/);
  });
});

describe('bounded retries on the single provider', () => {
  for (const [label, status] of [
    ['503', 503],
    ['429', 429],
    ['502', 502],
  ] as const) {
    test(`a transient ${label} is retried within its bounded budget, then succeeds`, async () => {
      const category = classifyHttpFailure(status, '');
      let calls = 0;
      const outcome = await withProviderFallbackRetry({ operation: 'match' }, ['gemini'], async () => {
        calls++;
        if (calls < 3) throw new AIError({ category, message: `Gemini ${status}`, statusCode: status, retryAfterMs: 1 });
        return 'ok';
      });
      assert.equal(outcome.value, 'ok');
      assert.equal(outcome.servedProvider, 'gemini');
      assert.equal(outcome.fallbackUsed, false);
      assert.equal(calls, 3);
    });
  }

  test('truncated and malformed responses are retried', async () => {
    for (const category of ['truncated_response', 'malformed_response'] as const) {
      let calls = 0;
      const outcome = await withProviderFallbackRetry({ operation: 'match' }, ['gemini'], async () => {
        calls++;
        if (calls === 1) throw new AIError({ category, message: category });
        return 'ok';
      });
      assert.equal(outcome.value, 'ok');
      assert.equal(calls, 2);
    }
  });

  test('permanent failures (400, 401, 403, schema mismatch, safety block) are never retried', async () => {
    const errors = [
      new AIError({ category: classifyHttpFailure(400, ''), message: '400', statusCode: 400 }),
      new AIError({ category: classifyHttpFailure(401, ''), message: '401', statusCode: 401 }),
      new AIError({ category: classifyHttpFailure(403, ''), message: '403', statusCode: 403 }),
      new AIError({ category: 'schema_mismatch', message: 'shape' }),
      new AIError({ category: 'safety_blocked', message: 'blocked' }),
    ];
    for (const error of errors) {
      let calls = 0;
      await assert.rejects(
        withProviderFallbackRetry({ operation: 'match' }, ['gemini'], async () => {
          calls++;
          throw error;
        }),
      );
      assert.equal(calls, 1, `${error.category} must not be retried`);
    }
  });

  test('an empty provider list fails fast with auth_error', async () => {
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'match' }, [], async () => 'never'),
      (err: unknown) => err instanceof AIError && err.category === 'auth_error',
    );
  });
});

describe('credits: retries are part of ONE operation — deduct/refund exactly once', () => {
  for (const [route, call] of [
    ['../app/api/scan/route.ts', 'runMatch'],
    ['../app/api/rewrite/route.ts', 'runTargetStateResume'],
    ['../app/api/teach/route.ts', 'runTeach'],
  ] as const) {
    test(`${route.slice(3)} spends once, calls ${call} once, and refunds once`, () => {
      const src = readSrc(route);
      assert.equal((src.match(/\.rpc\('spend_credits'/g) ?? []).length, 1);
      assert.equal((src.match(new RegExp(`await ${call}\\(`, 'g')) ?? []).length, 1);
      assert.equal((src.match(/\.rpc\('refund_credits'/g) ?? []).length, 1);
    });
  }

  test('the teach route keeps its idempotency lock', () => {
    const src = readSrc('../app/api/teach/route.ts');
    assert.match(src, /status: 'pending'/);
    assert.match(src, /insertError\.code === '23505'/);
  });

  test('credit costs are unchanged: match=1, resume_create=1, teach=2', () => {
    assert.match(pricingSrc, /match: 1,/);
    assert.match(pricingSrc, /resume_create: 1,/);
    assert.match(pricingSrc, /teach: 2,/);
  });
});

describe('usage tracking records the served model', () => {
  test('Job Match stores the served model, never activeModel()', () => {
    const src = readSrc('../app/api/scan/route.ts');
    assert.match(src, /model: modelFor\(servedByProvider as Provider, 'fast'\),/);
    assert.doesNotMatch(src, /activeModel/);
  });

  test('Interview Prep records primaryModel on optimistic rows and the served model on usage rows', () => {
    const src = readSrc('../app/api/teach/route.ts');
    assert.doesNotMatch(src, /activeModel/);
    assert.equal([...src.matchAll(/model: primaryModel/g)].length, 2);
    assert.equal([...src.matchAll(/model: modelFor\(servedByProvider as Provider, 'complex'\),/g)].length, 2);
  });

  test('Profile Analysis stores activeModel()', () => {
    assert.match(readSrc('../app/api/audit/route.ts'), /model: activeModel\(\)/);
  });

  test('every complex route derives errorCategory from the real AIError category', () => {
    for (const path of ['../app/api/scan/route.ts', '../app/api/rewrite/route.ts', '../app/api/teach/route.ts']) {
      assert.match(readSrc(path), /isAIError\(err\)\s*\?\s*err\.category\s*:\s*'unknown'/, path);
    }
  });

  test('AIUsageEvent covers the three complex features and carries primary vs served provider/model', () => {
    const src = readSrc('../lib/aiUsage.ts');
    for (const feature of ['match', 'target_state_resume', 'interview_prep']) {
      assert.match(src, new RegExp(`\\|\\s*'${feature}'`));
    }
    assert.match(src, /primaryProvider: string;/);
    assert.match(src, /primaryModel: string;/);
    assert.match(src, /fallbackReason\?: string;/);
  });
});

describe('Roadmap Strategy structured output', () => {
  const start = aiSrc.indexOf('function buildRoadmapStrategyResponseSchema(');
  const schemaRegion = aiSrc.slice(start, aiSrc.indexOf('export async function runRoadmapStrategy(', start));

  test('uses a response schema and track_id alias normalization', () => {
    const s = aiSrc.indexOf('export async function runRoadmapStrategy(');
    const region = aiSrc.slice(s, aiSrc.indexOf('function strategyDigest(', s));
    assert.match(region, /geminiResponseSchema: buildRoadmapStrategyResponseSchema\(/);
    assert.match(region, /normalizeTrackId\(role\.id,/);
  });

  test('the schema requires every RoadmapStrategy field', () => {
    const required = schemaRegion.match(/required: \[\s*'strategy_schema_version',[\s\S]*?\],/);
    assert.ok(required, 'expected a top-level required array');
    for (const field of [
      'strategy_schema_version', 'proven_strengths', 'strongest_capabilities', 'weakest_capabilities', 'skip_list',
      'difficulty_profile', 'track_weighting', 'interview_priorities', 'milestone_strategy', 'task_emphasis', 'rationale',
    ]) {
      assert.match(required![0], new RegExp(`'${field}'`));
    }
  });

  test('track_id is enum-constrained to the role\'s actual track ids', () => {
    assert.match(schemaRegion, /track_id: \{ type: 'STRING', enum: Array\.from\(trackIds\) \}/);
  });
});
