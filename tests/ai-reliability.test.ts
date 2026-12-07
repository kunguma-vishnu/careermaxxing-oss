/**
 * 429 retry + provider fallback (added 2026-07-17 as part of the Interview
 * Prep reliability patch) — lib/aiRetry.ts (withProviderRetry,
 * withProviderFallbackRetry), lib/aiErrors.ts.
 *
 * Responsibility of THIS file: prove the bounded-retry and provider-fallback
 * wrappers actually behave as specified, with REAL functional tests against
 * the exported functions (not just structural source greps) — controlled
 * AIError throws stand in for a real provider failure, so these tests never
 * make a network call and run in milliseconds.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { withProviderRetry, withProviderFallbackRetry } from '../lib/aiRetry.ts';
import { AIError } from '../lib/aiErrors.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('withProviderRetry — bounded retry, classified by category', () => {
  test('retries a retryable failure and succeeds once it stops failing, within the attempt budget', async () => {
    let calls = 0;
    const result = await withProviderRetry({ operation: 'test', provider: 'gemini', model: 'm' }, async () => {
      calls++;
      if (calls < 3) throw new AIError({ category: 'rate_limited', message: '429', retryAfterMs: 5 });
      return 'ok';
    });
    assert.equal(result, 'ok');
    assert.equal(calls, 3);
  });

  test('gives up after the bounded attempt budget (3 attempts total) and throws', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderRetry({ operation: 'test', provider: 'gemini', model: 'm' }, async () => {
        calls++;
        throw new AIError({ category: 'provider_unavailable', message: '503', retryAfterMs: 5 });
      })
    );
    assert.equal(calls, 3, 'expected exactly the initial attempt + 2 retries, never more');
  });

  test('does NOT retry a non-retryable failure (auth_error) — fails on the very first attempt', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderRetry({ operation: 'test', provider: 'gemini', model: 'm' }, async () => {
        calls++;
        throw new AIError({ category: 'auth_error', message: 'bad key' });
      })
    );
    assert.equal(calls, 1);
  });

  test('does not retry invalid_request, context_too_large, or safety_blocked either', async () => {
    for (const category of ['invalid_request', 'context_too_large', 'safety_blocked'] as const) {
      let calls = 0;
      await assert.rejects(
        withProviderRetry({ operation: 'test', provider: 'gemini', model: 'm' }, async () => {
          calls++;
          throw new AIError({ category, message: 'x' });
        })
      );
      assert.equal(calls, 1, `expected exactly 1 attempt for non-retryable category "${category}"`);
    }
  });

  test('honors an explicit Retry-After-derived delay rather than ignoring it', async () => {
    let calls = 0;
    const start = Date.now();
    await withProviderRetry({ operation: 'test', provider: 'gemini', model: 'm' }, async () => {
      calls++;
      if (calls < 2) throw new AIError({ category: 'rate_limited', message: '429', retryAfterMs: 60 });
      return 'ok';
    });
    const elapsed = Date.now() - start;
    assert.ok(elapsed >= 50, `expected the wait to reflect the requested ~60ms Retry-After, only waited ${elapsed}ms`);
  });

  test('a malformed-JSON-class failure (malformed_response) is retryable', async () => {
    let calls = 0;
    const result = await withProviderRetry({ operation: 'test', provider: 'gemini', model: 'm' }, async () => {
      calls++;
      if (calls < 2) throw new AIError({ category: 'malformed_response', message: 'bad json' });
      return 'ok';
    });
    assert.equal(result, 'ok');
    assert.equal(calls, 2);
  });
});

describe('withProviderFallbackRetry — Interview Prep provider fail-over', () => {
  test('a single configured provider behaves like withProviderRetry — bounded retry, no fallback possible (rate_limited gets the raised 4-attempt cap, 2026-07-26)', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'teach' }, ['gemini'], async () => {
        calls++;
        throw new AIError({ category: 'rate_limited', message: '429', retryAfterMs: 5 });
      })
    );
    // rate_limited is transient by definition, so it gets RATE_LIMIT_MAX_ATTEMPTS (4)
    // instead of the general 3 — see lib/aiRetry.ts attemptCapFor.
    assert.equal(calls, 4);

    // A non-rate-limit retryable category keeps the general 3-attempt budget.
    let calls503 = 0;
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'teach' }, ['gemini'], async () => {
        calls503++;
        throw new AIError({ category: 'provider_unavailable', message: '503', retryAfterMs: 5 });
      })
    );
    assert.equal(calls503, 3);
  });

  test('fails over to the next configured provider once the primary exhausts its bounded retries on a retryable failure', async () => {
    const attemptsByProvider: Record<string, number> = {};
    const outcome = await withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async (p) => {
      attemptsByProvider[p] = (attemptsByProvider[p] ?? 0) + 1;
      if (p === 'primary') throw new AIError({ category: 'provider_unavailable', message: '503', retryAfterMs: 5 });
      return `ok from ${p}`;
    });
    assert.equal(outcome.value, 'ok from secondary');
    assert.equal(attemptsByProvider.primary, 3, 'the primary should exhaust its own bounded budget before failing over');
    assert.equal(attemptsByProvider.secondary, 1, 'the fallback succeeded on its first attempt — no extra retries needed');
  });

  test('the returned outcome reports servedProvider, fallbackUsed, fallbackReason, and an accurate total attempt count', async () => {
    const outcome = await withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async (p) => {
      if (p === 'primary') throw new AIError({ category: 'provider_unavailable', message: '503', retryAfterMs: 5 });
      return `ok from ${p}`;
    });
    assert.equal(outcome.servedProvider, 'secondary');
    assert.equal(outcome.fallbackUsed, true);
    assert.equal(outcome.fallbackReason, 'provider_unavailable');
    assert.equal(outcome.totalAttempts, 4, '3 exhausted primary attempts + 1 successful secondary attempt');
  });

  test('when the primary provider succeeds outright, fallbackUsed is false and fallbackReason is undefined', async () => {
    const outcome = await withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async () => 'ok');
    assert.equal(outcome.value, 'ok');
    assert.equal(outcome.servedProvider, 'primary');
    assert.equal(outcome.fallbackUsed, false);
    assert.equal(outcome.fallbackReason, undefined);
    assert.equal(outcome.totalAttempts, 1);
  });

  test('does NOT fail over for a permanent failure (auth_error) — the next provider is never even tried', async () => {
    const attemptsByProvider: Record<string, number> = {};
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async (p) => {
        attemptsByProvider[p] = (attemptsByProvider[p] ?? 0) + 1;
        throw new AIError({ category: 'auth_error', message: 'bad key' });
      })
    );
    assert.equal(attemptsByProvider.primary, 1);
    assert.equal(attemptsByProvider.secondary, undefined, 'a permanent failure on the primary must never trigger a fallback attempt');
  });

  test('never calls an unconfigured provider — an empty provider list throws immediately without invoking fn', async () => {
    let called = false;
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'teach' }, [], async () => {
        called = true;
        return 'x';
      })
    );
    assert.equal(called, false);
  });

  test('when every configured provider is exhausted, the error from the LAST provider tried is thrown', async () => {
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async (p) => {
        throw new AIError({ category: 'rate_limited', message: `${p} failed`, retryAfterMs: 2 });
      }),
      (err: unknown) => err instanceof AIError && err.message === 'secondary failed'
    );
  });
});

describe('reusable wrapper, not hardcoded in one route — structural guard', () => {
  test('the retry/fallback wrappers live in lib/aiRetry.ts, not inline in app/api/teach/route.ts', () => {
    const routeSrc = readSrc('../app/api/teach/route.ts');
    // The route's own setTimeout (in pollForCompletion) is idempotency
    // polling, NOT AI-provider retry/backoff — only the exponential-backoff
    // calculation itself must never be reimplemented outside lib/aiRetry.ts.
    assert.doesNotMatch(routeSrc, /computeDelayMs/, 'retry/backoff math must not be reimplemented inline in the route');
    assert.match(routeSrc, /from '@\/lib\/ai'/);
  });

  test('withProviderFallbackRetry documents the credit-correctness contract (spend once, refund once, regardless of retries/fallback)', () => {
    const src = readSrc('../lib/aiRetry.ts');
    assert.match(src, /Credit-correctness note/);
  });

  test('every retry/fallback attempt is logged via logAITelemetry (provider + attempt count)', () => {
    const src = readSrc('../lib/aiRetry.ts');
    const matches = src.match(/logAITelemetry\(/g) ?? [];
    assert.ok(matches.length >= 2, 'expected logAITelemetry calls in both withProviderRetry and withProviderFallbackRetry');
  });
});

describe('credit deduction happens exactly once around the whole retry/fallback call — app/api/teach/route.ts', () => {
  const src = readSrc('../app/api/teach/route.ts');

  test('spend_credits is called exactly once', () => {
    const matches = src.match(/spend_credits/g) ?? [];
    assert.equal(matches.length, 1);
  });

  test('runTeach (which owns all retry/fallback attempts internally) is called exactly once', () => {
    const matches = src.match(/\brunTeach\(/g) ?? [];
    assert.equal(matches.length, 1);
  });
});
