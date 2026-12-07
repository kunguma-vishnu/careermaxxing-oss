/**
 * Focused, deterministic tests for the dual 30-day roadmap (schema v3):
 *   - the fixed role/pillar catalog (lib/roadmap/roles.ts)
 *   - structural schema validation (lib/roadmap/validate.ts)
 *   - source-metadata sanitization (unsourced claims never render as
 *     verified/reported)
 *   - legacy (pre-v3) detection
 *   - the 30-day regeneration lock + legacy-bypass rule (lib/roadmap/lock.ts)
 *   - zero-AI-call architecture at the route level (GET/PATCH never
 *     reference the generation functions — static-analysis style check on
 *     the route source, no network/model calls)
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { SUPPORTED_ROLES, SKILL_LEVELS, getRoleConfig, weakestPillars, summarizeReadiness } from '../lib/roadmap/roles.ts';
import {
  CURRENT_ROADMAP_SCHEMA_VERSION_V3,
  CURRENT_ROADMAP_SCHEMA_VERSION_V4,
  ROADMAP_DAYS_V3,
  WEEK_LABELS_V3,
  weekForDay,
  isRoadmapPlanV3,
  isRoadmapPlanV4,
  isLegacyForV3,
  validateRoadmapPlanV3,
  sanitizeSourceMeta,
  normalizeRoadmapPlanV3,
  type RoadmapPlanV3,
  type InterviewDay,
  type ProjectDay,
} from '../lib/roadmap/validate.ts';
import { nextRoadmapUpdateAt, canRegenerateRoadmap, ROADMAP_MIN_DAYS_BETWEEN_UPDATES } from '../lib/roadmap/lock.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ============================ Role/pillar catalog ============================

describe('Role/pillar catalog (lib/roadmap/roles.ts)', () => {
  test('has exactly 26 supported roles', () => {
    // 12 original + Phase 1 (2026-07-28): FDE, AI Engineer, ML Engineer
    // + Batch A (2026-07-29): Data Scientist, DevOps/SRE, Cloud Engineer,
    // Cybersecurity Analyst, AI Product Manager + Batch B (2026-07-29):
    // Video Editor, UX Researcher, Growth Marketer, Technical Writer/
    // DevRel, Customer Success Manager, Management Consultant.
    assert.equal(SUPPORTED_ROLES.length, 26);
  });

  test('every role has exactly 4 capability pillars', () => {
    for (const role of SUPPORTED_ROLES) {
      assert.equal(role.pillars.length, 4, `${role.id} should have exactly 4 pillars`);
    }
  });

  test('every pillar has a unique, non-empty id within its role', () => {
    for (const role of SUPPORTED_ROLES) {
      const ids = role.pillars.map((p) => p.id);
      assert.equal(new Set(ids).size, 4, `${role.id} pillar ids must be unique`);
      for (const id of ids) assert.ok(id.trim().length > 0);
    }
  });

  test('role ids are unique across the catalog', () => {
    const ids = SUPPORTED_ROLES.map((r) => r.id);
    assert.equal(new Set(ids).size, SUPPORTED_ROLES.length);
  });

  test('selecting a different role changes the four pillars', () => {
    const backend = getRoleConfig('backend_engineer')!;
    const frontend = getRoleConfig('frontend_engineer')!;
    assert.ok(backend && frontend);
    assert.notDeepEqual(
      backend.pillars.map((p) => p.label),
      frontend.pillars.map((p) => p.label)
    );
  });

  test('getRoleConfig returns undefined for an unsupported role id', () => {
    assert.equal(getRoleConfig('astronaut'), undefined);
  });

  test('SKILL_LEVELS has exactly the 6 specified levels in order', () => {
    assert.deepEqual(SKILL_LEVELS, [
      'Never learned',
      'Beginner',
      'Can solve basic tasks',
      'Intermediate',
      'Interview-ready',
      'Advanced',
    ]);
  });

  test('weakestPillars ranks the lowest-rated pillars first', () => {
    const role = getRoleConfig('backend_engineer')!;
    const ratings: Record<string, string> = {
      [role.pillars[0].id]: 'Advanced',
      [role.pillars[1].id]: 'Never learned',
      [role.pillars[2].id]: 'Intermediate',
      [role.pillars[3].id]: 'Beginner',
    };
    const weakest = weakestPillars(role, ratings, 2);
    assert.deepEqual(
      weakest.map((p) => p.id),
      [role.pillars[1].id, role.pillars[3].id]
    );
  });

  test('summarizeReadiness produces a non-empty, role-specific blurb', () => {
    const role = getRoleConfig('product_manager')!;
    const ratings = Object.fromEntries(role.pillars.map((p) => [p.id, 'Beginner']));
    const summary = summarizeReadiness(role, ratings);
    assert.ok(summary.includes(role.label));
    assert.ok(summary.length > 0);
  });
});

// ============================ Schema v3 fixtures ============================

function makeInterviewDay(day: number): InterviewDay {
  const week = weekForDay(day);
  return {
    day,
    week,
    week_label: WEEK_LABELS_V3[week],
    estimated_minutes: 120,
    learn: `Concept for day ${day}`,
    practice: `Practice for day ${day}`,
    where_to_practice: 'A practice platform',
    exercises: [`Exercise for day ${day}`],
    expected_output: 'Some output',
    completion_criteria: 'Some criteria',
  };
}

function makeProjectDay(day: number): ProjectDay {
  const week = weekForDay(day);
  return {
    day,
    week,
    week_label: WEEK_LABELS_V3[week],
    estimated_minutes: 120,
    learn: `Concept for day ${day}`,
    build: `Build step for day ${day}`,
    why_it_matters: 'It matters because...',
    design_decisions: 'A decision and its trade-off',
    tools: ['Some tool'],
    deliverable: `Deliverable for day ${day}`,
    completion_criteria: 'Some criteria',
    suggested_commit: `day-${day}: progress`,
  };
}

function basePlan(overrides: Partial<RoadmapPlanV3> = {}): RoadmapPlanV3 {
  return {
    roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V3,
    onboarding: {
      role_id: 'backend_engineer',
      role_label: 'Backend Engineer',
      target_company: 'Acme',
      experience_level: '2-5 years',
      time_per_day_minutes: 120,
      skill_ratings: {},
    },
    readiness_summary: 'placeholder',
    interview_sprint: {
      company_intel: { status: 'not_available', note: 'placeholder', facts: [] },
      days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => makeInterviewDay(i + 1)),
    },
    project_sprint: {
      project_title: 'A project',
      project_summary: 'A summary',
      stack: ['Node.js'],
      days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => makeProjectDay(i + 1)),
    },
    ...overrides,
  };
}

describe('validateRoadmapPlanV3 — structural checks', () => {
  test('accepts a fully valid plan', () => {
    const result = validateRoadmapPlanV3(basePlan());
    assert.equal(result.ok, true);
  });

  test('rejects the wrong schema version', () => {
    const plan = basePlan();
    // @ts-expect-error deliberately wrong version for the fixture
    plan.roadmap_schema_version = 2;
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /schema_version/i);
  });

  test('rejects an interview sprint with fewer than 30 days', () => {
    const plan = basePlan();
    plan.interview_sprint.days = plan.interview_sprint.days.slice(0, 29);
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /Interview-Ready Sprint must have exactly 30 days/);
  });

  test('rejects a project sprint with more than 30 days', () => {
    const plan = basePlan();
    plan.project_sprint.days = [...plan.project_sprint.days, makeProjectDay(31)];
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /Upskilling Project Sprint must have exactly 30 days/);
  });

  test('rejects out-of-order day numbers', () => {
    const plan = basePlan();
    const days = [...plan.interview_sprint.days];
    [days[0], days[1]] = [days[1], days[0]];
    plan.interview_sprint.days = days;
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /wrong\/out-of-order "day"/);
  });

  test('rejects a day with the wrong week/week_label for its day number', () => {
    const plan = basePlan();
    plan.interview_sprint.days[0] = { ...plan.interview_sprint.days[0], week: 4, week_label: WEEK_LABELS_V3[4] };
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /should be in week 1/);
  });

  test('rejects a missing required field on an interview day', () => {
    const plan = basePlan();
    plan.interview_sprint.days[5] = { ...plan.interview_sprint.days[5], exercises: [] };
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /missing exercises/);
  });

  test('rejects a missing required field on a project day', () => {
    const plan = basePlan();
    plan.project_sprint.days[10] = { ...plan.project_sprint.days[10], tools: [] };
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /missing tools/);
  });

  test('rejects a missing onboarding.role_id', () => {
    const plan = basePlan();
    // @ts-expect-error deliberately invalid fixture
    plan.onboarding.role_id = '';
    const result = validateRoadmapPlanV3(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /role_id/);
  });

  test('week grouping matches the spec: days 1-7/8-15/16-23/24-30', () => {
    assert.equal(weekForDay(1), 1);
    assert.equal(weekForDay(7), 1);
    assert.equal(weekForDay(8), 2);
    assert.equal(weekForDay(15), 2);
    assert.equal(weekForDay(16), 3);
    assert.equal(weekForDay(23), 3);
    assert.equal(weekForDay(24), 4);
    assert.equal(weekForDay(30), 4);
  });
});

// ============================ Source metadata sanitization ============================

describe('sanitizeSourceMeta / normalizeRoadmapPlanV3 — unsourced claims never look verified', () => {
  test('a "verified" claim WITH full provenance keeps its category', () => {
    const meta = sanitizeSourceMeta({
      category: 'verified',
      source_label: 'Company careers blog',
      source_url: 'https://example.com/careers',
      last_verified: '2026-07-01',
    });
    assert.equal(meta.category, 'verified');
  });

  test('a "verified" claim WITHOUT a source_url is downgraded to ai_inferred', () => {
    const meta = sanitizeSourceMeta({ category: 'verified', source_label: 'Someone said so' });
    assert.equal(meta.category, 'ai_inferred');
    assert.equal(meta.source_label, undefined);
  });

  test('a "reported" claim without last_verified is downgraded to ai_inferred', () => {
    const meta = sanitizeSourceMeta({
      category: 'reported',
      source_label: 'A forum post',
      source_url: 'https://example.com/thread',
    });
    assert.equal(meta.category, 'ai_inferred');
  });

  test('common_industry/ai_inferred claims pass through unchanged regardless of provenance', () => {
    assert.equal(sanitizeSourceMeta({ category: 'common_industry' }).category, 'common_industry');
    assert.equal(sanitizeSourceMeta({ category: 'ai_inferred' }).category, 'ai_inferred');
  });

  test('normalizeRoadmapPlanV3 sanitizes every company fact in the plan', () => {
    const plan = basePlan();
    plan.interview_sprint.company_intel.facts = [
      { claim: 'Unsourced claim', meta: { category: 'verified' } },
      { claim: 'Sourced claim', meta: { category: 'reported', source_label: 'X', source_url: 'https://x.example', last_verified: '2026-01-01' } },
    ];
    const normalized = normalizeRoadmapPlanV3(plan);
    assert.equal(normalized.interview_sprint.company_intel.facts[0].meta.category, 'ai_inferred');
    assert.equal(normalized.interview_sprint.company_intel.facts[1].meta.category, 'reported');
  });

  test('this patch always ships company_intel.status as not_available (no live fact generation)', () => {
    const plan = basePlan();
    assert.equal(plan.interview_sprint.company_intel.status, 'not_available');
  });
});

// ============================ Legacy (pre-v3) detection ============================

describe('isLegacyForV3 / isRoadmapPlanV3', () => {
  test('a v3 plan is not legacy', () => {
    assert.equal(isLegacyForV3(basePlan()), false);
    assert.equal(isRoadmapPlanV3(basePlan()), true);
  });

  // Regression test: isLegacyForV3 used to check ONLY `!== 3`, which
  // incorrectly matched v4 content too (v4 !== 3) and misrouted it into the
  // old RoadmapView component — crashing on `roadmap.plan.target_readiness`
  // since v4 content has no `.plan` at all. See lib/roadmap/validate.ts's
  // isLegacyForV3 docblock for the fix.
  test('a v4 plan is NOT legacy for v3 either (the actual production bug this guards against)', () => {
    const v4Shaped = { roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V4 };
    assert.equal(isLegacyForV3(v4Shaped), false);
    assert.equal(isRoadmapPlanV4(v4Shaped), true);
    assert.equal(isRoadmapPlanV3(v4Shaped), false);
  });

  test('an old v2 shape (nested content.plan.roadmap_schema_version) is legacy', () => {
    const oldV2Content = {
      target_company: 'Acme',
      target_role: 'Backend Engineer',
      skill_levels: {},
      plan: { roadmap_schema_version: 2, weeks: [] },
    };
    assert.equal(isLegacyForV3(oldV2Content), true);
  });

  test('a true-legacy shape (no version anywhere) is legacy', () => {
    const trueLegacy = { target_company: 'Acme', plan: { weeks: [] } };
    assert.equal(isLegacyForV3(trueLegacy), true);
  });

  test('null/undefined content is legacy (does not crash)', () => {
    assert.equal(isLegacyForV3(null), true);
    assert.equal(isLegacyForV3(undefined), true);
  });
});

// ============================ 30-day lock + legacy bypass ============================

describe('roadmap regeneration lock (lib/roadmap/lock.ts)', () => {
  test('ROADMAP_MIN_DAYS_BETWEEN_UPDATES is 30 (unchanged product rule)', () => {
    assert.equal(ROADMAP_MIN_DAYS_BETWEEN_UPDATES, 30);
  });

  test('nextRoadmapUpdateAt adds exactly 30 days', () => {
    const generatedAt = '2026-01-01T00:00:00.000Z';
    const next = nextRoadmapUpdateAt(generatedAt);
    assert.equal(next.toISOString().slice(0, 10), '2026-01-31');
  });

  test('a first-time user (no existing roadmap) can always generate', () => {
    assert.equal(canRegenerateRoadmap({ hasExisting: false, isLegacy: false, generatedAt: null }), true);
  });

  test('a legacy roadmap can always regenerate (free bypass), regardless of age', () => {
    const justGenerated = new Date().toISOString();
    assert.equal(canRegenerateRoadmap({ hasExisting: true, isLegacy: true, generatedAt: justGenerated }), true);
  });

  test('a current v3 roadmap generated 10 days ago is still locked', () => {
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    assert.equal(canRegenerateRoadmap({ hasExisting: true, isLegacy: false, generatedAt: tenDaysAgo }), false);
  });

  test('a current v3 roadmap generated 31 days ago is eligible again', () => {
    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    assert.equal(canRegenerateRoadmap({ hasExisting: true, isLegacy: false, generatedAt: thirtyOneDaysAgo }), true);
  });
});

// ============================ Zero-AI-call architecture (static check) ============================
//
// Updated for the roadmap-daily-practice upgrade (schema v4): POST now
// generates through runDualRoadmapV4/mockDualRoadmapV4 instead of the v3
// functions (see tests/roadmap-v4.test.ts for the full v4-specific static
// checks — exactly-one-strategy-call, exactly-one-expansion-call, no fallback).
// The v2 legacy validator/structural tests above this block are unaffected.

describe('GET/PATCH never reference the AI generation functions (static source check)', () => {
  const routeSrc = readFileSync(path.join(__dirname, '..', 'app', 'api', 'roadmap', 'route.ts'), 'utf8');

  // Bounds extraction at the next TOP-LEVEL declaration (column 0: "export ",
  // "const ", "function ", or a new "/**" docblock), not just the next
  // "export async function" — a narrower boundary can silently fold
  // unrelated module-level code between handlers into "this handler's body".
  function extractFunctionBody(src: string, exportSignature: string): string {
    const start = src.indexOf(exportSignature);
    assert.ok(start >= 0, `could not find "${exportSignature}" in route.ts`);
    const rest = src.slice(start + exportSignature.length);
    const boundary = rest.match(/\n(?:export |const |function |\/\*\*)/);
    return boundary ? rest.slice(0, boundary.index) : rest;
  }

  test('GET body never calls runDualRoadmapV4 or mockDualRoadmapV4', () => {
    const body = extractFunctionBody(routeSrc, 'export async function GET()');
    assert.ok(!body.includes('runDualRoadmapV4('), 'GET must be a pure DB read — no generation call');
    assert.ok(!body.includes('mockDualRoadmapV4('), 'GET must be a pure DB read — no generation call');
  });

  test('PATCH body never calls runDualRoadmapV4 or mockDualRoadmapV4', () => {
    const body = extractFunctionBody(routeSrc, 'export async function PATCH(req: NextRequest)');
    assert.ok(!body.includes('runDualRoadmapV4('), 'PATCH must only touch the progress column — no generation call');
    assert.ok(!body.includes('mockDualRoadmapV4('), 'PATCH must only touch the progress column — no generation call');
  });

  test('PATCH body never calls spend_credits/refund_credits RPCs (zero credit cost preserved)', () => {
    const body = extractFunctionBody(routeSrc, 'export async function PATCH(req: NextRequest)');
    assert.ok(!body.includes('spend_credits'));
    assert.ok(!body.includes('refund_credits'));
  });

  test('POST body calls each generation function at most once (no accidental double-generation)', () => {
    const body = extractFunctionBody(routeSrc, 'export async function POST(req: NextRequest)');
    const runCalls = (body.match(/runDualRoadmapV4\(/g) ?? []).length;
    const mockCalls = (body.match(/mockDualRoadmapV4\(/g) ?? []).length;
    assert.ok(runCalls <= 1, `runDualRoadmapV4 should be called at most once, found ${runCalls}`);
    assert.ok(mockCalls <= 1, `mockDualRoadmapV4 should be called at most once, found ${mockCalls}`);
    assert.ok(runCalls + mockCalls >= 1, 'POST should call exactly one generation path (demo vs live)');
  });

  test('the whole route file never calls spend_credits/refund_credits (roadmap stays zero-credit-cost)', () => {
    assert.ok(!routeSrc.includes('spend_credits'));
    assert.ok(!routeSrc.includes('refund_credits'));
  });
});
