/**
 * Focused, deterministic tests for the roadmap strategy schema
 * (lib/roadmap/validate.ts's RoadmapStrategy + validateRoadmapStrategy) —
 * the compact structured output the strategy call must produce
 * before the expansion call turns it into the 30-day Interview Sprint.
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  CURRENT_STRATEGY_SCHEMA_VERSION,
  MILESTONES_V4,
  validateRoadmapStrategy,
  type RoadmapStrategy,
} from '../lib/roadmap/validate.ts';
import { getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';

const ROLE_ID = 'backend_engineer';
const TRACK_IDS = getPracticeConfig(ROLE_ID)!.tracks.map((t) => t.id);

function baseStrategy(overrides: Partial<RoadmapStrategy> = {}): RoadmapStrategy {
  return {
    strategy_schema_version: CURRENT_STRATEGY_SCHEMA_VERSION,
    proven_strengths: ['Shipped a production REST API'],
    strongest_capabilities: ['SQL and caching'],
    weakest_capabilities: ['System design'],
    skip_list: [],
    difficulty_profile: {
      experience_band: '1-3',
      overall_difficulty: 'balanced',
      notes: 'Balanced fundamentals and applied practice.',
    },
    track_weighting: TRACK_IDS.map((id) => ({ track_id: id, weight: 1 })),
    interview_priorities: ['System design fundamentals'],
    milestone_strategy: MILESTONES_V4.map((m) => ({
      milestone: m.id,
      focus: `Focus for ${m.label}`,
      expected_proof_outcomes: ['A concrete proof outcome'],
    })),
    task_emphasis: 'Balance DSA with applied system design.',
    rationale: 'This plan fits a mid-level backend candidate targeting a scale-up.',
    ...overrides,
  };
}

describe('validateRoadmapStrategy — structural checks', () => {
  test('accepts a fully valid strategy', () => {
    const result = validateRoadmapStrategy(baseStrategy(), ROLE_ID);
    assert.equal(result.ok, true);
  });

  test('rejects the wrong schema version', () => {
    const strategy = { ...baseStrategy(), strategy_schema_version: 2 as unknown as 1 };
    assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, false);
  });

  test('rejects missing proven_strengths/strongest_capabilities/weakest_capabilities', () => {
    assert.equal(validateRoadmapStrategy({ ...baseStrategy(), proven_strengths: [] }, ROLE_ID).ok, false);
    assert.equal(validateRoadmapStrategy({ ...baseStrategy(), strongest_capabilities: [] }, ROLE_ID).ok, false);
    assert.equal(validateRoadmapStrategy({ ...baseStrategy(), weakest_capabilities: [] }, ROLE_ID).ok, false);
  });

  test('accepts an empty skip_list (not every candidate has something to skip)', () => {
    assert.equal(validateRoadmapStrategy({ ...baseStrategy(), skip_list: [] }, ROLE_ID).ok, true);
  });

  test('rejects track_weighting referencing a track id that is not part of the role', () => {
    const strategy = baseStrategy({ track_weighting: [{ track_id: 'not_a_real_track', weight: 1 }] });
    assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, false);
  });

  test('rejects a non-positive track weight', () => {
    const strategy = baseStrategy({ track_weighting: [{ track_id: TRACK_IDS[0], weight: 0 }] });
    assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, false);
  });

  test('rejects missing interview_priorities', () => {
    assert.equal(validateRoadmapStrategy({ ...baseStrategy(), interview_priorities: [] }, ROLE_ID).ok, false);
  });

  test('rejects milestone_strategy with the wrong number of entries', () => {
    const strategy = baseStrategy({ milestone_strategy: baseStrategy().milestone_strategy.slice(0, 3) });
    assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, false);
  });

  test('rejects milestone_strategy missing one of the 5 milestones (duplicate instead)', () => {
    const entries = baseStrategy().milestone_strategy;
    const withDuplicate = [...entries.slice(0, 4), entries[0]];
    assert.equal(validateRoadmapStrategy(baseStrategy({ milestone_strategy: withDuplicate }), ROLE_ID).ok, false);
  });

  test('rejects an unknown milestone id', () => {
    const entries = baseStrategy().milestone_strategy;
    const bad = [...entries.slice(1), { ...entries[0], milestone: 'not_a_real_milestone' as never }];
    assert.equal(validateRoadmapStrategy(baseStrategy({ milestone_strategy: bad }), ROLE_ID).ok, false);
  });

  test('rejects missing task_emphasis/rationale', () => {
    assert.equal(validateRoadmapStrategy({ ...baseStrategy(), task_emphasis: '' }, ROLE_ID).ok, false);
    assert.equal(validateRoadmapStrategy({ ...baseStrategy(), rationale: '' }, ROLE_ID).ok, false);
  });

  test('rejects an unknown role_id (no practice config to validate track ids against)', () => {
    assert.equal(validateRoadmapStrategy(baseStrategy(), 'not_a_real_role').ok, false);
  });

  test('rejects a non-object strategy', () => {
    assert.equal(validateRoadmapStrategy(null, ROLE_ID).ok, false);
    assert.equal(validateRoadmapStrategy('a string', ROLE_ID).ok, false);
  });
});

describe('experience-band mapping (difficulty_profile enums)', () => {
  const bands = ['0-1', '1-3', '3-5', '5+'] as const;
  const difficulties = ['foundational', 'balanced', 'applied', 'advanced'] as const;

  for (const band of bands) {
    test(`accepts experience_band "${band}"`, () => {
      const strategy = baseStrategy({ difficulty_profile: { ...baseStrategy().difficulty_profile, experience_band: band } });
      assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, true);
    });
  }

  for (const difficulty of difficulties) {
    test(`accepts overall_difficulty "${difficulty}"`, () => {
      const strategy = baseStrategy({
        difficulty_profile: { ...baseStrategy().difficulty_profile, overall_difficulty: difficulty },
      });
      assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, true);
    });
  }

  test('rejects an invalid experience_band', () => {
    const strategy = baseStrategy({
      difficulty_profile: { ...baseStrategy().difficulty_profile, experience_band: '10+' as never },
    });
    assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, false);
  });

  test('rejects an invalid overall_difficulty', () => {
    const strategy = baseStrategy({
      difficulty_profile: { ...baseStrategy().difficulty_profile, overall_difficulty: 'extreme' as never },
    });
    assert.equal(validateRoadmapStrategy(strategy, ROLE_ID).ok, false);
  });
});
