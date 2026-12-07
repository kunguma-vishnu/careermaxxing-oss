/**
 * Resume-canvas "problem flags" — lib/resumeFlags.ts (path resolution,
 * immutable fix application, generation-time/PATCH-time validation) and
 * lib/export/templates.ts's toSections() path emission (the render-tree
 * anchor the canvas highlights against).
 *
 * Pure/dependency-free, same style as tests/two-column-export.test.ts.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { bulletPath, readFlagPath, applyFlagFix, normalizeFlags, MAX_RESUME_FLAGS } from '../lib/resumeFlags.ts';
import { toSections } from '../lib/export/templates.ts';
import type { RewrittenResume } from '../lib/ai.ts';

const RESUME: RewrittenResume = {
  name: 'Priya Raman',
  contact: 'priya@example.com | Bengaluru',
  headline: 'Backend Engineer',
  summary: 'Backend engineer with 5 years building distributed systems.',
  skills: [{ category: 'Languages', items: ['Java', 'Go'] }],
  experience: [
    { company: 'Voltgrid', role: 'Senior Engineer', dates: '2022–Present', bullets: ['Cut p99 latency 5x.', 'Led on-call rotation.'] },
    { company: 'Datastream', role: 'Engineer', dates: '2019–2022', bullets: ['Built ETL pipeline.'] },
  ],
  projects: [{ name: 'ledgerly', tech: 'Go', bullets: ['Open-source ledger library.'] }],
  education: [{ degree: 'B.Tech CS', school: 'BITS', year: '2019' }],
  certifications: ['AWS Solutions Architect'],
};

describe('bulletPath', () => {
  test('builds the exact section.entryIndex.bullet.bulletIndex format', () => {
    assert.equal(bulletPath('experience', 1, 2), 'experience.1.bullet.2');
    assert.equal(bulletPath('projects', 0, 0), 'projects.0.bullet.0');
  });
});

describe('readFlagPath', () => {
  test('resolves summary and headline', () => {
    assert.equal(readFlagPath(RESUME, 'summary'), RESUME.summary);
    assert.equal(readFlagPath(RESUME, 'headline'), RESUME.headline);
  });

  test('resolves an experience bullet', () => {
    assert.equal(readFlagPath(RESUME, 'experience.0.bullet.1'), 'Led on-call rotation.');
  });

  test('resolves a projects bullet', () => {
    assert.equal(readFlagPath(RESUME, 'projects.0.bullet.0'), 'Open-source ledger library.');
  });

  test('returns null for an out-of-range entry index', () => {
    assert.equal(readFlagPath(RESUME, 'experience.9.bullet.0'), null);
  });

  test('returns null for an out-of-range bullet index', () => {
    assert.equal(readFlagPath(RESUME, 'experience.0.bullet.9'), null);
  });

  test('returns null for a malformed path', () => {
    assert.equal(readFlagPath(RESUME, 'education.0.bullet.0'), null);
    assert.equal(readFlagPath(RESUME, 'not-a-real-path'), null);
    assert.equal(readFlagPath(RESUME, ''), null);
  });

  test('returns null for an empty summary/headline rather than an empty string match', () => {
    const noSummary = { ...RESUME, summary: '' };
    assert.equal(readFlagPath(noSummary, 'summary'), null);
  });
});

describe('applyFlagFix', () => {
  test('replaces summary immutably', () => {
    const next = applyFlagFix(RESUME, 'summary', 'Rewritten summary.');
    assert.equal(next.summary, 'Rewritten summary.');
    assert.equal(RESUME.summary, 'Backend engineer with 5 years building distributed systems.');
    assert.notEqual(next, RESUME);
  });

  test('replaces headline immutably', () => {
    const next = applyFlagFix(RESUME, 'headline', 'Staff Backend Engineer');
    assert.equal(next.headline, 'Staff Backend Engineer');
    assert.equal(RESUME.headline, 'Backend Engineer');
  });

  test('replaces exactly one experience bullet, leaving siblings and other entries untouched', () => {
    const next = applyFlagFix(RESUME, 'experience.0.bullet.1', 'Owned on-call for a 12-engineer org.');
    assert.equal(next.experience[0].bullets[1], 'Owned on-call for a 12-engineer org.');
    assert.equal(next.experience[0].bullets[0], 'Cut p99 latency 5x.');
    assert.equal(next.experience[1].bullets[0], 'Built ETL pipeline.');
    // original untouched
    assert.equal(RESUME.experience[0].bullets[1], 'Led on-call rotation.');
  });

  test('replaces exactly one projects bullet', () => {
    const next = applyFlagFix(RESUME, 'projects.0.bullet.0', '2k-star open-source ledger library.');
    assert.equal(next.projects[0].bullets[0], '2k-star open-source ledger library.');
    assert.equal(RESUME.projects[0].bullets[0], 'Open-source ledger library.');
  });

  test('returns the same reference, unchanged, for an unresolvable path', () => {
    const next = applyFlagFix(RESUME, 'experience.9.bullet.0', 'irrelevant');
    assert.equal(next, RESUME);
  });

  test('returns the same reference, unchanged, for blank replacement text', () => {
    const next = applyFlagFix(RESUME, 'summary', '   ');
    assert.equal(next, RESUME);
  });

  test('trims the replacement text', () => {
    const next = applyFlagFix(RESUME, 'headline', '  Staff Engineer  ');
    assert.equal(next.headline, 'Staff Engineer');
  });
});

describe('normalizeFlags', () => {
  const valid = (path: string): unknown => ({
    path,
    severity: 'critical',
    issue: 'Missing a key requirement.',
    suggested: 'A concrete replacement.',
  });

  test('keeps well-formed flags with resolvable paths', () => {
    const out = normalizeFlags(RESUME, [valid('summary'), valid('experience.0.bullet.0')]);
    assert.equal(out.length, 2);
    assert.equal(out[0].path, 'summary');
  });

  test('drops a flag whose path does not resolve', () => {
    const out = normalizeFlags(RESUME, [valid('experience.9.bullet.0')]);
    assert.equal(out.length, 0);
  });

  test('drops a flag with an invalid severity', () => {
    const out = normalizeFlags(RESUME, [{ ...valid('summary'), severity: 'high' }]);
    assert.equal(out.length, 0);
  });

  test('drops a flag with a blank issue or suggested', () => {
    assert.equal(normalizeFlags(RESUME, [{ ...valid('summary'), issue: '  ' }]).length, 0);
    assert.equal(normalizeFlags(RESUME, [{ ...valid('summary'), suggested: '' }]).length, 0);
  });

  test('returns an empty array for non-array input', () => {
    assert.deepEqual(normalizeFlags(RESUME, null), []);
    assert.deepEqual(normalizeFlags(RESUME, undefined), []);
    assert.deepEqual(normalizeFlags(RESUME, { path: 'summary' }), []);
  });

  test('caps output at MAX_RESUME_FLAGS even when the model ignores the prompt cap', () => {
    const many = Array.from({ length: MAX_RESUME_FLAGS + 10 }, () => valid('summary'));
    const out = normalizeFlags(RESUME, many);
    assert.equal(out.length, MAX_RESUME_FLAGS);
  });

  test('trims issue/suggested text on the way through', () => {
    const out = normalizeFlags(RESUME, [{ ...valid('summary'), issue: '  weak  ', suggested: '  better  ' }]);
    assert.equal(out[0].issue, 'weak');
    assert.equal(out[0].suggested, 'better');
  });
});

describe('toSections() path emission', () => {
  test('Summary block carries textPath "summary"', () => {
    const sections = toSections(RESUME);
    const summary = sections.find((s) => s.heading === 'Summary');
    assert.equal(summary?.blocks[0]?.textPath, 'summary');
  });

  test('Experience bullets carry bulletPaths matching bulletPath() 1:1 with the bullets array', () => {
    const sections = toSections(RESUME);
    const experience = sections.find((s) => s.heading === 'Experience');
    assert.equal(experience?.blocks[0]?.bulletPaths?.[0], bulletPath('experience', 0, 0));
    assert.equal(experience?.blocks[0]?.bulletPaths?.[1], bulletPath('experience', 0, 1));
    assert.equal(experience?.blocks[1]?.bulletPaths?.[0], bulletPath('experience', 1, 0));
  });

  test('Projects bullets carry bulletPaths', () => {
    const sections = toSections(RESUME);
    const projects = sections.find((s) => s.heading === 'Projects');
    assert.equal(projects?.blocks[0]?.bulletPaths?.[0], bulletPath('projects', 0, 0));
  });

  test('every emitted path resolves back via readFlagPath — the canvas and the generator agree on the same coordinates', () => {
    const sections = toSections(RESUME);
    for (const s of sections) {
      for (const b of s.blocks) {
        if (b.textPath) assert.equal(readFlagPath(RESUME, b.textPath), b.text);
        b.bulletPaths?.forEach((path, j) => {
          assert.equal(readFlagPath(RESUME, path), b.bullets?.[j]);
        });
      }
    }
  });

  test('Skills/Education/Certifications blocks carry no bullet/text paths (not flaggable)', () => {
    const sections = toSections(RESUME);
    const skills = sections.find((s) => s.heading === 'Skills');
    assert.equal(skills?.blocks[0]?.textPath, undefined);
  });
});
