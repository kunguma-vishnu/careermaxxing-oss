/**
 * Guards against the AUDIT_RESPONSE_SCHEMA class of bug (fixed 2026-07-19)
 * recurring in the Build a Project generation: Gemini's structured-output
 * mode silently omits any field that is not in the schema's `required`
 * list, so every field the prompt asks for must be required — genuinely
 * optional fields (understand, code_or_template_example) are required +
 * nullable, never absent from `required`.
 *
 * Also pins the retry policy for the two expensive project Gemini calls
 * (blueprint: 16k output-token ceiling; block: 12k): attempt 1 at
 * temperature 0, the single retry at 0.2, maxAttempts capped at 2 — a
 * same-temperature retry of a deterministic failure reproduces the same
 * broken output, and a 3rd attempt buys nothing the 2nd didn't try.
 *
 * Source-reading test (same pattern as audit-header-contact-fields.test.ts)
 * because the schema consts are module-private and must stay that way.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../lib/ai.ts'), 'utf8');

/** Every key the PROJECT_DAY_JSON_SHAPE prompt text asks the model for,
 *  except `build` (synthesized locally from build_steps, never model-
 *  authored, deliberately absent from the response schema). */
const PROJECT_DAY_FIELDS = [
  'day',
  'estimated_minutes',
  'today_goal',
  'first_action',
  'understand',
  'learn',
  'build_steps',
  'code_or_template_example',
  'objective',
  'subtasks',
  'expected_artefact',
  'definition_of_done',
  'how_to_verify',
  'if_stuck',
];

function region(startMarker: string, endMarker: string): string {
  const start = src.indexOf(startMarker);
  assert.ok(start >= 0, `marker not found: ${startMarker}`);
  const end = src.indexOf(endMarker, start);
  assert.ok(end > start, `end marker not found after ${startMarker}: ${endMarker}`);
  return src.slice(start, end);
}

describe('lib/ai.ts — PROJECT_DAY_V4_ITEM_SCHEMA required list is complete', () => {
  const schema = region('const PROJECT_DAY_V4_ITEM_SCHEMA', 'const PROJECT_BLUEPRINT_V4_RESPONSE_SCHEMA');

  test('every prompt-requested day field is in required (nullable ones included)', () => {
    // The day schema's own top-level required list is the LAST one in the
    // region (subtasks/if_stuck item schemas have their own earlier lists).
    const matches = schema.match(/required: \[[\s\S]*?\]/g);
    assert.ok(matches && matches.length >= 3, 'expected subtasks, if_stuck, and day-level required lists');
    const dayRequired = matches![matches!.length - 1];
    for (const key of PROJECT_DAY_FIELDS) {
      assert.match(dayRequired, new RegExp(`'${key}'`), `day-level required is missing '${key}'`);
    }
  });

  test('understand and code_or_template_example stay nullable so the model can decline them explicitly', () => {
    assert.match(schema, /understand: \{ type: 'STRING', nullable: true \}/);
    assert.match(schema, /code_or_template_example: \{ type: 'STRING', nullable: true \}/);
  });

  test('prompt JSON shape and schema request the same fields (no prompt/schema drift)', () => {
    const shape = region('const PROJECT_DAY_JSON_SHAPE', 'const PROJECT_BLUEPRINT_V4_SYSTEM');
    for (const key of PROJECT_DAY_FIELDS) {
      assert.match(shape, new RegExp(`"${key}"`), `PROJECT_DAY_JSON_SHAPE is missing "${key}"`);
    }
  });
});

describe('lib/ai.ts — project blueprint/block retry policy (bounded, temperature-varied)', () => {
  const blueprint = region('export async function runProjectSprintBlueprintV4', 'const PROJECT_BLOCK_V4_SYSTEM');
  const block = region('export async function runProjectSprintBlockV4', 'export async function runDualRoadmapV3');

  test('blueprint call: attempt 1 at temperature 0, retry at 0.2, capped at 2 attempts', () => {
    assert.match(blueprint, /temperature: attempt === 1 \? 0 : 0\.2/);
    assert.match(blueprint, /\{ maxAttempts: 2 \}/);
  });

  test('block call: attempt 1 at temperature 0, retry at 0.2, capped at 2 attempts', () => {
    assert.match(block, /temperature: attempt === 1 \? 0 : 0\.2/);
    assert.match(block, /\{ maxAttempts: 2 \}/);
  });
});
