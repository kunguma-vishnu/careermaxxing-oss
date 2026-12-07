import type { CityBucket, LocationBucket } from '@/lib/hiring/types';

/**
 * Pure aggregation for the /hiring-now page: turns active India-relevant
 * job rows into a compact, filterable payload. Runs server-side at render
 * time; the client component then filters WITHOUT refetching, using the
 * per-cell counts — so every number shown is derived from real rows, never
 * estimated. No AI, no network, fully unit-testable.
 *
 * Payload shape: per company, a list of (roleFamily × locationBucket)
 * "cells" carrying total / last-30d / last-7d counts, plus a small sample
 * of the freshest jobs per role family (what the card actually lists, each
 * linking to its real apply_url). Freshness uses posted_at when the
 * provider exposes it, falling back to first_seen_at.
 */

export interface HiringJobRow {
  title: string;
  roleFamily: string | null;
  locationBucket: LocationBucket;
  applyUrl: string;
  postedAt: string | null;
  firstSeenAt: string;
  companySlug: string;
  companyName: string;
}

export interface HiringCell {
  role: string | null;
  bucket: LocationBucket;
  total: number;
  d30: number;
  d7: number;
}

export interface HiringTopJob {
  title: string;
  role: string | null;
  bucket: LocationBucket;
  url: string;
  /** Age in whole days (posted_at, falling back to first_seen_at). */
  ageDays: number;
}

export interface HiringCompanyCard {
  name: string;
  slug: string;
  jobCount: number;
  cells: HiringCell[];
  topJobs: HiringTopJob[];
  /** Freshest job age in days across the company's India-relevant openings. */
  freshestAgeDays: number;
}

export interface HiringPayload {
  generatedAt: string;
  totals: { companies: number; jobs: number };
  companies: HiringCompanyCard[];
}

export const REMOTE_BUCKETS: LocationBucket[] = ['remote_india', 'global_remote'];

const TOP_JOBS_PER_FAMILY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

function ageDays(row: HiringJobRow, nowMs: number): number {
  const ts = row.postedAt ?? row.firstSeenAt;
  const ms = new Date(ts).getTime();
  if (Number.isNaN(ms)) return 9999;
  return Math.max(0, Math.floor((nowMs - ms) / DAY_MS));
}

export function buildHiringPayload(rows: HiringJobRow[], now: Date): HiringPayload {
  const nowMs = now.getTime();
  const byCompany = new Map<string, { name: string; rows: { row: HiringJobRow; age: number }[] }>();

  for (const row of rows) {
    if (row.locationBucket === 'non_india') continue;
    let entry = byCompany.get(row.companySlug);
    if (!entry) {
      entry = { name: row.companyName, rows: [] };
      byCompany.set(row.companySlug, entry);
    }
    entry.rows.push({ row, age: ageDays(row, nowMs) });
  }

  const companies: HiringCompanyCard[] = [];
  byCompany.forEach((entry, slug) => {
    const cellMap = new Map<string, HiringCell>();
    const byFamily = new Map<string | null, { row: HiringJobRow; age: number }[]>();

    for (const item of entry.rows) {
      const key = `${item.row.roleFamily ?? ''}|${item.row.locationBucket}`;
      let cell = cellMap.get(key);
      if (!cell) {
        cell = { role: item.row.roleFamily, bucket: item.row.locationBucket, total: 0, d30: 0, d7: 0 };
        cellMap.set(key, cell);
      }
      cell.total += 1;
      if (item.age <= 30) cell.d30 += 1;
      if (item.age <= 7) cell.d7 += 1;

      const familyRows = byFamily.get(item.row.roleFamily) ?? [];
      familyRows.push(item);
      byFamily.set(item.row.roleFamily, familyRows);
    }

    const topJobs: HiringTopJob[] = [];
    byFamily.forEach((familyRows) => {
      familyRows.sort((a, b) => a.age - b.age);
      for (const { row, age } of familyRows.slice(0, TOP_JOBS_PER_FAMILY)) {
        topJobs.push({ title: row.title, role: row.roleFamily, bucket: row.locationBucket, url: row.applyUrl, ageDays: age });
      }
    });
    topJobs.sort((a, b) => a.ageDays - b.ageDays);

    companies.push({
      name: entry.name,
      slug,
      jobCount: entry.rows.length,
      cells: Array.from(cellMap.values()),
      topJobs,
      freshestAgeDays: entry.rows.reduce((min, r) => Math.min(min, r.age), 9999),
    });
  });

  companies.sort((a, b) => b.jobCount - a.jobCount || a.name.localeCompare(b.name));

  return {
    generatedAt: now.toISOString(),
    totals: {
      companies: companies.length,
      jobs: companies.reduce((sum, c) => sum + c.jobCount, 0),
    },
    companies,
  };
}

export type FreshnessFilter = 'all' | '30d' | '7d';
export type RemoteFilter = 'all' | 'remote_india' | 'global_remote' | 'onsite';

export interface HiringFilters {
  role: string | 'all';
  city: CityBucket | 'all';
  remote: RemoteFilter;
  freshness: FreshnessFilter;
}

function cellMatchesLocation(bucket: LocationBucket, filters: HiringFilters): boolean {
  const isRemoteBucket = REMOTE_BUCKETS.includes(bucket);
  if (filters.remote === 'remote_india' && bucket !== 'remote_india') return false;
  if (filters.remote === 'global_remote' && bucket !== 'global_remote') return false;
  if (filters.remote === 'onsite' && isRemoteBucket) return false;
  if (filters.city !== 'all' && bucket !== filters.city) return false;
  return true;
}

function cellCount(cell: HiringCell, freshness: FreshnessFilter): number {
  return freshness === '7d' ? cell.d7 : freshness === '30d' ? cell.d30 : cell.total;
}

/** A company's job count under the given filters (0 hides the card). */
export function countCompanyJobs(card: HiringCompanyCard, filters: HiringFilters): number {
  let sum = 0;
  for (const cell of card.cells) {
    if (filters.role !== 'all' && cell.role !== filters.role) continue;
    if (!cellMatchesLocation(cell.bucket, filters)) continue;
    sum += cellCount(cell, filters.freshness);
  }
  return sum;
}

/** The card's sample jobs that satisfy the given filters, freshest first. */
export function filterTopJobs(card: HiringCompanyCard, filters: HiringFilters): HiringTopJob[] {
  return card.topJobs.filter((job) => {
    if (filters.role !== 'all' && job.role !== filters.role) return false;
    if (!cellMatchesLocation(job.bucket, filters)) return false;
    if (filters.freshness === '7d' && job.ageDays > 7) return false;
    if (filters.freshness === '30d' && job.ageDays > 30) return false;
    return true;
  });
}
