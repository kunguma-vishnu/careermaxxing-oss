/**
 * Focused tests for the Batch B role expansion (2026-07-29): Video Editor,
 * UX Researcher, Growth Marketer, Technical Writer / Developer Advocate,
 * Customer Success Manager, and Management Consultant added to
 * SUPPORTED_ROLES + PRACTICE_CONFIGS with bespoke ROLE_PHASE_OVERRIDES (not
 * the generic standardPhases() fallback). See feature/roadmap-roles-4-14.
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
  'video_editor',
  'ux_researcher',
  'growth_marketer',
  'technical_writer_devrel',
  'customer_success_manager',
  'management_consultant',
];

const EXPECTED_TRACKS: Record<string, string[]> = {
  video_editor: ['editing_craft', 'storytelling_structure', 'technical_workflow', 'client_communication_portfolio', 'behavioural'],
  ux_researcher: ['research_methods', 'interviewing_data_collection', 'analysis_synthesis', 'stakeholder_influence', 'behavioural'],
  growth_marketer: ['growth_fundamentals', 'acquisition_channels', 'experimentation_analytics', 'retention_lifecycle_cro', 'behavioural'],
  technical_writer_devrel: ['writing_craft', 'technical_depth', 'docs_tooling_workflow', 'devrel_content_strategy', 'behavioural'],
  customer_success_manager: ['product_domain_fluency', 'lifecycle_management', 'commercial_conversations', 'health_data_execution', 'behavioural'],
  management_consultant: ['case_math_structuring', 'case_frameworks_judgment', 'structured_communication', 'client_presence_fit', 'behavioural'],
};

const EXPECTED_PHASE_RANGES: Record<string, [string, number, number][]> = {
  video_editor: [
    ['editing_craft', 1, 8],
    ['storytelling_structure', 9, 14],
    ['technical_workflow', 15, 20],
    ['client_communication_portfolio', 21, 24],
    ['behavioural', 25, 27],
  ],
  ux_researcher: [
    ['research_methods', 1, 8],
    ['interviewing_data_collection', 9, 14],
    ['analysis_synthesis', 15, 20],
    ['stakeholder_influence', 21, 24],
    ['behavioural', 25, 27],
  ],
  growth_marketer: [
    ['growth_fundamentals', 1, 8],
    ['acquisition_channels', 9, 14],
    ['experimentation_analytics', 15, 20],
    ['retention_lifecycle_cro', 21, 24],
    ['behavioural', 25, 27],
  ],
  technical_writer_devrel: [
    ['writing_craft', 1, 8],
    ['technical_depth', 9, 14],
    ['docs_tooling_workflow', 15, 20],
    ['devrel_content_strategy', 21, 24],
    ['behavioural', 25, 27],
  ],
  // CSM deliberately uses the FDE-style asymmetric 6/7/7/4 split: product
  // fluency is a shorter on-ramp; lifecycle + commercial conversations are
  // the interview-deciding middle.
  customer_success_manager: [
    ['product_domain_fluency', 1, 6],
    ['lifecycle_management', 7, 13],
    ['commercial_conversations', 14, 20],
    ['health_data_execution', 21, 24],
    ['behavioural', 25, 27],
  ],
  management_consultant: [
    ['case_math_structuring', 1, 8],
    ['case_frameworks_judgment', 9, 15],
    ['structured_communication', 16, 20],
    ['client_presence_fit', 21, 24],
    ['behavioural', 25, 27],
  ],
};

const EXPECTED_FAMILIES: Record<string, string> = {
  video_editor: 'creative_media',
  ux_researcher: 'design',
  growth_marketer: 'marketing',
  technical_writer_devrel: 'creative_media',
  customer_success_manager: 'sales',
  management_consultant: 'product_business',
};

describe('Batch B role expansion — role catalog', () => {
  test('all 6 new roles exist in SUPPORTED_ROLES with 4 pillars each', () => {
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

describe('Batch B role expansion — practice config (tracks + bespoke phases, not the generic fallback)', () => {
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

  test('none of the 6 new roles fell through to the generic standardPhases() fallback (every phase has bespoke guidance except behavioural)', () => {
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

describe('Batch B role expansion — catalog count reflects the 12 + 3 + 5 + 6 total', () => {
  test('SUPPORTED_ROLES and PRACTICE_CONFIGS both total 26', () => {
    assert.equal(SUPPORTED_ROLES.length, 26);
    assert.equal(PRACTICE_CONFIGS.length, 26);
  });
});
