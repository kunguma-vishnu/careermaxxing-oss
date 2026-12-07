/**
 * Focused, deterministic tests for lib/roadmap/contribution.ts — the pure
 * streak/contribution-calendar/mission-day logic behind Today's Mission and
 * the GitHub/LeetCode-style contribution calendar. Every calculation here is
 * computed from already-known data (generated_at, the plan's day/task
 * shape, saved evidence) — zero AI calls, verified below with a static
 * source check.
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
  TOTAL_DAYS,
  currentMissionDay,
  trackIdsByDay,
  dayTrackLabel,
  activeDaysSet,
  currentStreak,
  longestStreak,
  activeDaysCount,
  contributionLevel,
  roleSpecificTotals,
} from '../lib/roadmap/contribution.ts';
import type { EvidenceRow } from '../lib/roadmap/evidence.ts';
import type { InterviewSprintV4 } from '../lib/roadmap/validate.ts';
import { getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeRow(day: number, trackId: string, status: 'draft' | 'completed'): EvidenceRow {
  return { day, track_id: trackId, fields: {}, status, created_at: 'x', updated_at: 'x' };
}

describe('currentMissionDay', () => {
  test('day 1 immediately after generation', () => {
    const now = new Date('2026-01-05T12:00:00.000Z');
    assert.equal(currentMissionDay('2026-01-05T09:00:00.000Z', now), 1);
  });

  test('rolls to day 2 after 24+ hours', () => {
    const now = new Date('2026-01-06T13:00:00.000Z');
    assert.equal(currentMissionDay('2026-01-05T09:00:00.000Z', now), 2);
  });

  test('rolls to day 5 after 4 full days', () => {
    const now = new Date('2026-01-09T09:00:00.000Z');
    assert.equal(currentMissionDay('2026-01-05T09:00:00.000Z', now), 5);
  });

  test('clamps at day 30 for a plan generated far in the past', () => {
    const now = new Date('2026-06-01T00:00:00.000Z');
    assert.equal(currentMissionDay('2026-01-01T00:00:00.000Z', now), 30);
  });

  test('clamps to day 1 for an invalid generatedAt', () => {
    assert.equal(currentMissionDay('not-a-date'), 1);
  });
});

describe('trackIdsByDay', () => {
  test('maps each day to its distinct scheduled track ids', () => {
    const sprint: InterviewSprintV4 = {
      company_intel: { status: 'not_available', note: '', facts: [] },
      days: [
        { day: 1, estimated_minutes: 120, tasks: [{ track_id: 'dsa', title: '', instructions: '', estimated_minutes: 60, completion_criteria: '' }] },
        {
          day: 2,
          estimated_minutes: 120,
          tasks: [
            { track_id: 'dsa', title: '', instructions: '', estimated_minutes: 60, completion_criteria: '' },
            { track_id: 'dsa', title: '', instructions: '', estimated_minutes: 60, completion_criteria: '' },
            { track_id: 'behavioural', title: '', instructions: '', estimated_minutes: 60, completion_criteria: '' },
          ],
        },
      ],
    };
    const map = trackIdsByDay(sprint);
    assert.deepEqual(map[1], ['dsa']);
    assert.deepEqual(map[2], ['dsa', 'behavioural']); // deduped
  });
});

describe('activeDaysSet', () => {
  test('a day is active only when isDayActive is true for it', () => {
    const dayTrackIds = { 1: ['dsa', 'behavioural'], 2: ['dsa'], 3: ['dsa'] };
    const evidence = [makeRow(1, 'dsa', 'completed'), makeRow(2, 'dsa', 'draft')];
    const active = activeDaysSet(dayTrackIds, evidence);
    assert.deepEqual(active, new Set([1]));
  });
});

describe('currentStreak', () => {
  test('counts consecutive active days ending at today', () => {
    const active = new Set([1, 2, 3]);
    assert.equal(currentStreak(active, 3), 3);
  });

  test('a gap breaks the streak', () => {
    const active = new Set([1, 3]);
    assert.equal(currentStreak(active, 3), 1);
  });

  test('no activity at all gives a streak of 0', () => {
    assert.equal(currentStreak(new Set(), 5), 0);
  });

  test('leniency: if today has no activity yet but yesterday did, the streak still shows', () => {
    const active = new Set([1, 2, 3]); // day 4 (today) not yet done
    assert.equal(currentStreak(active, 4), 3);
  });

  test('a real gap before today (not just "not done yet") still breaks the streak', () => {
    const active = new Set([1, 2]); // day 3 skipped, day 4 is "today", not done
    assert.equal(currentStreak(active, 4), 2);
  });
});

describe('longestStreak', () => {
  test('finds the longest run anywhere in the range, not just the most recent', () => {
    const active = new Set([1, 2, 3, 4, 5, 10, 11]);
    assert.equal(longestStreak(active, 30), 5);
  });

  test('returns 0 for no activity', () => {
    assert.equal(longestStreak(new Set(), 30), 0);
  });

  test('a single active day gives a longest streak of 1', () => {
    assert.equal(longestStreak(new Set([15]), 30), 1);
  });
});

describe('activeDaysCount', () => {
  test('matches the set size', () => {
    assert.equal(activeDaysCount(new Set([1, 5, 9])), 3);
    assert.equal(activeDaysCount(new Set()), 0);
  });
});

describe('contributionLevel — exact formula from the product spec', () => {
  test('0 completed tracks -> level 0', () => assert.equal(contributionLevel(0), 0));
  test('1 completed track -> level 1', () => assert.equal(contributionLevel(1), 1));
  test('2 completed tracks -> level 2', () => assert.equal(contributionLevel(2), 2));
  test('3 completed tracks -> level 3', () => assert.equal(contributionLevel(3), 3));
  test('4 completed tracks -> level 4', () => assert.equal(contributionLevel(4), 4));
  test('5+ completed tracks -> level 4 (capped)', () => assert.equal(contributionLevel(7), 4));
  test('negative input is treated as 0', () => assert.equal(contributionLevel(-1), 0));
});

describe('roleSpecificTotals — factual per-track counts, no readiness score', () => {
  test('counts only completed rows, grouped by each track\'s contribution category', () => {
    const practiceConfig = getPracticeConfig('backend_engineer')!;
    const evidence: EvidenceRow[] = [
      makeRow(1, 'dsa', 'completed'),
      makeRow(2, 'dsa', 'completed'),
      makeRow(1, 'behavioural', 'draft'), // not completed — should not count
      makeRow(3, 'cs_fundamentals', 'completed'),
    ];
    const totals = roleSpecificTotals(practiceConfig, evidence);
    const dsaTotal = totals.find((t) => t.category === 'coding problems completed');
    const csTotal = totals.find((t) => t.category === 'CS topics completed');
    const behaviouralTotal = totals.find((t) => t.category === 'behavioural responses completed');
    assert.equal(dsaTotal?.count, 2);
    assert.equal(csTotal?.count, 1);
    assert.equal(behaviouralTotal?.count, 0);
  });

  test('includes every track for the role, even ones with zero completions', () => {
    const practiceConfig = getPracticeConfig('backend_engineer')!;
    const totals = roleSpecificTotals(practiceConfig, []);
    assert.equal(totals.length, practiceConfig.tracks.length);
    assert.ok(totals.every((t) => t.count === 0));
  });
});

describe('dayTrackLabel — day titles derived from each day\'s actual tracks', () => {
  const backend = getPracticeConfig('backend_engineer')!;

  test('a single-track day shows that track\'s label', () => {
    assert.equal(dayTrackLabel(['dsa'], backend), 'DSA');
    assert.equal(dayTrackLabel(['lld_hld'], backend), 'LLD/HLD');
  });

  test('a multi-track day joins the labels with " + "', () => {
    assert.equal(dayTrackLabel(['dsa', 'behavioural'], backend), 'DSA + Behavioural');
  });

  test('duplicate track ids are collapsed', () => {
    assert.equal(dayTrackLabel(['dsa', 'dsa', 'behavioural'], backend), 'DSA + Behavioural');
  });

  test('unknown track ids are skipped, never rendered raw', () => {
    assert.equal(dayTrackLabel(['dsa', 'not_a_track'], backend), 'DSA');
    assert.equal(dayTrackLabel(['not_a_track'], backend), '');
  });
});

test('TOTAL_DAYS is 30', () => {
  assert.equal(TOTAL_DAYS, 30);
});

// ============================ Zero-AI-call guarantee (static source check) ============================

describe('Calendar/streak/evidence logic makes zero AI calls (static source check)', () => {
  for (const file of ['lib/roadmap/contribution.ts', 'lib/roadmap/evidence.ts']) {
    test(`${file} never imports from lib/ai`, () => {
      const src = readFileSync(path.join(__dirname, '..', file), 'utf8');
      assert.ok(!src.includes("from '@/lib/ai'"), `${file} must not depend on the AI module`);
      assert.ok(!src.includes('complete('), `${file} must not call the model`);
    });
  }
});
