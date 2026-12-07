/**
 * Focused, deterministic tests for lib/roadmap/evidence.ts — the pure
 * completion-validation logic for the Interview Sprint daily-practice
 * system. Covers the product's completion rules exactly: blank/whitespace-
 * only text never counts, a checkbox/status alone never counts, only
 * meaningful saved evidence completes a task, and a day is active/fully
 * complete purely from evidence + the generated plan's track assignments.
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  isFieldMeaningful,
  sanitizeEvidenceFields,
  computeEvidenceStatus,
  completedTrackIdsForDay,
  isDayActive,
  isDayFullyComplete,
  completedTrackCountForDay,
  type EvidenceRow,
} from '../lib/roadmap/evidence.ts';
import { getTrackConfig } from '../lib/roadmap/practiceConfig.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DSA = getTrackConfig('backend_engineer', 'dsa')!;
const BEHAVIOURAL = getTrackConfig('backend_engineer', 'behavioural')!;

function makeRow(overrides: Partial<EvidenceRow> = {}): EvidenceRow {
  return {
    day: 1,
    track_id: 'dsa',
    fields: {},
    status: 'draft',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('isFieldMeaningful', () => {
  test('blank text does not count', () => {
    assert.equal(isFieldMeaningful('', 5), false);
  });
  test('whitespace-only text does not count', () => {
    assert.equal(isFieldMeaningful('    \n\t  ', 5), false);
  });
  test('undefined/null does not count', () => {
    assert.equal(isFieldMeaningful(undefined, 5), false);
    assert.equal(isFieldMeaningful(null, 5), false);
  });
  test('text under the minimum length does not count', () => {
    assert.equal(isFieldMeaningful('ok', 5), false);
  });
  test('meaningful text at/above the minimum length counts', () => {
    assert.equal(isFieldMeaningful('a real answer', 5), true);
  });
});

describe('sanitizeEvidenceFields', () => {
  test('keeps only field ids declared on the track (a single "notes" field)', () => {
    const out = sanitizeEvidenceFields(DSA, { notes: 'My approach and complexity analysis.', not_a_real_field: 'x' });
    assert.equal(out.notes, 'My approach and complexity analysis.');
    assert.equal('not_a_real_field' in out, false);
  });
  test('drops legacy multi-field evidence keys from before the notes-only redesign', () => {
    const out = sanitizeEvidenceFields(DSA, { problem_title_or_url: 'Two Sum', approach: 'Hash map', pseudocode: 'x' });
    assert.deepEqual(out, {});
  });
  test('drops non-string values', () => {
    const out = sanitizeEvidenceFields(DSA, { notes: 123 });
    assert.equal('notes' in out, false);
  });
  test('returns an empty object for non-object input', () => {
    assert.deepEqual(sanitizeEvidenceFields(DSA, null), {});
    assert.deepEqual(sanitizeEvidenceFields(DSA, 'x'), {});
    assert.deepEqual(sanitizeEvidenceFields(DSA, undefined), {});
  });
});

describe('computeEvidenceStatus — completion rules', () => {
  test('a checkbox/status alone does not count — empty fields never complete a task', () => {
    // "Alone" here means: no meaningful field content saved, regardless of
    // any status the client might try to claim — computeEvidenceStatus never
    // reads a client-supplied status at all, only the saved fields.
    assert.equal(computeEvidenceStatus(DSA, {}), 'draft');
  });

  test('saving an empty draft does not count', () => {
    const blankFields = Object.fromEntries(DSA.evidenceFields.map((f) => [f.id, '']));
    assert.equal(computeEvidenceStatus(DSA, blankFields), 'draft');
  });

  test('whitespace-only values across all fields do not count', () => {
    const wsFields = Object.fromEntries(DSA.evidenceFields.map((f) => [f.id, '   ']));
    assert.equal(computeEvidenceStatus(DSA, wsFields), 'draft');
  });

  test('notes below the minimum meaningful length stay draft', () => {
    assert.equal(computeEvidenceStatus(DSA, { notes: 'short note' }), 'draft');
  });

  test('meaningful notes complete the task', () => {
    const complete = {
      notes:
        'Used a hash map of seen values to their indices; O(n) time, O(n) space. Edge cases: empty array, no solution, duplicates. Learned to check the complement before inserting.',
    };
    assert.equal(computeEvidenceStatus(DSA, complete), 'completed');
  });

  test('completion works the same way for a non-DSA track (behavioural)', () => {
    const complete = {
      notes:
        'Situation: our API was timing out. Task: find and fix the bottleneck. Action: profiled and added an index. Result: p99 dropped from 2s to 400ms. Lesson: profile before optimizing.',
    };
    assert.equal(computeEvidenceStatus(BEHAVIOURAL, complete), 'completed');
  });
});

describe('completedTrackIdsForDay / isDayActive / isDayFullyComplete / completedTrackCountForDay', () => {
  const evidence: EvidenceRow[] = [
    makeRow({ day: 1, track_id: 'dsa', status: 'completed' }),
    makeRow({ day: 1, track_id: 'behavioural', status: 'draft' }),
    makeRow({ day: 2, track_id: 'dsa', status: 'completed' }),
    makeRow({ day: 2, track_id: 'cs_fundamentals', status: 'completed' }),
  ];

  test('completedTrackIdsForDay only counts completed rows for that day', () => {
    assert.deepEqual(completedTrackIdsForDay(1, evidence), new Set(['dsa']));
    assert.deepEqual(completedTrackIdsForDay(2, evidence), new Set(['dsa', 'cs_fundamentals']));
    assert.deepEqual(completedTrackIdsForDay(3, evidence), new Set());
  });

  test('a day is active when at least one of its scheduled tracks is completed', () => {
    assert.equal(isDayActive(['dsa', 'behavioural'], evidence, 1), true);
  });

  test('a day is not active when none of its scheduled tracks are completed', () => {
    assert.equal(isDayActive(['lld_hld'], evidence, 1), false);
  });

  test('opening a task / having a draft row alone does not make a day active', () => {
    assert.equal(isDayActive(['behavioural'], evidence, 1), false);
  });

  test('a day is fully complete only when ALL of its scheduled tracks are completed', () => {
    assert.equal(isDayFullyComplete(['dsa', 'behavioural'], evidence, 1), false); // behavioural still draft
    assert.equal(isDayFullyComplete(['dsa'], evidence, 1), true);
    assert.equal(isDayFullyComplete(['dsa', 'cs_fundamentals'], evidence, 2), true);
  });

  test('a day with no scheduled tracks is never "fully complete"', () => {
    assert.equal(isDayFullyComplete([], evidence, 1), false);
  });

  test('completedTrackCountForDay counts distinct completed tracks for that day', () => {
    assert.equal(completedTrackCountForDay(['dsa', 'behavioural'], evidence, 1), 1);
    assert.equal(completedTrackCountForDay(['dsa', 'cs_fundamentals'], evidence, 2), 2);
    assert.equal(completedTrackCountForDay(['lld_hld'], evidence, 1), 0);
  });
});

// ============================ Evidence persists via the API route (static check) ============================

describe('Evidence persistence wiring (static source check on the evidence route)', () => {
  const evidenceRouteSrc = readFileSync(
    path.join(__dirname, '..', 'app', 'api', 'roadmap', 'evidence', 'route.ts'),
    'utf8'
  );

  test('POST sanitizes fields and computes status via the shared service logic, never trusting a client status', () => {
    assert.ok(evidenceRouteSrc.includes('sanitizeEvidenceFields('));
    assert.ok(evidenceRouteSrc.includes('computeEvidenceStatus('));
    assert.ok(!evidenceRouteSrc.includes('body?.status') && !evidenceRouteSrc.includes('body.status'));
  });

  test('completion needs an explicit Mark-complete intent AND server-validated meaningful notes — Save notes alone stays draft', () => {
    assert.ok(evidenceRouteSrc.includes("body?.complete === true"), 'route must read an explicit boolean complete intent');
    assert.ok(
      /wantsComplete \? computeEvidenceStatus\(track, fields\) : 'draft'/.test(evidenceRouteSrc),
      'without the complete intent the saved status must always be draft'
    );
    assert.ok(
      evidenceRouteSrc.includes('Write meaningful notes before marking this task complete.'),
      'a complete intent without meaningful notes must be rejected, not silently downgraded'
    );
  });

  test('POST upserts into the dedicated roadmap_evidence table, not the generated content column', () => {
    assert.ok(evidenceRouteSrc.includes("from('roadmap_evidence')"));
    assert.ok(evidenceRouteSrc.includes('.upsert('));
    // The route DOES read roadmaps.content (read-only, to resolve the
    // current role/track for validation) — it must never WRITE to it.
    assert.ok(!/from\('roadmaps'\)[^;]*\.(upsert|update|insert)\(/.test(evidenceRouteSrc), 'evidence must never write to the roadmaps table');
  });

  test('saving evidence makes zero AI calls', () => {
    assert.ok(!evidenceRouteSrc.includes("from '@/lib/ai'"));
  });
});
