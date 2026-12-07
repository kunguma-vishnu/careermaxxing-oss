import test from 'node:test';
import assert from 'node:assert/strict';

import { selectSingleWithRetry } from '../lib/dbRetry';

// Tiny backoff so the suite stays fast; the production default is 250ms.
const FAST = { baseDelayMs: 1 } as const;

test('returns immediately on first success without retrying', async () => {
  let calls = 0;
  const res = await selectSingleWithRetry(
    async () => {
      calls += 1;
      return { data: { slug: 'me-abcd' }, error: null };
    },
    { label: 'test', ...FAST }
  );
  assert.equal(calls, 1);
  assert.deepEqual(res.data, { slug: 'me-abcd' });
  assert.equal(res.error, null);
});

test('a genuine "no row" (data:null, error:null) is a success, not retried', async () => {
  // This is the whole point: an empty result must be distinguished from a
  // failed read, so it must NOT trigger retries and must return data:null.
  let calls = 0;
  const res = await selectSingleWithRetry(
    async () => {
      calls += 1;
      return { data: null, error: null };
    },
    { label: 'test', ...FAST }
  );
  assert.equal(calls, 1);
  assert.equal(res.data, null);
  assert.equal(res.error, null);
});

test('retries a transient error, then returns the eventual success', async () => {
  let calls = 0;
  const res = await selectSingleWithRetry(
    async () => {
      calls += 1;
      if (calls < 3) return { data: null, error: { message: 'transient' } };
      return { data: { ok: true }, error: null };
    },
    { label: 'test', attempts: 3, ...FAST }
  );
  assert.equal(calls, 3);
  assert.deepEqual(res.data, { ok: true });
  assert.equal(res.error, null);
});

test('stops after exactly `attempts` and surfaces the error (no endless loop)', async () => {
  let calls = 0;
  const res = await selectSingleWithRetry(
    async () => {
      calls += 1;
      return { data: null, error: { message: 'still down' } };
    },
    { label: 'test', attempts: 3, ...FAST }
  );
  assert.equal(calls, 3); // bounded — never more than `attempts`
  assert.equal(res.data, null);
  assert.deepEqual(res.error, { message: 'still down' });
});

test('a thrown/rejected query is treated as a retryable error, then recovers', async () => {
  let calls = 0;
  const res = await selectSingleWithRetry(
    async () => {
      calls += 1;
      if (calls === 1) throw new Error('network reset');
      return { data: { recovered: true }, error: null };
    },
    { label: 'test', attempts: 3, ...FAST }
  );
  assert.equal(calls, 2);
  assert.deepEqual(res.data, { recovered: true });
  assert.equal(res.error, null);
});

test('a persistently throwing query stops at `attempts` and returns the last error', async () => {
  let calls = 0;
  const res = await selectSingleWithRetry(
    async () => {
      calls += 1;
      throw new Error(`boom ${calls}`);
    },
    { label: 'test', attempts: 2, ...FAST }
  );
  assert.equal(calls, 2);
  assert.ok(res.error instanceof Error);
  assert.equal((res.error as Error).message, 'boom 2');
});

test('default is 3 attempts when not specified', async () => {
  let calls = 0;
  await selectSingleWithRetry(
    async () => {
      calls += 1;
      return { data: null, error: { message: 'down' } };
    },
    { label: 'test', ...FAST }
  );
  assert.equal(calls, 3);
});

test('backoff is bounded and short (well under a second with fast delays)', async () => {
  const start = Date.now();
  await selectSingleWithRetry(
    async () => ({ data: null, error: { message: 'down' } }),
    { label: 'test', attempts: 3, baseDelayMs: 5 }
  );
  // Two backoffs of 5ms + 10ms = 15ms; assert it never blocks anywhere near
  // the production ceiling, proving the loop terminates promptly.
  assert.ok(Date.now() - start < 500, 'retry loop should not block for long');
});
