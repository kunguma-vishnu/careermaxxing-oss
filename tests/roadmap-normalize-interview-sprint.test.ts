/**
 * Focused, deterministic tests for lib/roadmap/normalizeInterviewSprint.ts —
 * the local, zero-network repair layer for the Interview-Ready Sprint's
 * Gemini response, added to fix the same class of `schema_mismatch` failure
 * already fixed for the Upskilling Project Sprint.
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { normalizeInterviewSprintResponse } from '../lib/roadmap/normalizeInterviewSprint.ts';
import { ROADMAP_DAYS_V3, WEEK_LABELS_V3, weekForDay } from '../lib/roadmap/validate.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeRawDay(day: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const week = weekForDay(day);
  return {
    day,
    week,
    week_label: WEEK_LABELS_V3[week],
    estimated_minutes: 120,
    learn: `Learn for day ${day}`,
    practice: `Practice for day ${day}`,
    where_to_practice: 'A practice platform',
    exercises: [`Exercise for day ${day}`],
    expected_output: 'Some output',
    completion_criteria: 'Some criteria',
    ...overrides,
  };
}

function makeRawSprint(dayOverrides: Record<number, Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => {
      const day = i + 1;
      return makeRawDay(day, dayOverrides[day] ?? {});
    }),
  };
}

describe('normalizeInterviewSprintResponse', () => {
  test('1. exact expected shape passes', () => {
    const result = normalizeInterviewSprintResponse(makeRawSprint());
    assert.equal(result.ok, true);
    assert.equal(result.days?.length, ROADMAP_DAYS_V3);
    assert.equal(result.diagnostic.missingOrMismatchedFields.length, 0);
  });

  test('2a. unwraps a { interview_sprint: ... } wrapper', () => {
    const result = normalizeInterviewSprintResponse({ interview_sprint: makeRawSprint() });
    assert.equal(result.ok, true);
    assert.equal(result.diagnostic.wrapperKey, 'interview_sprint');
    assert.equal(result.days?.length, ROADMAP_DAYS_V3);
  });

  test('2b. unwraps a { result: ... } wrapper', () => {
    const result = normalizeInterviewSprintResponse({ result: makeRawSprint() });
    assert.equal(result.ok, true);
    assert.equal(result.diagnostic.wrapperKey, 'result');
  });

  test('2c. unwraps a { data: ... } wrapper', () => {
    const result = normalizeInterviewSprintResponse({ data: makeRawSprint() });
    assert.equal(result.ok, true);
    assert.equal(result.diagnostic.wrapperKey, 'data');
  });

  test('3. numeric strings normalize for mechanical fields (day/estimated_minutes)', () => {
    const raw = makeRawSprint({ 1: { day: '1', estimated_minutes: '90' } });
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, true);
    const day1 = result.days?.find((d) => d.day === 1);
    assert.ok(day1);
    assert.equal(typeof day1?.day, 'number');
    assert.equal(day1?.estimated_minutes, 90);
  });

  test('4. missing/invalid estimated_minutes defaults to 120', () => {
    const raw = makeRawSprint({ 2: { estimated_minutes: 'not-a-number' } });
    const del = raw.days as Record<string, unknown>[];
    delete del[2].estimated_minutes; // day 3 (index 2): omit entirely
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, true);
    const day2 = result.days?.find((d) => d.day === 2);
    const day3 = result.days?.find((d) => d.day === 3);
    assert.equal(day2?.estimated_minutes, 120);
    assert.equal(day3?.estimated_minutes, 120);
  });

  test('5. string exercises becomes a one-item array', () => {
    const raw = makeRawSprint({ 4: { exercises: 'Solve two-sum on LeetCode' } });
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, true);
    const day4 = result.days?.find((d) => d.day === 4);
    assert.deepEqual(day4?.exercises, ['Solve two-sum on LeetCode']);
  });

  test('6. week/week_label are recomputed from day, never trusted from the model', () => {
    const raw = makeRawSprint({ 12: { week: 1, week_label: 'Wrong label' } });
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, true);
    const day12 = result.days?.find((d) => d.day === 12);
    assert.equal(day12?.week, weekForDay(12));
    assert.equal(day12?.week_label, WEEK_LABELS_V3[weekForDay(12)]);
  });

  test('7a. missing required semantic content (learn) fails', () => {
    const raw = makeRawSprint({ 6: { learn: '' } });
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, false);
    assert.ok(result.diagnostic.missingOrMismatchedFields.includes('days[5].learn'));
  });

  test('7b. missing practice/where_to_practice/expected_output/completion_criteria still fails', () => {
    for (const field of ['practice', 'where_to_practice', 'expected_output', 'completion_criteria']) {
      const raw = makeRawSprint({ 7: { [field]: undefined } });
      const result = normalizeInterviewSprintResponse(raw);
      assert.equal(result.ok, false, `expected failure when ${field} is missing`);
      assert.ok(result.diagnostic.missingOrMismatchedFields.some((f) => f.endsWith(`.${field}`)));
    }
  });

  test('7c. an empty exercises array still fails (not silently defaulted with fabricated content)', () => {
    const raw = makeRawSprint({ 8: { exercises: [] } });
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, false);
    assert.ok(result.diagnostic.missingOrMismatchedFields.includes('days[7].exercises'));
  });

  test('8. exactly 30 valid days are required', () => {
    const raw = makeRawSprint();
    (raw.days as unknown[]).pop();
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, false);
    assert.equal(result.diagnostic.dayCount, 29);
  });

  test('8b. exactly 30 valid days on success, sequentially numbered', () => {
    const result = normalizeInterviewSprintResponse(makeRawSprint());
    assert.equal(result.ok, true);
    assert.equal(result.days?.length, 30);
    result.days?.forEach((d, i) => assert.equal(d.day, i + 1));
  });

  test('a stray top-level company-intel-shaped field is ignored, not validated', () => {
    const raw = { ...makeRawSprint(), company_intel: { status: 'verified', facts: ['made up'] } };
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, true);
  });

  test('diagnostic never includes raw content — only key names/counts', () => {
    const raw = makeRawSprint({ 1: { learn: '' } });
    const result = normalizeInterviewSprintResponse(raw);
    assert.equal(result.ok, false);
    const serialized = JSON.stringify(result.diagnostic);
    assert.ok(!serialized.includes('Learn for day'));
    assert.ok(!serialized.includes('Exercise for day'));
  });

  test('normalizeInterviewSprintResponse is synchronous — no I/O/AI call can occur during repair', () => {
    const result = normalizeInterviewSprintResponse(makeRawSprint());
    assert.equal(typeof (result as unknown as { then?: unknown }).then, 'undefined');
  });

  test('the normalization module itself makes no network/model calls (static source check)', () => {
    const src = readFileSync(path.join(__dirname, '..', 'lib', 'roadmap', 'normalizeInterviewSprint.ts'), 'utf8');
    // Real call-risk indicators only — "runInterviewSprint"/"runUpskillingProject"
    // are legitimately mentioned in this module's own docblock prose (explaining
    // who calls it / who builds company_intel), so they're deliberately excluded
    // from this check rather than producing a false positive.
    for (const forbidden of ['fetch(', 'complete(', 'aiplatform.googleapis', 'generativelanguage.googleapis', 'withAIRetry(']) {
      assert.ok(!src.includes(forbidden), `normalizeInterviewSprint.ts must not reference "${forbidden}"`);
    }
  });
});

describe('runInterviewSprint wiring (static source check on lib/ai.ts)', () => {
  const aiSrc = readFileSync(path.join(__dirname, '..', 'lib', 'ai.ts'), 'utf8');

  // Bounds extraction at the next TOP-LEVEL declaration (column 0: "export ",
  // "const ", "function ", or a new "/**" docblock) rather than only the next
  // "export async function" — lib/ai.ts has module-level consts (prompts,
  // schemas) and plain (non-exported) helper functions between exported
  // roadmap functions, which a narrower boundary would incorrectly fold into
  // "this function's body".
  function extractFunctionBody(src: string, exportSignature: string): string {
    const start = src.indexOf(exportSignature);
    assert.ok(start >= 0, `could not find "${exportSignature}" in lib/ai.ts`);
    const rest = src.slice(start + exportSignature.length);
    const boundary = rest.match(/\n(?:export |const |function |\/\*\*)/);
    return boundary ? rest.slice(0, boundary.index) : rest;
  }

  test('9. runInterviewSprint calls complete() exactly once (one model call only)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprint(params: {');
    const completeCalls = (body.match(/\bcomplete\(/g) ?? []).length;
    assert.equal(completeCalls, 1);
  });

  test('runInterviewSprint wires the Gemini responseSchema (geminiResponseSchema)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprint(params: {');
    assert.ok(body.includes('geminiResponseSchema: INTERVIEW_SPRINT_RESPONSE_SCHEMA'));
  });

  test('runInterviewSprint uses normalizeInterviewSprintResponse and never re-calls complete() on failure', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprint(params: {');
    assert.ok(body.includes('normalizeInterviewSprintResponse('));
    const failureBranch = body.slice(body.indexOf('if (!ok || !days)'));
    assert.ok(!failureBranch.includes('complete('));
  });

  test('10. no retry/fallback wrapper is used for runInterviewSprint (only withAIRetry, not withProviderFallbackRetry)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprint(params: {');
    assert.ok(body.includes("withAIRetry('roadmap_interview_sprint'"));
    assert.ok(!body.includes('withProviderFallbackRetry'));
  });

  test('the Gemini schema requires every field except none are marked nullable-optional incorrectly (company_intel is never requested from the model)', () => {
    const schemaSrc = aiSrc.slice(
      aiSrc.indexOf('const INTERVIEW_SPRINT_RESPONSE_SCHEMA'),
      aiSrc.indexOf('export async function runInterviewSprint')
    );
    assert.ok(!schemaSrc.includes('company_intel'));
    assert.ok(schemaSrc.includes("exercises: { type: 'ARRAY', items: { type: 'STRING' } }"));
  });
});
