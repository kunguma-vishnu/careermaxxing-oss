/**
 * Gemini structured-output fix — lib/ai.ts (Gemini branch of `complete()`,
 * MATCH_RESPONSE_SCHEMA), lib/aiErrors.ts (`schema_mismatch` category).
 *
 * Superseded/refined by the later per-feature Gemini model-routing patch
 * (see tests/gemini-model-routing.test.ts): `complete()` now takes a single
 * options object (not positional onUsage/providerOverride/geminiResponseSchema
 * args), Gemini's output-token cap is split into GEMINI_COMPLEX_MAX_OUTPUT_TOKENS/
 * GEMINI_LIGHT_MAX_OUTPUT_TOKENS (no single GEMINI_MAX_OUTPUT_TOKENS anymore),
 * GEMINI_MODEL (lib/pricing.ts) was replaced by COMPLEX_GEMINI_MODEL/
 * LIGHT_GEMINI_MODEL, and the dev-only diagnostic log was tightened to never
 * include generated content (no response-text preview) — this file's
 * assertions reflect that current shape, not the original one-shot fix.
 *
 * Responsibility of THIS file: prove (a) responseMimeType stays
 * "application/json" and a Gemini-compatible responseSchema is built for Job
 * Match specifically (not a prompt change — a separate shape constraint),
 * (b) empty candidates / safety blocks / MAX_TOKENS / schema-mismatch are
 * each handled distinctly, (c) a genuinely truncated-or-empty response stays
 * in the retryable `malformed_response` category while a complete-but-
 * unparseable response is reclassified to the non-retryable
 * `schema_mismatch` category, and (d) the schema_mismatch error message
 * itself never embeds a slice of the generated content.
 *
 * Pure-logic tests run the actual exported helpers; everything else is a
 * structural guard over the source, matching this repo's established
 * no-DOM/no-live-network test pattern (see tests/cover-letter.test.ts,
 * tests/job-scan-target-fit.test.ts).
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');
const aiSrc = readSrc('../lib/ai.ts');

describe('lib/aiErrors.ts — schema_mismatch is a new, non-retryable category', () => {
  const src = readSrc('../lib/aiErrors.ts');

  test('schema_mismatch is a valid AIFailureCategory', () => {
    assert.match(src, /\|\s*'schema_mismatch'/);
  });

  test('schema_mismatch is deliberately excluded from RETRYABLE_CATEGORIES', () => {
    const start = src.indexOf('const RETRYABLE_CATEGORIES');
    const end = src.indexOf(']);', start);
    const region = src.slice(start, end);
    assert.doesNotMatch(region, /'schema_mismatch'/);
  });

  test('malformed_response remains retryable (truncated/empty responses still get a fresh attempt)', () => {
    const start = src.indexOf('const RETRYABLE_CATEGORIES');
    const end = src.indexOf(']);', start);
    const region = src.slice(start, end);
    assert.match(region, /'malformed_response'/);
  });
});

describe('Gemini generationConfig — responseMimeType + responseSchema', () => {
  test('responseMimeType is still "application/json"', () => {
    assert.match(aiSrc, /responseMimeType: 'application\/json'/);
  });

  test('responseSchema is threaded from an optional geminiResponseSchema option, only when provided', () => {
    assert.match(aiSrc, /geminiResponseSchema\?: Record<string, unknown>;/);
    assert.match(aiSrc, /\.\.\.\(geminiResponseSchema \? \{ responseSchema: geminiResponseSchema \} : \{\}\)/);
  });
});

describe('MATCH_RESPONSE_SCHEMA — Gemini-compatible schema for Job Match, wired only into runMatch', () => {
  test("the schema exists and uses Gemini's uppercase OpenAPI-subset type strings", () => {
    const start = aiSrc.indexOf('const MATCH_RESPONSE_SCHEMA');
    const end = aiSrc.indexOf('const MATCH_SYSTEM');
    const region = aiSrc.slice(start, end);
    assert.ok(region.length > 0, 'expected to find MATCH_RESPONSE_SCHEMA before MATCH_SYSTEM');
    assert.match(region, /type: 'OBJECT'/);
    assert.match(region, /type: 'ARRAY'/);
    assert.match(region, /type: 'STRING'/);
    assert.match(region, /type: 'INTEGER'/);
  });

  test('only the always-present fields are `required` — band-gated/removed fields are optional, nullable, or absent entirely', () => {
    const start = aiSrc.indexOf('const MATCH_RESPONSE_SCHEMA');
    const end = aiSrc.indexOf('const MATCH_SYSTEM');
    const region = aiSrc.slice(start, end);
    const requiredMatch = region.match(/required: \[\s*([\s\S]*?)\s*\],\s*\};/);
    assert.ok(requiredMatch, 'expected a top-level required: [...] list');
    const required = requiredMatch![1];
    for (const field of ['job_title', 'company', 'role_family', 'match_score', 'summary', 'major_gaps', 'ai_readiness']) {
      assert.ok(required.includes(`'${field}'`), `expected "${field}" in the required list`);
    }
    // Token-efficiency redesign: gaps/keywords_missing/ats/bullets/
    // bullet_improvements/target_fit_analysis were removed from the schema
    // entirely (never requested from the model for new runs — they persist
    // only as optional legacy MatchResult fields, force-emptied in code).
    for (const removed of ['gaps', 'keywords_missing', 'ats', 'bullets', 'bullet_improvements', 'target_fit_analysis']) {
      assert.doesNotMatch(region, new RegExp(`\\b${removed}: \\{`), `"${removed}" must not appear as a schema property — it was removed in the token-efficiency redesign`);
    }
    // 2026-07-25 fix: the two potential SCORES moved into `required` (while
    // staying nullable) after a live finishReason-STOP Gemini response
    // simply omitted capability_potential_after_proof — constrained decoding
    // treats non-required fields as freely omittable (the documented
    // AUDIT_RESPONSE_SCHEMA bug class). required + nullable = the key must
    // be EMITTED, but may be null where the band rules call for it. See
    // tests/match-gemini-hardening.test.ts.
    for (const requiredNullable of ['resume_positioning_potential', 'capability_potential_after_proof', 'cover_letter']) {
      assert.ok(required.includes(`'${requiredNullable}'`), `"${requiredNullable}" must be in the required list (required + nullable, 2026-07-25 fix)`);
    }
    // These stay genuinely optional: empty arrays are their legitimate
    // common case, never a failure.
    for (const bandGated of ['proof_assignments', 'project_transformations']) {
      assert.ok(!required.includes(`'${bandGated}'`), `band-gated field "${bandGated}" must NOT be in the top-level required list`);
    }
  });

  test('resume_positioning_potential and capability_potential_after_proof are nullable integers', () => {
    assert.match(aiSrc, /resume_positioning_potential: \{ type: 'INTEGER', nullable: true \}/);
    assert.match(aiSrc, /capability_potential_after_proof: \{ type: 'INTEGER', nullable: true \}/);
  });

  test('cover_letter is a nullable object (target_fit_analysis no longer exists in the compact schema)', () => {
    const start = aiSrc.indexOf('cover_letter: {');
    const region = aiSrc.slice(start, start + 200);
    assert.match(region, /nullable: true/);
    const schemaStart = aiSrc.indexOf('const MATCH_RESPONSE_SCHEMA');
    const schemaEnd = aiSrc.indexOf('const MATCH_SYSTEM');
    assert.doesNotMatch(aiSrc.slice(schemaStart, schemaEnd), /target_fit_analysis/);
  });

  test('the schema is only passed into complete() from runMatch — no other runX() call site wires a Gemini response schema', () => {
    const completeCalls = [...aiSrc.matchAll(/await complete\(/g)];
    assert.ok(completeCalls.length >= 5, 'expected multiple complete() call sites across runX() functions');
    const withSchema = [...aiSrc.matchAll(/await complete\([\s\S]{0,400}?MATCH_RESPONSE_SCHEMA/g)];
    assert.equal(withSchema.length, 1, 'MATCH_RESPONSE_SCHEMA should be threaded into exactly one complete() call');
  });

  test('runMatch passes MATCH_RESPONSE_SCHEMA inside the options object to complete()', () => {
    const start = aiSrc.indexOf('export async function runMatch(');
    const end = aiSrc.indexOf('// ============================== TEACH');
    const region = aiSrc.slice(start, end);
    assert.match(region, /complete\(MATCH_SYSTEM,[\s\S]*?geminiResponseSchema: MATCH_RESPONSE_SCHEMA,[\s\S]*?\}\);/);
  });
});

describe('Gemini branch — distinct handling for empty candidates, safety blocks, MAX_TOKENS, schema mismatch', () => {
  const geminiStart = aiSrc.indexOf('// Gemini REST API');
  const geminiRegion = aiSrc.slice(geminiStart);

  test('empty candidates array is checked explicitly, before assuming candidate[0] exists', () => {
    assert.match(geminiRegion, /!Array\.isArray\(data\?\.candidates\)\s*\|\|\s*data\.candidates\.length === 0/);
  });

  test('safety blocks are detected via promptFeedback.blockReason OR a set of safety-related finishReason values', () => {
    assert.match(aiSrc, /const GEMINI_SAFETY_FINISH_REASONS = new Set\(\[\s*'SAFETY',\s*'PROHIBITED_CONTENT',\s*'SPII',\s*'BLOCKLIST',?\s*\]\);/);
    assert.match(geminiRegion, /GEMINI_SAFETY_FINISH_REASONS\.has\(finishReason \?\? ''\)/);
  });

  test('MAX_TOKENS is captured as its own boolean and is thrown as truncated_response — a truncated response is NEVER returned for downstream parsing', () => {
    // Superseded by the truncation-handling fix (see tests/ai-reliability.test.ts):
    // the original one-shot fix let a MAX_TOKENS response fall through as
    // partial text for parseModelJson to "salvage" — that is exactly what let
    // a truncated response silently pass as a complete, successful match
    // (the 58/58/58 incident). MAX_TOKENS is now thrown immediately, before
    // any parse attempt.
    assert.match(geminiRegion, /const hitMaxTokens = finishReason === 'MAX_TOKENS';/);
    assert.doesNotMatch(geminiRegion, /if \(hitMaxTokens\) return text;/);
    const hitIdx = geminiRegion.indexOf('const hitMaxTokens');
    const ifIdx = geminiRegion.indexOf('if (hitMaxTokens)', hitIdx);
    // 700 (not 300): the 2026-07-25 truncation fix added an explanatory
    // comment (thinking tokens share the budget) inside this block, above
    // the throw.
    const region = geminiRegion.slice(ifIdx, ifIdx + 700);
    assert.match(region, /category: 'truncated_response'/);
  });

  test('a complete (non-truncated) response that fails to parse as JSON is reclassified as schema_mismatch, not malformed_response', () => {
    const tryIdx = geminiRegion.indexOf('try {');
    assert.ok(tryIdx > -1);
    const parseIdx = geminiRegion.indexOf('parseModelJson(text);', tryIdx);
    assert.ok(parseIdx > -1, 'expected a probe parseModelJson(text) call guarding the schema_mismatch reclassification');
    const region = geminiRegion.slice(parseIdx, parseIdx + 300);
    assert.match(region, /category: 'schema_mismatch'/);
  });

  test('the truncated_response throw happens strictly BEFORE the schema_mismatch check — truncation is never given a chance to be misclassified as schema_mismatch', () => {
    const maxTokensIdx = geminiRegion.indexOf("const hitMaxTokens = finishReason === 'MAX_TOKENS';");
    const truncatedThrowIdx = geminiRegion.indexOf("category: 'truncated_response'");
    const schemaMismatchIdx = geminiRegion.indexOf("category: 'schema_mismatch'");
    assert.ok(maxTokensIdx > -1 && truncatedThrowIdx > maxTokensIdx && schemaMismatchIdx > truncatedThrowIdx);
  });

  test('an empty/missing text field still throws malformed_response (retryable) — the empty case is unaffected by schema_mismatch', () => {
    const notTextIdx = geminiRegion.indexOf('if (!text) {');
    const region = geminiRegion.slice(notTextIdx, notTextIdx + 200);
    assert.match(region, /category: 'malformed_response'/);
  });

  test('the schema_mismatch error message never embeds a slice of the generated content (finishReason only)', () => {
    const idx = geminiRegion.indexOf("category: 'schema_mismatch'");
    const region = geminiRegion.slice(idx, idx + 200);
    assert.match(region, /message: `Gemini response did not match the expected JSON shape \(finishReason: \$\{finishReason \?\? 'unknown'\}\)`,/);
    assert.doesNotMatch(region, /\$\{text\}|sanitizeForDevLog/);
  });
});

describe('scope discipline — prompts and prompt-adjacent behavior untouched by the schema addition', () => {
  test('MATCH_SYSTEM prompt text is unchanged by this fix — the new schema is a SEPARATE constant, never spliced into the prompt string', () => {
    const matchSystemStart = aiSrc.indexOf('const MATCH_SYSTEM = `');
    const matchSystemDecl = aiSrc.slice(matchSystemStart, matchSystemStart + 200);
    assert.doesNotMatch(matchSystemDecl, /MATCH_RESPONSE_SCHEMA/);
  });

  test('complete() has a single request path — the Gemini REST call', () => {
    const start = aiSrc.indexOf('async function complete(');
    const region = aiSrc.slice(start, aiSrc.indexOf('// Gemini REST API', start));
    assert.doesNotMatch(region, /if \(p === '/);
  });
});
