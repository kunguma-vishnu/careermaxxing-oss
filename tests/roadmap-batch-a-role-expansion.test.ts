/**
 * Focused tests for the Batch A role expansion (2026-07-29): Data Scientist,
 * DevOps Engineer / SRE, Cloud Engineer / Solutions Architect, Cybersecurity
 * Analyst, and AI Product Manager added to SUPPORTED_ROLES +
 * PRACTICE_CONFIGS with bespoke ROLE_PHASE_OVERRIDES (not the generic
 * standardPhases() fallback). See feature/roadmap-roles-4-14.
 *
 * No network/model calls anywhere in this file. Run with: npm test.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { SUPPORTED_ROLES, getRoleConfig } from '../lib/roadmap/roles.ts';
import { PRACTICE_CONFIGS, getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';
import { validateInterviewPhaseOrder, type InterviewDayV4 } from '../lib/roadmap/validate.ts';
import { ROADMAP_ROLE_FAMILY } from '../lib/roadmap/roleFamily.ts';

const NEW_ROLE_IDS = [
  'data_scientist',
  'devops_sre',
  'cloud_engineer',
  'cybersecurity_analyst',
  'ai_product_manager',
];

const EXPECTED_TRACKS: Record<string, string[]> = {
  data_scientist: ['stats_experimentation', 'sql_data_wrangling', 'ml_modelling', 'product_case_analysis', 'behavioural'],
  devops_sre: ['linux_networking_scripting', 'cicd_iac', 'containers_kubernetes', 'reliability_incident_response', 'behavioural'],
  cloud_engineer: ['cloud_fundamentals', 'architecture_design', 'security_iam_networking', 'cost_migration', 'behavioural'],
  cybersecurity_analyst: ['security_fundamentals', 'threat_detection', 'incident_response', 'vuln_management_compliance', 'behavioural'],
  ai_product_manager: ['ai_fundamentals_for_pms', 'ai_product_sense', 'ai_metrics_evals', 'ai_execution_risk', 'behavioural'],
};

const EXPECTED_PHASE_RANGES: Record<string, [string, number, number][]> = {
  data_scientist: [
    ['stats_experimentation', 1, 8],
    ['sql_data_wrangling', 9, 14],
    ['ml_modelling', 15, 20],
    ['product_case_analysis', 21, 24],
    ['behavioural', 25, 27],
  ],
  devops_sre: [
    ['linux_networking_scripting', 1, 6],
    ['cicd_iac', 7, 12],
    ['containers_kubernetes', 13, 18],
    ['reliability_incident_response', 19, 24],
    ['behavioural', 25, 27],
  ],
  cloud_engineer: [
    ['cloud_fundamentals', 1, 8],
    ['architecture_design', 9, 15],
    ['security_iam_networking', 16, 20],
    ['cost_migration', 21, 24],
    ['behavioural', 25, 27],
  ],
  cybersecurity_analyst: [
    ['security_fundamentals', 1, 8],
    ['threat_detection', 9, 14],
    ['incident_response', 15, 20],
    ['vuln_management_compliance', 21, 24],
    ['behavioural', 25, 27],
  ],
  ai_product_manager: [
    ['ai_fundamentals_for_pms', 1, 8],
    ['ai_product_sense', 9, 14],
    ['ai_metrics_evals', 15, 20],
    ['ai_execution_risk', 21, 24],
    ['behavioural', 25, 27],
  ],
};

const EXPECTED_FAMILIES: Record<string, string> = {
  data_scientist: 'data',
  devops_sre: 'engineering',
  cloud_engineer: 'engineering',
  cybersecurity_analyst: 'engineering',
  ai_product_manager: 'product_business',
};

describe('Batch A role expansion — role catalog', () => {
  test('all 5 new roles exist in SUPPORTED_ROLES with 4 pillars each', () => {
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

  test('every new role has a RoleFamily mapping matching the design', () => {
    for (const id of NEW_ROLE_IDS) {
      assert.equal(ROADMAP_ROLE_FAMILY[id], EXPECTED_FAMILIES[id], `${id} family mismatch`);
    }
  });
});

describe('Batch A role expansion — practice config (tracks + bespoke phases, not the generic fallback)', () => {
  for (const roleId of NEW_ROLE_IDS) {
    test(`${roleId} has the 4 specified tracks + behavioural`, () => {
      const config = getPracticeConfig(roleId);
      assert.ok(config, `${roleId} missing practice config`);
      assert.deepEqual(
        config!.tracks.map((t) => t.id),
        EXPECTED_TRACKS[roleId]
      );
    });

    test(`${roleId} phases match the bespoke day-range spec`, () => {
      const config = getPracticeConfig(roleId)!;
      assert.deepEqual(
        config.phases.map((p) => [p.trackId, p.firstDay, p.lastDay]),
        EXPECTED_PHASE_RANGES[roleId]
      );
    });
  }

  test('none of the 5 new roles fell through to the generic standardPhases() fallback (every phase has bespoke guidance except behavioural)', () => {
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

describe('Batch A role expansion — catalog count reflects the 12 + 3 + 5 + 6 total', () => {
  test('SUPPORTED_ROLES and PRACTICE_CONFIGS both total 26', () => {
    // 12 original + 3 Phase 1 + 5 Batch A + 6 Batch B (2026-07-29).
    assert.equal(SUPPORTED_ROLES.length, 26);
    assert.equal(PRACTICE_CONFIGS.length, 26);
  });
});
