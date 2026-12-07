/**
 * Regression tests for the Build a Project crash: ProjectSprintV4View
 * assumed every `project_sprint.days[i].subtasks` was a real array and
 * called `.map()` on it — a roadmap saved before the sub-task redesign (or
 * any otherwise-corrupt row) has the OLD flat project-day shape (no
 * `subtasks` at all), so that crashed with
 * "Cannot read properties of undefined (reading 'map')".
 *
 * Fix: DualRoadmapViewV4 gates the Project tab on
 * validateProjectDaysV4(plan.project_sprint.days).ok BEFORE ever rendering
 * ProjectSprintV4View — an invalid shape shows a clean "older format,
 * please regenerate" panel instead, reusing the existing onEdit
 * regeneration flow. Not fixed with `d.subtasks?.map()` alone: an optional
 * chain would only avoid the immediate crash while still silently
 * rendering a broken/empty tracker.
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
  PROJECT_MIN_SUBTASKS_V4,
  PROJECT_MAX_SUBTASKS_V4,
  ROADMAP_DAYS_V3,
  validateProjectDaysV4,
  type ProjectDayV4,
} from '../lib/roadmap/validate.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function validProjectDay(day: number): ProjectDayV4 {
  return {
    day,
    estimated_minutes: 120,
    objective: `Objective for day ${day}`,
    subtasks: [
      { id: 'task-1', title: `Sub-task 1 for day ${day}` },
      { id: 'task-2', title: `Sub-task 2 for day ${day}` },
    ],
    expected_artefact: `Artefact for day ${day}`,
    definition_of_done: `Definition of done for day ${day}`,
  };
}

function validProjectDays(): ProjectDayV4[] {
  return Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => validProjectDay(i + 1));
}

/** The OLD (pre-sub-task-redesign) flat project-day shape — no `subtasks` at all. */
function oldShapedProjectDay(day: number) {
  return {
    day,
    week: Math.ceil(day / 7),
    week_label: 'Some week',
    estimated_minutes: 120,
    learn: `Concept for day ${day}`,
    build: `Build step for day ${day}`,
    why_it_matters: 'It matters.',
    design_decisions: 'A decision.',
    tools: ['Some tool'],
    deliverable: `Deliverable for day ${day}`,
    completion_criteria: 'Some criteria',
    suggested_commit: `day-${day}: progress`,
  };
}

describe('validateProjectDaysV4 detects invalid/old project-day shapes (the actual crash cause)', () => {
  test('accepts a fully valid 30-day plan with 2-5 subtasks per day', () => {
    const result = validateProjectDaysV4(validProjectDays());
    assert.equal(result.ok, true, result.reason);
  });

  test('rejects a plan where every day uses the OLD shape (no subtasks field at all)', () => {
    const oldDays = Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => oldShapedProjectDay(i + 1));
    const result = validateProjectDaysV4(oldDays);
    assert.equal(result.ok, false);
  });

  test('rejects a plan where just ONE day is missing subtasks — never silently tolerated', () => {
    const days = validProjectDays();
    // Simulate a partially-migrated/corrupt row: day 15 reverted to the old shape.
    days[14] = oldShapedProjectDay(15) as unknown as ProjectDayV4;
    const result = validateProjectDaysV4(days);
    assert.equal(result.ok, false);
  });

  test('rejects a day whose subtasks is undefined outright (the literal .map() crash trigger)', () => {
    const days = validProjectDays();
    days[0] = { ...days[0], subtasks: undefined as unknown as ProjectDayV4['subtasks'] };
    const result = validateProjectDaysV4(days);
    assert.equal(result.ok, false);
  });

  test('rejects a day with 1 subtask (below the 2-5 minimum) or 6 subtasks (above the maximum)', () => {
    const tooFew = validProjectDays();
    tooFew[0] = { ...tooFew[0], subtasks: [{ id: 'task-1', title: 'Only one' }] };
    assert.equal(validateProjectDaysV4(tooFew).ok, false);

    const tooMany = validProjectDays();
    tooMany[0] = {
      ...tooMany[0],
      subtasks: Array.from({ length: 6 }, (_, i) => ({ id: `task-${i + 1}`, title: `Sub-task ${i + 1}` })),
    };
    assert.equal(validateProjectDaysV4(tooMany).ok, false);
  });

  test('PROJECT_MIN_SUBTASKS_V4/PROJECT_MAX_SUBTASKS_V4 are 2 and 5 (newly generated plans must always be in this range)', () => {
    assert.equal(PROJECT_MIN_SUBTASKS_V4, 2);
    assert.equal(PROJECT_MAX_SUBTASKS_V4, 5);
  });
});

describe('DualRoadmapViewV4 never renders ProjectSprintV4View with invalid project-day data (static source check)', () => {
  const src = readFileSync(path.join(__dirname, '..', 'components/roadmap/DualRoadmapViewV4.tsx'), 'utf8');

  test('computes a validity flag from validateProjectDaysV4 before rendering the Project tab', () => {
    assert.ok(src.includes('validateProjectDaysV4(projectSprint.days)'));
    assert.ok(src.includes('isProjectSprintValid'));
  });

  test('ProjectSprintV4View is only rendered when the validity flag is true (blocks-format plans route to ProjectSprintBlocksView instead)', () => {
    assert.ok(src.includes("tab === 'project' && !isBlocksProject && isProjectSprintValid"));
    assert.ok(src.includes("tab === 'project' && isBlocksProject"));
    assert.ok(src.includes('<ProjectSprintBlocksView'));
  });

  test('shows the exact clean regenerate message instead of crashing', () => {
    assert.match(src, /Your project plan uses an older format/);
    assert.match(src, /Regenerate it to get the new step-by-step project builder/);
  });

  test('the regenerate button reuses the existing roadmap regeneration flow (onEdit), not a bespoke new flow', () => {
    const fallbackStart = src.indexOf("tab === 'project' && !isProjectSprintValid");
    assert.ok(fallbackStart >= 0);
    const fallbackSlice = src.slice(fallbackStart, fallbackStart + 700);
    assert.ok(fallbackSlice.includes('onClick={onEdit}'), 'the regenerate button must call the existing onEdit callback');
  });

  test('does not fix this only with optional chaining (d.subtasks?.map) — an explicit structural guard exists', () => {
    assert.ok(!src.includes('.subtasks?.'), 'DualRoadmapViewV4 itself should never touch .subtasks at all, guarded or not');
  });
});
