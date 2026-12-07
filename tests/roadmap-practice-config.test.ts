/**
 * Focused, deterministic tests for the central role-practice configuration
 * (lib/roadmap/practiceConfig.ts) — the single source of truth for the
 * Interview Sprint daily-practice system's tracks/evidence fields per role,
 * and a static check that the UI renders from it instead of hardcoding
 * backend-specific fields.
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { SUPPORTED_ROLES } from '../lib/roadmap/roles.ts';
import { PRACTICE_CONFIGS, PRACTICE_CONFIG_INDEX, getPracticeConfig, getTrackConfig } from '../lib/roadmap/practiceConfig.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Practice config catalog', () => {
  test('all 26 supported roles have a practice configuration', () => {
    // 12 original + Phase 1 (2026-07-28): FDE, AI Engineer, ML Engineer
    // + Batch A (2026-07-29): Data Scientist, DevOps/SRE, Cloud Engineer,
    // Cybersecurity Analyst, AI Product Manager + Batch B (2026-07-29):
    // Video Editor, UX Researcher, Growth Marketer, Technical Writer/
    // DevRel, Customer Success Manager, Management Consultant.
    assert.equal(PRACTICE_CONFIGS.length, 26);
    for (const role of SUPPORTED_ROLES) {
      assert.ok(getPracticeConfig(role.id), `${role.id} is missing a practice config`);
    }
  });

  test('role ids in the practice catalog match the role catalog exactly', () => {
    const roleIds = new Set(SUPPORTED_ROLES.map((r) => r.id));
    const practiceIds = new Set(PRACTICE_CONFIGS.map((c) => c.roleId));
    assert.deepEqual(practiceIds, roleIds);
  });

  test('every role has at least 4 tracks, each with a non-empty id/label/taskFormat/contributionCategory', () => {
    for (const config of PRACTICE_CONFIGS) {
      assert.ok(config.tracks.length >= 4, `${config.roleId} should have at least 4 tracks`);
      for (const track of config.tracks) {
        assert.ok(track.id.trim().length > 0, `${config.roleId} has a track with an empty id`);
        assert.ok(track.label.trim().length > 0, `${config.roleId}/${track.id} has an empty label`);
        assert.ok(track.taskFormat.trim().length > 0, `${config.roleId}/${track.id} has an empty taskFormat`);
        assert.ok(track.contributionCategory.trim().length > 0, `${config.roleId}/${track.id} has an empty contributionCategory`);
      }
    }
  });

  test('every role includes a behavioural track', () => {
    for (const config of PRACTICE_CONFIGS) {
      assert.ok(config.tracks.some((t) => t.id === 'behavioural'), `${config.roleId} is missing a behavioural track`);
    }
  });

  test('backend_engineer has exactly the 4 specified tracks: DSA, CS fundamentals, LLD/HLD, Behavioural', () => {
    const config = getPracticeConfig('backend_engineer')!;
    assert.equal(config.tracks.length, 4);
    assert.deepEqual(
      config.tracks.map((t) => t.id),
      ['dsa', 'cs_fundamentals', 'lld_hld', 'behavioural']
    );
  });

  test('track ids are unique within a role', () => {
    for (const config of PRACTICE_CONFIGS) {
      const ids = config.tracks.map((t) => t.id);
      assert.equal(new Set(ids).size, ids.length, `${config.roleId} has duplicate track ids`);
    }
  });

  test('every track has exactly ONE evidence field: a required "Your notes" textarea with a contextual placeholder', () => {
    for (const config of PRACTICE_CONFIGS) {
      for (const track of config.tracks) {
        assert.equal(
          track.evidenceFields.length,
          1,
          `${config.roleId}/${track.id} must have exactly one notes field — multi-field evidence forms were removed`
        );
        const field = track.evidenceFields[0];
        assert.equal(field.id, 'notes');
        assert.equal(field.label, 'Your notes');
        assert.equal(field.type, 'textarea');
        assert.equal(field.required, true);
        assert.ok(field.minLength > 0, `${config.roleId}/${track.id} notes minLength must be positive`);
        assert.ok(
          (field.placeholder ?? '').trim().length >= 20,
          `${config.roleId}/${track.id} notes field needs a contextual placeholder hint`
        );
      }
    }
  });

  test('contextual note hints match the task type (spot checks from the product spec)', () => {
    const placeholder = (roleId: string, trackId: string) =>
      getTrackConfig(roleId, trackId)!.evidenceFields[0].placeholder ?? '';
    assert.match(placeholder('backend_engineer', 'dsa'), /time and space complexity/i);
    assert.match(placeholder('backend_engineer', 'cs_fundamentals'), /concept in your own words/i);
    assert.match(placeholder('backend_engineer', 'lld_hld'), /classes\/components/i);
    assert.match(placeholder('backend_engineer', 'lld_hld'), /scale assumptions/i);
    assert.match(placeholder('backend_engineer', 'behavioural'), /STAR/);
  });

  test('getTrackConfig resolves a real track and returns undefined for an unknown one', () => {
    assert.ok(getTrackConfig('backend_engineer', 'dsa'));
    assert.equal(getTrackConfig('backend_engineer', 'not_a_real_track'), undefined);
    assert.equal(getTrackConfig('not_a_real_role', 'dsa'), undefined);
  });

  test('PRACTICE_CONFIG_INDEX is keyed by role id and matches getPracticeConfig', () => {
    for (const config of PRACTICE_CONFIGS) {
      assert.equal(PRACTICE_CONFIG_INDEX[config.roleId], config);
    }
  });
});

// ============================ UI is config-driven, not backend-hardcoded ============================

describe('UI components render from practiceConfig, not hardcoded backend fields (static source check)', () => {
  // Field ids/track ids that only exist because Backend Engineer's DSA/LLD-HLD
  // tracks happen to use them — if any of these literal strings show up in a
  // UI component file, that component is hardcoding backend-specific shape
  // instead of rendering track.evidenceFields/track.label dynamically.
  // NOTE: expected_time_complexity/expected_space_complexity are NOT in this
  // denylist — they are generic, optional InterviewTaskV4 schema fields any
  // track can populate (see lib/roadmap/validate.ts), not backend-hardcoded
  // UI logic, so TodaysMission.tsx legitimately renders them by field name.
  const BACKEND_SPECIFIC_LITERALS = ['pseudocode', 'lld_hld', 'components_services_classes'];

  const uiFiles = [
    'components/roadmap/TodaysMission.tsx',
    'components/roadmap/EvidenceForm.tsx',
    'components/roadmap/SprintProgressHeatmap.tsx',
    'components/roadmap/InterviewSprintV4View.tsx',
    'components/roadmap/ProjectDayMission.tsx',
    'components/roadmap/ProjectSprintV4View.tsx',
    'components/roadmap/DualRoadmapViewV4.tsx',
  ];

  for (const relPath of uiFiles) {
    test(`${relPath} never references backend-specific field/track literals`, () => {
      const src = readFileSync(path.join(__dirname, '..', relPath), 'utf8');
      for (const literal of BACKEND_SPECIFIC_LITERALS) {
        assert.ok(!src.includes(literal), `${relPath} should not hardcode "${literal}" — render from practiceConfig instead`);
      }
    });
  }

  test('EvidenceForm renders fields from track.evidenceFields, not a fixed field list', () => {
    const src = readFileSync(path.join(__dirname, '..', 'components/roadmap/EvidenceForm.tsx'), 'utf8');
    assert.ok(src.includes('track.evidenceFields'), 'EvidenceForm must map over track.evidenceFields dynamically');
  });

  test('SprintProgressHeatmap is a shared, sprint-agnostic component — no track/subtask-specific concepts', () => {
    const src = readFileSync(path.join(__dirname, '..', 'components/roadmap/SprintProgressHeatmap.tsx'), 'utf8');
    for (const literal of ['track_id', 'subtask', 'interview_sprint', 'project_sprint', 'evidenceFields']) {
      assert.ok(!src.includes(literal), `SprintProgressHeatmap must stay generic — should not reference "${literal}"`);
    }
  });

  test('Interview Ready and Build a Project use DIFFERENT progress visualizations, not the same component', () => {
    const interviewSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/InterviewSprintV4View.tsx'), 'utf8');
    const projectSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/ProjectSprintV4View.tsx'), 'utf8');
    assert.ok(interviewSrc.includes('<SprintProgressHeatmap'), 'Interview Ready must use the compact activity heatmap');
    assert.ok(!interviewSrc.includes('<ProjectProgressTracker'), 'Interview Ready must not use the project tracker');
    assert.ok(projectSrc.includes('<ProjectProgressTracker'), 'Build a Project must use the project progress tracker');
    assert.ok(!projectSrc.includes('<SprintProgressHeatmap'), 'Build a Project must not use the LeetCode-style heatmap');
  });

  test('Interview Ready and Build a Project activity calculations never cross-import each other', () => {
    const contributionSrc = readFileSync(path.join(__dirname, '..', 'lib/roadmap/contribution.ts'), 'utf8');
    const evidenceSrc = readFileSync(path.join(__dirname, '..', 'lib/roadmap/evidence.ts'), 'utf8');
    const projectProgressSrc = readFileSync(path.join(__dirname, '..', 'lib/roadmap/projectSprintProgress.ts'), 'utf8');
    assert.ok(!contributionSrc.includes('projectSprintProgress'));
    assert.ok(!evidenceSrc.includes('projectSprintProgress'));
    assert.ok(!projectProgressSrc.includes("from './contribution'"));
    assert.ok(!projectProgressSrc.includes("from './evidence'"));
  });
});
