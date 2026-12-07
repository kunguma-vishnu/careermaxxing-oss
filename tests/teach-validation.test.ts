/**
 * Interview Prep validation/structured-output fix (this patch) — lib/ai.ts
 * (validateTeachProject/validateTeachSection/validateStructuredDiagram,
 * unwrapTeachProjectsArray/attemptTeachJsonRepair, runTeach's
 * schema_mismatch reclassification), lib/aiRetry.ts (withProviderFallbackRetry,
 * unchanged — exercised here only to prove schema_mismatch's existing
 * non-retry contract holds for Interview Prep specifically).
 *
 * Root cause this fixes: a COMPLETE (not truncated)
 * model response that failed runTeach's own JSON/shape validation was
 * previously thrown as the generic retryable `malformed_response` category
 * (via the shared `invalidModelOutput` helper) — burning a full 3-attempt
 * bounded retry against the SAME provider on a deterministic failure a retry
 * is very unlikely to fix, mirroring the exact class of bug already fixed
 * for Job Match's Gemini branch (see tests/gemini-structured-output.test.ts).
 * Since `complete()` already throws `truncated_response` for any genuinely
 * truncated response BEFORE ever returning that text (Gemini
 * finishReason==='MAX_TOKENS'), any
 * parse/shape failure runTeach sees is guaranteed to be on a COMPLETE
 * response — runTeach now classifies every such failure as `schema_mismatch`
 * (non-retryable, no fallback either — see lib/aiRetry.ts), after exactly
 * ONE safe, deterministic JSON-repair attempt.
 *
 * Responsibility of THIS file: prove, via REAL calls to the exported
 * validators/helpers (not just source-text regexes), that (a) a valid
 * well-shaped response parses and validates end-to-end, (b) an invalid
 * OPTIONAL diagram is dropped without invalidating its section, (c) a
 * project with no valid required sections is dropped entirely, (d) a wrong
 * field TYPE (not just a missing field) is rejected the same way, (e) a
 * non-retryable failure category (schema_mismatch) makes exactly ONE
 * attempt through the real withProviderFallbackRetry — never three, and (f)
 * Interview Prep's credit cost is unaffected by any of this (still exactly
 * 2, spent exactly once).
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  validateTeachProject,
  validateTeachSection,
  validateStructuredDiagram,
  unwrapTeachProjectsArray,
  attemptTeachJsonRepair,
  parseModelJson,
  selectInterviewPrepPocs,
} from '../lib/ai.ts';
import { withProviderFallbackRetry } from '../lib/aiRetry.ts';
import { AIError } from '../lib/aiErrors.ts';
import { CREDIT_COSTS } from '../lib/pricing.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

function goodDiagram() {
  return {
    title: 'Request flow',
    description: 'How a request moves through the system.',
    direction: 'horizontal',
    nodes: [
      { id: 'client', label: 'Client', type: 'client' },
      { id: 'api', label: 'API', type: 'service' },
    ],
    edges: [{ from: 'client', to: 'api', label: 'calls' }],
  };
}

function goodSection(overrides: Record<string, unknown> = {}) {
  return {
    title: 'High-level design',
    body: 'Owned the end-to-end design of the reconciliation service.',
    mono: false,
    ...overrides,
  };
}

function goodProject(overrides: Record<string, unknown> = {}) {
  return {
    project: 'Payment Reconciliation Service',
    sections: [goodSection(), goodSection({ title: 'Likely interview questions', body: 'Q: ... A: ...' })],
    ...overrides,
  };
}

describe('valid model response parses and validates end-to-end', () => {
  test('a well-formed top-level array (the shape the model is asked for) round-trips through parseModelJson + unwrapTeachProjectsArray + validateTeachProject', () => {
    const raw = JSON.stringify([goodProject(), goodProject({ project: 'Second Project' })]);
    const parsed = parseModelJson<unknown>(raw);
    const arrayCandidate = unwrapTeachProjectsArray(parsed);
    assert.ok(arrayCandidate);
    assert.equal(arrayCandidate!.length, 2);
    const project = validateTeachProject(arrayCandidate![0], 0);
    assert.ok(project);
    assert.equal(project!.project, 'Payment Reconciliation Service');
    assert.equal(project!.sections!.length, 2);
  });

  test('a section with a well-formed diagram keeps the diagram attached', () => {
    const project = validateTeachProject(goodProject({ sections: [goodSection({ diagram: goodDiagram() })] }), 0);
    assert.ok(project);
    assert.ok(project!.sections![0].diagram);
    assert.equal(project!.sections![0].diagram!.nodes.length, 2);
  });

  test('a model response wrapped in a single-key object (e.g. { "projects": [...] }) is auto-unwrapped rather than rejected', () => {
    const raw = JSON.stringify({ projects: [goodProject()] });
    const parsed = parseModelJson<unknown>(raw);
    const arrayCandidate = unwrapTeachProjectsArray(parsed);
    assert.ok(arrayCandidate);
    assert.equal(arrayCandidate!.length, 1);
  });
});

describe('Phase 2 proposed-POC selection and metadata validation', () => {
  const plannedRealExperience = {
    id: 'real_experience:stable',
    original: 'Maintained the existing service.',
    proposed: 'Led the reviewed migration with exact final wording.',
    kind: 'real_experience' as const,
  };
  const plannedPoc = {
    id: 'proposed_poc:stable',
    original: 'Built reporting workflows.',
    proposed: 'Build the original standalone POC.',
    kind: 'proposed_poc' as const,
    context: 'Create a standalone prototype for the identified gap.',
  };

  test('without any resume review, original Job Match POCs are used and real-experience rewrites are ignored', () => {
    const pocs = selectInterviewPrepPocs([plannedRealExperience, plannedPoc], null);
    assert.deepEqual(pocs, [{
      id: plannedPoc.id,
      final_wording: plannedPoc.proposed,
      kind: 'proposed_poc',
      status: 'unreviewed',
      source_experience: plannedPoc.original,
      context: plannedPoc.context,
    }]);
  });

  test('an edited proposed POC keeps its stable ID and exact reviewed wording', () => {
    const pocs = selectInterviewPrepPocs(
      [plannedRealExperience, plannedPoc],
      [{
        id: plannedPoc.id,
        final_wording: 'My exact edited independent POC wording.',
        kind: 'proposed_poc',
        status: 'edited',
      }],
    );
    assert.equal(pocs.length, 1);
    assert.equal(pocs[0].id, plannedPoc.id);
    assert.equal(pocs[0].final_wording, 'My exact edited independent POC wording.');
    assert.equal(pocs[0].status, 'edited');
  });

  test('a POC rejected from the resume still receives preparation using original Job Match wording', () => {
    const pocs = selectInterviewPrepPocs(
      [plannedRealExperience, plannedPoc],
      [{
        id: plannedRealExperience.id,
        final_wording: plannedRealExperience.proposed,
        kind: 'real_experience',
        status: 'accepted',
      }],
    );
    assert.equal(pocs.length, 1);
    assert.equal(pocs[0].id, plannedPoc.id);
    assert.equal(pocs[0].final_wording, plannedPoc.proposed);
    assert.equal(pocs[0].status, 'unreviewed');
  });

  test('an accepted POC uses original Job Match wording while a real-experience edit remains ignored', () => {
    const pocs = selectInterviewPrepPocs(
      [plannedRealExperience, plannedPoc],
      [
        {
          id: plannedPoc.id,
          final_wording: plannedPoc.proposed,
          kind: 'proposed_poc',
          status: 'accepted',
        },
        {
          id: plannedRealExperience.id,
          final_wording: 'Edited real experience that must not create preparation.',
          kind: 'real_experience',
          status: 'edited',
        },
      ],
    );
    assert.equal(pocs.length, 1);
    assert.equal(pocs[0].final_wording, plannedPoc.proposed);
    assert.equal(pocs[0].status, 'accepted');
  });

  test('a proposed-POC preparation block retains exact Job Match/review metadata', () => {
    const poc = selectInterviewPrepPocs([plannedPoc], null)[0];
    const project = validateTeachProject(
      goodProject({
        project: 'Independent POC — Reporting prototype',
        source_bullet_id: poc.id,
        source_bullet_kind: poc.kind,
        review_status: poc.status,
        final_wording: poc.final_wording,
      }),
      0,
      poc,
    );
    assert.ok(project);
    assert.equal(project!.source_bullet_id, poc.id);
    assert.equal(project!.final_wording, poc.final_wording);
    assert.equal(project!.source_bullet_kind, 'proposed_poc');
    assert.equal(project!.review_status, 'unreviewed');
  });

  test('mismatched or unknown metadata is rejected instead of creating preparation for another bullet', () => {
    const poc = selectInterviewPrepPocs([plannedPoc], null)[0];
    const project = validateTeachProject(
      goodProject({
        project: 'Independent POC — Unknown prototype',
        source_bullet_id: 'proposed_poc:not-reviewed',
        source_bullet_kind: poc.kind,
        review_status: poc.status,
        final_wording: poc.final_wording,
      }),
      0,
      poc,
    );
    assert.equal(project, undefined);
  });

  test('a proposed POC must remain clearly labelled as an independent POC', () => {
    const poc = selectInterviewPrepPocs([plannedPoc], null)[0];
    const metadata = {
      source_bullet_id: poc.id,
      source_bullet_kind: poc.kind,
      review_status: poc.status,
      final_wording: poc.final_wording,
    };
    assert.equal(validateTeachProject(goodProject(metadata), 0, poc), undefined);
    assert.ok(
      validateTeachProject(
        goodProject({ ...metadata, project: 'Independent POC — Customer analytics prototype' }),
        0,
        poc,
      ),
    );
  });
});

describe('an invalid OPTIONAL diagram is dropped without invalidating its section', () => {
  test('a diagram edge referencing a non-existent node id is dropped individually — valid nodes/edges and the section itself survive', () => {
    const badDiagram = { ...goodDiagram(), edges: [{ from: 'client', to: 'nonexistent' }] };
    const section = validateTeachSection(goodSection({ diagram: badDiagram }));
    assert.ok(section);
    assert.equal(section!.title, 'High-level design');
    assert.ok(section!.diagram, 'the diagram survives — only the invalid edge is dropped, valid nodes remain');
    assert.equal(section!.diagram!.edges.length, 0);
    assert.equal(section!.diagram!.nodes.length, 2);
  });

  test('a diagram with every node malformed (so zero valid nodes survive) is dropped entirely; the section keeps its title/body', () => {
    const badDiagram = { ...goodDiagram(), nodes: [{ id: '', label: '' }, {}] };
    const section = validateTeachSection(goodSection({ diagram: badDiagram }));
    assert.ok(section);
    assert.equal(section!.title, 'High-level design');
    assert.equal(section!.diagram, undefined);
  });

  test('a diagram missing nodes entirely is dropped; the section survives', () => {
    const section = validateTeachSection(goodSection({ diagram: { title: 'x', nodes: [], edges: [] } }));
    assert.ok(section);
    assert.equal(section!.diagram, undefined);
  });

  test('a project with one section having a bad diagram and another with a good one keeps both sections, drops only the bad diagram', () => {
    const project = validateTeachProject(
      goodProject({
        sections: [goodSection({ title: 'Bad diagram section', diagram: { title: 'x', nodes: [], edges: [] } }), goodSection({ diagram: goodDiagram() })],
      }),
      0,
    );
    assert.ok(project);
    assert.equal(project!.sections!.length, 2);
    assert.equal(project!.sections![0].diagram, undefined);
    assert.ok(project!.sections![1].diagram);
  });
});

describe('missing required section content is rejected strictly', () => {
  test('a section with no title is dropped', () => {
    assert.equal(validateTeachSection({ body: 'text' }), undefined);
  });

  test('a section with no body is dropped', () => {
    assert.equal(validateTeachSection({ title: 'Title only' }), undefined);
  });

  test('a project whose every section is invalid is dropped entirely (required content, never patched with a placeholder)', () => {
    const project = validateTeachProject(goodProject({ sections: [{ title: 'no body' }, { body: 'no title' }] }), 0);
    assert.equal(project, undefined);
  });

  test('a project with a missing project name is dropped even if sections are fine', () => {
    const project = validateTeachProject({ sections: [goodSection()] }, 0);
    assert.equal(project, undefined);
  });
});

describe('a wrong field TYPE (not just a missing field) is rejected the same way', () => {
  test('project.project as a number (not a string) is rejected', () => {
    assert.equal(validateTeachProject(goodProject({ project: 12345 }), 0), undefined);
  });

  test('section.body as a number (not a string) is rejected', () => {
    assert.equal(validateTeachSection({ title: 'x', body: 42 }), undefined);
  });

  test('section.title as an array (not a string) is rejected', () => {
    assert.equal(validateTeachSection({ title: ['x'], body: 'text' }), undefined);
  });

  test('a diagram whose nodes field is a string, not an array, is rejected', () => {
    assert.equal(validateStructuredDiagram({ title: 'x', nodes: 'not-an-array', edges: [] }), undefined);
  });

  test("project.sections as an object, not an array, degrades to zero sections rather than throwing", () => {
    assert.doesNotThrow(() => validateTeachProject({ project: 'X', sections: { title: 'not an array' } }, 0));
    assert.equal(validateTeachProject({ project: 'X', sections: { title: 'not an array' } }, 0), undefined);
  });
});

describe('an end_turn (complete, non-truncated) schema mismatch does not retry three times', () => {
  test('a schema_mismatch failure makes exactly ONE attempt through withProviderFallbackRetry, never the full 3-attempt bounded-retry budget', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async () => {
        calls++;
        throw new AIError({ category: 'schema_mismatch', message: 'Interview Prep response did not match the expected JSON shape' });
      }),
    );
    assert.equal(calls, 1, 'schema_mismatch must not be retried 3x on the same provider');
  });

  test('a schema_mismatch failure does not fall over to the next provider either (deterministic — the next provider would fail identically)', async () => {
    const attempted: string[] = [];
    await assert.rejects(
      withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async (p) => {
        attempted.push(p);
        throw new AIError({ category: 'schema_mismatch', message: 'deterministic' });
      }),
    );
    assert.deepEqual(attempted, ['primary']);
  });

  test('contrast: a genuinely retryable category (e.g. rate_limited) DOES retry on the same provider before failing over — 4 attempts since the 2026-07-26 rate-limit cap raise', async () => {
    let calls = 0;
    const outcome = await withProviderFallbackRetry({ operation: 'teach' }, ['primary', 'secondary'], async (p) => {
      calls++;
      if (p === 'primary') throw new AIError({ category: 'rate_limited', message: '429', retryAfterMs: 1 });
      return 'secondary result';
    });
    assert.equal(outcome.value, 'secondary result');
    assert.equal(calls, 5, '4 attempts against primary (rate-limit cap), then 1 against secondary');
  });

  test('runTeach source: every validation-failure throw uses schema_mismatch, never invalidModelOutput (which is retryable malformed_response)', () => {
    const src = readSrc('../lib/ai.ts');
    const start = src.indexOf('export async function runTeach(');
    const end = src.indexOf('  onProviderMeta?.(', start);
    const body = src.slice(start, end);
    assert.doesNotMatch(body, /invalidModelOutput\(/);
    assert.match(body, /category: 'schema_mismatch'/);
  });

  test('a JSON parse failure gets exactly one safe repair attempt (trailing-comma strip + reparse) before failing as schema_mismatch', () => {
    const trailingCommaJson = '[{"project": "X", "sections": [{"title": "T", "body": "B",}],}]';
    // parseModelJson itself would throw on this (trailing commas are invalid
    // JSON) — attemptTeachJsonRepair is the one bounded repair pass runTeach
    // falls back to instead of retrying the whole model call.
    assert.throws(() => parseModelJson(trailingCommaJson));
    const repaired = attemptTeachJsonRepair(trailingCommaJson);
    assert.ok(repaired);
    assert.equal(repaired!.length, 1);
  });

  test('a genuinely unrepairable JSON parse failure returns null from attemptTeachJsonRepair (no infinite repair attempts)', () => {
    assert.equal(attemptTeachJsonRepair('not json at all {{{'), null);
  });
});

describe('a successful Interview Prep result remains exactly 2 credits total', () => {
  test('CREDIT_COSTS.teach is still 2 — unaffected by the validation/schema fix', () => {
    assert.equal(CREDIT_COSTS.teach, 2);
  });

  test('app/api/teach/route.ts spends credits exactly once and calls runTeach exactly once, regardless of internal retry/repair behavior', () => {
    const src = readSrc('../app/api/teach/route.ts');
    assert.equal((src.match(/\.rpc\('spend_credits'/g) ?? []).length, 1);
    assert.match(src, /p_amount: CREDIT_COSTS\.teach/);
    assert.equal((src.match(/await runTeach\(/g) ?? []).length, 1);
  });

  test('a schema_mismatch failure still refunds credits exactly once (same catch block as every other failure category)', () => {
    const src = readSrc('../app/api/teach/route.ts');
    assert.equal((src.match(/\.rpc\('refund_credits'/g) ?? []).length, 1);
  });
});
