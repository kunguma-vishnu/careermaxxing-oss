/**
 * Focused, deterministic tests for the "exact interview questions" product
 * correction: every Interview Sprint v4 task must name a concrete question
 * the candidate can immediately start answering — never a vague pointer to
 * a topic ("practise arrays", "solve a medium DSA problem", "revise system
 * design", "study database concepts") — and any external practice link
 * must resolve against a trusted, curated resource catalog; the model is
 * never allowed to invent a raw URL.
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
  isVagueQuestion,
  MILESTONES_V4,
  CURRENT_ROADMAP_SCHEMA_VERSION_V4,
  validateRoadmapPlanV4,
  validateInterviewDaysV4,
  type RoadmapPlanV4,
  type InterviewTaskV4,
  type RoadmapStrategy,
} from '../lib/roadmap/validate.ts';
import { phasePlanText } from '../lib/ai.ts';
import { getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';
import { getResource, RESOURCE_CATALOG, resourceCatalogForAreas } from '../lib/roadmap/curriculum.ts';
import { normalizeInterviewSprintV4Response } from '../lib/roadmap/normalizeInterviewSprintV4.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROLE_ID = 'backend_engineer';
const TRACK_IDS = getPracticeConfig(ROLE_ID)!.tracks.map((t) => t.id);

function baseTask(overrides: Partial<InterviewTaskV4> = {}): InterviewTaskV4 {
  return {
    track_id: 'dsa',
    title: 'Two Sum',
    question:
      'Given an array of integers nums and an integer target, return indices of the two numbers that add up to target.',
    topic: 'Hash Map',
    why_asked: 'Tests whether a candidate reaches for a hash map instead of a brute-force nested loop.',
    difficulty: 'Easy',
    expected_time_complexity: 'O(n)',
    expected_space_complexity: 'O(n)',
    estimated_minutes: 30,
    completion_criteria: 'You can state and justify the O(n) approach out loud.',
    ...overrides,
  };
}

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

function basePlan(dayTasks: (day: number) => InterviewTaskV4[]): RoadmapPlanV4 {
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
      days: Array.from({ length: 30 }, (_, i) => ({
        day: i + 1,
        estimated_minutes: 120,
        tasks: dayTasks(i + 1),
      })),
    },
    project_sprint: {
      project_title: 'A project',
      project_summary: 'A summary',
      stack: ['Node.js'],
      days: Array.from({ length: 30 }, (_, i) => ({
        day: i + 1,
        estimated_minutes: 120,
        learn: `What day ${i + 1} builds and why it matters.`,
        build: `Guided steps for day ${i + 1}: what to do and the recommended approach.`,
        objective: `Objective for day ${i + 1}`,
        subtasks: [
          { id: 'task-1', title: 'Sub-task 1' },
          { id: 'task-2', title: 'Sub-task 2' },
        ],
        expected_artefact: `Artefact for day ${i + 1}`,
        definition_of_done: 'Done definition',
        how_to_verify: 'Open the artefact and confirm it works.',
      })),
    },
  };
}

/** Round-robins the role's tracks across 30 days, always with the given task. */
function roundRobinTasksWithOverride(overrideDay: number, overrideTask: InterviewTaskV4) {
  return (day: number): InterviewTaskV4[] => {
    if (day === overrideDay) return [overrideTask];
    const trackId = TRACK_IDS[(day - 1) % TRACK_IDS.length];
    return [baseTask({ track_id: trackId })];
  };
}

describe('isVagueQuestion — deterministic rejection of generic interview instructions', () => {
  const bannedExamples = ['practise arrays', 'solve a medium DSA problem', 'revise system design', 'study database concepts'];
  for (const example of bannedExamples) {
    test(`rejects "${example}"`, () => {
      assert.equal(isVagueQuestion(example), true);
    });
  }

  test('rejects a too-short "question" even without a banned phrase', () => {
    assert.equal(isVagueQuestion('Do DSA'), true);
  });

  test('accepts a concrete DSA problem statement', () => {
    assert.equal(
      isVagueQuestion(
        'Given an array of integers nums and an integer target, return indices of the two numbers that add up to target.'
      ),
      false
    );
  });

  test('accepts the exact CS/design/behavioural examples from the product spec', () => {
    assert.equal(isVagueQuestion('Explain how a B-tree database index improves query performance.'), false);
    assert.equal(isVagueQuestion('Design a rate limiter for an API handling 10,000 requests per second.'), false);
    assert.equal(isVagueQuestion('Tell me about a production failure you owned and how you resolved it.'), false);
  });

  // Regression (2026-07-29, Batch B): a bare \bstudy\b pattern rejected
  // legitimate NOUN usages — every UX Researcher generation failed all
  // retries because its days 1-8 are literally study-design exercises.
  // "study"/"revise" are now vague only as the question's leading
  // instruction verb.
  test('accepts mid-sentence noun usages of "study" (UX research / case-study vocabulary)', () => {
    assert.equal(
      isVagueQuestion(
        "Given the goal of 'Understanding why restaurant partners churn', propose a mixed-methods study design and defend your chosen sampling strategy."
      ),
      false
    );
    assert.equal(isVagueQuestion('Walk me through a case study where you diagnosed a retention drop using cohort analysis.'), false);
    assert.equal(isVagueQuestion('Would you choose a diary study or contextual inquiry to research commuter app habits, and why?'), false);
  });

  test('accepts the "study design/plan" noun phrase at the start of a question', () => {
    assert.equal(
      isVagueQuestion('Study design critique: a PM proposes surveying only power users about a new-user onboarding flow. What is wrong?'),
      false
    );
  });

  test('accepts legitimate mid-sentence "revise" while still rejecting leading-verb usage', () => {
    assert.equal(
      isVagueQuestion('Your editor asks you to revise this paragraph for a beginner audience — rewrite it and explain your changes.'),
      false
    );
    assert.equal(isVagueQuestion('Revise operating systems fundamentals'), true);
    assert.equal(isVagueQuestion('Study transformer architecture basics today'), true);
    assert.equal(isVagueQuestion('Go study the fundamentals of networking'), true);
  });
});

describe('DSA tasks contain a concrete question and topic (schema-level requirement)', () => {
  test('a well-formed DSA task validates: exact title, question, topic, difficulty, why_asked, complexities', () => {
    const task = baseTask();
    assert.equal(task.title, 'Two Sum');
    assert.equal(task.topic, 'Hash Map');
    assert.equal(task.difficulty, 'Easy');
    assert.ok(task.expected_time_complexity && task.expected_space_complexity);
    const plan = basePlan(roundRobinTasksWithOverride(1, task));
    const result = validateRoadmapPlanV4(plan);
    assert.equal(result.ok, true, result.reason);
  });
});

/** Raw 30-day array (round-robin tracks for full coverage) for direct
 *  validateInterviewDaysV4 tests — same shape basePlan builds inline. */
function daysWithOverride(overrideDay: number, overrideTasks: InterviewTaskV4[]) {
  const dayTasks = roundRobinTasksWithOverride(overrideDay, baseTask());
  return Array.from({ length: 30 }, (_, i) => ({
    day: i + 1,
    estimated_minutes: 120,
    tasks: i + 1 === overrideDay ? overrideTasks : dayTasks(i + 1),
  }));
}

describe('mixed-mock days (28-30) — exact per-track tasks, never a combined summary sentence', () => {
  const VAGUE_DAY_28 =
    'Solve a medium DSA problem followed by a high-level system design trade-off explanation.';

  test('rejects the exact combined-summary sentence from the production day-28 failure', () => {
    assert.equal(isVagueQuestion(VAGUE_DAY_28), true);
  });

  test('validateInterviewDaysV4 fails a mock day whose single task is that combined sentence', () => {
    const days = daysWithOverride(28, [baseTask({ question: VAGUE_DAY_28, title: 'Mock interview' })]);
    const result = validateInterviewDaysV4(days, ROLE_ID);
    assert.equal(result.ok, false);
    assert.match(result.ok ? '' : result.reason, /day 28.*too vague/);
  });

  test('validateInterviewDaysV4 passes a mock day with one exact named task per simulated track', () => {
    const days = daysWithOverride(28, [
      baseTask({
        track_id: 'dsa',
        title: 'Course Schedule',
        question:
          'There are numCourses courses labelled 0..numCourses-1 and a prerequisites list; return true if you can finish all courses.',
        topic: 'Graph / Topological Sort',
        difficulty: 'Medium',
        estimated_minutes: 60,
      }),
      baseTask({
        track_id: 'lld_hld',
        title: 'Design a rate limiter',
        question: 'Design a rate limiter for an API handling 10,000 requests per second, and explain your algorithm choice.',
        topic: 'Rate limiting',
        difficulty: undefined,
        expected_time_complexity: undefined,
        expected_space_complexity: undefined,
        estimated_minutes: 60,
      }),
    ]);
    const result = validateInterviewDaysV4(days, ROLE_ID);
    assert.equal(result.ok, true, result.ok ? undefined : result.reason);
  });
});

describe('phasePlanText — prompt/validator drift guard for the mock window', () => {
  test('every role\'s REQUIRED LEARNING ORDER text spells out the mock-day per-track exact-task format', () => {
    const config = getPracticeConfig(ROLE_ID)!;
    const text = phasePlanText(config);
    assert.match(text, /MOCK-DAY TASK FORMAT/);
    assert.match(text, /ONE SEPARATE task per track/);
    assert.match(text, /NEVER merge a mock day into a single summary-sentence task/);
    assert.match(text, new RegExp(`Days ${config.finalSimulation.firstDay}-${config.finalSimulation.lastDay}: full mixed mock interviews`));
  });
});

describe('generic interview instructions fail validation (structural, not just prompt guidance)', () => {
  for (const vague of ['practise arrays', 'solve a medium DSA problem', 'revise system design', 'study database concepts']) {
    test(`a task with question "${vague}" fails validateRoadmapPlanV4`, () => {
      const plan = basePlan(roundRobinTasksWithOverride(1, baseTask({ question: vague })));
      const result = validateRoadmapPlanV4(plan);
      assert.equal(result.ok, false);
      assert.match(result.reason ?? '', /vague|generic/);
    });
  }

  test('a task missing question/topic/why_asked entirely fails validation', () => {
    for (const field of ['question', 'topic', 'why_asked'] as const) {
      const task = baseTask();
      delete (task as Partial<InterviewTaskV4>)[field];
      const plan = basePlan(roundRobinTasksWithOverride(1, task as InterviewTaskV4));
      assert.equal(validateRoadmapPlanV4(plan).ok, false, `missing ${field} should fail validation`);
    }
  });

  test('an invalid difficulty value fails validation', () => {
    const plan = basePlan(roundRobinTasksWithOverride(1, baseTask({ difficulty: 'Impossible' as never })));
    assert.equal(validateRoadmapPlanV4(plan).ok, false);
  });
});

describe('trusted resource IDs resolve correctly against the curated catalog', () => {
  test('the catalog is non-empty and every entry has a stable, unique id', () => {
    assert.ok(RESOURCE_CATALOG.length > 0);
    const ids = RESOURCE_CATALOG.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length, 'resource ids must be unique');
  });

  test('getResource resolves a real, known DSA problem id with a real URL', () => {
    const twoSum = getResource('dsa:two-sum');
    assert.ok(twoSum, 'expected dsa:two-sum to exist in the curated catalog');
    assert.equal(twoSum?.title, 'Two Sum');
    assert.match(twoSum?.url ?? '', /^https:\/\/leetcode\.com\//);
  });

  test('getResource returns undefined for an invented/unknown id — never fabricates a URL', () => {
    assert.equal(getResource('dsa:not-a-real-problem'), undefined);
    assert.equal(getResource('made-up-id'), undefined);
  });

  test('resourceCatalogForAreas filters by area and never leaks resources from other areas', () => {
    const dsaOnly = resourceCatalogForAreas(['dsa']);
    assert.ok(dsaOnly.includes('dsa:two-sum'));
    assert.ok(!dsaOnly.includes('behavioral:'), 'must not include behavioral-area ids when only dsa was requested');
  });

  test('resourceCatalogForAreas returns a clear "none" marker for an empty area list', () => {
    assert.match(resourceCatalogForAreas([]), /none/i);
  });

  test('a task citing a valid resource_id passes validation', () => {
    const task = baseTask({ resource_id: 'dsa:two-sum' });
    const plan = basePlan(roundRobinTasksWithOverride(1, task));
    const result = validateRoadmapPlanV4(plan);
    assert.equal(result.ok, true, result.reason);
  });

  test('a task citing an unresolvable/invented resource_id fails validation — the AI can never invent a URL', () => {
    const task = baseTask({ resource_id: 'dsa:invented-problem-that-does-not-exist' });
    const plan = basePlan(roundRobinTasksWithOverride(1, task));
    const result = validateRoadmapPlanV4(plan);
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /resource_id/);
  });

  test('a task with no resource_id at all is perfectly valid (most questions are self-contained)', () => {
    const task = baseTask();
    delete (task as Partial<InterviewTaskV4>).resource_id;
    const plan = basePlan(roundRobinTasksWithOverride(1, task));
    assert.equal(validateRoadmapPlanV4(plan).ok, true);
  });
});

describe('the schema never allows a raw AI-authored URL (static source check)', () => {
  test('InterviewTaskV4 has no "url"/"link" field — only resource_id, resolved via the trusted catalog', () => {
    const src = readFileSync(path.join(__dirname, '..', 'lib/roadmap/validate.ts'), 'utf8');
    const typeStart = src.indexOf('export interface InterviewTaskV4');
    const typeSlice = src.slice(typeStart, typeStart + 700);
    assert.ok(!/\burl\b\s*[?:]/.test(typeSlice), 'InterviewTaskV4 must not have a raw url field');
    assert.ok(!/\blink\b\s*[?:]/.test(typeSlice), 'InterviewTaskV4 must not have a raw link field');
    assert.ok(typeSlice.includes('resource_id'));
  });

  test('the Gemini prompt explicitly forbids writing a URL or inventing a resource_id', () => {
    const aiSrc = readFileSync(path.join(__dirname, '..', 'lib/ai.ts'), 'utf8');
    const promptStart = aiSrc.indexOf('const INTERVIEW_SPRINT_V4_SYSTEM');
    // Window sized to cover the full system prompt (the progressive-sequence
    // paragraph added 2026-07-19 lengthened it).
    const promptSlice = aiSrc.slice(promptStart, promptStart + 8000);
    assert.match(promptSlice, /NEVER write a URL yourself/i);
    assert.match(promptSlice, /never invent a resource_id/i);
  });
});

/**
 * Regression: Gemini sometimes invents an optional resource_id (e.g.
 * "behavioural:salary-expectation-handling-give-a-researched-range-not-a-
 * number") that isn't in the curated catalog. Since resource_id is optional
 * and links only ever come from the catalog, the normalizer now DROPS an
 * unresolvable id (with a warning) instead of failing the whole plan and
 * forcing a full regeneration. Everything meaningful — the exact question,
 * title, topic, track coverage — is untouched, and genuinely broken output
 * (vague questions, unknown track ids, missing required fields) still fails.
 */
describe('normalizeInterviewSprintV4Response — unknown optional resource_id is dropped, never fatal', () => {
  const INVENTED_ID = 'behavioural:salary-expectation-handling-give-a-researched-range-not-a-number';

  function rawTask(overrides: Record<string, unknown> = {}) {
    return {
      track_id: TRACK_IDS[0],
      title: 'Two Sum',
      question:
        'Given an array of integers nums and an integer target, return indices of the two numbers that add up to target.',
      topic: 'Hash Map',
      why_asked: 'Tests whether a candidate reaches for a hash map instead of a brute-force nested loop.',
      estimated_minutes: 30,
      completion_criteria: 'You can state and justify the O(n) approach out loud.',
      ...overrides,
    };
  }

  /** 30 raw days round-robining the role's tracks, with day 1's task overridden. */
  function rawDaysWithOverride(overrideTask: Record<string, unknown>) {
    return Array.from({ length: 30 }, (_, i) => {
      const day = i + 1;
      const tasks = day === 1 ? [overrideTask] : [rawTask({ track_id: TRACK_IDS[(day - 1) % TRACK_IDS.length] })];
      return { day, estimated_minutes: 120, tasks };
    });
  }

  const validTrackIds = new Set(TRACK_IDS);

  test('an invented resource_id is dropped, the plan still normalizes, and the question is byte-for-byte unchanged', (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const overridden = rawTask({ resource_id: INVENTED_ID });
    const result = normalizeInterviewSprintV4Response({ days: rawDaysWithOverride(overridden) }, validTrackIds, ROLE_ID);
    assert.equal(result.ok, true, JSON.stringify(result.diagnostic));
    const task = result.days?.[0]?.tasks[0];
    assert.equal(task?.resource_id, undefined, 'the unknown id must be removed');
    assert.equal(task?.question, overridden.question, 'the exact question text must be unchanged');
    assert.equal(task?.title, overridden.title);
    assert.equal(task?.topic, overridden.topic);
    assert.equal(task?.why_asked, overridden.why_asked);
    assert.equal(task?.completion_criteria, overridden.completion_criteria);
    const warned = warn.mock.calls.some((c) => String(c.arguments[0]).includes(INVENTED_ID));
    assert.ok(warned, 'a concise warning naming the dropped id must be logged');
  });

  test('the normalized plan (unknown id dropped) then passes full validateRoadmapPlanV4 — no retry needed', (t) => {
    t.mock.method(console, 'warn', () => {});
    const result = normalizeInterviewSprintV4Response(
      { days: rawDaysWithOverride(rawTask({ resource_id: INVENTED_ID })) },
      validTrackIds,
      ROLE_ID
    );
    assert.equal(result.ok, true);
    const plan = basePlan((day) => result.days![day - 1].tasks);
    const validated = validateRoadmapPlanV4(plan);
    assert.equal(validated.ok, true, validated.reason);
  });

  test('a KNOWN resource_id passes through unchanged (no warning)', (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const result = normalizeInterviewSprintV4Response(
      { days: rawDaysWithOverride(rawTask({ resource_id: 'dsa:two-sum' })) },
      validTrackIds,
      ROLE_ID
    );
    assert.equal(result.ok, true, JSON.stringify(result.diagnostic));
    assert.equal(result.days?.[0]?.tasks[0]?.resource_id, 'dsa:two-sum');
    assert.equal(warn.mock.calls.length, 0);
  });

  test('a vague question still fails normalization-then-validation even when its resource_id is fine', () => {
    const result = normalizeInterviewSprintV4Response(
      { days: rawDaysWithOverride(rawTask({ question: 'Given a sorted array, practise arrays until comfortable.' })) },
      validTrackIds,
      ROLE_ID
    );
    // Vagueness is validate.ts's job — the normalized plan must be rejected there.
    assert.equal(result.ok, true);
    const plan = basePlan((day) => result.days![day - 1].tasks);
    const validated = validateRoadmapPlanV4(plan);
    assert.equal(validated.ok, false);
    assert.match(validated.reason ?? '', /vague|generic/);
  });

  test('an unknown track_id still fails normalization — resource leniency does not extend to tracks', () => {
    const result = normalizeInterviewSprintV4Response(
      { days: rawDaysWithOverride(rawTask({ track_id: 'totally_made_up_track' })) },
      validTrackIds,
      ROLE_ID
    );
    assert.equal(result.ok, false);
    assert.ok(result.diagnostic.missingOrMismatchedFields.some((f) => f.includes('track_id')));
  });

  test('a missing required field (question) still fails normalization', () => {
    const bad = rawTask({ resource_id: INVENTED_ID });
    delete (bad as Record<string, unknown>).question;
    const result = normalizeInterviewSprintV4Response({ days: rawDaysWithOverride(bad) }, validTrackIds, ROLE_ID);
    assert.equal(result.ok, false);
    assert.ok(result.diagnostic.missingOrMismatchedFields.some((f) => f.includes('question')));
  });
});
