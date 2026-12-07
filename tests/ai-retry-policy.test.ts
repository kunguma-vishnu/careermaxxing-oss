/**
 * Retry-policy behavior added 2026-07-19 alongside runAudit/runMatch's
 * temperature: 0 fix — lib/aiRetry.ts. Bug fixed: pinning temperature to 0
 * for deterministic scoring means a malformed/schema-mismatch failure
 * reproduces the SAME broken output on every retry, so the previous
 * unconditional 3-attempt budget burned a full extra generation for a
 * guaranteed second failure. withProviderRetry/withProviderFallbackRetry now
 * accept an optional `maxAttempts` override (runAudit/runMatch pass 2;
 * everyone else keeps the default 3) and pass the 1-based attempt number
 * into `fn` so a caller can vary behavior (e.g. raise temperature) on retry.
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { AIError } from '../lib/aiErrors';
import { withProviderRetry, withProviderFallbackRetry } from '../lib/aiRetry';

function retryableError(): AIError {
  return new AIError({ category: 'malformed_response', message: 'test: always fails' });
}

describe('withProviderRetry — maxAttempts override', () => {
  test('defaults to 3 attempts when maxAttempts is omitted', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderRetry({ operation: 'test', provider: 'gemini', model: 'test-model' }, async () => {
        calls++;
        throw retryableError();
      })
    );
    assert.equal(calls, 3);
  });

  test('stops after maxAttempts attempts when overridden to 2', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderRetry(
        { operation: 'audit', provider: 'gemini', model: 'test-model' },
        async () => {
          calls++;
          throw retryableError();
        },
        { maxAttempts: 2 }
      )
    );
    assert.equal(calls, 2);
  });

  test('passes the 1-based attempt number to fn', async () => {
    const seenAttempts: number[] = [];
    await assert.rejects(
      withProviderRetry(
        { operation: 'audit', provider: 'gemini', model: 'test-model' },
        async (attempt) => {
          seenAttempts.push(attempt);
          throw retryableError();
        },
        { maxAttempts: 2 }
      )
    );
    assert.deepEqual(seenAttempts, [1, 2]);
  });

  test('a non-retryable error stops after 1 attempt regardless of maxAttempts', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderRetry(
        { operation: 'audit', provider: 'gemini', model: 'test-model' },
        async () => {
          calls++;
          throw new AIError({ category: 'auth_error', message: 'test: permanent failure' });
        },
        { maxAttempts: 2 }
      )
    );
    assert.equal(calls, 1);
  });

  test('a zero-arg fn (every existing runX() caller) is still accepted', async () => {
    let calls = 0;
    const result = await withProviderRetry({ operation: 'test', provider: 'gemini', model: 'test-model' }, async () => {
      calls++;
      return 'ok';
    });
    assert.equal(result, 'ok');
    assert.equal(calls, 1);
  });
});

describe('withProviderFallbackRetry — maxAttempts override applies per provider', () => {
  test('defaults to 3 attempts per provider when maxAttempts is omitted', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'test' }, ['gemini'], async () => {
        calls++;
        throw retryableError();
      })
    );
    assert.equal(calls, 3);
  });

  test('stops after maxAttempts attempts per provider when overridden to 2', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderFallbackRetry(
        { operation: 'match' },
        ['gemini'],
        async () => {
          calls++;
          throw retryableError();
        },
        { maxAttempts: 2 }
      )
    );
    assert.equal(calls, 2);
  });

  test('still fails over to the next provider once the first is exhausted at 2 attempts', async () => {
    const callsByProvider: string[] = [];
    const outcome = await withProviderFallbackRetry(
      { operation: 'match' },
      ['primary', 'secondary'],
      async (provider) => {
        callsByProvider.push(provider);
        if (provider === 'primary') throw retryableError();
        return 'served-by-secondary';
      },
      { maxAttempts: 2 }
    );
    assert.equal(outcome.value, 'served-by-secondary');
    assert.equal(outcome.servedProvider, 'secondary');
    assert.equal(outcome.fallbackUsed, true);
    // 2 failed attempts on primary, then 1 successful attempt on secondary.
    assert.deepEqual(callsByProvider, ['primary', 'primary', 'secondary']);
  });

  test('passes the 1-based per-provider attempt number to fn', async () => {
    const seenAttempts: number[] = [];
    await assert.rejects(
      withProviderFallbackRetry(
        { operation: 'match' },
        ['gemini'],
        async (_provider, attempt) => {
          seenAttempts.push(attempt);
          throw retryableError();
        },
        { maxAttempts: 2 }
      )
    );
    assert.deepEqual(seenAttempts, [1, 2]);
  });
});
