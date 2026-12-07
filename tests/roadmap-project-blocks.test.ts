/**
 * Focused, deterministic tests for the Build a Project 5-day-block system
 * (2026-07-19 redesign): blueprint + lightweight 30-day outline + detailed
 * Days 1-5 at initial generation; later blocks generated only on explicit
 * user request after completing the current block; blocks are append-only
 * (never regenerated, never duplicated); optional teaching fields never
 * fail a block; existing full-30-day v4 plans stay fully compatible; and
 * the project overview card renders for BOTH formats in the two-column
 * (desktop) / stacked (mobile) layout.
 *
 * No network/model calls anywhere in this file. Run with: npm test.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  PROJECT_BLOCK_COUNT_V4,
  PROJECT_BLOCK_SIZE_V4,
  projectBlockKey,
  projectBlockRange,
  projectBlockNumberForDay,
  isBlockProjectSprint,
  isFullProjectSprintV4,
  validateProjectBlocksSprintV4,
  validateRoadmapPlanV4,
  isRoadmapPlanV4,
  isLegacyForV4,
  CURRENT_ROADMAP_SCHEMA_VERSION_V4,
  MILESTONES_V4,
  ROADMAP_DAYS_V3,
  type ProjectBlockV4,
  type ProjectDayV4,
  type ProjectSprintBlocksV4,
  type ProjectSprintV4,
  type RoadmapPlanV4,
  type RoadmapStrategy,
} from '../lib/roadmap/validate.ts';
import {
  canGenerateBlock,
  nextGeneratableBlock,
  withGeneratedBlock,
  isDayDetailAvailable,
  getProjectDayPlan,
  dayToSubtaskIdsForSprint,
  projectOverviewModel,
} from '../lib/roadmap/projectBlocks.ts';
import {
  normalizeProjectBlueprintResponse,
  normalizeProjectBlockDaysResponse,
} from '../lib/roadmap/normalizeProjectBlocks.ts';
import { emptyProjectProgressState, type ProjectProgressState } from '../lib/roadmap/projectSprintProgress.ts';
import { getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ------------------------------ fixtures ------------------------------

function detailedDay(day: number, extras: Partial<ProjectDayV4> = {}): ProjectDayV4 {
  return {
    day,
    estimated_minutes: 120,
    today_goal: `A concrete artefact produced on day ${day} (a named file/doc).`,
    first_action: `Run the exact first command for day ${day}.`,
    understand: `Why day ${day}'s problem matters and how it connects to the final project.`,
    learn: `Teaching for day ${day}: concept, example, recommended pattern, trade-offs.`,
    build: `Step-by-step instructions for day ${day}, with the reasoning behind each step.`,
    build_steps: [
      `Create the named file for day ${day}`,
      `Run the named command for day ${day}`,
      `Check the named output for day ${day}`,
    ],
    objective: `Objective for day ${day}`,
    subtasks: [
      { id: 'task-1', title: `Sub-task 1 for day ${day}` },
      { id: 'task-2', title: `Sub-task 2 for day ${day}` },
    ],
    expected_artefact: `Artefact for day ${day}`,
    definition_of_done: `Definition of done for day ${day}`,
    how_to_verify: `Run the exact check for day ${day} and compare to the exact expected output.`,
    if_stuck: [
      { blocker: `Named blocker A on day ${day}`, fix: `Concrete fix A for day ${day}` },
      { blocker: `Named blocker B on day ${day}`, fix: `Concrete fix B for day ${day}` },
    ],
    common_mistakes: `Common mistakes to check on day ${day}.`,
    ...extras,
  };
}

function block(n: number): ProjectBlockV4 {
  const range = projectBlockRange(n);
  return {
    block: n,
    first_day: range.firstDay,
    last_day: range.lastDay,
    generated_at: '2026-07-19T00:00:00.000Z',
    days: Array.from({ length: PROJECT_BLOCK_SIZE_V4 }, (_, i) => detailedDay(range.firstDay + i)),
  };
}

function blocksSprint(blockNumbers: number[]): ProjectSprintBlocksV4 {
  return {
    format: 'blocks',
    project_title: 'Multi-tenant task scheduler',
    project_summary: 'A deployable scheduler that targets the candidate gaps.',
    stack: ['Node.js', 'Postgres'],
    blueprint: {
      problem_statement: 'Teams need reliable recurring background jobs.',
      target_user: 'Small SaaS teams running scheduled work.',
      what_you_will_build: 'A multi-tenant task scheduler with a dashboard.',
      final_outcome:
        'By Day 30 you will have a deployed multi-tenant task scheduler, a public repository, README, architecture diagram, demo video and a resume-ready project bullet.',
    },
    outline: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => ({
      day: i + 1,
      title: `Day ${i + 1} title`,
      outcome: `Day ${i + 1} intended outcome`,
    })),
    blocks: Object.fromEntries(blockNumbers.map((n) => [projectBlockKey(n), block(n)])),
  };
}

/** Progress with every generated day of `sprint` fully complete. */
function fullyCompleteState(sprint: ProjectSprintBlocksV4): ProjectProgressState {
  const state = emptyProjectProgressState();
  for (const b of Object.values(sprint.blocks)) {
    for (const d of b.days) {
      for (const st of d.subtasks) state.subtasks[`${d.day}:${st.id}`] = true;
      state.artefacts[String(d.day)] = true;
      state.dod[String(d.day)] = true;
    }
  }
  return state;
}

const TRACK_IDS = getPracticeConfig('backend_engineer')!.tracks.map((t) => t.id);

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

function v4PlanWithProject(project_sprint: RoadmapPlanV4['project_sprint']): RoadmapPlanV4 {
  return {
    roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V4,
    onboarding: {
      role_id: 'backend_engineer',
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
      days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => ({
        day: i + 1,
        estimated_minutes: 120,
        tasks: [
          {
            track_id: TRACK_IDS[(i) % TRACK_IDS.length],
            title: `Task title day ${i + 1}`,
            question: `A concrete, specific question for day ${i + 1} that is long enough to pass checks.`,
            topic: 'A topic',
            why_asked: 'Commonly asked.',
            estimated_minutes: 60,
            completion_criteria: 'Explained out loud.',
          },
        ],
      })),
    },
    project_sprint,
  };
}

// ------------------------- initial generation shape -------------------------

describe('new plans: blueprint + 30-day outline + Days 1-5 details (initial generation)', () => {
  /** A raw model response shaped like the blueprint prompt's schema. */
  function rawBlueprintResponse(overrides: Record<string, unknown> = {}) {
    const s = blocksSprint([1]);
    return {
      project_title: s.project_title,
      project_summary: s.project_summary,
      stack: s.stack,
      blueprint: { ...s.blueprint },
      outline: s.outline.map((o) => ({ ...o })),
      days: s.blocks[projectBlockKey(1)].days.map((d) => ({ ...d, subtasks: d.subtasks.map((t) => ({ ...t })) })),
      ...overrides,
    };
  }

  test('a valid initial response normalizes into a blocks sprint with blueprint, exactly 30 outline days, and ONLY block_1 (Days 1-5)', () => {
    const result = normalizeProjectBlueprintResponse(rawBlueprintResponse(), '2026-07-19T00:00:00.000Z');
    assert.equal(result.ok, true, result.diagnostic.missingOrMismatchedFields.join(', '));
    const sprint = result.sprint!;
    assert.equal(sprint.format, 'blocks');
    assert.equal(sprint.outline.length, 30);
    assert.deepEqual(Object.keys(sprint.blocks), ['block_1']);
    assert.deepEqual(
      sprint.blocks.block_1.days.map((d) => d.day),
      [1, 2, 3, 4, 5]
    );
    // …and the normalized sprint passes full generation-time validation.
    const validated = validateProjectBlocksSprintV4(sprint, {
      requireGuidance: true,
      requireConcreteTeaching: true,
      requireFirstBlock: true,
    });
    assert.equal(validated.ok, true, validated.reason);
    const plan = v4PlanWithProject(sprint);
    assert.equal(validateRoadmapPlanV4(plan).ok, true);
  });

  test('missing OPTIONAL teaching fields (understand/common_mistakes/code_or_template_example) never fail normalization — no retry can be triggered by them', () => {
    const raw = rawBlueprintResponse();
    for (const d of raw.days as Record<string, unknown>[]) {
      delete d.understand;
      delete d.common_mistakes;
      delete d.code_or_template_example;
    }
    const result = normalizeProjectBlueprintResponse(raw, '2026-07-19T00:00:00.000Z');
    assert.equal(result.ok, true, result.diagnostic.missingOrMismatchedFields.join(', '));
    assert.equal(result.sprint!.blocks.block_1.days[0].understand, undefined);
    assert.equal(result.sprint!.blocks.block_1.days[0].code_or_template_example, undefined);
    // The day still validates (optional teaching fields are never required).
    assert.equal(
      validateProjectBlocksSprintV4(result.sprint!, {
        requireGuidance: true,
        requireConcreteTeaching: true,
        requireFirstBlock: true,
      }).ok,
      true
    );
  });

  test('missing CORE teaching fields (today_goal/first_action/learn/how_to_verify) DO fail normalization', () => {
    for (const field of ['today_goal', 'first_action', 'learn', 'how_to_verify']) {
      const raw = rawBlueprintResponse();
      delete (raw.days as Record<string, unknown>[])[2][field];
      const result = normalizeProjectBlueprintResponse(raw, '2026-07-19T00:00:00.000Z');
      assert.equal(result.ok, false, `missing ${field} must fail`);
      assert.ok(result.diagnostic.missingOrMismatchedFields.some((f) => f.includes(field)));
    }
  });

  test('build is SYNTHESIZED from build_steps (numbered, newline-joined) — never model-authored', () => {
    const raw = rawBlueprintResponse();
    (raw.days as Record<string, unknown>[])[0].build = 'model-authored prose that must be ignored';
    const result = normalizeProjectBlueprintResponse(raw, '2026-07-19T00:00:00.000Z');
    assert.equal(result.ok, true, result.diagnostic.missingOrMismatchedFields.join(', '));
    const day1 = result.sprint!.blocks.block_1.days[0];
    assert.equal(day1.build, day1.build_steps!.map((s, i) => `${i + 1}. ${s}`).join('\n'));
    assert.ok(!day1.build!.includes('model-authored'));
  });

  test('too few build_steps (< 3) fails the day; overshoot (> 8) is trimmed mechanically, never retried', () => {
    const thin = rawBlueprintResponse();
    (thin.days as Record<string, unknown>[])[1].build_steps = ['Only step', 'Second step'];
    assert.equal(normalizeProjectBlueprintResponse(thin, 'now').ok, false);

    const long = rawBlueprintResponse();
    (long.days as Record<string, unknown>[])[1].build_steps = Array.from({ length: 10 }, (_, i) => `Named step ${i + 1}`);
    const result = normalizeProjectBlueprintResponse(long, 'now');
    assert.equal(result.ok, true, result.diagnostic.missingOrMismatchedFields.join(', '));
    assert.equal(result.sprint!.blocks.block_1.days[1].build_steps!.length, 8);
  });

  test('if_stuck needs 2-3 named blocker/fix pairs: one pair fails, a fix-less entry fails, a 4th pair is trimmed', () => {
    const one = rawBlueprintResponse();
    (one.days as Record<string, unknown>[])[0].if_stuck = [{ blocker: 'Named blocker', fix: 'Its fix' }];
    assert.equal(normalizeProjectBlueprintResponse(one, 'now').ok, false);

    const fixless = rawBlueprintResponse();
    (fixless.days as Record<string, unknown>[])[0].if_stuck = [
      { blocker: 'Named blocker A', fix: 'Fix A' },
      { blocker: 'Named blocker B' },
    ];
    assert.equal(normalizeProjectBlueprintResponse(fixless, 'now').ok, false);

    const four = rawBlueprintResponse();
    (four.days as Record<string, unknown>[])[0].if_stuck = Array.from({ length: 4 }, (_, i) => ({
      blocker: `Blocker ${i + 1}`,
      fix: `Fix ${i + 1}`,
    }));
    const result = normalizeProjectBlueprintResponse(four, 'now');
    assert.equal(result.ok, true, result.diagnostic.missingOrMismatchedFields.join(', '));
    assert.equal(result.sprint!.blocks.block_1.days[0].if_stuck!.length, 3);
  });

  test('a meaningful code_or_template_example is kept verbatim', () => {
    const raw = rawBlueprintResponse();
    (raw.days as Record<string, unknown>[])[0].code_or_template_example = 'const app = express(); // the app object every route hangs off';
    const result = normalizeProjectBlueprintResponse(raw, 'now');
    assert.equal(result.ok, true);
    assert.match(result.sprint!.blocks.block_1.days[0].code_or_template_example ?? '', /express\(\)/);
  });

  test('a missing blueprint field or short outline fails normalization', () => {
    const noBlueprint = rawBlueprintResponse({ blueprint: { problem_statement: 'x' } });
    assert.equal(normalizeProjectBlueprintResponse(noBlueprint, 'now').ok, false);
    const shortOutline = rawBlueprintResponse({ outline: [{ day: 1, title: 't', outcome: 'o' }] });
    assert.equal(normalizeProjectBlueprintResponse(shortOutline, 'now').ok, false);
  });

  test('a subsequent block response normalizes with day numbers pinned to the block range (model day drift repaired locally)', () => {
    const raw = {
      days: Array.from({ length: 5 }, (_, i) => ({ ...detailedDay(i + 1) })), // model numbered them 1-5 by mistake
    };
    const result = normalizeProjectBlockDaysResponse(raw, 2, '2026-07-19T00:00:00.000Z');
    assert.equal(result.ok, true, result.diagnostic.missingOrMismatchedFields.join(', '));
    assert.deepEqual(
      result.block!.days.map((d) => d.day),
      [6, 7, 8, 9, 10]
    );
    assert.equal(result.block!.first_day, 6);
    assert.equal(result.block!.last_day, 10);
  });
});

// --------------------------- lock / unlock rules ---------------------------

describe('future detailed blocks remain locked until generated', () => {
  const sprint = blocksSprint([1]);

  test('Days 1-5 are available; Days 6-30 are locked (outline only)', () => {
    for (let day = 1; day <= 5; day++) assert.equal(isDayDetailAvailable(sprint, day), true);
    for (let day = 6; day <= 30; day++) assert.equal(isDayDetailAvailable(sprint, day), false, `day ${day} must be locked`);
    assert.equal(getProjectDayPlan(sprint, 6), undefined);
    assert.ok(getProjectDayPlan(sprint, 3));
  });

  test('locked days contribute no subtask ids (progress cannot be toggled on them)', () => {
    const map = dayToSubtaskIdsForSprint(sprint);
    assert.deepEqual(Object.keys(map).map(Number).sort((a, b) => a - b), [1, 2, 3, 4, 5]);
  });

  test('block math: day -> block and block -> range', () => {
    assert.equal(projectBlockNumberForDay(1), 1);
    assert.equal(projectBlockNumberForDay(5), 1);
    assert.equal(projectBlockNumberForDay(6), 2);
    assert.equal(projectBlockNumberForDay(30), 6);
    assert.deepEqual(projectBlockRange(6), { firstDay: 26, lastDay: 30 });
    assert.equal(PROJECT_BLOCK_COUNT_V4 * PROJECT_BLOCK_SIZE_V4, 30);
  });
});

describe('completed block exposes the next-block generation; incomplete does not', () => {
  test('with block 1 incomplete, block 2 is not ready and cannot be generated', () => {
    const sprint = blocksSprint([1]);
    const state = emptyProjectProgressState();
    const next = nextGeneratableBlock(sprint, state);
    assert.deepEqual(next, { block: 2, firstDay: 6, lastDay: 10, ready: false });
    assert.deepEqual(canGenerateBlock(sprint, 2, state), { ok: false, reason: 'previous_block_incomplete' });
  });

  test('with every Day 1-5 fully complete (sub-tasks + artefact + DoD), block 2 becomes generatable', () => {
    const sprint = blocksSprint([1]);
    const state = fullyCompleteState(sprint);
    const next = nextGeneratableBlock(sprint, state);
    assert.deepEqual(next, { block: 2, firstDay: 6, lastDay: 10, ready: true });
    assert.deepEqual(canGenerateBlock(sprint, 2, state), { ok: true });
  });

  test('sub-tasks alone are not enough — artefact/DoD confirmations are required for block completion', () => {
    const sprint = blocksSprint([1]);
    const state = fullyCompleteState(sprint);
    delete state.dod['3']; // one unconfirmed definition of done
    assert.equal(canGenerateBlock(sprint, 2, state).ok, false);
  });

  test('blocks unlock strictly in order — block 3 cannot be generated while block 2 is missing', () => {
    const sprint = blocksSprint([1]);
    const state = fullyCompleteState(sprint);
    assert.deepEqual(canGenerateBlock(sprint, 3, state), { ok: false, reason: 'previous_block_missing' });
  });

  test('when all 6 blocks exist there is nothing left to generate', () => {
    const sprint = blocksSprint([1, 2, 3, 4, 5, 6]);
    assert.equal(nextGeneratableBlock(sprint, fullyCompleteState(sprint)), null);
  });
});

describe('duplicate generation is prevented and existing blocks are never overwritten', () => {
  test('canGenerateBlock rejects an already-generated block (duplicate request short-circuits before any model call)', () => {
    const sprint = blocksSprint([1, 2]);
    const state = fullyCompleteState(sprint);
    assert.deepEqual(canGenerateBlock(sprint, 2, state), { ok: false, reason: 'already_generated' });
    assert.deepEqual(canGenerateBlock(sprint, 1, state), { ok: false, reason: 'invalid_block' });
    assert.equal(canGenerateBlock({ days: [] }, 2, state).reason, 'not_blocks_format');
  });

  test('withGeneratedBlock is append-only — it refuses to replace an existing block', () => {
    const sprint = blocksSprint([1]);
    const appended = withGeneratedBlock(sprint, block(2));
    assert.ok(appended);
    assert.deepEqual(Object.keys(appended!.blocks).sort(), ['block_1', 'block_2']);
    // Attempting to write block 1 again is refused outright.
    assert.equal(withGeneratedBlock(sprint, block(1)), null);
    // The original sprint object is never mutated.
    assert.deepEqual(Object.keys(sprint.blocks), ['block_1']);
    // Blueprint and outline are carried over verbatim — the project never changes.
    assert.equal(appended!.blueprint, sprint.blueprint);
    assert.equal(appended!.outline, sprint.outline);
  });

  test('the API route guards the DB write too: pre-check, append-only helper, and a conditional (still-null + same generated_at) update', () => {
    const routeSrc = readFileSync(path.join(__dirname, '..', 'app/api/roadmap/project-block/route.ts'), 'utf8');
    assert.ok(routeSrc.includes('canGenerateBlock(sprint, block, progressState)'));
    assert.ok(routeSrc.includes('withGeneratedBlock(sprint, generatedBlock)'));
    assert.ok(routeSrc.includes(".eq('generated_at', row.generated_at)"));
    assert.match(routeSrc, /\.is\(`content->project_sprint->blocks->\$\{projectBlockKey\(block\)\}`, null\)/);
    assert.ok(routeSrc.includes('409'), 'a lost race/duplicate must 409, never overwrite');
  });

  test('the route is paid-only, zero credits, and generation is never automatic (button-triggered POST only)', () => {
    const routeSrc = readFileSync(path.join(__dirname, '..', 'app/api/roadmap/project-block/route.ts'), 'utf8');
    assert.ok(routeSrc.includes('isEntitled(profile)'));
    assert.ok(!routeSrc.includes('spend_credits') && !routeSrc.includes('refund_credits'));
    const viewSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/ProjectSprintBlocksView.tsx'), 'utf8');
    assert.ok(viewSrc.includes('onClick={generateNextBlock}'), 'the AI call fires only from the explicit button');
    assert.ok(!viewSrc.includes('useEffect'), 'no effect-driven automatic generation in the blocks view');
    assert.ok(viewSrc.includes('disabled={generating}'), 'the button must prevent duplicate in-flight requests');
    assert.match(viewSrc, /Generating Days/, 'the button must show a loading state');
  });
});

// ------------------------- overview card and layout -------------------------

describe('project overview card renders for both formats', () => {
  test('blocks-format plans expose the full blueprint on the overview model', () => {
    const overview = projectOverviewModel(blocksSprint([1]));
    assert.equal(overview.title, 'Multi-tenant task scheduler');
    assert.ok(overview.description);
    assert.match(overview.problem ?? '', /recurring background jobs/);
    assert.match(overview.targetUser ?? '', /SaaS teams/);
    assert.match(overview.whatYouWillBuild ?? '', /task scheduler/);
    assert.deepEqual(overview.stack, ['Node.js', 'Postgres']);
    assert.match(overview.finalOutcome ?? '', /By Day 30/);
  });

  test('legacy full-30-day v4 plans still get an overview card (title/description/stack; blueprint fields simply omitted)', () => {
    const legacy: ProjectSprintV4 = {
      project_title: 'Old plan project',
      project_summary: 'A pre-block plan.',
      stack: ['Python'],
      days: Array.from({ length: 30 }, (_, i) => detailedDay(i + 1)),
    };
    const overview = projectOverviewModel(legacy);
    assert.equal(overview.title, 'Old plan project');
    assert.deepEqual(overview.stack, ['Python']);
    assert.equal(overview.problem, undefined);
    assert.equal(overview.finalOutcome, undefined);
  });

  test('the card component renders every blueprint field and the Day-30 outcome', () => {
    const cardSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/ProjectOverviewCard.tsx'), 'utf8');
    for (const needle of ['Project overview', 'Problem it solves', "Who it's for", "What you'll build", 'stack', 'By Day 30']) {
      assert.ok(cardSrc.includes(needle), `overview card must render "${needle}"`);
    }
  });

  test('desktop: two-column grid with navigator left and overview right; mobile: overview stacks ABOVE the navigator', () => {
    for (const file of ['components/roadmap/ProjectSprintBlocksView.tsx', 'components/roadmap/ProjectSprintV4View.tsx']) {
      const src = readFileSync(path.join(__dirname, '..', file), 'utf8');
      assert.match(src, /lg:grid-cols-\[minmax\(0,1fr\)_minmax\(280px,340px\)\]/, `${file} must use the two-column desktop grid`);
      const overviewAt = src.indexOf('<ProjectOverviewCard');
      const trackerAt = src.indexOf('<ProjectProgressTracker');
      assert.ok(overviewAt >= 0 && trackerAt >= 0, `${file} must render both the overview card and the tracker`);
      assert.ok(overviewAt < trackerAt, `${file}: overview card must come first in the DOM (mobile stacks it on top)`);
      assert.ok(src.includes('lg:order-2') && src.includes('lg:order-1'), `${file} must flip the columns on desktop`);
    }
  });
});

// ----------------------------- compatibility -----------------------------

describe('existing roadmap versions remain compatible', () => {
  test('a full-30-day v4 plan still passes validateRoadmapPlanV4 and is recognized as the full format', () => {
    const fullSprint: ProjectSprintV4 = {
      project_title: 'A project',
      project_summary: 'A summary',
      stack: ['Node.js'],
      days: Array.from({ length: 30 }, (_, i) => detailedDay(i + 1)),
    };
    assert.equal(isFullProjectSprintV4(fullSprint), true);
    assert.equal(isBlockProjectSprint(fullSprint), false);
    assert.equal(validateRoadmapPlanV4(v4PlanWithProject(fullSprint)).ok, true);
  });

  test('a blocks-format v4 plan keeps roadmap_schema_version 4 — the GET route\'s v4/legacy classification is unchanged', () => {
    const plan = v4PlanWithProject(blocksSprint([1]));
    assert.equal(isRoadmapPlanV4(plan), true);
    assert.equal(isLegacyForV4(plan), false);
  });

  test('the project-progress route resolves days through getProjectDayPlan (both formats, locked days rejected)', () => {
    const routeSrc = readFileSync(path.join(__dirname, '..', 'app/api/roadmap/project-progress/route.ts'), 'utf8');
    assert.ok(routeSrc.includes('getProjectDayPlan(content.project_sprint, day)'));
    assert.ok(!routeSrc.includes('project_sprint.days[day - 1]'), 'must not index .days directly (crashes on blocks format)');
  });

  test('an old flat pre-subtask plan (no subtasks anywhere) is neither format — the regenerate panel path', () => {
    const flat = {
      project_title: 'Ancient plan',
      project_summary: 'Old shape',
      stack: ['x'],
      days: Array.from({ length: 30 }, (_, i) => ({ day: i + 1, estimated_minutes: 120, deliverable: 'old' })),
    };
    assert.equal(isBlockProjectSprint(flat), false);
    // isFullProjectSprintV4 is a SHAPE guard only — the render gate is
    // validateProjectDaysV4, which rejects this (covered in
    // roadmap-project-compat.test.ts); here we just confirm the blocks view
    // can never receive it.
  });

  test('a pre-concrete-tutorial blocks row (guidance fields only) still passes the render gate and requireGuidance, but fails requireConcreteTeaching', () => {
    const oldStyle = blocksSprint([1]);
    oldStyle.blocks.block_1 = {
      ...oldStyle.blocks.block_1,
      days: oldStyle.blocks.block_1.days.map((d) => {
        const { today_goal, first_action, build_steps, code_or_template_example, if_stuck, ...rest } = d;
        return rest as ProjectDayV4;
      }),
    };
    // Render gate (no flags) and the old generation bar keep working — old
    // saved rows must never bounce to a regenerate panel.
    assert.equal(validateProjectBlocksSprintV4(oldStyle).ok, true);
    assert.equal(validateProjectBlocksSprintV4(oldStyle, { requireGuidance: true }).ok, true);
    // Only the NEW generation bar rejects it.
    assert.equal(validateProjectBlocksSprintV4(oldStyle, { requireConcreteTeaching: true }).ok, false);
  });

  test('validateProjectBlocksSprintV4 rejects non-contiguous or malformed blocks', () => {
    const gap = blocksSprint([1]);
    gap.blocks[projectBlockKey(3)] = block(3); // block 2 missing
    assert.equal(validateProjectBlocksSprintV4(gap).ok, false);

    const wrongRange = blocksSprint([1]);
    wrongRange.blocks.block_1 = { ...wrongRange.blocks.block_1, last_day: 9 };
    assert.equal(validateProjectBlocksSprintV4(wrongRange).ok, false);

    const missingFirst = blocksSprint([]);
    assert.equal(validateProjectBlocksSprintV4(missingFirst, { requireFirstBlock: true }).ok, false);
    assert.equal(validateProjectBlocksSprintV4(missingFirst).ok, true, 'render-time gate tolerates an outline-only row');
  });
});
