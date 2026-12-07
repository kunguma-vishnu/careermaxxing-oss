import test from 'node:test';
import assert from 'node:assert/strict';

import { detectCareerGap, extractDateRanges } from '../lib/careerGapDetector';

test('extracts a simple Month YYYY - Month YYYY range', () => {
  const ranges = extractDateRanges('Senior Engineer, Acme Corp (Jan 2020 - Mar 2022)');
  assert.equal(ranges.length, 1);
});

test('extracts a Present-ended range', () => {
  const ranges = extractDateRanges('Engineering Lead, Acme Corp (Jan 2023 - Present)');
  assert.equal(ranges.length, 1);
  assert.ok(ranges[0].end > ranges[0].start);
});

test('extracts a bare-year range (education-style)', () => {
  const ranges = extractDateRanges('B.Tech Computer Science, RV College (2014 - 2018)');
  assert.equal(ranges.length, 1);
});

test('no gap when consecutive roles have no meaningful space between them', () => {
  const text = `
Senior Engineer, Acme Corp (Jan 2022 - Mar 2024)
Engineer, PriorCo (Jun 2018 - Dec 2021)
Education: B.Tech Computer Science (2014 - 2018)
`;
  const result = detectCareerGap(text);
  assert.equal(result.detected, false);
  assert.equal(result.longestGapMonths, null);
});

test('detects a real multi-month gap between two roles', () => {
  const text = `
Senior Engineer, Acme Corp (Jan 2023 - Present)
Engineer, PriorCo (Jun 2018 - Mar 2021)
Education: B.Tech Computer Science (2014 - 2018)
`;
  // Gap between Mar 2021 and Jan 2023 is ~22 months.
  const result = detectCareerGap(text);
  assert.equal(result.detected, true);
  assert.ok(result.longestGapMonths && result.longestGapMonths >= 3);
});

test('a short 1-2 month notice-period gap between jobs is NOT flagged', () => {
  const text = `
Senior Engineer, Acme Corp (Feb 2022 - Present)
Engineer, PriorCo (Jun 2018 - Dec 2021)
`;
  // Gap between Dec 2021 and Feb 2022 is ~2 months — below the threshold.
  const result = detectCareerGap(text);
  assert.equal(result.detected, false);
});

test('overlapping/concurrent role ranges are merged, not treated as a gap', () => {
  const text = `
Consultant, Acme Corp (Jan 2020 - Dec 2022)
Advisor, SideCo (Jun 2021 - Mar 2022)
`;
  const result = detectCareerGap(text);
  assert.equal(result.detected, false);
});

test('fewer than 2 date ranges never produces a false detection', () => {
  assert.equal(detectCareerGap('Senior Engineer, Acme Corp (Jan 2020 - Present)').detected, false);
  assert.equal(detectCareerGap('No dates here at all.').detected, false);
});

test('handles empty/null/undefined text without throwing', () => {
  assert.doesNotThrow(() => detectCareerGap(''));
  assert.doesNotThrow(() => detectCareerGap(null));
  assert.doesNotThrow(() => detectCareerGap(undefined));
});

test('ignores an implausible year outside the sane bound (e.g. a stray "2500")', () => {
  const ranges = extractDateRanges('Random text 2500 - 2600 not a real date');
  assert.equal(ranges.length, 0);
});

test('a backwards range (end before start) is skipped rather than guessed at', () => {
  const ranges = extractDateRanges('Weird: 2022 - 2019');
  assert.equal(ranges.length, 0);
});
