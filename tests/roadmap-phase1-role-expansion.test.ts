/**
 * Focused tests for the Phase 1 role expansion (2026-07-28): Forward
 * Deployed Engineer, AI Engineer, ML Engineer added to SUPPORTED_ROLES +
 * PRACTICE_CONFIGS with bespoke ROLE_PHASE_OVERRIDES (not the generic
 * standardPhases() fallback). See feature/roadmap-role-expansion.
 *
 * No network/model calls anywhere in this file. Run with: npm test.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { SUPPORTED_ROLES, getRoleConfig } from '../lib/roadmap/roles.ts';
import { PRACTICE_CONFIGS, getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';
import { validateInterviewPhaseOrder, type InterviewDayV4 } from '../lib/roadmap/validate.ts';

const NEW_ROLE_IDS = ['forward_deployed_engineer', 'ai_engineer', 'ml_engineer'];

describe('Phase 1 role expansion — role catalog', () => {
  test('all 3 new roles exist in SUPPORTED_ROLES with 4 pillars each', () => {
    for (const id of NEW_ROLE_IDS) {
      const role = getRoleConfig(id);
      assert.ok(role, `${id} missing from SUPPORTED_ROLES`);
      assert.equal(role!.pillars.length, 4);
      assert.ok(role!.projectKind.trim().length > 0, `${id} must have a non-empty projectKind`);
    }
  });

  test('SUPPORTED_ROLES has no duplicate ids after the expansion', () => {
    const ids = SUPPORTED_ROLES.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
  });
});

describe('Phase 1 role expansion — practice config (tracks + bespoke phases, not the generic fallback)', () => {
  test('Forward Deployed Engineer has the 4 specified tracks + behavioural', () => {
    const config = getPracticeConfig('forward_deployed_engineer')!;
    assert.deepEqual(
      config.tracks.map((t) => t.id),
      ['coding_problem_solving', 'rapid_prototyping_integration', 'customer_communication', 'cross_functional_problem_solving', 'behavioural']
    );
  });

  test('AI Engineer has the 4 specified tracks + behavioural', () => {
    const config = getPracticeConfig('ai_engineer')!;
    assert.deepEqual(
      config.tracks.map((t) => t.id),
      ['llm_fundamentals', 'rag_retrieval', 'ai_system_design_eval', 'mlops_deployment', 'behavioural']
    );
  });

  test('ML Engineer has the 4 specified tracks + behavioural', () => {
    const config = getPracticeConfig('ml_engineer')!;
    assert.deepEqual(
      config.tracks.map((t) => t.id),
      ['ml_fundamentals', 'model_training_feature_eng', 'mlops_deployment_scale', 'distributed_training_infra', 'behavioural']
    );
  });

  test('Forward Deployed Engineer phases match the bespoke day-range spec (6/7/7/4/3)', () => {
    const config = getPracticeConfig('forward_deployed_engineer')!;
    assert.deepEqual(
      config.phases.map((p) => [p.trackId, p.firstDay, p.lastDay]),
      [
        ['coding_problem_solving', 1, 6],
        ['rapid_prototyping_integration', 7, 13],
        ['customer_communication', 14, 20],
        ['cross_functional_problem_solving', 21, 24],
        ['behavioural', 25, 27],
      ]
    );
  });

  test('AI Engineer and ML Engineer phases both match the bespoke 8/6/6/4/3 day-range spec', () => {
    for (const roleId of ['ai_engineer', 'ml_engineer']) {
      const config = getPracticeConfig(roleId)!;
      const ranges = config.phases.map((p) => [p.firstDay, p.lastDay]);
      assert.deepEqual(ranges, [
        [1, 8],
        [9, 14],
        [15, 20],
        [21, 24],
        [25, 27],
      ]);
    }
  });

  test('none of the 3 new roles fell through to the generic standardPhases() fallback (every phase has bespoke guidance except behavioural)', () => {
    for (const roleId of NEW_ROLE_IDS) {
      const config = getPracticeConfig(roleId)!;
      const nonBehaviouralPhases = config.phases.filter((p) => p.trackId !== 'behavioural');
      for (const phase of nonBehaviouralPhases) {
        assert.ok(
          (phase.guidance ?? '').trim().length > 20,
          `${roleId}'s ${phase.trackId} phase should carry bespoke progression guidance, not just a bare day range`
        );
      }
    }
  });

  test('every new role passes the same generic phase-order validator real generations are checked against', () => {
    for (const roleId of NEW_ROLE_IDS) {
      const config = getPracticeConfig(roleId)!;
      const days: InterviewDayV4[] = Array.from({ length: 30 }, (_, i) => {
        const day = i + 1;
        const phase =
          config.phases.find((p) => day >= p.firstDay && day <= p.lastDay) ??
          config.phases[config.phases.length - 1];
        return {
          day,
          estimated_minutes: 120,
          tasks: [
            {
              track_id: phase.trackId,
              title: 'Task',
              question: 'Question?',
              topic: 'Topic',
              why_asked: 'Because.',
              estimated_minutes: 120,
              completion_criteria: 'Done.',
            },
          ],
        };
      });
      const result = validateInterviewPhaseOrder(days, config);
      assert.ok(result.ok, `${roleId}: ${'reason' in result ? result.reason : ''}`);
    }
  });
});

describe('Phase 1 role expansion — catalog count reflects the 12 + 3 + Batch A + Batch B total', () => {
  test('SUPPORTED_ROLES and PRACTICE_CONFIGS both total 26', () => {
    // 12 original + 3 Phase 1 + 5 Batch A + 6 Batch B (2026-07-29).
    assert.equal(SUPPORTED_ROLES.length, 26);
    assert.equal(PRACTICE_CONFIGS.length, 26);
  });
});
