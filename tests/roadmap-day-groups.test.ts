/**
 * Focused, deterministic tests for the Interview Ready 5-day paginated
 * roadmap navigator (2026-07-19 UX correction):
 *   - exactly 5 day cards per group, 6 groups covering days 1-30
 *   - previous/next moves between groups
 *   - the group containing the selected day auto-opens
 *   - day cards carry a concrete content title ("DSA: Arrays & Hashing"),
 *     never only a generic track combination
 *
 * No network/model calls anywhere in this file. Run with: npm test.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  DAY_GROUP_SIZE,
  DAY_GROUP_COUNT,
  dayGroupIndex,
  daysInGroup,
  dayGroupLabel,
  clampGroupIndex,
} from '../lib/roadmap/dayGroups.ts';
import { dayCardTitle } from '../lib/roadmap/contribution.ts';
import { getPracticeConfig } from '../lib/roadmap/practiceConfig.ts';
import type { InterviewTaskV4 } from '../lib/roadmap/validate.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('dayGroups — exactly five day cards per group', () => {
  test('every group has exactly 5 days and the 6 groups cover days 1-30 with no gaps or overlaps', () => {
    assert.equal(DAY_GROUP_SIZE, 5);
    assert.equal(DAY_GROUP_COUNT, 6);
    const seen: number[] = [];
    for (let g = 0; g < DAY_GROUP_COUNT; g++) {
      const days = daysInGroup(g);
      assert.equal(days.length, 5, `group ${g} must show exactly 5 day cards`);
      seen.push(...days);
    }
    assert.deepEqual(seen, Array.from({ length: 30 }, (_, i) => i + 1));
  });

  test('the advertised group ranges are 1-5, 6-10, 11-15, 16-20, 21-25, 26-30', () => {
    assert.deepEqual(daysInGroup(0), [1, 2, 3, 4, 5]);
    assert.deepEqual(daysInGroup(1), [6, 7, 8, 9, 10]);
    assert.deepEqual(daysInGroup(5), [26, 27, 28, 29, 30]);
    assert.equal(dayGroupLabel(0), 'Days 1–5');
    assert.equal(dayGroupLabel(5), 'Days 26–30');
  });

  test('previous/next changes the visible five-day group (clamped at both ends)', () => {
    let group = dayGroupIndex(12); // Days 11-15
    assert.deepEqual(daysInGroup(group), [11, 12, 13, 14, 15]);
    group = clampGroupIndex(group + 1); // next
    assert.deepEqual(daysInGroup(group), [16, 17, 18, 19, 20]);
    group = clampGroupIndex(group - 2); // back past where we started
    assert.deepEqual(daysInGroup(group), [6, 7, 8, 9, 10]);
    assert.equal(clampGroupIndex(-3), 0, 'cannot go before the first group');
    assert.equal(clampGroupIndex(99), DAY_GROUP_COUNT - 1, 'cannot go past the last group');
  });

  test('the group containing the selected/current day resolves correctly (auto-open)', () => {
    assert.equal(dayGroupIndex(1), 0);
    assert.equal(dayGroupIndex(5), 0);
    assert.equal(dayGroupIndex(6), 1);
    assert.equal(dayGroupIndex(10), 1);
    assert.equal(dayGroupIndex(16), 3);
    assert.equal(dayGroupIndex(26), 5);
    assert.equal(dayGroupIndex(30), 5);
    // The selected day is always among the 5 visible cards of its group.
    for (let day = 1; day <= 30; day++) {
      assert.ok(daysInGroup(dayGroupIndex(day)).includes(day), `day ${day} must be visible in its own group`);
    }
    // Out-of-range input never produces a nonexistent group.
    assert.equal(dayGroupIndex(0), 0);
    assert.equal(dayGroupIndex(45), 5);
  });
});

describe('dayCardTitle — concrete content titles, never only generic track combinations', () => {
  const config = getPracticeConfig('backend_engineer')!;

  function task(overrides: Partial<InterviewTaskV4>): InterviewTaskV4 {
    return {
      track_id: 'dsa',
      title: 'Two Sum',
      question: 'Given an array of integers, return indices of the two numbers that add up to a target.',
      topic: 'Arrays & Hashing',
      why_asked: 'Classic warm-up.',
      estimated_minutes: 40,
      completion_criteria: 'Explain the O(n) approach.',
      ...overrides,
    };
  }

  test('combines the track label with the task topic ("DSA: Arrays & Hashing")', () => {
    assert.equal(dayCardTitle([task({})], config), 'DSA: Arrays & Hashing');
    assert.equal(
      dayCardTitle([task({ track_id: 'behavioural', topic: 'Ownership' })], config),
      'Behavioural: Ownership'
    );
    assert.equal(
      dayCardTitle([task({ track_id: 'cs_fundamentals', topic: 'Database Indexes' })], config),
      'CS fundamentals: Database Indexes'
    );
  });

  test('uses the day\'s FIRST (primary) task when a day has several', () => {
    const tasks = [task({ topic: 'Sliding Window' }), task({ track_id: 'behavioural', topic: 'Conflict' })];
    assert.equal(dayCardTitle(tasks, config), 'DSA: Sliding Window');
  });

  test('degrades gracefully — track label alone when the topic is blank, never a raw track_id', () => {
    assert.equal(dayCardTitle([task({ topic: '  ' })], config), 'DSA');
    assert.equal(dayCardTitle([], config), '');
  });
});

describe('InterviewDayNavigator component wiring (static source check)', () => {
  const navSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/InterviewDayNavigator.tsx'), 'utf8');
  const viewSrc = readFileSync(path.join(__dirname, '..', 'components/roadmap/InterviewSprintV4View.tsx'), 'utf8');

  test('renders exactly the current group\'s 5 days with left/right arrow buttons and no horizontal scrolling', () => {
    assert.ok(navSrc.includes('daysInGroup(group)'), 'cards must come from the pure 5-day group helper');
    assert.ok(navSrc.includes('Previous five days') && navSrc.includes('Next five days'), 'arrow buttons required');
    assert.ok(!navSrc.includes('overflow-x'), 'no horizontal scrolling');
    assert.ok(navSrc.includes('sm:grid-cols-5'), 'the 5 cards sit in a 5-column grid on larger screens');
    assert.ok(navSrc.includes('grid-cols-1'), 'cards stack vertically on mobile');
  });

  test('auto-opens the group containing the selected day and highlights selection/completed/in-progress states', () => {
    assert.ok(navSrc.includes('dayGroupIndex(selectedDay)'), 'group state must follow the selected day');
    assert.ok(navSrc.includes('useEffect'), 'selection changes must re-open the right group');
    assert.ok(navSrc.includes('isSelected'), 'selected day must be visually distinguished');
    assert.ok(navSrc.includes('completed') && navSrc.includes('inProgress'), 'completed/in-progress states required');
    assert.ok(navSrc.includes('onSelectDay(day)'), 'clicking a card opens that day below');
  });

  test('InterviewSprintV4View feeds the navigator concrete card titles via dayCardTitle', () => {
    assert.ok(viewSrc.includes('dayCardTitle(d.tasks, practiceConfig)'));
  });
});
