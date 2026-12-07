/**
 * Focused, deterministic tests for the Build a Project sprint's (schema v4)
 * sub-task-based progress logic (lib/roadmap/projectSprintProgress.ts) and
 * the concurrency-safe persistence route (app/api/roadmap/project-progress/
 * route.ts + the set_roadmap_progress_flag() Postgres RPC).
 *
 * Deliberately self-contained — no imports from lib/roadmap/contribution.ts
 * or lib/roadmap/evidence.ts (Interview Ready's equivalent modules), and
 * every test here confirms the two never cross-import each other, so
 * Interview Ready and Build a Project activity/streak calculations can
 * never accidentally mix.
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
  PROJECT_TOTAL_DAYS,
  PROJECT_PHASES_V4,
  projectPhaseForDay,
  projectPhaseLabel,
  emptyProjectProgressState,
  isSubtaskComplete,
  isArtefactConfirmed,
  isDefinitionOfDoneConfirmed,
  completedSubtaskCountForDay,
  isProjectDayFullyComplete,
  isProjectDayActive,
  projectDayCompletionRatio,
  projectContributionLevel,
  projectActiveDaysSet,
  projectCurrentStreak,
  projectLongestStreak,
  projectActiveDaysCount,
  computeProjectStats,
  type ProjectProgressState,
} from '../lib/roadmap/projectSprintProgress.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function stateWith(overrides: Partial<ProjectProgressState>): ProjectProgressState {
  return { ...emptyProjectProgressState(), ...overrides };
}

describe('TOTAL_DAYS / emptyProjectProgressState', () => {
  test('PROJECT_TOTAL_DAYS is 30', () => {
    assert.equal(PROJECT_TOTAL_DAYS, 30);
  });
  test('emptyProjectProgressState has no completions', () => {
    const state = emptyProjectProgressState();
    assert.deepEqual(state, { subtasks: {}, artefacts: {}, dod: {} });
  });
});

describe('PROJECT_PHASES_V4 / projectPhaseForDay — Build a Project\'s own 7-phase structure', () => {
  test('has exactly the 7 suggested phases, in order, covering days 1-30 with no gaps or overlaps', () => {
    const expected = ['direction', 'setup', 'core_build', 'production_quality', 'deployment', 'demo', 'resume_proof'];
    assert.deepEqual(PROJECT_PHASES_V4.map((p) => p.id), expected);
    let expectedNextFirstDay = 1;
    for (const phase of PROJECT_PHASES_V4) {
      assert.equal(phase.firstDay, expectedNextFirstDay, `${phase.id} should start right after the previous phase ends`);
      assert.ok(phase.lastDay >= phase.firstDay);
      expectedNextFirstDay = phase.lastDay + 1;
    }
    assert.equal(expectedNextFirstDay - 1, 30, 'phases must cover exactly days 1-30');
  });

  test('projectPhaseForDay maps boundary days to the guided execution progression (1-3 understand, 4-8 plan/setup, 9-18 build, 19-22 quality, 23-25 deploy, 26-28 docs/demo, 29-30 story/resume)', () => {
    assert.equal(projectPhaseForDay(1), 'direction');
    assert.equal(projectPhaseForDay(3), 'direction');
    assert.equal(projectPhaseForDay(4), 'setup');
    assert.equal(projectPhaseForDay(8), 'setup');
    assert.equal(projectPhaseForDay(9), 'core_build');
    assert.equal(projectPhaseForDay(18), 'core_build');
    assert.equal(projectPhaseForDay(19), 'production_quality');
    assert.equal(projectPhaseForDay(22), 'production_quality');
    assert.equal(projectPhaseForDay(23), 'deployment');
    assert.equal(projectPhaseForDay(25), 'deployment');
    assert.equal(projectPhaseForDay(26), 'demo');
    assert.equal(projectPhaseForDay(28), 'demo');
    assert.equal(projectPhaseForDay(29), 'resume_proof');
    assert.equal(projectPhaseForDay(30), 'resume_proof');
  });

  test('projectPhaseLabel resolves each phase id to its human label', () => {
    assert.equal(projectPhaseLabel('direction'), 'Understand the Problem');
    assert.equal(projectPhaseLabel('core_build'), 'Core Build');
    assert.equal(projectPhaseLabel('resume_proof'), 'Story & Resume Proof');
  });

  test('never imports Interview Ready\'s milestone system (docblock mentions for context are fine, imports are not)', () => {
    const src = readFileSync(path.join(__dirname, '..', 'lib/roadmap/projectSprintProgress.ts'), 'utf8');
    assert.ok(!src.includes("from './validate'"), 'projectSprintProgress.ts must not import from validate.ts');
    assert.ok(!/^\s*(import|export)\s.*MILESTONES_V4/m.test(src));
    assert.ok(!/^\s*(import|export)\s.*milestoneForDay/m.test(src));
  });
});

describe('isSubtaskComplete / isArtefactConfirmed / isDefinitionOfDoneConfirmed', () => {
  test('reads the exact key format', () => {
    const state = stateWith({ subtasks: { '4:task-2': true }, artefacts: { '4': true }, dod: { '5': true } });
    assert.equal(isSubtaskComplete(4, 'task-2', state), true);
    assert.equal(isSubtaskComplete(4, 'task-1', state), false);
    assert.equal(isSubtaskComplete(5, 'task-2', state), false);
    assert.equal(isArtefactConfirmed(4, state), true);
    assert.equal(isArtefactConfirmed(5, state), false);
    assert.equal(isDefinitionOfDoneConfirmed(5, state), true);
    assert.equal(isDefinitionOfDoneConfirmed(4, state), false);
  });

  test('an explicit false is treated the same as an absent key', () => {
    const state = stateWith({ subtasks: { '1:task-1': false } });
    assert.equal(isSubtaskComplete(1, 'task-1', state), false);
  });
});

describe('completedSubtaskCountForDay', () => {
  test('counts only the completed subtasks for that day', () => {
    const state = stateWith({ subtasks: { '1:task-1': true, '1:task-2': false, '1:task-3': true, '2:task-1': true } });
    assert.equal(completedSubtaskCountForDay(1, ['task-1', 'task-2', 'task-3'], state), 2);
    assert.equal(completedSubtaskCountForDay(2, ['task-1'], state), 1);
    assert.equal(completedSubtaskCountForDay(3, ['task-1'], state), 0);
  });
});

describe('isProjectDayFullyComplete — the corrected rule (never inferred from sub-tasks alone)', () => {
  const subtaskIds = ['task-1', 'task-2'];

  test('all sub-tasks done but NEITHER confirmation set -> not fully complete', () => {
    const state = stateWith({ subtasks: { '1:task-1': true, '1:task-2': true } });
    assert.equal(isProjectDayFullyComplete(1, subtaskIds, state), false);
  });

  test('all sub-tasks done + artefact confirmed but DoD not confirmed -> not fully complete', () => {
    const state = stateWith({ subtasks: { '1:task-1': true, '1:task-2': true }, artefacts: { '1': true } });
    assert.equal(isProjectDayFullyComplete(1, subtaskIds, state), false);
  });

  test('all sub-tasks done + DoD confirmed but artefact not confirmed -> not fully complete', () => {
    const state = stateWith({ subtasks: { '1:task-1': true, '1:task-2': true }, dod: { '1': true } });
    assert.equal(isProjectDayFullyComplete(1, subtaskIds, state), false);
  });

  test('all sub-tasks done + BOTH confirmations -> fully complete', () => {
    const state = stateWith({
      subtasks: { '1:task-1': true, '1:task-2': true },
      artefacts: { '1': true },
      dod: { '1': true },
    });
    assert.equal(isProjectDayFullyComplete(1, subtaskIds, state), true);
  });

  test('both confirmations set but a sub-task still incomplete -> not fully complete', () => {
    const state = stateWith({ subtasks: { '1:task-1': true }, artefacts: { '1': true }, dod: { '1': true } });
    assert.equal(isProjectDayFullyComplete(1, subtaskIds, state), false);
  });

  test('a day with zero scheduled subtasks is never fully complete', () => {
    const state = stateWith({ artefacts: { '1': true }, dod: { '1': true } });
    assert.equal(isProjectDayFullyComplete(1, [], state), false);
  });
});

describe('isProjectDayActive', () => {
  test('active when at least one sub-task is done', () => {
    const state = stateWith({ subtasks: { '1:task-1': true } });
    assert.equal(isProjectDayActive(1, ['task-1', 'task-2'], state), true);
  });
  test('active when only the artefact is confirmed (no sub-tasks yet)', () => {
    const state = stateWith({ artefacts: { '1': true } });
    assert.equal(isProjectDayActive(1, ['task-1'], state), true);
  });
  test('active when only DoD is confirmed', () => {
    const state = stateWith({ dod: { '1': true } });
    assert.equal(isProjectDayActive(1, ['task-1'], state), true);
  });
  test('not active when nothing is done', () => {
    const state = emptyProjectProgressState();
    assert.equal(isProjectDayActive(1, ['task-1'], state), false);
  });
});

describe('projectDayCompletionRatio — subtasks + artefact + DoD as units', () => {
  test('0 of 4 units -> 0', () => {
    const state = emptyProjectProgressState();
    assert.equal(projectDayCompletionRatio(1, ['task-1', 'task-2'], state), 0);
  });
  test('2 of 4 units (both subtasks, no confirmations) -> 0.5', () => {
    const state = stateWith({ subtasks: { '1:task-1': true, '1:task-2': true } });
    assert.equal(projectDayCompletionRatio(1, ['task-1', 'task-2'], state), 0.5);
  });
  test('4 of 4 units (all subtasks + both confirmations) -> 1', () => {
    const state = stateWith({
      subtasks: { '1:task-1': true, '1:task-2': true },
      artefacts: { '1': true },
      dod: { '1': true },
    });
    assert.equal(projectDayCompletionRatio(1, ['task-1', 'task-2'], state), 1);
  });
  test('a ratio of 1 always coincides with isProjectDayFullyComplete', () => {
    const subtaskIds = ['task-1', 'task-2', 'task-3'];
    const state = stateWith({
      subtasks: { '1:task-1': true, '1:task-2': true, '1:task-3': true },
      artefacts: { '1': true },
      dod: { '1': true },
    });
    assert.equal(projectDayCompletionRatio(1, subtaskIds, state), 1);
    assert.equal(isProjectDayFullyComplete(1, subtaskIds, state), true);
  });
});

describe('projectContributionLevel — exact formula from the product spec', () => {
  test('0% -> level 0', () => assert.equal(projectContributionLevel(0), 0));
  test('25% -> level 1', () => assert.equal(projectContributionLevel(0.25), 1));
  test('a small positive ratio -> level 1', () => assert.equal(projectContributionLevel(0.1), 1));
  test('26% -> level 2', () => assert.equal(projectContributionLevel(0.26), 2));
  test('50% -> level 2', () => assert.equal(projectContributionLevel(0.5), 2));
  test('51% -> level 3', () => assert.equal(projectContributionLevel(0.51), 3));
  test('99% -> level 3', () => assert.equal(projectContributionLevel(0.99), 3));
  test('100% -> level 4', () => assert.equal(projectContributionLevel(1), 4));
});

describe('projectActiveDaysSet / streaks / active count (self-contained, mirrors contribution.ts)', () => {
  test('projectActiveDaysSet only includes days where isProjectDayActive is true', () => {
    const dayToSubtaskIds = { 1: ['task-1'], 2: ['task-1'], 3: ['task-1'] };
    const state = stateWith({ subtasks: { '1:task-1': true }, artefacts: { '2': true } });
    const active = projectActiveDaysSet(dayToSubtaskIds, state);
    assert.deepEqual(active, new Set([1, 2]));
  });

  test('projectCurrentStreak counts consecutive active days ending at today', () => {
    assert.equal(projectCurrentStreak(new Set([1, 2, 3]), 3), 3);
  });

  test('projectCurrentStreak has leniency for a not-yet-done today', () => {
    assert.equal(projectCurrentStreak(new Set([1, 2, 3]), 4), 3);
  });

  test('projectLongestStreak finds the longest run anywhere in range', () => {
    assert.equal(projectLongestStreak(new Set([1, 2, 3, 10, 11, 12, 13]), 30), 4);
  });

  test('projectActiveDaysCount matches the set size', () => {
    assert.equal(projectActiveDaysCount(new Set([1, 5, 9])), 3);
  });
});

describe('computeProjectStats', () => {
  test('aggregates subtasksCompleted, daysCompleted, activeDays, streaks, and overall completion %', () => {
    const dayToSubtaskIds = { 1: ['task-1', 'task-2'], 2: ['task-1', 'task-2'] };
    const state = stateWith({
      subtasks: { '1:task-1': true, '1:task-2': true, '2:task-1': true },
      artefacts: { '1': true },
      dod: { '1': true },
    });
    const stats = computeProjectStats(dayToSubtaskIds, state, 2);
    assert.equal(stats.subtasksCompleted, 3);
    assert.equal(stats.daysCompleted, 1); // only day 1 has both confirmations too
    assert.equal(stats.activeDays, 2);
    assert.equal(stats.currentStreak, 2);
    assert.equal(stats.longestStreak, 2);
    // day 1 ratio = 4/4 = 1, day 2 ratio = 1/4 = 0.25 -> average 0.625 -> 63%
    assert.equal(stats.overallCompletionPercent, 63);
  });

  test('returns zeroed stats for an empty plan', () => {
    const stats = computeProjectStats({}, emptyProjectProgressState(), 1);
    assert.equal(stats.subtasksCompleted, 0);
    assert.equal(stats.daysCompleted, 0);
    assert.equal(stats.activeDays, 0);
    assert.equal(stats.overallCompletionPercent, 0);
  });
});

// ============================ Cross-import isolation (static source check) ============================

describe('Interview Ready and Build a Project progress logic never cross-import', () => {
  const projectProgressSrc = readFileSync(path.join(__dirname, '..', 'lib/roadmap/projectSprintProgress.ts'), 'utf8');
  const contributionSrc = readFileSync(path.join(__dirname, '..', 'lib/roadmap/contribution.ts'), 'utf8');
  const evidenceSrc = readFileSync(path.join(__dirname, '..', 'lib/roadmap/evidence.ts'), 'utf8');

  test('projectSprintProgress.ts imports neither contribution.ts nor evidence.ts', () => {
    assert.ok(!projectProgressSrc.includes("from './contribution'"));
    assert.ok(!projectProgressSrc.includes("from './evidence'"));
  });

  test('contribution.ts and evidence.ts do not import projectSprintProgress.ts', () => {
    assert.ok(!contributionSrc.includes('projectSprintProgress'));
    assert.ok(!evidenceSrc.includes('projectSprintProgress'));
  });

  test('projectSprintProgress.ts makes zero AI calls (no lib/ai import, no complete() call)', () => {
    assert.ok(!projectProgressSrc.includes("from '@/lib/ai'"));
    assert.ok(!projectProgressSrc.includes('complete('));
  });
});

// ============================ Concurrency-safe persistence (static source check) ============================

describe('Project progress persistence is concurrency-safe (atomic RPC, not app-level read-modify-write)', () => {
  const routeSrc = readFileSync(
    path.join(__dirname, '..', 'app', 'api', 'roadmap', 'project-progress', 'route.ts'),
    'utf8'
  );
  const migrationSrc = readFileSync(
    path.join(__dirname, '..', 'supabase', '2026-07-18-roadmap-daily-practice.sql'),
    'utf8'
  );

  test('the route calls the set_roadmap_progress_flag RPC, never a whole-column update', () => {
    assert.ok(routeSrc.includes("supabase.rpc('set_roadmap_progress_flag'"));
    assert.ok(!routeSrc.includes(".update({ progress"), 'must not do an app-level read-modify-write of the whole progress column');
  });

  test('the route is paid-gated and makes zero AI calls', () => {
    assert.ok(routeSrc.includes('isEntitled'));
    assert.ok(!routeSrc.includes("from '@/lib/ai'"));
  });

  test('the route validates day/kind/subtask_id against the loaded v4 roadmap before calling the RPC', () => {
    assert.ok(routeSrc.includes('isRoadmapPlanV4'));
    assert.ok(routeSrc.includes('dayPlan.subtasks.some'));
  });

  test('the migration defines set_roadmap_progress_flag as a single atomic UPDATE statement', () => {
    assert.match(migrationSrc, /create or replace function public\.set_roadmap_progress_flag/);
    assert.match(migrationSrc, /language plpgsql/);
    assert.match(migrationSrc, /security invoker/);
    // Exactly one UPDATE statement in the function body — the atomicity guarantee.
    const updateCount = (migrationSrc.match(/update public\.roadmaps/g) ?? []).length;
    assert.equal(updateCount, 1, `expected exactly one UPDATE statement, found ${updateCount}`);
  });

  test('the RPC scopes writes by auth.uid(), never a client-supplied user id', () => {
    assert.match(migrationSrc, /where user_id = auth\.uid\(\)/);
    assert.ok(!migrationSrc.includes('p_user_id'), 'must not accept a client-supplied user id parameter');
  });

  test('the RPC restricts p_top_key to the three Build a Project progress keys', () => {
    assert.match(
      migrationSrc,
      /p_top_key not in \('project_subtasks', 'project_artefacts', 'project_dod'\)/
    );
  });

  test('the RPC is granted to the authenticated role', () => {
    assert.match(migrationSrc, /grant execute on function public\.set_roadmap_progress_flag.* to authenticated;/);
  });

  test('no new migration file was introduced for this persistence (reuses the existing pending migration)', () => {
    // Confirms "no new migration is required" — the RPC lives in the SAME
    // file as the roadmap_evidence/strategy migration already pending
    // approval, not a second new .sql file.
    assert.ok(migrationSrc.includes('roadmap_evidence'), 'expected the RPC to be appended to the existing pending migration');
  });
});

describe('Migration safety hardening (BEGIN/COMMIT, idempotent policies, locked-down RPC)', () => {
  const migrationSrc = readFileSync(
    path.join(__dirname, '..', 'supabase', '2026-07-18-roadmap-daily-practice.sql'),
    'utf8'
  );

  test('the whole migration is wrapped in a single BEGIN/COMMIT transaction', () => {
    const beginIndex = migrationSrc.search(/^begin;/m);
    const commitIndex = migrationSrc.search(/^commit;/m);
    assert.ok(beginIndex >= 0, 'expected a top-level BEGIN;');
    assert.ok(commitIndex > beginIndex, 'expected COMMIT; after BEGIN;');
    // Everything else (alter table, create table, policies, the function) must sit between them.
    assert.ok(migrationSrc.indexOf('create table if not exists public.roadmap_evidence') > beginIndex);
    assert.ok(migrationSrc.indexOf('create or replace function public.set_roadmap_progress_flag') < commitIndex);
  });

  test('all 4 roadmap_evidence RLS policies are dropped before being recreated (safe to rerun)', () => {
    for (const policy of [
      'own roadmap evidence select',
      'own roadmap evidence insert',
      'own roadmap evidence update',
      'own roadmap evidence delete',
    ]) {
      assert.match(
        migrationSrc,
        new RegExp(`drop policy if exists "${policy}" on public\\.roadmap_evidence;`),
        `expected a DROP POLICY IF EXISTS for "${policy}"`
      );
    }
  });

  test('the RPC locks search_path so every reference must be schema-qualified', () => {
    assert.match(migrationSrc, /set search_path = ''/);
  });

  test('the RPC rejects null arguments', () => {
    assert.match(migrationSrc, /p_top_key is null or p_sub_key is null or p_value is null/);
  });

  test('the RPC rejects a blank sub_key', () => {
    assert.match(migrationSrc, /btrim\(p_sub_key\) = ''/);
  });

  test('the RPC rejects a malformed subtask key (must be "<1-30>:<non-blank id>")', () => {
    assert.match(migrationSrc, /\^\(\[1-9\]\|\[12\]\[0-9\]\|30\):\\S\+\$/);
  });

  test('the RPC rejects a malformed artefact/dod day key (must be "<1-30>")', () => {
    assert.match(migrationSrc, /\^\(\[1-9\]\|\[12\]\[0-9\]\|30\)\$/);
  });

  test('default PUBLIC/anon execute access is explicitly revoked before granting to authenticated', () => {
    const revokePublicIdx = migrationSrc.indexOf('revoke all on function public.set_roadmap_progress_flag(text, text, boolean) from public;');
    const revokeAnonIdx = migrationSrc.indexOf('revoke all on function public.set_roadmap_progress_flag(text, text, boolean) from anon;');
    const grantIdx = migrationSrc.indexOf('grant execute on function public.set_roadmap_progress_flag(text, text, boolean) to authenticated;');
    assert.ok(revokePublicIdx >= 0, 'expected REVOKE ... FROM public');
    assert.ok(revokeAnonIdx >= 0, 'expected REVOKE ... FROM anon');
    assert.ok(grantIdx > revokePublicIdx && grantIdx > revokeAnonIdx, 'revokes must happen before the authenticated grant');
  });

  test('roadmaps.user_id is documented as the primary key the RPC relies on for uniqueness', () => {
    assert.match(migrationSrc, /user_id is `primary key`/);
  });
});
