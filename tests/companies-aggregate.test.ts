import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveBoardUrl,
  rankTopRoles,
  RELEVANT_JOB_SCORE,
  STRONG_COMPANY_SCORE,
  TOP_ROLES_LIMIT,
  type CompanyJobRow,
} from '../lib/companies/aggregate';
import type { CandidateSignals } from '../lib/companies/score';

/**
 * Covers grouping + role ranking for the Apply Now tab:
 *  - the list unit is the individual ROLE: one best-matching opening per
 *    company, ranked across companies by that job's own match score — a
 *    company never appears twice
 *  - the list is the curated top 10: only companies with ≥1 relevant
 *    opening qualify, capped at TOP_ROLES_LIMIT, never padded
 *  - each role carries its full company (all matched openings) plus a
 *    similarCount for the "Similar roles at X" modal
 *  - summary counts come from real rows; scanned totals stay uncapped
 *  - there are no user-facing filters: non_india rows are excluded, and
 *    location/remote never exclude an Indian job (ranking signals only)
 * NOT covered: per-signal scoring math (companies-score.test.ts).
 */

const NOW = new Date('2026-08-18T12:00:00.000Z');

function daysAgo(n: number): string {
  return new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000).toISOString();
}

let seq = 0;
function row(overrides: Partial<CompanyJobRow>): CompanyJobRow {
  seq += 1;
  return {
    id: `job-${seq}`,
    title: 'Backend Engineer',
    roleFamily: 'backend-engineer',
    locationBucket: 'bangalore',
    remoteType: 'onsite',
    applyUrl: `https://example.com/apply/${seq}`,
    sourceUrl: null,
    postedAt: daysAgo(3),
    firstSeenAt: daysAgo(3),
    companySlug: 'acme',
    companyName: 'Acme',
    companyWebsite: null,
    ...overrides,
  };
}

const BACKEND_MID_BLR: CandidateSignals = {
  targetRole: 'backend-engineer',
  skills: new Set(['java', 'spring-boot', 'postgresql']),
  experienceBand: 'mid',
  cityBucket: 'bangalore',
};

describe('rankTopRoles role-centric ranking', () => {
  test('one role per company: the best matched opening, with the rest as similar roles', () => {
    const rows = [
      row({ companySlug: 'acme', title: 'Java Developer' }), // strong fit — the card
      row({ companySlug: 'acme', title: 'Spring Boot Developer' }), // also matches — similar role
      row({ companySlug: 'acme', roleFamily: 'b2b-sales', title: 'Account Executive' }), // no match
    ];
    const { roles } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.equal(roles.length, 1, 'a company contributes exactly one card');
    const top = roles[0];
    assert.equal(top.job.row.id, top.company.jobs[0].row.id, 'the card is the company best matched opening');
    assert.equal(top.company.jobs.length, 2, 'unmatched openings are not carried in jobs');
    assert.equal(top.similarCount, 1, 'similarCount excludes the featured role');
    assert.ok(top.company.jobs.every((j) => j.score.score >= RELEVANT_JOB_SCORE));
    assert.equal(top.company.totalOpeningCount, 3, 'total opening count still reflects every active opening');
  });

  test('a single-matching-role company has similarCount 0 (button hidden)', () => {
    const { roles } = rankTopRoles([row({ companySlug: 'solo', title: 'Java Developer' })], BACKEND_MID_BLR, NOW);
    assert.equal(roles.length, 1);
    assert.equal(roles[0].similarCount, 0);
  });

  test('roles rank across companies by job score, not company aggregate score', () => {
    const rows = [
      // Zeta: three matched fullstack roles (0.55 relevance each) — its
      // multi-opening bonus would inflate a company-level score, but the
      // role list must still rank Alpha's single stronger job first.
      row({ companySlug: 'zeta', companyName: 'Zeta', roleFamily: 'fullstack-engineer', title: 'Full Stack Developer' }),
      row({ companySlug: 'zeta', companyName: 'Zeta', roleFamily: 'fullstack-engineer', title: 'Full Stack Engineer' }),
      row({ companySlug: 'zeta', companyName: 'Zeta', roleFamily: 'fullstack-engineer', title: 'Web Developer, Full Stack' }),
      row({ companySlug: 'alpha', companyName: 'Alpha', title: 'Java Developer' }),
    ];
    const { roles } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.deepEqual(
      roles.map((r) => r.company.slug),
      ['alpha', 'zeta']
    );
    assert.ok(roles[0].job.score.score > roles[1].job.score.score);
    for (let i = 1; i < roles.length; i += 1) {
      assert.ok(roles[i - 1].job.score.score >= roles[i].job.score.score, 'roles sorted by job score desc');
    }
  });

  test('list caps at the top 10 roles; scanned totals stay uncapped', () => {
    const rows: CompanyJobRow[] = [];
    for (let i = 0; i < 12; i += 1) {
      const slug = `co-${String.fromCharCode(97 + i)}`; // co-a … co-l
      rows.push(row({ companySlug: slug, companyName: slug.toUpperCase(), title: 'Java Developer' }));
    }
    const { roles, summary } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.equal(roles.length, TOP_ROLES_LIMIT);
    assert.equal(summary.matchedCompanies, 12);
    assert.equal(summary.companies, 12);
    assert.equal(summary.totalOpenings, 12);
    // Equal scores fall back to the name tiebreak — the last two alphabetically drop.
    assert.ok(!roles.some((r) => r.company.slug === 'co-k' || r.company.slug === 'co-l'));
    const slugs = roles.map((r) => r.company.slug);
    assert.equal(new Set(slugs).size, slugs.length, 'a company never appears twice');
  });

  test('fewer than 10 genuine matches is a shorter list, never padded', () => {
    const rows = [
      row({ companySlug: 'fit', companyName: 'Fit', title: 'Java Developer' }),
      row({ companySlug: 'junk-1', companyName: 'Junk 1', roleFamily: 'b2b-sales', title: 'Account Executive' }),
      row({ companySlug: 'junk-2', companyName: 'Junk 2', roleFamily: 'b2b-sales', title: 'Sales Manager' }),
    ];
    const { roles, summary } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.deepEqual(
      roles.map((r) => r.company.slug),
      ['fit']
    );
    assert.equal(summary.companies, 3);
    assert.equal(summary.matchedCompanies, 1);
  });

  test('a different target role re-ranks the top list', () => {
    const rows = [
      row({ companySlug: 'be-co', companyName: 'BE Co', title: 'Java Developer' }),
      row({ companySlug: 'fs-co', companyName: 'FS Co', roleFamily: 'fullstack-engineer', title: 'Full Stack Developer' }),
    ];
    const asBackend = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    const asFullstack = rankTopRoles(rows, { ...BACKEND_MID_BLR, targetRole: 'fullstack-engineer' }, NOW);
    assert.equal(asBackend.roles[0].company.slug, 'be-co');
    assert.equal(asFullstack.roles[0].company.slug, 'fs-co');
  });

  test('summary counts are computed from real rows; no-match companies excluded but still scanned', () => {
    const rows = [
      row({ companySlug: 'good', companyName: 'Good', title: 'Java Developer' }),
      row({ companySlug: 'good', companyName: 'Good', title: 'Senior Java Developer' }),
      row({ companySlug: 'meh', companyName: 'Meh', roleFamily: 'b2b-sales', title: 'Account Executive' }),
    ];
    const { summary, roles } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.equal(summary.companies, 2, 'scanned count includes the no-match company');
    assert.equal(summary.totalOpenings, 3);
    assert.equal(summary.matchedCompanies, 1);
    assert.deepEqual(
      roles.map((r) => r.company.slug),
      ['good'],
      'a company with no relevant opening never appears in the list'
    );
    const strong = roles.filter((r) => r.job.score.score >= STRONG_COMPANY_SCORE).length;
    assert.equal(summary.strongMatches, strong);
    assert.equal(
      summary.relevantOpenings,
      roles.reduce((s, r) => s + r.company.relevantJobCount, 0)
    );
  });

  test('non_india rows are excluded; other Indian cities are NOT', () => {
    const rows = [
      row({ companySlug: 'a', locationBucket: 'non_india', title: 'Java Developer' }),
      row({ companySlug: 'a', locationBucket: 'pune', title: 'Java Developer' }),
    ];
    const { roles, summary } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.equal(summary.totalOpenings, 1);
    assert.equal(roles[0].company.jobs.length, 1);
    assert.equal(roles[0].job.row.locationBucket, 'pune');
  });

  test('company aggregate score (modal display) still adds the capped multi-opening bonus', () => {
    // Other-city jobs score below 100, leaving headroom to observe the bonus.
    const base = row({ companySlug: 'c1', locationBucket: 'pune', title: 'Java Developer' });
    const single = rankTopRoles([base], BACKEND_MID_BLR, NOW).roles[0];
    const double = rankTopRoles(
      [base, row({ companySlug: 'c1', locationBucket: 'pune', title: 'Spring Boot Developer' })],
      BACKEND_MID_BLR,
      NOW
    ).roles[0];
    assert.ok(single.job.score.score >= RELEVANT_JOB_SCORE);
    assert.equal(double.company.score, single.company.score + 3);

    const five = rankTopRoles(
      [
        base,
        row({ companySlug: 'c1', locationBucket: 'pune', title: 'Spring Boot Developer' }),
        row({ companySlug: 'c1', locationBucket: 'pune', title: 'Java Backend Developer' }),
        row({ companySlug: 'c1', locationBucket: 'pune', title: 'Java Platform Engineer' }),
        row({ companySlug: 'c1', locationBucket: 'pune', title: 'Java Services Developer' }),
      ],
      BACKEND_MID_BLR,
      NOW
    ).roles[0];
    assert.equal(five.company.score, single.company.score + 6, 'bonus caps at +6');
  });

  test('matched and gap skill unions come from the top jobs', () => {
    const rows = [
      row({ companySlug: 'acme', title: 'Java + Kafka Engineer' }),
      row({ companySlug: 'acme', title: 'Spring Boot Developer' }),
    ];
    const { roles } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.ok(roles[0].company.matchedSkills.includes('java'));
    assert.ok(roles[0].company.matchedSkills.includes('spring-boot'));
    assert.deepEqual(roles[0].company.gapSkills, ['kafka']);
  });
});

describe('deriveBoardUrl', () => {
  test('ATS-hosted job URLs collapse to the board root', () => {
    assert.equal(
      deriveBoardUrl('https://boards.greenhouse.io/acme/jobs/123', null),
      'https://boards.greenhouse.io/acme'
    );
    assert.equal(
      deriveBoardUrl('https://job-boards.greenhouse.io/acme/jobs/123', 'https://acme.com'),
      'https://job-boards.greenhouse.io/acme'
    );
    assert.equal(
      deriveBoardUrl('https://jobs.lever.co/acme/uuid-1234', null),
      'https://jobs.lever.co/acme'
    );
    assert.equal(
      deriveBoardUrl('https://jobs.ashbyhq.com/Acme/uuid-1234', null),
      'https://jobs.ashbyhq.com/Acme'
    );
  });

  test('non-ATS or unusable job URLs fall back to the website, never fabricate', () => {
    assert.equal(deriveBoardUrl('https://careers.acme.com/jobs/1', 'https://acme.com'), 'https://acme.com');
    assert.equal(deriveBoardUrl('not a url', 'https://acme.com'), 'https://acme.com');
    assert.equal(deriveBoardUrl(null, 'https://acme.com'), 'https://acme.com');
    assert.equal(deriveBoardUrl(null, null), null);
    assert.equal(deriveBoardUrl('https://boards.greenhouse.io/', null), null);
  });

  test('ranked roles carry a boardUrl from their best job source URL', () => {
    const rows = [
      row({
        companySlug: 'acme',
        title: 'Java Developer',
        sourceUrl: 'https://jobs.lever.co/acme/uuid-1',
        companyWebsite: 'https://acme.com',
      }),
    ];
    const { roles } = rankTopRoles(rows, BACKEND_MID_BLR, NOW);
    assert.equal(roles[0].company.boardUrl, 'https://jobs.lever.co/acme');
  });
});

describe('no work-type filtering', () => {
  test('remote, on-site and hybrid rows all stay in the ranked pool', () => {
    const remoteRow = row({ locationBucket: 'remote_india', remoteType: 'remote' });
    const onsiteRow = row({ locationBucket: 'bangalore', remoteType: 'onsite' });
    const hybridRow = row({ locationBucket: 'pune', remoteType: 'hybrid' });
    const { summary } = rankTopRoles([remoteRow, onsiteRow, hybridRow], BACKEND_MID_BLR, NOW);
    assert.equal(summary.totalOpenings, 3, 'work type never excludes a row — it only affects ranking');
  });
});
