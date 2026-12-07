/**
 * Focused, deterministic tests for the Interview Ready learning-order
 * correction (2026-07-19): every role's practice config declares ordered
 * learning phases (fundamentals → applied → advanced → behavioural → final
 * mixed simulation), the Backend Engineer follows the exact product
 * sequence (DSA → CS → LLD/HLD → Behavioural → mocks), and a generated
 * plan that completely violates the broad phase order is rejected
 * deterministically — while individual out-of-place days stay tolerated.
 *
 * No network/model calls anywhere in this file. Run with: npm test.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { PRACTICE_CONFIGS, getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';
import { validateInterviewPhaseOrder, type InterviewDayV4 } from '../lib/roadmap/validate.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backend = getPracticeConfig('backend_engineer')!;

/** Builds a 30-day interview sprint whose day->track assignment follows fn. */
function daysWithTracks(trackForDay: (day: number) => string): InterviewDayV4[] {
  return Array.from({ length: 30 }, (_, i) => {
    const day = i + 1;
    return {
      day,
      estimated_minutes: 120,
      tasks: [
        {
          track_id: trackForDay(day),
          title: `Task for day ${day}`,
          question: `A concrete, specific question for day ${day} that is long enough to pass vagueness checks.`,
          topic: `Topic ${day}`,
          why_asked: 'Commonly probed in interviews.',
          estimated_minutes: 60,
          completion_criteria: 'Explained out loud.',
        },
      ],
    };
  });
}

/** The intended Backend Engineer schedule from the product spec. */
function backendOrderedTrack(day: number): string {
  if (day <= 8) return 'dsa';
  if (day <= 13) return 'cs_fundamentals';
  if (day <= 24) return 'lld_hld';
  if (day <= 27) return 'behavioural';
  // Days 28-30: mixed mocks — cycle all tracks.
  return ['dsa', 'cs_fundamentals', 'lld_hld'][day % 3];
}

describe('Backend Engineer phases follow DSA → CS → LLD/HLD → Behavioural → mocks', () => {
  test('the practice config encodes the exact product spec day ranges', () => {
    assert.deepEqual(
      backend.phases.map((p) => [p.trackId, p.firstDay, p.lastDay]),
      [
        ['dsa', 1, 8],
        ['cs_fundamentals', 9, 13],
        ['lld_hld', 14, 24],
        ['behavioural', 25, 27],
      ]
    );
    assert.deepEqual(backend.finalSimulation, { firstDay: 28, lastDay: 30 });
  });

  test('the DSA phase carries the topic-ladder guidance (arrays/hash maps → … → trees/graphs/DP, easy → harder)', () => {
    const dsa = backend.phases.find((p) => p.trackId === 'dsa')!;
    assert.match(dsa.guidance ?? '', /arrays and hash maps/i);
    assert.match(dsa.guidance ?? '', /sliding window/i);
    assert.match(dsa.guidance ?? '', /easy to medium to harder/i);
  });

  test('the LLD/HLD phase splits low-level design before high-level/distributed systems', () => {
    const design = backend.phases.find((p) => p.trackId === 'lld_hld')!;
    assert.match(design.guidance ?? '', /14-18.*low-level/i);
    assert.match(design.guidance ?? '', /19-24.*high-level/i);
  });

  test('every supported role has ordered phases ending with behavioural, plus the 28-30 final simulation', () => {
    for (const config of PRACTICE_CONFIGS) {
      assert.ok(config.phases.length >= 3, `${config.roleId} must declare phases`);
      const last = config.phases[config.phases.length - 1];
      assert.equal(last.trackId, 'behavioural', `${config.roleId}'s last pre-mock phase must be behavioural`);
      assert.deepEqual(config.finalSimulation, { firstDay: 28, lastDay: 30 });
      // Phases are in strictly increasing day order and every phase track exists.
      const trackIds = new Set(config.tracks.map((t) => t.id));
      let prevFirst = 0;
      for (const phase of config.phases) {
        assert.ok(trackIds.has(phase.trackId), `${config.roleId} phase track ${phase.trackId} must exist`);
        assert.ok(phase.firstDay > prevFirst, `${config.roleId} phases must be in day order`);
        prevFirst = phase.firstDay;
      }
      // Every non-behavioural track gets a phase (fundamentals-first coverage).
      for (const t of config.tracks) {
        assert.ok(
          config.phases.some((p) => p.trackId === t.id),
          `${config.roleId} track ${t.id} must own a phase`
        );
      }
    }
  });
});

describe('validateInterviewPhaseOrder — broad order enforced, individual days tolerated', () => {
  test('a correctly ordered Backend plan passes', () => {
    const result = validateInterviewPhaseOrder(daysWithTracks(backendOrderedTrack), backend);
    assert.equal(result.ok, true, result.reason);
  });

  test('a few out-of-place days do NOT fail validation (broad order only, never per-day strictness)', () => {
    const result = validateInterviewPhaseOrder(
      daysWithTracks((day) => {
        if (day === 3) return 'behavioural'; // an early behavioural warm-up
        if (day === 11) return 'dsa'; // one DSA refresher inside the CS phase
        if (day === 20) return 'cs_fundamentals'; // one CS revisit inside the design phase
        return backendOrderedTrack(day);
      }),
      backend
    );
    assert.equal(result.ok, true, result.reason);
  });

  test('a completely shuffled plan (round-robin mixing every track from day 1) fails', () => {
    const trackIds = backend.tracks.map((t) => t.id);
    const result = validateInterviewPhaseOrder(
      daysWithTracks((day) => trackIds[(day - 1) % trackIds.length]),
      backend
    );
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /learning order/i);
  });

  test('a reversed plan (behavioural first, DSA last) fails', () => {
    const result = validateInterviewPhaseOrder(
      daysWithTracks((day) => backendOrderedTrack(31 - day > 27 ? 27 : 31 - day < 1 ? 1 : 31 - day)),
      backend
    );
    assert.equal(result.ok, false);
  });

  test('a plan that never schedules a phase track before the mock window fails', () => {
    const result = validateInterviewPhaseOrder(
      daysWithTracks((day) => (day <= 27 ? 'dsa' : 'behavioural')),
      backend
    );
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /never schedules/);
  });

  test('the mixed mock window (days 28-30) is excluded — any track mix there never affects the result', () => {
    const ordered = validateInterviewPhaseOrder(daysWithTracks(backendOrderedTrack), backend);
    const mockHeavy = validateInterviewPhaseOrder(
      daysWithTracks((day) => (day >= 28 ? 'dsa' : backendOrderedTrack(day))),
      backend
    );
    assert.equal(ordered.ok, true);
    assert.equal(mockHeavy.ok, true, mockHeavy.reason);
  });
});

describe('generation wiring (static source checks)', () => {
  const aiSrc = readFileSync(path.join(__dirname, '..', 'lib', 'ai.ts'), 'utf8');

  test('the strategy prompt states the learning order is fixed — strategy adjusts emphasis/difficulty only', () => {
    const start = aiSrc.indexOf('const ROADMAP_STRATEGY_SYSTEM');
    const prompt = aiSrc.slice(start, start + 8000);
    assert.match(prompt, /fixed, role-specific track learning order/i);
    assert.match(prompt, /never the sequence itself/i);
  });

  test('the phase plan given to Gemini and the deterministic validator come from the SAME config (no drift)', () => {
    assert.ok(aiSrc.includes('phasePlanText(practiceConfig)'));
    assert.ok(aiSrc.includes('validateInterviewPhaseOrder(days, practiceConfig)'));
  });

  test('phase-order rejection happens inside the bounded retry (invalidModelOutput), never as a render-time gate', () => {
    const viewSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/InterviewSprintV4View.tsx'), 'utf8');
    const shellSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/DualRoadmapViewV4.tsx'), 'utf8');
    assert.ok(!viewSrc.includes('validateInterviewPhaseOrder'), 'stored plans must never be re-gated at render time');
    assert.ok(!shellSrc.includes('validateInterviewPhaseOrder'), 'stored plans must never be re-gated at render time');
  });
});
