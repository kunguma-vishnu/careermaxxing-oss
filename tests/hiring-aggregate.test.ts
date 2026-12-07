import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHiringPayload,
  countCompanyJobs,
  filterTopJobs,
  type HiringFilters,
  type HiringJobRow,
} from '../lib/hiring/aggregate';

const NOW = new Date('2026-08-18T12:00:00.000Z');

function row(overrides: Partial<HiringJobRow>): HiringJobRow {
  return {
    title: 'Backend Engineer',
    roleFamily: 'backend-engineer',
    locationBucket: 'bangalore',
    applyUrl: 'https://example.com/job',
    postedAt: '2026-08-16T00:00:00.000Z', // 2 days old
    firstSeenAt: '2026-08-16T00:00:00.000Z',
    companySlug: 'acme',
    companyName: 'Acme',
    ...overrides,
  };
}

const ALL: HiringFilters = { role: 'all', city: 'all', remote: 'all', freshness: 'all' };

test('buildHiringPayload groups by company with real counts', () => {
  const payload = buildHiringPayload(
    [
      row({}),
      row({ title: 'Data Analyst', roleFamily: 'data-analyst', locationBucket: 'pune' }),
      row({ companySlug: 'beta', companyName: 'Beta', locationBucket: 'remote_india' }),
    ],
    NOW
  );
  assert.equal(payload.totals.companies, 2);
  assert.equal(payload.totals.jobs, 3);
  // Sorted by job count desc.
  assert.equal(payload.companies[0].slug, 'acme');
  assert.equal(payload.companies[0].jobCount, 2);
});

test('buildHiringPayload excludes non_india rows entirely', () => {
  const payload = buildHiringPayload(
    [row({}), row({ locationBucket: 'non_india', title: 'US role' })],
    NOW
  );
  assert.equal(payload.totals.jobs, 1);
  assert.equal(payload.companies[0].jobCount, 1);
});

test('freshness buckets count 7/30-day windows from posted_at', () => {
  const payload = buildHiringPayload(
    [
      row({ postedAt: '2026-08-17T00:00:00.000Z' }), // 1d
      row({ postedAt: '2026-08-01T00:00:00.000Z' }), // 17d
      row({ postedAt: '2026-06-01T00:00:00.000Z' }), // ~78d
    ],
    NOW
  );
  const card = payload.companies[0];
  assert.equal(countCompanyJobs(card, ALL), 3);
  assert.equal(countCompanyJobs(card, { ...ALL, freshness: '30d' }), 2);
  assert.equal(countCompanyJobs(card, { ...ALL, freshness: '7d' }), 1);
});

test('freshness falls back to first_seen_at when posted_at is null', () => {
  const payload = buildHiringPayload(
    [row({ postedAt: null, firstSeenAt: '2026-08-17T00:00:00.000Z' })],
    NOW
  );
  assert.equal(countCompanyJobs(payload.companies[0], { ...ALL, freshness: '7d' }), 1);
});

test('role and city filters count only matching cells', () => {
  const payload = buildHiringPayload(
    [
      row({}),
      row({ title: 'Data Analyst', roleFamily: 'data-analyst', locationBucket: 'pune' }),
      row({ title: 'Software Engineer', roleFamily: null, locationBucket: 'bangalore' }),
    ],
    NOW
  );
  const card = payload.companies[0];
  assert.equal(countCompanyJobs(card, { ...ALL, role: 'backend-engineer' }), 1);
  assert.equal(countCompanyJobs(card, { ...ALL, city: 'bangalore' }), 2);
  assert.equal(countCompanyJobs(card, { ...ALL, role: 'data-analyst', city: 'pune' }), 1);
  assert.equal(countCompanyJobs(card, { ...ALL, role: 'data-analyst', city: 'bangalore' }), 0);
});

test('remote filter distinguishes remote_india / global_remote / onsite', () => {
  const payload = buildHiringPayload(
    [
      row({}),
      row({ locationBucket: 'remote_india' }),
      row({ locationBucket: 'global_remote' }),
    ],
    NOW
  );
  const card = payload.companies[0];
  assert.equal(countCompanyJobs(card, { ...ALL, remote: 'remote_india' }), 1);
  assert.equal(countCompanyJobs(card, { ...ALL, remote: 'global_remote' }), 1);
  assert.equal(countCompanyJobs(card, { ...ALL, remote: 'onsite' }), 1);
});

test('topJobs samples freshest per family and filterTopJobs respects filters', () => {
  const payload = buildHiringPayload(
    [
      row({ title: 'Backend 1', postedAt: '2026-08-17T00:00:00.000Z' }),
      row({ title: 'Backend 2', postedAt: '2026-08-10T00:00:00.000Z' }),
      row({ title: 'Backend 3', postedAt: '2026-08-05T00:00:00.000Z' }),
      row({ title: 'Backend 4 (oldest, sampled out)', postedAt: '2026-07-01T00:00:00.000Z' }),
      row({ title: 'Analyst', roleFamily: 'data-analyst', locationBucket: 'pune', postedAt: '2026-08-16T00:00:00.000Z' }),
    ],
    NOW
  );
  const card = payload.companies[0];
  // 3 per family max + freshest first overall.
  assert.equal(card.topJobs.length, 4);
  assert.equal(card.topJobs[0].title, 'Backend 1');
  assert.ok(!card.topJobs.some((j) => j.title.startsWith('Backend 4')));

  const analystOnly = filterTopJobs(card, { ...ALL, role: 'data-analyst' });
  assert.deepEqual(analystOnly.map((j) => j.title), ['Analyst']);

  const fresh7 = filterTopJobs(card, { ...ALL, freshness: '7d' });
  assert.ok(fresh7.every((j) => j.ageDays <= 7));
});

test('freshestAgeDays reflects the newest posting', () => {
  const payload = buildHiringPayload(
    [row({ postedAt: '2026-08-17T00:00:00.000Z' }), row({ postedAt: '2026-05-01T00:00:00.000Z' })],
    NOW
  );
  assert.equal(payload.companies[0].freshestAgeDays, 1);
});
