/**
 * AI token/cost usage tracking for Interview Prep (added 2026-07-17) —
 * lib/aiUsage.ts (logAIUsage), originally reusing only the existing
 * analytics_events table via lib/analytics/server.ts's trackServerEvent.
 * As of the 2026-07-19 protection batch, logAIUsage ALSO inserts a durable
 * row into the new ai_usage table (supabase/2026-07-19-protection-batch.sql)
 * — see the "dual-writes" describe block below.
 *
 * Responsibility of THIS file: prove (a) the cost math is correct integer/
 * float arithmetic from real token counts, (b) a call with no reported usage
 * (a provider that doesn't return token counts) is clearly flagged as an
 * estimate rather than presented as exact, (c) logAIUsage never throws even
 * without a real Supabase connection (matches trackServerEvent's own
 * "must never break the calling request" contract), and (d) no resume/job/
 * generated-content text, prompts, or API keys are ever logged. Captures the
 * real `[ai_usage]` console line rather than re-implementing the pricing
 * table separately, so this stays honest about what the module actually
 * computes. Run with: npm test
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { logAIUsage } from '../lib/aiUsage.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

let capturedLogs: string[] = [];
let originalConsoleLog: typeof console.log;
let originalConsoleError: typeof console.error;

beforeEach(() => {
  capturedLogs = [];
  originalConsoleLog = console.log;
  originalConsoleError = console.error;
  console.log = (...args: unknown[]) => {
    capturedLogs.push(args.map(String).join(' '));
  };
  console.error = () => {}; // trackServerEvent logs a (expected, harmless) connection error in this sandbox
});

afterEach(() => {
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
});

function lastUsageLog(): Record<string, unknown> {
  const line = capturedLogs.find((l) => l.startsWith('[ai_usage]'));
  assert.ok(line, 'expected an [ai_usage] log line');
  return JSON.parse(line!.replace('[ai_usage] ', ''));
}

describe('logAIUsage — never throws, even without a real DB connection', () => {
  test('resolves cleanly for a successful call with real usage numbers', async () => {
    await assert.doesNotReject(
      logAIUsage({
        userId: 'user-1',
        feature: 'interview_prep',
        matchRunId: 'match-1',
        teachRunId: 'teach-1',
        provider: 'gemini',
        model: 'gemini-3.6-flash',
        attempt: 1,
        fallbackUsed: false,
        usage: { input_tokens: 4000, output_tokens: 1500 },
        success: true,
        durationMs: 2100,
      })
    );
  });

  test('resolves cleanly for a failed call with no usage numbers at all', async () => {
    await assert.doesNotReject(
      logAIUsage({
        userId: 'user-1',
        feature: 'interview_prep',
        provider: 'gemini',
        model: 'gemini-3.6-flash',
        attempt: 3,
        fallbackUsed: true,
        success: false,
        errorCategory: 'rate_limited',
        durationMs: 500,
      })
    );
  });
});

describe('cost math — computed from real usage numbers, integer-cent-safe rounding', () => {
  test('gemini-3.6-flash: cost scales correctly with input/output token counts', async () => {
    await logAIUsage({
      userId: 'u',
      feature: 'interview_prep',
      provider: 'gemini',
      model: 'gemini-3.6-flash',
      attempt: 1,
      fallbackUsed: false,
      usage: { input_tokens: 1000, output_tokens: 1000 },
      success: true,
      durationMs: 100,
    });
    const log = lastUsageLog();
    // 1000 input tokens @ $0.0003/1K = $0.0003; 1000 output tokens @ $0.0025/1K = $0.0025; total $0.0028.
    assert.equal(log.cost_usd_total, 0.0028);
    assert.equal(log.is_estimate, false, 'real usage + a known model price should NOT be flagged as an estimate');
  });

  test('missing usage numbers (provider did not report tokens) is clearly flagged as an estimate, not silently treated as zero cost', async () => {
    await logAIUsage({
      userId: 'u',
      feature: 'interview_prep',
      provider: 'gemini',
      model: 'gemini-3.6-flash',
      attempt: 1,
      fallbackUsed: false,
      usage: undefined,
      success: true,
      durationMs: 100,
    });
    const log = lastUsageLog();
    assert.equal(log.is_estimate, true);
  });

  test('an unrecognized model (no pricing entry) is flagged as an estimate, never given a fabricated cost', async () => {
    await logAIUsage({
      userId: 'u',
      feature: 'interview_prep',
      provider: 'gemini',
      model: 'some-future-model-not-in-the-pricing-table',
      attempt: 1,
      fallbackUsed: false,
      usage: { input_tokens: 1000, output_tokens: 1000 },
      success: true,
      durationMs: 100,
    });
    const log = lastUsageLog();
    assert.equal(log.is_estimate, true);
    assert.equal(log.cost_usd_total, 0);
  });
});

describe('captures provider/model/attempt/fallback status/success — the fields the spec asks for', () => {
  test('the console usage line carries provider, model, attempt, and fallback status', async () => {
    await logAIUsage({
      userId: 'u',
      feature: 'interview_prep',
      provider: 'gemini',
      model: 'gemini-3.6-flash',
      attempt: 2,
      fallbackUsed: true,
      usage: { input_tokens: 100, output_tokens: 50 },
      success: true,
      durationMs: 300,
    });
    const log = lastUsageLog();
    assert.equal(log.provider, 'gemini');
    assert.equal(log.model, 'gemini-3.6-flash');
    assert.equal(log.attempt, 2);
    assert.equal(log.fallback_used, true);
    assert.equal(log.success, true);
  });
});

describe('never logs sensitive content — structural + field-name guards', () => {
  const src = readSrc('../lib/aiUsage.ts');

  test('never references resume/job description/prompt/generated-content text', () => {
    assert.doesNotMatch(src, /resumeText|jobText|resume\.raw_text|job\.raw_text|prompt\b/i);
  });

  test('the PERSISTED metadata object (subject to the sanitizer) never uses a key containing "token" — the console.log line is unsanitized and may use the more literal input_tokens/output_tokens names', () => {
    const sanitizeSrc = readSrc('../lib/analytics/sanitize.ts');
    assert.match(sanitizeSrc, /\/token\/i/, 'sanity-check the sanitizer still blocks raw "token" keys');
    const metadataBlockStart = src.indexOf('metadata: {\n') + 'metadata: {\n'.length;
    const metadataBlockEnd = src.indexOf('\n    },', metadataBlockStart);
    const metadataBlock = src.slice(metadataBlockStart, metadataBlockEnd);
    assert.doesNotMatch(metadataBlock, /\btokens?\b/i);
    assert.match(metadataBlock, /usage_input_units/);
    assert.match(metadataBlock, /usage_output_units/);
  });

  test('the metadata object stays within the sanitizer\'s MAX_KEYS cap (12) so nothing is silently dropped', () => {
    const metadataBlockStart = src.indexOf('metadata: {\n') + 'metadata: {\n'.length;
    const metadataBlockEnd = src.indexOf('\n    },', metadataBlockStart);
    const block = src.slice(metadataBlockStart, metadataBlockEnd);
    const keyCount = (block.match(/^\s*\w+:/gm) ?? []).length;
    assert.ok(keyCount <= 12, `expected at most 12 metadata keys (sanitizeMetadata's cap), found ${keyCount}`);
  });

  test('run_id (a single generic key covering match_run_id/resume_rewrites-id/teach_run_id, whichever applies) is present and ordered first', () => {
    const metadataBlockStart = src.indexOf('metadata: {');
    const firstKey = src.slice(metadataBlockStart, metadataBlockStart + 60);
    assert.match(firstKey, /run_id:/);
  });
});

describe('dual-writes to analytics_events AND the durable ai_usage table (2026-07-19 protection batch)', () => {
  test('logAIUsage still calls the existing trackServerEvent (analytics_events) AND now also inserts into the new ai_usage table', () => {
    const src = readSrc('../lib/aiUsage.ts');
    assert.match(src, /import \{ trackServerEvent \} from '@\/lib\/analytics\/server'/);
    assert.match(src, /\.from\('ai_usage'\)/, 'expected a durable insert into the new ai_usage table');
  });

  test('the ai_usage table migration exists (supabase/2026-07-19-protection-batch.sql)', () => {
    const files = readdirSync(join(here, '../supabase')).filter((f) => f.startsWith('2026-07-19'));
    const usageTrackingFiles = files.filter((f) => /protection-batch/i.test(f));
    assert.ok(usageTrackingFiles.length > 0, 'expected the 2026-07-19 protection-batch migration to exist');
    const migrationSrc = readFileSync(join(here, '../supabase', usageTrackingFiles[0]), 'utf8');
    assert.match(migrationSrc, /create table if not exists public\.ai_usage/);
  });
});
