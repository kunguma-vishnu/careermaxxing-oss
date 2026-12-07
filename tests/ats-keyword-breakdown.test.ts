import test from 'node:test';
import assert from 'node:assert/strict';

import { computeAtsBreakdown, computeFileFormatCheck } from '../lib/atsKeywordBreakdown';

const SAMPLE_RESUME = `
Jane Doe
Senior Backend Engineer | Distributed Systems
Bangalore, India
jane.doe@example.com | +91 98765 43210 | linkedin.com/in/janedoe

Summary
Backend engineer with 5 years of experience.

Experience
Senior Backend Engineer, Acme Corp
- Led a team of 4 engineers and increased throughput by 35%
- Reduced latency by 200ms and saved ₹12 lakh annually
- Built a payments service handling 2x traffic growth
- Mentored two junior engineers

Education
B.Tech Computer Science

Skills
Node.js, PostgreSQL, AWS

Projects
- Designed and launched an internal analytics dashboard

Achievements
- Employee of the Year 2024
`;

test('detects all contact fields when present', () => {
  const b = computeAtsBreakdown(SAMPLE_RESUME);
  assert.equal(b.contact.email, true);
  assert.equal(b.contact.phone, true);
  assert.equal(b.contact.linkedin, true);
  assert.equal(b.contact.location, true);
});

test('reports missing contact fields as false, not throwing', () => {
  const b = computeAtsBreakdown('Just a name with no contact info at all.');
  assert.equal(b.contact.email, false);
  assert.equal(b.contact.phone, false);
  assert.equal(b.contact.linkedin, false);
  assert.equal(b.contact.location, false);
});

test('headline/bio is detected as a distinct signal from the Summary section', () => {
  const b = computeAtsBreakdown(SAMPLE_RESUME);
  // "Senior Backend Engineer | Distributed Systems" — the tagline under the
  // name, not the labeled "Summary" section further down.
  assert.equal(b.headlinePresent, true);
  assert.ok(b.sections.core.found.includes('Summary/Objective'), 'the labeled Summary section must ALSO be detected separately');
});

test('headline is absent when there is no unlabeled tagline under the name', () => {
  // Every header-area line after the name is either contact info, a section
  // header, or too long to be a tagline (>120 chars) — nothing qualifies.
  const text = [
    'Jane Doe',
    'jane@example.com | 9876543210',
    'Summary',
    'This is a much longer descriptive paragraph that spans well beyond one hundred and twenty characters in total length, on purpose, so it fails the plausible headline tagline length screen entirely.',
  ].join('\n');
  const b = computeAtsBreakdown(text);
  assert.equal(b.headlinePresent, false);
});

test('core sections (must-have) are found and missing-tallied out of 4', () => {
  const b = computeAtsBreakdown(SAMPLE_RESUME);
  assert.deepEqual(b.sections.core.found.sort(), ['Education', 'Experience', 'Skills', 'Summary/Objective'].sort());
  assert.deepEqual(b.sections.core.missing, []);
});

test('bonus sections (good-to-have) are reported separately, never as "missing"', () => {
  const b = computeAtsBreakdown(SAMPLE_RESUME);
  assert.deepEqual(b.sections.bonus.found.sort(), ['Achievements', 'Projects'].sort());
  assert.equal('missing' in b.sections.bonus, false);
});

test('broadened core header variants are detected: Employment History / Work History / Academic Background', () => {
  const b1 = computeAtsBreakdown('Summary\nEmployment History\nEducation\nSkills');
  assert.ok(b1.sections.core.found.includes('Experience'));
  const b2 = computeAtsBreakdown('Summary\nWork History\nEducation\nSkills');
  assert.ok(b2.sections.core.found.includes('Experience'));
  const b3 = computeAtsBreakdown('Summary\nExperience\nAcademic Background\nSkills');
  assert.ok(b3.sections.core.found.includes('Education'));
});

test('keyword usage: strong at >=5, weak below', () => {
  const strong = computeAtsBreakdown(SAMPLE_RESUME);
  assert.ok(strong.keywordUsage.count >= 5, `expected >=5, got ${strong.keywordUsage.count}`);
  assert.equal(strong.keywordUsage.strong, true);

  const weak = computeAtsBreakdown('Summary\nResponsible for stuff. Worked on things.');
  assert.ok(weak.keywordUsage.count < 5);
  assert.equal(weak.keywordUsage.strong, false);
});

test('quantified achievements: percentage of BULLET lines, not raw line count', () => {
  const b = computeAtsBreakdown(SAMPLE_RESUME);
  // 4 bullet lines in Experience, 1 in Projects, 1 in Achievements = 6 bullets total;
  // 3 of the Experience bullets are quantified (35%, ₹12 lakh, 2x).
  assert.equal(b.quantifiedAchievements.totalBullets, 6);
  assert.equal(b.quantifiedAchievements.quantifiedBullets, 3);
  assert.equal(b.quantifiedAchievements.percentage, 50);
  assert.equal(b.quantifiedAchievements.strong, true); // 50% >= 30% threshold
});

test('quantified achievements falls back to a raw-count check when zero bullet markers exist (no undefined percentage)', () => {
  const text = 'Increased revenue by 35% this year.\nReduced costs by 12% company-wide.\nManaged a team.';
  const b = computeAtsBreakdown(text);
  assert.equal(b.quantifiedAchievements.totalBullets, 0);
  assert.equal(b.quantifiedAchievements.percentage, null);
  assert.equal(b.quantifiedAchievements.strong, true); // 2 quantified LINES >= fallback threshold of 2
});

test('quantified achievements below the 30% threshold is not "strong"', () => {
  const text = '- Did task one\n- Did task two\n- Did task three\n- Increased sales by 10%';
  const b = computeAtsBreakdown(text);
  assert.equal(b.quantifiedAchievements.totalBullets, 4);
  assert.equal(b.quantifiedAchievements.percentage, 25);
  assert.equal(b.quantifiedAchievements.strong, false);
});

test('first-person pronoun detection: presence is flagged (the caller inverts color, not this function)', () => {
  assert.equal(computeAtsBreakdown('I led a team and increased my output.').firstPersonPronouns.present, true);
  assert.equal(computeAtsBreakdown("I'm a backend engineer.").firstPersonPronouns.present, true);
  assert.equal(computeAtsBreakdown('Led a team and increased output.').firstPersonPronouns.present, false);
});

test('resume length: within-range and significantly-outside-range for a parsed experience level', () => {
  const shortWords = Array.from({ length: 300 }, () => 'word').join(' ');
  const short = computeAtsBreakdown(shortWords, '1 year', 'Junior');
  assert.equal(short.length.withinRange, true); // ~0.5 pages, within junior [0.5, 1.5]

  const longWords = Array.from({ length: 3000 }, () => 'word').join(' ');
  const long = computeAtsBreakdown(longWords, '1 year', 'Junior');
  assert.equal(long.length.withinRange, false); // ~5.5 pages, way outside junior range
});

test('resume length falls back to a mid-level range when experience is unparseable', () => {
  const words = Array.from({ length: 1200 }, () => 'word').join(' ');
  const b = computeAtsBreakdown(words, undefined, undefined);
  assert.equal(b.length.withinRange, true); // ~2.2 pages, within mid [0.7, 2.5]
});

test('does not treat a bare year range as a phone number', () => {
  const b = computeAtsBreakdown('Senior Backend Engineer\n2020 - 2023\nSome Company');
  assert.equal(b.contact.phone, false);
});

test('handles empty/null/undefined raw text without throwing', () => {
  assert.doesNotThrow(() => computeAtsBreakdown(''));
  assert.doesNotThrow(() => computeAtsBreakdown(null));
  assert.doesNotThrow(() => computeAtsBreakdown(undefined));
  const b = computeAtsBreakdown(undefined);
  assert.equal(b.keywordUsage.count, 0);
  assert.equal(b.quantifiedAchievements.totalBullets, 0);
  assert.deepEqual(b.sections.core.found, []);
  assert.deepEqual(b.sections.bonus.found, []);
  assert.equal(b.length.wordCount, 0);
});

test('file format check: PDF/DOCX/DOC are safe, everything else is not', () => {
  assert.equal(computeFileFormatCheck('resume.pdf').isSafe, true);
  assert.equal(computeFileFormatCheck('resume.docx').isSafe, true);
  assert.equal(computeFileFormatCheck('resume.doc').isSafe, true);
  assert.equal(computeFileFormatCheck('resume.PDF').isSafe, true); // case-insensitive
  assert.equal(computeFileFormatCheck('resume.jpg').isSafe, false);
  assert.equal(computeFileFormatCheck('resume.txt').isSafe, false);
  assert.equal(computeFileFormatCheck(undefined).isSafe, false);
  assert.equal(computeFileFormatCheck('noextension').isSafe, false);
});
