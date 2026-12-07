/**
 * Pre-generation canvas matcher — lib/preGenFlags.ts. Deterministic
 * (no AI call) fuzzy match of already-generated bullet improvements onto a
 * structure-only parse of the same resume, which is what anchors highlights
 * on the Optimize tab's ORIGINAL-resume canvas before any credit is spent.
 *
 * Pure/dependency-free, same style as tests/resume-flags.test.ts.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { matchPreGenFlags, matchKeywordPlacements } from '../lib/preGenFlags.ts';
import { bulletPath } from '../lib/resumeFlags.ts';
import type { RewrittenResume } from '../lib/ai.ts';

const STRUCTURED: RewrittenResume = {
  name: 'Priya Raman',
  contact: 'priya@example.com | Bengaluru',
  headline: 'Backend Engineer',
  summary: 'Backend engineer with 5 years building distributed systems.',
  skills: [{ category: 'Languages', items: ['Java', 'Go'] }],
  experience: [
    {
      company: 'Voltgrid',
      role: 'Senior Engineer',
      dates: '2022–Present',
      bullets: ['Improved Test coverage for the project from 35% to 75% using JUnit.', 'Led on-call rotation.'],
    },
    { company: 'Datastream', role: 'Engineer', dates: '2019–2022', bullets: ['Built ETL pipeline for daily loads.'] },
  ],
  projects: [{ name: 'ledgerly', tech: 'Go', bullets: ['Open source ledger library with plugin support.'] }],
  education: [{ degree: 'B.Tech CS', school: 'BITS', year: '2019' }],
  certifications: ['AWS Solutions Architect'],
};

describe('matchPreGenFlags', () => {
  test('matches an exact-verbatim bullet to its experience path', () => {
    const out = matchPreGenFlags(STRUCTURED, [
      {
        original: 'Improved Test coverage for the project from 35% to 75% using JUnit.',
        proposed: 'Increased unit test coverage from 35% to 75% by implementing a comprehensive JUnit strategy.',
      },
    ]);
    assert.equal(out.length, 1);
    assert.equal(out[0].path, bulletPath('experience', 0, 0));
    assert.equal(out[0].current, STRUCTURED.experience[0].bullets[0]);
    assert.equal(out[0].original, 'Improved Test coverage for the project from 35% to 75% using JUnit.');
    assert.equal(out[0].suggested, 'Increased unit test coverage from 35% to 75% by implementing a comprehensive JUnit strategy.');
  });

  test('matches a slightly-drifted quote via token overlap (extraction whitespace/punctuation noise)', () => {
    const out = matchPreGenFlags(STRUCTURED, [
      { original: 'improved test coverage for the project from 35  to 75  using junit', proposed: 'Better tests.' },
    ]);
    assert.equal(out.length, 1);
    assert.equal(out[0].path, bulletPath('experience', 0, 0));
  });

  test('matches a projects bullet', () => {
    const out = matchPreGenFlags(STRUCTURED, [
      { original: 'Open source ledger library with plugin support.', proposed: 'Widely-used open-source ledger library.' },
    ]);
    assert.equal(out.length, 1);
    assert.equal(out[0].path, bulletPath('projects', 0, 0));
  });

  test('drops a pair with no resolvable match rather than guessing', () => {
    const out = matchPreGenFlags(STRUCTURED, [
      { original: 'Completely unrelated sentence about beekeeping.', proposed: 'Something else entirely.' },
    ]);
    assert.equal(out.length, 0);
  });

  test('never double-assigns the same bullet path to two different pairs', () => {
    const out = matchPreGenFlags(STRUCTURED, [
      { original: 'Improved Test coverage for the project from 35% to 75% using JUnit.', proposed: 'A' },
      { original: 'Improved Test coverage for the project from 35% to 75% using JUnit.', proposed: 'B' },
    ]);
    // Second identical-original pair can't reuse the already-claimed path —
    // no other bullet in the fixture matches it, so it's dropped.
    assert.equal(out.length, 1);
    assert.equal(out[0].suggested, 'A');
  });

  test('skips pairs with blank original or proposed text', () => {
    const out = matchPreGenFlags(STRUCTURED, [
      { original: '  ', proposed: 'Something.' },
      { original: 'Led on-call rotation.', proposed: '  ' },
    ]);
    assert.equal(out.length, 0);
  });

  test('handles undefined/null bullets list', () => {
    assert.deepEqual(matchPreGenFlags(STRUCTURED, undefined), []);
    assert.deepEqual(matchPreGenFlags(STRUCTURED, null), []);
    assert.deepEqual(matchPreGenFlags(STRUCTURED, []), []);
  });

  test('matches multiple independent pairs to their own distinct paths', () => {
    const out = matchPreGenFlags(STRUCTURED, [
      { original: 'Led on-call rotation.', proposed: 'Owned on-call for a 12-engineer org.' },
      { original: 'Built ETL pipeline for daily loads.', proposed: 'Built a fault-tolerant ETL pipeline processing 2M rows/day.' },
    ]);
    assert.equal(out.length, 2);
    const paths = out.map((f) => f.path).sort();
    assert.deepEqual(paths, [bulletPath('experience', 0, 1), bulletPath('experience', 1, 0)].sort());
  });
});

describe('matchKeywordPlacements', () => {
  test('resolves the model-named category against the resume\'s own exact label', () => {
    const out = matchKeywordPlacements(STRUCTURED, [{ keyword: 'Docker', category: 'Languages' }]);
    assert.equal(out.length, 1);
    assert.equal(out[0].keyword, 'Docker');
    assert.equal(out[0].matchedCategory, 'Languages');
  });

  test('resolves a loosely-worded model category via fuzzy match, not just exact string equality', () => {
    // STRUCTURED only has a "Languages" skills category — a model-invented
    // category with no real overlap must NOT confidently match it.
    const out = matchKeywordPlacements(STRUCTURED, [{ keyword: 'Kubernetes', category: 'Cloud & Infrastructure' }]);
    assert.equal(out[0].matchedCategory, null);
  });

  test('falls back to null (never guesses) when no category resembles the resume\'s own labels', () => {
    const out = matchKeywordPlacements(STRUCTURED, [{ keyword: 'Figma', category: 'Design Tools' }]);
    assert.equal(out.length, 1);
    assert.equal(out[0].matchedCategory, null);
  });

  test('skips entries with blank keyword or category', () => {
    const out = matchKeywordPlacements(STRUCTURED, [
      { keyword: '  ', category: 'Languages' },
      { keyword: 'Go', category: '  ' },
    ]);
    assert.equal(out.length, 0);
  });

  test('handles undefined/null/empty placements list', () => {
    assert.deepEqual(matchKeywordPlacements(STRUCTURED, undefined), []);
    assert.deepEqual(matchKeywordPlacements(STRUCTURED, null), []);
    assert.deepEqual(matchKeywordPlacements(STRUCTURED, []), []);
  });

  test('trims keyword text on the way through', () => {
    const out = matchKeywordPlacements(STRUCTURED, [{ keyword: '  Go  ', category: 'Languages' }]);
    assert.equal(out[0].keyword, 'Go');
  });
});
