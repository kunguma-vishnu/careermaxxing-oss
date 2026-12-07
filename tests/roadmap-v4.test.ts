/**
 * Focused, deterministic tests for the roadmap schema v4 (Interview Sprint
 * daily-practice upgrade):
 *   - structural schema validation (lib/roadmap/validate.ts's
 *     validateRoadmapPlanV4, including full-track-coverage across 30 days)
 *   - v4/v3 type guards and legacy detection
 *   - milestone day-range boundaries
 *   - the hybrid AI architecture's call-count/no-fallback contract (static
 *     source checks on lib/ai.ts — no network/model calls) — exactly one
 *     strategy call, exactly one Interview expansion call, the existing
 *     Project call untouched, no fallback chain
 *   - zero-AI-call / zero-credit / paid-only guarantees on both roadmap API
 *     routes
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
  CURRENT_ROADMAP_SCHEMA_VERSION_V3,
  CURRENT_ROADMAP_SCHEMA_VERSION_V4,
  ROADMAP_DAYS_V3,
  MILESTONES_V4,
  milestoneForDay,
  isRoadmapPlanV3,
  isRoadmapPlanV4,
  isLegacyForV4,
  validateRoadmapPlanV4,
  validateProjectDaysV4,
  type RoadmapPlanV4,
  type InterviewDayV4,
  type ProjectDayV4,
  type RoadmapStrategy,
} from '../lib/roadmap/validate.ts';
import { getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ROLE_ID = 'backend_engineer';
const TRACK_IDS = getPracticeConfig(ROLE_ID)!.tracks.map((t) => t.id);

function makeStrategy(): RoadmapStrategy {
  return {
    strategy_schema_version: 1,
    proven_strengths: ['Shipped a production REST API'],
    strongest_capabilities: ['SQL and caching'],
    weakest_capabilities: ['System design'],
    skip_list: [],
    difficulty_profile: { experience_band: '1-3', overall_difficulty: 'balanced', notes: 'Balanced.' },
    track_weighting: TRACK_IDS.map((id) => ({ track_id: id, weight: 1 })),
    interview_priorities: ['System design fundamentals'],
    milestone_strategy: MILESTONES_V4.map((m) => ({
      milestone: m.id,
      focus: `Focus for ${m.label}`,
      expected_proof_outcomes: ['A concrete proof outcome'],
    })),
    task_emphasis: 'Balance DSA with applied system design.',
    rationale: 'Fits a mid-level backend candidate.',
  };
}

function makeInterviewDay(day: number): InterviewDayV4 {
  const trackId = TRACK_IDS[(day - 1) % TRACK_IDS.length];
  return {
    day,
    estimated_minutes: 120,
    tasks: [
      {
        track_id: trackId,
        title: `Exact task title for day ${day}`,
        question: `Exact, concrete question for day ${day} — not a vague topic pointer.`,
        topic: 'Some concrete topic',
        why_asked: 'Because interviewers commonly probe this.',
        estimated_minutes: 60,
        completion_criteria: 'You can explain it out loud.',
      },
    ],
  };
}

function makeProjectDay(day: number): ProjectDayV4 {
  return {
    day,
    estimated_minutes: 120,
    learn: `What day ${day} builds, why it matters, and how it connects to the finished project.`,
    build: `Guided steps for day ${day}: what to do, why, and the recommended approach.`,
    objective: `Objective for day ${day}`,
    subtasks: [
      { id: 'task-1', title: `Sub-task 1 for day ${day}` },
      { id: 'task-2', title: `Sub-task 2 for day ${day}` },
      { id: 'task-3', title: `Sub-task 3 for day ${day}` },
    ],
    expected_artefact: `Artefact for day ${day}`,
    definition_of_done: `Definition of done for day ${day}`,
    how_to_verify: `How to confirm day ${day} actually works.`,
  };
}

function basePlan(overrides: Partial<RoadmapPlanV4> = {}): RoadmapPlanV4 {
  return {
    roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V4,
    onboarding: {
      role_id: ROLE_ID,
      role_label: 'Backend Engineer',
      target_company: 'Acme',
      experience_level: '2-5 years',
      time_per_day_minutes: 120,
      skill_ratings: {},
    },
    strategy: makeStrategy(),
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

describe('validateRoadmapPlanV4 — structural checks', () => {
  test('accepts a fully valid plan (every track covered across the 30 days)', () => {
    const result = validateRoadmapPlanV4(basePlan());
    assert.equal(result.ok, true);
  });

  test('rejects the wrong schema version', () => {
    const plan = basePlan();
    // @ts-expect-error deliberately wrong version for the fixture
    plan.roadmap_schema_version = 3;
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });

  test('rejects a missing/invalid strategy', () => {
    const plan = basePlan();
    // @ts-expect-error deliberately invalid for the fixture
    plan.strategy = { strategy_schema_version: 1 };
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });

  test('rejects a missing readiness_summary', () => {
    assert.equal(validateRoadmapPlanV4(basePlan({ readiness_summary: '' })).ok, false);
  });

  test('rejects an interview sprint with fewer than 30 days', () => {
    const plan = basePlan();
    plan.interview_sprint.days = plan.interview_sprint.days.slice(0, 29);
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });

  test('rejects a task with an unknown track_id', () => {
    const plan = basePlan();
    plan.interview_sprint.days[0].tasks[0].track_id = 'not_a_real_track';
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });

  test('rejects a day with more than 3 tasks', () => {
    const plan = basePlan();
    const task = plan.interview_sprint.days[0].tasks[0];
    plan.interview_sprint.days[0].tasks = [task, task, task, task];
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });

  test('rejects a day with zero tasks', () => {
    const plan = basePlan();
    plan.interview_sprint.days[0].tasks = [];
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });

  test('rejects a plan that never schedules one of the role\'s configured tracks', () => {
    const plan = basePlan();
    // Force every day onto the same single track — the other 3 tracks never appear.
    plan.interview_sprint.days = plan.interview_sprint.days.map((d) => ({
      ...d,
      tasks: [{ ...d.tasks[0], track_id: TRACK_IDS[0] }],
    }));
    const result = validateRoadmapPlanV4(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /never schedules/);
  });

  test('rejects a project sprint missing a required field (Project Sprint validation untouched from v3)', () => {
    const plan = basePlan();
    plan.project_sprint.stack = [];
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });

  test('a freshly-generated plan must carry the guided-teaching fields (learn/build/how_to_verify) on every project day', () => {
    for (const field of ['learn', 'build', 'how_to_verify'] as const) {
      const plan = basePlan();
      delete plan.project_sprint.days[10][field];
      const result = validateRoadmapPlanV4(plan);
      assert.equal(result.ok, false, `missing ${field} must fail generation-time validation`);
      assert.match(result.reason ?? '', new RegExp(`missing ${field}`));
    }
  });

  test('the RENDER-time gate (no requireGuidance) still accepts a pre-guidance v4 row — locked users keep their Project tab', () => {
    const days = Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => {
      const d = makeProjectDay(i + 1);
      delete d.learn;
      delete d.build;
      delete d.how_to_verify;
      return d;
    });
    assert.equal(validateProjectDaysV4(days).ok, true);
    assert.equal(validateProjectDaysV4(days, { requireGuidance: true }).ok, false);
  });
});

describe('v4/v3 type guards and legacy detection', () => {
  test('a v4 plan is recognized as v4 and is not legacy for v4', () => {
    const plan = basePlan();
    assert.equal(isRoadmapPlanV4(plan), true);
    assert.equal(isLegacyForV4(plan), false);
  });

  test('a v3-shaped roadmap is legacy for v4 but still recognized as v3 (existing v3 rows remain compatible)', () => {
    const v3Shaped = { roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V3, onboarding: {}, interview_sprint: {}, project_sprint: {}, readiness_summary: 'x' };
    assert.equal(isRoadmapPlanV3(v3Shaped), true);
    assert.equal(isRoadmapPlanV4(v3Shaped), false);
    assert.equal(isLegacyForV4(v3Shaped), true);
  });

  test('null/undefined/empty-object content is legacy for v4 and never throws', () => {
    assert.equal(isLegacyForV4(null), true);
    assert.equal(isLegacyForV4(undefined), true);
    assert.equal(isLegacyForV4({}), true);
    assert.equal(isRoadmapPlanV4(null), false);
    assert.equal(isRoadmapPlanV4(undefined), false);
  });
});

describe('milestoneForDay boundaries', () => {
  const expected: [number, string][] = [
    [1, 'baseline_diagnosis'],
    [5, 'baseline_diagnosis'],
    [6, 'core_skill_building'],
    [12, 'core_skill_building'],
    [13, 'applied_practice'],
    [20, 'applied_practice'],
    [21, 'target_role_simulation'],
    [26, 'target_role_simulation'],
    [27, 'final_rehearsal'],
    [30, 'final_rehearsal'],
  ];
  for (const [day, milestone] of expected) {
    test(`day ${day} -> ${milestone}`, () => {
      assert.equal(milestoneForDay(day), milestone);
    });
  }
});

// ============================ Hybrid AI architecture (static source check) ============================

describe('Strategy + expansion architecture (static source check on lib/ai.ts)', () => {
  const aiSrc = readFileSync(path.join(__dirname, '..', 'lib', 'ai.ts'), 'utf8');

  function extractFunctionBody(src: string, exportSignature: string): string {
    const start = src.indexOf(exportSignature);
    assert.ok(start >= 0, `could not find "${exportSignature}" in lib/ai.ts`);
    const rest = src.slice(start + exportSignature.length);
    const boundary = rest.match(/\n(?:export |const |function |\/\*\*)/);
    return boundary ? rest.slice(0, boundary.index) : rest;
  }

  test('runRoadmapStrategy calls complete() exactly once (exactly one strategy call)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runRoadmapStrategy(');
    const calls = (body.match(/complete\(/g) ?? []).length;
    assert.equal(calls, 1, `expected exactly 1 complete() call, found ${calls}`);
  });

  test('runRoadmapStrategy is locked to a single provider with no fallback chain', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runRoadmapStrategy(');
    assert.match(body, /const strategyProvider: Provider = 'gemini';/);
    assert.ok(body.includes('providerOverride: strategyProvider,'));
    assert.ok(!body.includes('withProviderFallbackRetry'), 'runRoadmapStrategy must not use cross-provider fallback');
  });

  test('runInterviewSprintV4 calls complete() exactly once (exactly one Gemini expansion call)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprintV4(');
    const calls = (body.match(/complete\(/g) ?? []).length;
    assert.equal(calls, 1, `expected exactly 1 complete() call, found ${calls}`);
  });

  test('runInterviewSprintV4 uses withAIRetry (bounded same-provider retry) with no cross-provider fallback', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprintV4(');
    assert.ok(body.includes("withAIRetry('roadmap_interview_sprint_v4'"));
    assert.ok(!body.includes('withProviderFallbackRetry'), 'runInterviewSprintV4 must not use cross-provider fallback');
  });

  test('runInterviewSprintV4 consumes the strategy rather than inventing a plan independently', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprintV4(');
    assert.ok(body.includes('strategy'), 'runInterviewSprintV4 must take/use a strategy param');
    assert.ok(body.includes('strategyDigest(strategy)'), 'the strategy must be threaded into the prompt');
    const systemStart = aiSrc.indexOf('const INTERVIEW_SPRINT_V4_SYSTEM');
    const systemPrompt = aiSrc.slice(systemStart, systemStart + 2000);
    assert.match(systemPrompt, /MUST follow the given strategy/i);
  });

  test('runDualRoadmapV4 calls runRoadmapStrategy exactly once and runInterviewSprintV4 exactly once', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runDualRoadmapV4(');
    const strategyCalls = (body.match(/runRoadmapStrategy\(/g) ?? []).length;
    const interviewCalls = (body.match(/runInterviewSprintV4\(/g) ?? []).length;
    assert.equal(strategyCalls, 1, `expected exactly 1 runRoadmapStrategy() call, found ${strategyCalls}`);
    assert.equal(interviewCalls, 1, `expected exactly 1 runInterviewSprintV4() call, found ${interviewCalls}`);
  });

  test('runDualRoadmapV4 calls runProjectSprintBlueprintV4 (the 5-day-block project generator) exactly once', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runDualRoadmapV4(');
    const projectCalls = (body.match(/runProjectSprintBlueprintV4\(/g) ?? []).length;
    assert.equal(projectCalls, 1, `expected exactly 1 runProjectSprintBlueprintV4() call, found ${projectCalls}`);
    // The retired generators must no longer be reachable from the v4 pipeline.
    assert.ok(!body.includes('runUpskillingProjectV4('), 'runDualRoadmapV4 must not call the retired full-30-day v4 generator');
    assert.ok(!body.includes('runUpskillingProject('), 'runDualRoadmapV4 must not call the retired v3 generator');
  });

  test('runUpskillingProjectV4 makes exactly one complete() call, withAIRetry only, no fallback', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runUpskillingProjectV4(');
    const calls = (body.match(/complete\(/g) ?? []).length;
    assert.equal(calls, 1, `expected exactly 1 complete() call, found ${calls}`);
    assert.ok(body.includes("withAIRetry('roadmap_upskilling_project_v4'"));
    assert.ok(!body.includes('withProviderFallbackRetry'));
  });

  test('runUpskillingProjectV4 never generates interview questions, DSA practice, or LeetCode tasks', () => {
    const systemStart = aiSrc.indexOf('const UPSKILLING_PROJECT_V4_SYSTEM');
    const systemPrompt = aiSrc.slice(systemStart, systemStart + 3000);
    assert.match(systemPrompt, /Do NOT generate interview questions/i);
    assert.match(systemPrompt, /DSA\/algorithm practice/i);
    assert.match(systemPrompt, /LeetCode-style problems/i);
  });

  test('the Interview Sprint prompt teaches in a progressive sequence — fundamentals first, mock interviews last', () => {
    const systemStart = aiSrc.indexOf('const INTERVIEW_SPRINT_V4_SYSTEM');
    const systemPrompt = aiSrc.slice(systemStart, systemStart + 6000);
    assert.match(systemPrompt, /TEACH IN A PROGRESSIVE SEQUENCE/);
    assert.match(systemPrompt, /never randomly mix every track from day 1/i);
    assert.match(systemPrompt, /REQUIRED LEARNING ORDER/);
    assert.match(systemPrompt, /DSA days 1-8 progressing easy to harder/i);
    assert.match(systemPrompt, /behavioural days 25-27/i);
    assert.match(systemPrompt, /mixed mock interviews days 28-30/i);
    assert.match(systemPrompt, /NEVER reorder or randomize the given phases/i);
  });

  test('the per-role REQUIRED LEARNING ORDER is injected into the user message from the practice config (phasePlanText)', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runInterviewSprintV4(');
    assert.ok(body.includes('phasePlanText(practiceConfig)'), 'the phase plan must come from the practice config');
    assert.ok(
      body.includes('validateInterviewPhaseOrder(days, practiceConfig)'),
      'the generated plan must be deterministically phase-order validated inside the bounded retry'
    );
  });

  test('the Build a Project prompt is guided teaching with the fixed execution progression and a showcase-ready day-30 outcome', () => {
    const systemStart = aiSrc.indexOf('const UPSKILLING_PROJECT_V4_SYSTEM');
    const systemPrompt = aiSrc.slice(systemStart, systemStart + 8000);
    assert.match(systemPrompt, /mentor/i);
    assert.match(systemPrompt, /never a bare to-do list/i);
    assert.match(systemPrompt, /Days 1-3 choose and deeply understand/i);
    assert.match(systemPrompt, /Days 7-18 guided core implementation/i);
    assert.match(systemPrompt, /Day 30 the final resume bullet and showcase checklist/i);
    assert.match(systemPrompt, /SHOWCASE, not merely a completed checklist/i);
    for (const field of ['"learn"', '"build"', '"how_to_verify"']) {
      assert.ok(systemPrompt.includes(field), `project prompt schema must include ${field}`);
    }
  });

  test('the old v3 runUpskillingProject function is retained, untouched, for rollback', () => {
    const body = extractFunctionBody(aiSrc, 'export async function runUpskillingProject(');
    const calls = (body.match(/complete\(/g) ?? []).length;
    assert.equal(calls, 1, `expected exactly 1 complete() call, found ${calls}`);
    assert.ok(body.includes("withAIRetry('roadmap_upskilling_project'"));
  });

  test('no function in the roadmap v4 pipeline repairs a failure with a second, different model call', () => {
    for (const sig of [
      'export async function runRoadmapStrategy(',
      'export async function runInterviewSprintV4(',
      'export async function runDualRoadmapV4(',
    ]) {
      const body = extractFunctionBody(aiSrc, sig);
      // Every occurrence of complete( inside these bodies is the ONE call the
      // test above already counted — this just double-checks no branch
      // re-invokes complete( a second time on a catch/failure path.
      const completeCalls = (body.match(/complete\(/g) ?? []).length;
      assert.ok(completeCalls <= 1, `${sig} should call complete() at most once (found ${completeCalls})`);
    }
  });
});

// ============================ Interview Ready UI order (static source check) ============================

describe('Interview Ready tab naming and layout order (static source check)', () => {
  const shellSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/DualRoadmapViewV4.tsx'), 'utf8');
  const viewSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/InterviewSprintV4View.tsx'), 'utf8');

  test('the first tab is named "Interview Ready", never "Daily Practice"', () => {
    // Labels moved to content/app/roadmap.json (site-content system, 2026-07-27).
    assert.ok(shellSrc.includes('label: roadmapApp.sprintLabels.interviewReady'));
    assert.ok(!shellSrc.includes('Daily Practice'));
    assert.ok(shellSrc.includes('label: roadmapApp.sprintLabels.buildProject'));
  });

  test('the 30-day roadmap is a 5-day paginated navigator — no scrollable full list, no "View full 30-day plan" toggle', () => {
    assert.ok(!viewSrc.includes('View full 30-day plan'));
    assert.ok(!viewSrc.includes('showFullPlan'));
    assert.ok(!viewSrc.includes('overflow-y-auto'), 'the old scrollable 30-day list must be gone');
    assert.ok(viewSrc.includes('<InterviewDayNavigator'));
  });

  test('order is heatmap -> 5-day roadmap navigator -> selected day\'s questions', () => {
    const heatmapAt = viewSrc.indexOf('<SprintProgressHeatmap');
    const navigatorAt = viewSrc.indexOf('<InterviewDayNavigator');
    const missionAt = viewSrc.indexOf('<TodaysMission');
    assert.ok(heatmapAt >= 0 && navigatorAt >= 0 && missionAt >= 0);
    assert.ok(heatmapAt < navigatorAt, 'heatmap must render above the roadmap navigator');
    assert.ok(navigatorAt < missionAt, 'the roadmap navigator must render above the selected day\'s questions');
  });

  test('day cards are titled from each day\'s concrete first-task content (dayCardTitle), not a bare "Day N" or generic track combo', () => {
    assert.ok(viewSrc.includes('dayCardTitle('));
  });
});

// ============================ Route-level guarantees (static source check) ============================

describe('Roadmap API routes stay zero-credit, paid-gated, and AI-call-free where required', () => {
  const routeSrc = readFileSync(path.join(__dirname, '..', 'app', 'api', 'roadmap', 'route.ts'), 'utf8');
  const evidenceRouteSrc = readFileSync(
    path.join(__dirname, '..', 'app', 'api', 'roadmap', 'evidence', 'route.ts'),
    'utf8'
  );

  test('roadmap route POST is paid-gated and enforces the v4 30-day lock/legacy-bypass rule', () => {
    assert.ok(routeSrc.includes('isEntitled(profile)'));
    assert.ok(routeSrc.includes('isLegacyForV4(existing.content)'));
    assert.ok(routeSrc.includes('ROADMAP_MIN_DAYS_BETWEEN_UPDATES'));
  });

  test('neither roadmap route ever spends or refunds credits (roadmap stays zero-credit)', () => {
    assert.ok(!routeSrc.includes('spend_credits'));
    assert.ok(!routeSrc.includes('refund_credits'));
    assert.ok(!evidenceRouteSrc.includes('spend_credits'));
    assert.ok(!evidenceRouteSrc.includes('refund_credits'));
  });

  test('the evidence route is paid-gated', () => {
    assert.ok(evidenceRouteSrc.includes('isEntitled'));
  });

  test('the evidence route never imports from lib/ai (saving/reading evidence makes zero AI calls)', () => {
    assert.ok(!evidenceRouteSrc.includes("from '@/lib/ai'"), 'evidence route must not import any AI generation function');
    assert.ok(!evidenceRouteSrc.includes('complete('));
  });

  test('reopening a saved plan (GET) never calls a generation function', () => {
    const start = routeSrc.indexOf('export async function GET()');
    const rest = routeSrc.slice(start);
    const boundary = rest.match(/\nexport async function POST/);
    const body = boundary ? rest.slice(0, boundary.index) : rest;
    assert.ok(!body.includes('runDualRoadmapV4('));
    assert.ok(!body.includes('mockDualRoadmapV4('));
  });
});
