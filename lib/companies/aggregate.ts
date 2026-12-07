import type { LocationBucket, RemoteType } from '@/lib/hiring/types';
import {
  scoreJob,
  type CandidateSignals,
  type JobScore,
  type ScorableJob,
} from '@/lib/companies/score';

/**
 * Pure grouping + role ranking for the paid Apply Now tab. Takes the raw
 * active India-relevant job rows (same dataset /hiring-now reads), scores
 * every job for the candidate, and produces a role-centric top 10. No AI,
 * no network. The candidate signals are entirely profile-driven (roadmap
 * target role, else latest audit — lib/companies/candidate.ts); there are
 * no user-facing overrides or filters, and remote/location is a ranking
 * signal only (lib/companies/score.ts weights).
 *
 * The list unit is the individual ROLE, not the company: each company
 * contributes only its single best-matching opening, and those best
 * openings are ranked across companies by job match score. A company never
 * appears twice in the top list. The company's OTHER matched openings stay
 * reachable through the attached ScoredCompany (the "Similar roles at X"
 * modal).
 *
 * The ranked list is a curated TOP 10: only companies with at least one
 * relevant opening qualify, and at most TOP_ROLES_LIMIT roles are returned.
 * Fewer qualifying companies means a shorter list — never padded with
 * junk-score roles. The summary keeps the full scanned totals so the UI can
 * report the work honestly ("top 10 roles · 33 companies scanned").
 */

/** Job-level score at or above this counts as a "relevant opening". */
export const RELEVANT_JOB_SCORE = 55;
/** Score at or above this counts as a "strong match". */
export const STRONG_COMPANY_SCORE = 70;
/** The ranked role list is capped here — the top 10 IS the product. */
export const TOP_ROLES_LIMIT = 10;
/** Bonus per additional relevant opening beyond the first, and its cap. */
const MULTI_OPENING_BONUS = 3;
const MULTI_OPENING_BONUS_CAP = 6;

/** One raw job row as read from job_openings (already India-relevant + active). */
export interface CompanyJobRow {
  id: string;
  title: string;
  roleFamily: string | null;
  locationBucket: LocationBucket;
  remoteType: RemoteType;
  applyUrl: string;
  sourceUrl: string | null;
  postedAt: string | null;
  firstSeenAt: string;
  companySlug: string;
  companyName: string;
  companyWebsite: string | null;
}

export interface ScoredJob {
  row: CompanyJobRow;
  score: JobScore;
}

export interface ScoredCompany {
  slug: string;
  name: string;
  website: string | null;
  /** Best relevant opening + multi-opening bonus, capped at 100. */
  score: number;
  /** ONLY the openings that matched the profile (score ≥ RELEVANT_JOB_SCORE), sorted best-first. */
  jobs: ScoredJob[];
  relevantJobCount: number;
  /** ALL active India-relevant openings at the company. */
  totalOpeningCount: number;
  /** The company's own job board (ATS board root, else website). */
  boardUrl: string | null;
  /** Freshest age in days across the company's matched openings (null = unknown). */
  freshestAgeDays: number | null;
  /** De-duplicated location buckets across matched openings. */
  buckets: LocationBucket[];
  /** Union of matched skills across the company's top 3 matched jobs. */
  matchedSkills: string[];
  /** Union of gap skills across the company's top 3 matched jobs. */
  gapSkills: string[];
}

/**
 * One entry in the top-10 list: a company's single best-matching opening,
 * plus the full company for the "Similar roles at X" modal.
 */
export interface TopRole {
  job: ScoredJob;
  company: ScoredCompany;
  /** The company's OTHER matched openings (beyond this one). 0 hides the similar-roles button. */
  similarCount: number;
}

export interface CompaniesSummary {
  /** Every company scanned under the current view, matched or not. */
  companies: number;
  /** Companies with ≥1 relevant opening, BEFORE the top-10 cap. */
  matchedCompanies: number;
  /** Qualifying companies whose best opening scores ≥ STRONG_COMPANY_SCORE, before the cap. */
  strongMatches: number;
  relevantOpenings: number;
  totalOpenings: number;
}

export interface RankedRoles {
  /** Best opening per qualifying company, ranked by job score, capped at TOP_ROLES_LIMIT. */
  roles: TopRole[];
  summary: CompaniesSummary;
}

/** Hosts whose first path segment is the public board root ("/{token}"). */
const ATS_BOARD_HOSTS = ['greenhouse.io', 'lever.co', 'ashbyhq.com'];

/**
 * Best link to "all openings at this company": the ATS board root derived
 * from a job's own hosted URL (boards.greenhouse.io/{token}, jobs.lever.co/
 * {token}, jobs.ashbyhq.com/{token}), falling back to the company website.
 * Never fabricates a URL — returns null when neither source is usable.
 */
export function deriveBoardUrl(jobUrl: string | null, website: string | null): string | null {
  if (jobUrl) {
    try {
      const u = new URL(jobUrl);
      const host = u.hostname.toLowerCase();
      if (ATS_BOARD_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
        const token = u.pathname.split('/').filter(Boolean)[0];
        if (token) return `${u.origin}/${token}`;
      }
    } catch {
      // fall through to the website
    }
  }
  return website;
}

function toScorable(row: CompanyJobRow): ScorableJob {
  return {
    title: row.title,
    roleFamily: row.roleFamily,
    locationBucket: row.locationBucket,
    remoteType: row.remoteType,
    freshAt: row.postedAt ?? row.firstSeenAt,
  };
}

/** Score, group, and rank everything into the role-centric top 10. Deterministic; `now` injected. */
export function rankTopRoles(rows: CompanyJobRow[], candidate: CandidateSignals, now: Date): RankedRoles {
  const byCompany = new Map<string, { name: string; website: string | null; jobs: ScoredJob[] }>();
  let totalOpenings = 0;

  for (const row of rows) {
    if (row.locationBucket === 'non_india') continue;
    totalOpenings += 1;
    let entry = byCompany.get(row.companySlug);
    if (!entry) {
      entry = { name: row.companyName, website: row.companyWebsite, jobs: [] };
      byCompany.set(row.companySlug, entry);
    }
    entry.jobs.push({ row, score: scoreJob(toScorable(row), candidate, now) });
  }

  const companies: ScoredCompany[] = [];
  byCompany.forEach((entry, slug) => {
    entry.jobs.sort(
      (a, b) =>
        b.score.score - a.score.score ||
        (a.score.ageDays ?? 9999) - (b.score.ageDays ?? 9999) ||
        a.row.title.localeCompare(b.row.title)
    );

    // Only openings that actually matched the profile are carried forward;
    // a company with none doesn't qualify for the list at all (it still
    // counts in the scanned totals below).
    const matchedJobs = entry.jobs.filter((j) => j.score.score >= RELEVANT_JOB_SCORE);
    if (matchedJobs.length === 0) return;

    const best = matchedJobs[0];
    const bonus = Math.min(MULTI_OPENING_BONUS_CAP, (matchedJobs.length - 1) * MULTI_OPENING_BONUS);
    const score = Math.min(100, best.score.score + bonus);

    const topJobs = matchedJobs.slice(0, 3);
    const matchedSkills = Array.from(new Set(topJobs.flatMap((j) => j.score.matchedSkills)));
    const gapSkills = Array.from(new Set(topJobs.flatMap((j) => j.score.gapSkills))).filter(
      (s) => !matchedSkills.includes(s)
    );

    let freshest: number | null = null;
    for (const j of matchedJobs) {
      if (j.score.ageDays !== null && (freshest === null || j.score.ageDays < freshest)) freshest = j.score.ageDays;
    }

    companies.push({
      slug,
      name: entry.name,
      website: entry.website,
      score,
      jobs: matchedJobs,
      relevantJobCount: matchedJobs.length,
      totalOpeningCount: entry.jobs.length,
      boardUrl: deriveBoardUrl(best.row.sourceUrl ?? best.row.applyUrl, entry.website),
      freshestAgeDays: freshest,
      buckets: Array.from(new Set(matchedJobs.map((j) => j.row.locationBucket))),
      matchedSkills,
      gapSkills,
    });
  });

  // Cross-company ranking is by the best JOB's own match score (never the
  // company aggregate with its multi-opening bonus): the card the user sees
  // is a role card, so it must be ordered by exactly the score it displays.
  companies.sort(
    (a, b) =>
      b.jobs[0].score.score - a.jobs[0].score.score ||
      (a.jobs[0].score.ageDays ?? 9999) - (b.jobs[0].score.ageDays ?? 9999) ||
      a.name.localeCompare(b.name)
  );

  return {
    roles: companies.slice(0, TOP_ROLES_LIMIT).map((company) => ({
      job: company.jobs[0],
      company,
      similarCount: company.jobs.length - 1,
    })),
    summary: {
      companies: byCompany.size,
      matchedCompanies: companies.length,
      strongMatches: companies.filter((c) => c.jobs[0].score.score >= STRONG_COMPANY_SCORE).length,
      relevantOpenings: companies.reduce((sum, c) => sum + c.relevantJobCount, 0),
      totalOpenings,
    },
  };
}
