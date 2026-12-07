import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPERIENCE_BANDS,
  MATCH_WEIGHTS,
  scoreJob,
  titleExperienceBand,
  type CandidateSignals,
  type ScorableJob,
} from '../lib/companies/score';

/**
 * Covers the deterministic job-scoring math for /companies:
 *  - weights renormalize across AVAILABLE signals (a job is never punished
 *    for a field its employer didn't publish — no salary, no seniority
 *    marker, no skill token in the title)
 *  - role relevance: exact family / related family / generic engineering
 *    title / hard mismatch
 *  - location is a RANKING signal, never an exclusion: another Indian city
 *    still gets a score, remote fits everyone
 *  - freshness tiers and the 100 cap
 * NOT covered: grouping/company scores (companies-aggregate.test.ts).
 */

const NOW = new Date('2026-08-18T12:00:00.000Z');

function daysAgo(n: number): string {
  return new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000).toISOString();
}

function job(overrides: Partial<ScorableJob>): ScorableJob {
  return {
    title: 'Backend Engineer',
    roleFamily: 'backend-engineer',
    locationBucket: 'bangalore',
    remoteType: 'onsite',
    freshAt: daysAgo(3),
    ...overrides,
  };
}

const BACKEND_MID_BLR: CandidateSignals = {
  targetRole: 'backend-engineer',
  skills: new Set(['java', 'spring-boot', 'postgresql']),
  experienceBand: 'mid',
  cityBucket: 'bangalore',
};

describe('weights config', () => {
  test('weights sum to 100', () => {
    const sum = Object.values(MATCH_WEIGHTS).reduce((a, b) => a + b, 0);
    assert.equal(sum, 100);
  });
});

describe('renormalization across available signals', () => {
  test('a fully-matching job with no salary/seniority published still reaches 100', () => {
    // role 1 (35) + skills 1 (25) + location 1 (10) + freshness 1 (10);
    // experience + compensation unavailable → renormalized to 100.
    const r = scoreJob(job({ title: 'Java Developer' }), BACKEND_MID_BLR, NOW);
    assert.equal(r.signals.experience.available, false);
    assert.equal(r.signals.compensation.available, false);
    assert.equal(r.score, 100);
  });

  test('an unavailable signal is renormalized, not scored as zero', () => {
    // Same job, once with a title that publishes no skill token: the skills
    // weight drops out of the denominator instead of dragging the score down.
    const noSkillToken = scoreJob(job({ title: 'Backend Engineer' }), BACKEND_MID_BLR, NOW);
    assert.equal(noSkillToken.signals.skills.available, false);
    // role 35 + location 10 + freshness 10 all at 1 → 55/55 → 100.
    assert.equal(noSkillToken.score, 100);
  });

  test('scores are capped at 100 and floored at 0-signals → 0', () => {
    const r = scoreJob(job({ freshAt: null, title: 'Backend Engineer' }), {
      targetRole: null,
      skills: new Set(),
      experienceBand: null,
      cityBucket: null,
    }, NOW);
    // Only location could be available, but city is unknown and the job is
    // onsite → nothing available at all.
    assert.equal(r.score, 0);
  });
});

describe('role relevance', () => {
  test('exact family match beats related, related beats mismatch', () => {
    const exact = scoreJob(job({}), BACKEND_MID_BLR, NOW);
    const related = scoreJob(job({ roleFamily: 'fullstack-engineer', title: 'Full Stack Engineer' }), BACKEND_MID_BLR, NOW);
    const mismatch = scoreJob(job({ roleFamily: 'b2b-sales', title: 'Account Executive' }), BACKEND_MID_BLR, NOW);
    assert.ok(exact.score > related.score);
    assert.ok(related.score > mismatch.score);
    assert.equal(mismatch.signals.role.value, 0);
  });

  test('generic engineering titles get partial credit for engineering candidates only', () => {
    const generic = job({ roleFamily: null, title: 'Software Engineer II' });
    const engineer = scoreJob(generic, BACKEND_MID_BLR, NOW);
    assert.equal(engineer.signals.role.value, 0.5);

    const pm: CandidateSignals = { ...BACKEND_MID_BLR, targetRole: 'product-manager' };
    const forPm = scoreJob(generic, pm, NOW);
    assert.equal(forPm.signals.role.value, 0.15);
  });

  test('with no target role the signal is unavailable', () => {
    const r = scoreJob(job({}), { ...BACKEND_MID_BLR, targetRole: null }, NOW);
    assert.equal(r.signals.role.available, false);
  });
});

describe('skills overlap', () => {
  test('matched and gap skills are reported from the title', () => {
    const r = scoreJob(job({ title: 'Java + Kafka Engineer' }), BACKEND_MID_BLR, NOW);
    assert.deepEqual(r.matchedSkills, ['java']);
    assert.deepEqual(r.gapSkills, ['kafka']);
    assert.equal(r.signals.skills.value, 0.5);
  });

  test('a candidate with no known skills makes the signal unavailable', () => {
    const r = scoreJob(job({ title: 'Java Developer' }), { ...BACKEND_MID_BLR, skills: new Set() }, NOW);
    assert.equal(r.signals.skills.available, false);
  });
});

describe('experience fit', () => {
  test('titleExperienceBand parses seniority markers', () => {
    assert.equal(titleExperienceBand('Senior Backend Engineer'), 'senior');
    assert.equal(titleExperienceBand('Junior Developer'), 'entry');
    assert.equal(titleExperienceBand('Backend Engineer'), null);
  });

  test('adjacent bands score higher than distant bands', () => {
    const senior = job({ title: 'Senior Backend Engineer' });
    const mid = scoreJob(senior, BACKEND_MID_BLR, NOW);
    const fresher = scoreJob(senior, { ...BACKEND_MID_BLR, experienceBand: 'entry' }, NOW);
    assert.equal(mid.signals.experience.value, 0.6); // mid vs senior: adjacent
    assert.ok(fresher.signals.experience.value < mid.signals.experience.value);
  });

  test('EXPERIENCE_BANDS stays ordered entry → senior', () => {
    assert.deepEqual([...EXPERIENCE_BANDS], ['entry', 'junior', 'mid', 'senior']);
  });
});

describe('location is ranking, never exclusion', () => {
  test('another Indian city still gets a full score, just lower on location', () => {
    const sameCity = scoreJob(job({}), BACKEND_MID_BLR, NOW);
    const otherCity = scoreJob(job({ locationBucket: 'pune' }), BACKEND_MID_BLR, NOW);
    assert.ok(otherCity.score > 0);
    assert.ok(sameCity.score > otherCity.score);
    assert.equal(otherCity.signals.location.value, 0.25);
    assert.equal(otherCity.signals.location.available, true);
  });

  test('remote jobs fit every user at full location value', () => {
    const remote = scoreJob(job({ locationBucket: 'remote_india', remoteType: 'remote' }), BACKEND_MID_BLR, NOW);
    assert.equal(remote.signals.location.value, 1);
    const noCity = scoreJob(
      job({ locationBucket: 'remote_india', remoteType: 'remote' }),
      { ...BACKEND_MID_BLR, cityBucket: null },
      NOW
    );
    assert.equal(noCity.signals.location.value, 1);
  });

  test('unknown candidate city makes onsite location unavailable, not zero', () => {
    const r = scoreJob(job({}), { ...BACKEND_MID_BLR, cityBucket: null }, NOW);
    assert.equal(r.signals.location.available, false);
  });
});

describe('freshness', () => {
  test('fresher postings score higher', () => {
    const week = scoreJob(job({ freshAt: daysAgo(5) }), BACKEND_MID_BLR, NOW);
    const month = scoreJob(job({ freshAt: daysAgo(25) }), BACKEND_MID_BLR, NOW);
    const stale = scoreJob(job({ freshAt: daysAgo(90) }), BACKEND_MID_BLR, NOW);
    assert.ok(week.score > month.score);
    assert.ok(month.score > stale.score);
    assert.equal(week.ageDays, 5);
  });

  test('a missing timestamp makes freshness unavailable', () => {
    const r = scoreJob(job({ freshAt: null }), BACKEND_MID_BLR, NOW);
    assert.equal(r.signals.freshness.available, false);
    assert.equal(r.ageDays, null);
  });
});

describe('compensation', () => {
  test('published salary in the title earns the transparency weight', () => {
    const r = scoreJob(job({ title: 'Java Developer (12-18 LPA)' }), BACKEND_MID_BLR, NOW);
    assert.equal(r.signals.compensation.available, true);
    assert.equal(r.signals.compensation.value, 1);
  });

  test('no salary published → signal unavailable, never a penalty', () => {
    const withSalary = scoreJob(job({ title: 'Java Developer (12 LPA)' }), BACKEND_MID_BLR, NOW);
    const without = scoreJob(job({ title: 'Java Developer' }), BACKEND_MID_BLR, NOW);
    assert.equal(without.signals.compensation.available, false);
    // Renormalization keeps the salary-less job at least as high.
    assert.ok(without.score >= withSalary.score);
  });
});
