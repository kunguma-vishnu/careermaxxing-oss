/**
 * Regression tests for the Interview Ready track_id mismatch: Gemini
 * repeatedly returned `track_id: "hld"` for Backend Engineer's design
 * track, whose canonical id in lib/roadmap/practiceConfig.ts is `lld_hld`
 * — an otherwise-valid response that failed normalization and forced a
 * full ~9,000-token regeneration for a single known, safe mismatch.
 *
 * Fix, verified here:
 *   1. lib/roadmap/practiceConfig.ts's `normalizeTrackId` deterministically
 *      resolves known-safe Backend Engineer aliases (hld/lld/lld-hld/
 *      system_design) to the canonical `lld_hld` — zero network calls, no
 *      new track created.
 *   2. lib/roadmap/normalizeInterviewSprintV4.ts applies this BEFORE the
 *      validity check, so a known alias never fails normalization (and
 *      never triggers a retry) — only a genuinely unresolvable id still does.
 *   3. lib/ai.ts's Gemini structured-output schema now constrains
 *      `track_id` to an `enum` of exactly the selected role's track ids.
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { normalizeTrackId, getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';
import { normalizeInterviewSprintV4Response } from '../lib/roadmap/normalizeInterviewSprintV4.ts';
import { buildInterviewSprintV4ResponseSchema } from '../lib/ai.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BACKEND = 'backend_engineer';
const CANONICAL_DESIGN_TRACK = 'lld_hld';
const BACKEND_TRACK_IDS = getPracticeConfig(BACKEND)!.tracks.map((t) => t.id);

describe('normalizeTrackId — deterministic alias resolution (zero network calls)', () => {
  test('"hld" normalizes to the canonical Backend Engineer design track', () => {
    assert.equal(normalizeTrackId(BACKEND, 'hld'), CANONICAL_DESIGN_TRACK);
  });

  test('"lld" normalizes to the same canonical track', () => {
    assert.equal(normalizeTrackId(BACKEND, 'lld'), CANONICAL_DESIGN_TRACK);
  });

  test('"lld/hld" and "system_design" also normalize to the same canonical track', () => {
    assert.equal(normalizeTrackId(BACKEND, 'lld/hld'), CANONICAL_DESIGN_TRACK);
    assert.equal(normalizeTrackId(BACKEND, 'system_design'), CANONICAL_DESIGN_TRACK);
  });

  test('the canonical id itself passes through unchanged', () => {
    assert.equal(normalizeTrackId(BACKEND, CANONICAL_DESIGN_TRACK), CANONICAL_DESIGN_TRACK);
  });

  test('other canonical Backend Engineer track ids are left unchanged', () => {
    for (const id of BACKEND_TRACK_IDS) {
      assert.equal(normalizeTrackId(BACKEND, id), id);
    }
  });

  test('a genuinely unknown id is returned unchanged (never fabricated into an existing track)', () => {
    assert.equal(normalizeTrackId(BACKEND, 'totally_made_up_track'), 'totally_made_up_track');
  });

  test('the alias is scoped to Backend Engineer only — no new track invented for other roles', () => {
    // "hld" has no special meaning for a role that never had this problem —
    // it must not silently map onto some unrelated track for another role.
    assert.equal(normalizeTrackId('frontend_engineer', 'hld'), 'hld');
  });

  test('does not create a new track — every alias target already exists in Backend Engineer\'s practice config', () => {
    const config = getPracticeConfig(BACKEND)!;
    const trackIds = new Set(config.tracks.map((t) => t.id));
    for (const alias of ['hld', 'lld', 'lld/hld', 'system_design']) {
      assert.ok(trackIds.has(normalizeTrackId(BACKEND, alias)), `alias "${alias}" must resolve to an existing track`);
    }
  });
});

function taskWithTrackId(trackId: string) {
  return {
    track_id: trackId,
    title: 'Design a URL shortener',
    question: 'Design a URL shortener that scales to 100M writes/day — cover storage, hashing, and read scaling.',
    topic: 'System Design',
    why_asked: 'Tests architectural trade-off reasoning under load.',
    estimated_minutes: 60,
    completion_criteria: 'You can defend the storage and hashing choices out loud.',
  };
}

/** 30 days, each day one task on a round-robin track, with day 1 overridden. */
function daysWithOverride(overrideTrackId: string, trackIds: string[]) {
  return Array.from({ length: 30 }, (_, i) => {
    const day = i + 1;
    const trackId = day === 1 ? overrideTrackId : trackIds[(day - 1) % trackIds.length];
    return { day, estimated_minutes: 120, tasks: [taskWithTrackId(trackId)] };
  });
}

describe('normalizeInterviewSprintV4Response — known aliases fixed locally, no retry triggered', () => {
  const validTrackIds = new Set(BACKEND_TRACK_IDS);

  test('a response with track_id "hld" normalizes successfully to the canonical track (no failure)', () => {
    const parsed = { days: daysWithOverride('hld', BACKEND_TRACK_IDS) };
    const result = normalizeInterviewSprintV4Response(parsed, validTrackIds, BACKEND);
    assert.equal(result.ok, true, JSON.stringify(result.diagnostic));
    assert.equal(result.days?.[0]?.tasks[0]?.track_id, CANONICAL_DESIGN_TRACK);
  });

  test('a response with track_id "lld" also normalizes successfully', () => {
    const parsed = { days: daysWithOverride('lld', BACKEND_TRACK_IDS) };
    const result = normalizeInterviewSprintV4Response(parsed, validTrackIds, BACKEND);
    assert.equal(result.ok, true);
    assert.equal(result.days?.[0]?.tasks[0]?.track_id, CANONICAL_DESIGN_TRACK);
  });

  test('a response already using the canonical track_id is unaffected', () => {
    const parsed = { days: daysWithOverride(CANONICAL_DESIGN_TRACK, BACKEND_TRACK_IDS) };
    const result = normalizeInterviewSprintV4Response(parsed, validTrackIds, BACKEND);
    assert.equal(result.ok, true);
    assert.equal(result.days?.[0]?.tasks[0]?.track_id, CANONICAL_DESIGN_TRACK);
  });

  test('an unknown id that cannot be safely mapped still fails validation (never silently accepted)', () => {
    const parsed = { days: daysWithOverride('networking_and_protocols', BACKEND_TRACK_IDS) };
    const result = normalizeInterviewSprintV4Response(parsed, validTrackIds, BACKEND);
    assert.equal(result.ok, false);
    assert.ok(result.diagnostic.missingOrMismatchedFields.some((f) => f.includes('track_id')));
  });

  test('the fix never calls a model — normalizeInterviewSprintV4.ts has no lib/ai import', () => {
    const src = readFileSync(path.join(__dirname, '..', 'lib/roadmap/normalizeInterviewSprintV4.ts'), 'utf8');
    assert.ok(!src.includes("from '@/lib/ai'"));
    assert.ok(!src.includes('complete('));
  });
});

describe('buildInterviewSprintV4ResponseSchema — track_id enum exposes only the role\'s valid ids', () => {
  test('the enum contains exactly the given track ids, nothing more and nothing less', () => {
    const schema = buildInterviewSprintV4ResponseSchema(BACKEND_TRACK_IDS);
    const trackIdSchema = schema.properties.days.items.properties.tasks.items.properties.track_id as {
      type: string;
      enum: string[];
    };
    assert.deepEqual(new Set(trackIdSchema.enum), new Set(BACKEND_TRACK_IDS));
    assert.equal(trackIdSchema.type, 'STRING');
  });

  test('a different role gets a different, correctly-scoped enum', () => {
    const frontendTrackIds = getPracticeConfig('frontend_engineer')!.tracks.map((t) => t.id);
    const schema = buildInterviewSprintV4ResponseSchema(frontendTrackIds);
    const trackIdSchema = schema.properties.days.items.properties.tasks.items.properties.track_id as { enum: string[] };
    assert.deepEqual(new Set(trackIdSchema.enum), new Set(frontendTrackIds));
    assert.ok(!trackIdSchema.enum.includes(CANONICAL_DESIGN_TRACK), 'frontend schema must not expose backend-only track ids');
  });

  test('runInterviewSprintV4 builds the schema dynamically per-call rather than using a static constant', () => {
    const aiSrc = readFileSync(path.join(__dirname, '..', 'lib/ai.ts'), 'utf8');
    assert.ok(aiSrc.includes('geminiResponseSchema: buildInterviewSprintV4ResponseSchema(Array.from(validTrackIds))'));
  });
});

describe('the prompt tells Gemini the exact allowed track ids and to copy them exactly (static source check)', () => {
  const aiSrc = readFileSync(path.join(__dirname, '..', 'lib/ai.ts'), 'utf8');

  test('the user message includes an explicit ALLOWED track_id VALUES list', () => {
    assert.match(aiSrc, /ALLOWED track_id VALUES.*trackIdList\(practiceConfig\)/);
  });

  test('the system prompt instructs copying ids exactly and warns against renaming (e.g. "hld" for "lld_hld")', () => {
    const promptStart = aiSrc.indexOf('const INTERVIEW_SPRINT_V4_SYSTEM');
    // Window sized to cover the full system prompt (the progressive-sequence
    // paragraph added 2026-07-19 lengthened it).
    const promptSlice = aiSrc.slice(promptStart, promptStart + 8000);
    assert.match(promptSlice, /COPIED EXACTLY/);
    assert.match(promptSlice, /"hld"/);
  });
});

describe('unrelated generation stays unchanged (questions, resource ids, project generation, strategy, persistence)', () => {
  const aiSrc = readFileSync(path.join(__dirname, '..', 'lib/ai.ts'), 'utf8');
  const routeSrc = readFileSync(path.join(__dirname, '..', 'app/api/roadmap/route.ts'), 'utf8');
  const projectProgressRouteSrc = readFileSync(
    path.join(__dirname, '..', 'app/api/roadmap/project-progress/route.ts'),
    'utf8'
  );

  test('runRoadmapStrategy and runUpskillingProjectV4 are untouched by this fix', () => {
    assert.match(aiSrc, /export async function runRoadmapStrategy\(/);
    assert.match(aiSrc, /export async function runUpskillingProjectV4\(/);
    assert.ok(aiSrc.includes("withAIRetry('roadmap_upskilling_project_v4'"));
  });

  test('isVagueQuestion and resource_id validation are still present and untouched', () => {
    const validateSrc = readFileSync(path.join(__dirname, '..', 'lib/roadmap/validate.ts'), 'utf8');
    assert.match(validateSrc, /export function isVagueQuestion/);
    assert.match(validateSrc, /unresolvable resource_id/);
  });

  test('roadmap generation/regeneration route and project-progress persistence route are untouched', () => {
    assert.ok(routeSrc.includes('runDualRoadmapV4'));
    assert.ok(projectProgressRouteSrc.includes('set_roadmap_progress_flag'));
  });
});
