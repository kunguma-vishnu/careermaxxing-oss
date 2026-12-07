/**
 * Focused, deterministic tests for lib/roadmap/normalizeProjectSprint.ts —
 * the local, zero-network repair layer for the Upskilling Project Sprint's
 * Gemini response, added to fix a `schema_mismatch` failure (see
 * UPSKILLING_PROJECT_RESPONSE_SCHEMA + runUpskillingProject in lib/ai.ts).
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { normalizeProjectSprintResponse } from '../lib/roadmap/normalizeProjectSprint.ts';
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
    build: `Build for day ${day}`,
    why_it_matters: 'It matters',
    design_decisions: 'A decision',
    tools: ['Node.js'],
    deliverable: `Deliverable ${day}`,
    completion_criteria: 'Criteria met',
    suggested_commit: `day-${day}: progress`,
    ...overrides,
  };
}

function makeRawPlan(dayOverrides: Record<number, Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    project_title: 'A demo project',
    project_summary: 'A demo summary',
    stack: ['Node.js', 'Postgres'],
    days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => {
      const day = i + 1;
      return makeRawDay(day, dayOverrides[day] ?? {});
    }),
  };
}

describe('normalizeProjectSprintResponse', () => {
  test('1. exact expected shape passes', () => {
    const result = normalizeProjectSprintResponse(makeRawPlan());
    assert.equal(result.ok, true);
    assert.equal(result.plan?.days.length, ROADMAP_DAYS_V3);
    assert.equal(result.diagnostic.missingOrMismatchedFields.length, 0);
  });

  test('2. unwraps a { project_sprint: ... } wrapper', () => {
    const result = normalizeProjectSprintResponse({ project_sprint: makeRawPlan() });
    assert.equal(result.ok, true);
    assert.equal(result.diagnostic.wrapperKey, 'project_sprint');
    assert.equal(result.plan?.days.length, ROADMAP_DAYS_V3);
  });

  test('3. unwraps a { result: ... } wrapper', () => {
    const result = normalizeProjectSprintResponse({ result: makeRawPlan() });
    assert.equal(result.ok, true);
    assert.equal(result.diagnostic.wrapperKey, 'result');
  });

  test('unwraps a { data: ... } wrapper too', () => {
    const result = normalizeProjectSprintResponse({ data: makeRawPlan() });
    assert.equal(result.ok, true);
    assert.equal(result.diagnostic.wrapperKey, 'data');
  });

  test('4. numeric strings normalize for mechanical fields (day/week/estimated_minutes)', () => {
    const raw = makeRawPlan({
      1: { day: '1', week: '1', estimated_minutes: '90' },
    });
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, true);
    const day1 = result.plan?.days.find((d) => d.day === 1);
    assert.ok(day1);
    assert.equal(day1?.estimated_minutes, 90);
    assert.equal(typeof day1?.day, 'number');
    assert.equal(typeof day1?.estimated_minutes, 'number');
  });

  test('5. a missing optional visibility_action still passes', () => {
    const raw = makeRawPlan();
    const days = raw.days as Record<string, unknown>[];
    delete days[0].visibility_action;
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, true);
    assert.equal(result.plan?.days[0].visibility_action, undefined);
  });

  test('6. tools returned as a plain string normalizes to a one-item array', () => {
    const raw = makeRawPlan({ 3: { tools: 'Figma' } });
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, true);
    const day3 = result.plan?.days.find((d) => d.day === 3);
    assert.deepEqual(day3?.tools, ['Figma']);
  });

  test('7a. missing a required semantic field (project_title) still fails', () => {
    const raw = makeRawPlan();
    delete (raw as Record<string, unknown>).project_title;
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, false);
    assert.ok(result.diagnostic.missingOrMismatchedFields.includes('project_title'));
  });

  test('7b. missing a required semantic field (build) on one day still fails', () => {
    const raw = makeRawPlan({ 10: { build: '' } });
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, false);
    assert.ok(result.diagnostic.missingOrMismatchedFields.includes('days[9].build'));
  });

  test('7c. missing learn/deliverable/completion_criteria still fails (not silently defaulted)', () => {
    for (const field of ['learn', 'deliverable', 'completion_criteria']) {
      const raw = makeRawPlan({ 5: { [field]: undefined } });
      const result = normalizeProjectSprintResponse(raw);
      assert.equal(result.ok, false, `expected failure when ${field} is missing`);
      assert.ok(result.diagnostic.missingOrMismatchedFields.some((f) => f.endsWith(`.${field}`)));
    }
  });

  test('8. the resulting sprint has exactly 30 valid days on success', () => {
    const result = normalizeProjectSprintResponse(makeRawPlan());
    assert.equal(result.ok, true);
    assert.equal(result.plan?.days.length, 30);
    result.plan?.days.forEach((d, i) => assert.equal(d.day, i + 1));
  });

  test('fails when fewer than 30 days are present, even after normalization', () => {
    const raw = makeRawPlan();
    (raw.days as unknown[]).pop();
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, false);
    assert.equal(result.diagnostic.dayCount, 29);
  });

  test('mechanical week/week_label are always recomputed from day, never trusted from the model', () => {
    const raw = makeRawPlan({ 10: { week: 1, week_label: 'Wrong label' } });
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, true);
    const day10 = result.plan?.days.find((d) => d.day === 10);
    assert.equal(day10?.week, weekForDay(10));
    assert.equal(day10?.week_label, WEEK_LABELS_V3[weekForDay(10)]);
  });

  test('diagnostic never includes raw content — only key names/counts', () => {
    const raw = makeRawPlan({ 1: { learn: '' } });
    const result = normalizeProjectSprintResponse(raw);
    assert.equal(result.ok, false);
    const serialized = JSON.stringify(result.diagnostic);
    assert.ok(!serialized.includes('A demo project'));
    assert.ok(!serialized.includes('Deliverable'));
  });

  test('9. normalizeProjectSprintResponse is synchronous — no I/O/AI call can occur during repair', () => {
    const result = normalizeProjectSprintResponse(makeRawPlan());
    // A Promise/thenable would indicate async work (e.g. a network call);
    // this function must return a plain object synchronously.
    assert.equal(typeof (result as unknown as { then?: unknown }).then, 'undefined');
  });

  test('9b. the normalization module itself makes no network/model calls (static source check)', () => {
    const src = readFileSync(path.join(__dirname, '..', 'lib', 'roadmap', 'normalizeProjectSprint.ts'), 'utf8');
    for (const forbidden of ['fetch(', 'complete(', 'aiplatform.googleapis', 'generativelanguage.googleapis', 'withAIRetry', 'runUpskillingProject', 'runInterviewSprint']) {
      assert.ok(!src.includes(forbidden), `normalizeProjectSprint.ts must not reference "${forbidden}"`);
    }
  });
});

describe('runUpskillingProject wiring (static source check on lib/ai.ts)', () => {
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

  test('runUpskillingProject calls complete() exactly once (no retry loop on schema mismatch)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runUpskillingProject(params: {');
    const completeCalls = (body.match(/\bcomplete\(/g) ?? []).length;
    assert.equal(completeCalls, 1);
  });

  test('runUpskillingProject wires the Gemini responseSchema (geminiResponseSchema)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runUpskillingProject(params: {');
    assert.ok(body.includes('geminiResponseSchema: UPSKILLING_PROJECT_RESPONSE_SCHEMA'));
  });

  test('runUpskillingProject uses normalizeProjectSprintResponse and never re-calls complete() on failure', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runUpskillingProject(params: {');
    assert.ok(body.includes('normalizeProjectSprintResponse('));
    // Only one `complete(` call total (checked above) already proves no
    // second network call happens on the failure branch below it.
    const failureBranch = body.slice(body.indexOf('if (!ok || !plan)'));
    assert.ok(!failureBranch.includes('complete('));
  });

  test('the Gemini schema marks visibility_action nullable and not required (optional TS field stays optional)', () => {
    const schemaSrc = aiSrc.slice(
      aiSrc.indexOf('const UPSKILLING_PROJECT_RESPONSE_SCHEMA'),
      aiSrc.indexOf('function logRoadmapSchemaMismatch')
    );
    assert.ok(schemaSrc.includes("visibility_action: { type: 'STRING', nullable: true }"));
    // "required" arrays in this schema block must never mention visibility_action.
    const requiredMatches = schemaSrc.match(/required:\s*\[[^\]]*\]/g) ?? [];
    for (const r of requiredMatches) {
      assert.ok(!r.includes('visibility_action'), `visibility_action must not appear in ${r}`);
    }
  });
});
