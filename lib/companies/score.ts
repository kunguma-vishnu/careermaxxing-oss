import type { LocationBucket, RemoteType } from '@/lib/hiring/types';
import { extractTitleSkills } from '@/lib/companies/skills';

/**
 * Deterministic job-level match scoring for the paid /companies page.
 * Pure functions, no AI, no network — fully unit-tested.
 *
 * Each signal produces a value in [0, 1] or is marked unavailable when the
 * posting doesn't publish the underlying data (no salary, no skill token in
 * the title, no seniority marker, …). The final score renormalizes the
 * configured weights across AVAILABLE signals only, so a job is never
 * punished for a field its employer didn't publish. Capped at 100.
 *
 * Location is a ranking signal, never an exclusion: every India-relevant
 * job is scoreable for every user. Jobs in the user's city and remote jobs
 * get the full location-fit value; other Indian cities score lower on this
 * one dimension but remain fully visible and rankable.
 */

/** Signal weights (sum 100). Single source of truth for the mix. */
export const MATCH_WEIGHTS = {
  role: 35,
  skills: 25,
  experience: 15,
  location: 10,
  freshness: 10,
  compensation: 5,
} as const;

export type MatchSignal = keyof typeof MATCH_WEIGHTS;

/** A job with only the fields scoring needs (subset of a job_openings row). */
export interface ScorableJob {
  title: string;
  roleFamily: string | null;
  locationBucket: LocationBucket;
  remoteType: RemoteType;
  /** ISO timestamp; posted_at falling back to first_seen_at. */
  freshAt: string | null;
}

export const EXPERIENCE_BANDS = ['entry', 'junior', 'mid', 'senior'] as const;
export type ExperienceBand = (typeof EXPERIENCE_BANDS)[number];

export const EXPERIENCE_BAND_LABELS: Record<ExperienceBand, string> = {
  entry: '0–1 years',
  junior: '1–3 years',
  mid: '3–5 years',
  senior: '5+ years',
};

/** What we know about the candidate. Every field may be absent (null). */
export interface CandidateSignals {
  /** Role-family slug in the hiring taxonomy (backend-engineer, …). */
  targetRole: string | null;
  /** Canonical skill ids (see lib/companies/skills.ts). */
  skills: Set<string>;
  experienceBand: ExperienceBand | null;
  /** City bucket from the profile's location, when it maps to one. */
  cityBucket: LocationBucket | null;
}

/**
 * Adjacent role families that get partial role-relevance credit. Keyed by
 * the CANDIDATE's target role; values are job families worth 0.55.
 */
export const RELATED_ROLE_FAMILIES: Record<string, string[]> = {
  'backend-engineer': ['fullstack-engineer'],
  'frontend-engineer': ['fullstack-engineer'],
  'fullstack-engineer': ['backend-engineer', 'frontend-engineer'],
  'sdet-qa': [],
  'devops-sre': ['cloud-engineer'],
  'cloud-engineer': ['devops-sre'],
  'data-engineer': ['data-analyst', 'backend-engineer'],
  'data-analyst': ['business-analyst', 'data-scientist'],
  'data-scientist': ['ml-engineer', 'data-analyst'],
  'ml-engineer': ['ai-engineer', 'data-scientist'],
  'ai-engineer': ['ml-engineer', 'backend-engineer'],
  'product-manager': ['ai-product-manager', 'business-analyst'],
  'ai-product-manager': ['product-manager'],
  'business-analyst': ['data-analyst', 'product-manager'],
  'ui-ux-designer': ['ux-researcher'],
  'ux-researcher': ['ui-ux-designer'],
  'digital-marketer': ['growth-marketer'],
  'growth-marketer': ['digital-marketer'],
  'b2b-sales': ['customer-success-manager'],
  'customer-success-manager': ['b2b-sales'],
  'financial-analyst': ['business-analyst'],
};

/** Families whose uncategorized generic titles still plausibly fit. */
const ENGINEERING_FAMILIES = new Set([
  'backend-engineer',
  'frontend-engineer',
  'fullstack-engineer',
  'sdet-qa',
  'devops-sre',
  'cloud-engineer',
  'data-engineer',
  'ml-engineer',
  'ai-engineer',
  'forward-deployed-engineer',
]);

const GENERIC_ENGINEER_TITLE = /(^|[^a-z0-9])(software engineer|software developer|sde|member of technical staff|engineer|developer)([^a-z0-9]|$)/;

const SENIOR_TITLE = /(^|[^a-z0-9])(senior|sr\.?|staff|principal|lead|architect|head|director|vp|manager)([^a-z0-9]|$)/;
const ENTRY_TITLE = /(^|[^a-z0-9])(junior|jr\.?|associate|intern|internship|trainee|graduate|fresher|entry[- ]level)([^a-z0-9]|$)/;

/** Salary published in the title text itself ("₹12L", "12 LPA", "12-18 lakhs"). */
const TITLE_SALARY = /(₹|(^|[^a-z0-9])(\d+(\.\d+)?)\s*(lpa|lakh|lakhs)([^a-z0-9]|$))/;

const DAY_MS = 24 * 60 * 60 * 1000;

export const REMOTE_LOCATION_BUCKETS: LocationBucket[] = ['remote_india', 'global_remote'];

export interface SignalValue {
  available: boolean;
  value: number;
}

export interface JobScore {
  /** 0–100, renormalized across available signals. */
  score: number;
  signals: Record<MatchSignal, SignalValue>;
  /** Canonical skill ids the title mentions AND the candidate has. */
  matchedSkills: string[];
  /** Canonical skill ids the title mentions but the candidate lacks. */
  gapSkills: string[];
  /** Age in whole days, or null when the row has no usable timestamp. */
  ageDays: number | null;
}

function roleRelevance(job: ScorableJob, candidate: CandidateSignals): SignalValue {
  if (!candidate.targetRole) return { available: false, value: 0 };
  if (job.roleFamily === candidate.targetRole) return { available: true, value: 1 };
  if (job.roleFamily === null) {
    const generic =
      ENGINEERING_FAMILIES.has(candidate.targetRole) && GENERIC_ENGINEER_TITLE.test(job.title.toLowerCase());
    return { available: true, value: generic ? 0.5 : 0.15 };
  }
  if ((RELATED_ROLE_FAMILIES[candidate.targetRole] ?? []).includes(job.roleFamily)) {
    return { available: true, value: 0.55 };
  }
  return { available: true, value: 0 };
}

function skillsOverlap(
  titleSkills: string[],
  candidate: CandidateSignals
): { signal: SignalValue; matched: string[]; gaps: string[] } {
  // A title with no recognizable skill token publishes no skill signal;
  // likewise a candidate with no known skills gives us nothing to compare.
  if (titleSkills.length === 0 || candidate.skills.size === 0) {
    return { signal: { available: false, value: 0 }, matched: [], gaps: [] };
  }
  const matched = titleSkills.filter((s) => candidate.skills.has(s));
  const gaps = titleSkills.filter((s) => !candidate.skills.has(s));
  return {
    signal: { available: true, value: matched.length / titleSkills.length },
    matched,
    gaps,
  };
}

export function titleExperienceBand(title: string): ExperienceBand | null {
  const t = title.toLowerCase();
  // Entry markers win: "Senior Associate" is rare in this dataset, and an
  // intern/junior marker is the stronger, more specific claim.
  if (ENTRY_TITLE.test(t)) return 'entry';
  if (SENIOR_TITLE.test(t)) return 'senior';
  return null;
}

function experienceFit(job: ScorableJob, candidate: CandidateSignals): SignalValue {
  if (!candidate.experienceBand) return { available: false, value: 0 };
  const jobBand = titleExperienceBand(job.title);
  if (!jobBand) return { available: false, value: 0 }; // title publishes no seniority
  const dist = Math.abs(EXPERIENCE_BANDS.indexOf(jobBand) - EXPERIENCE_BANDS.indexOf(candidate.experienceBand));
  const value = dist === 0 ? 1 : dist === 1 ? 0.6 : dist === 2 ? 0.25 : 0.1;
  return { available: true, value };
}

/**
 * Location fit — ranking only, never an exclusion. Remote jobs fit every
 * user; a job in the user's own city fits fully; another Indian city stays
 * fully visible but scores low on this one dimension. With no known city,
 * the signal is unavailable for non-remote jobs (renormalized, not zeroed).
 */
function locationFit(job: ScorableJob, candidate: CandidateSignals): SignalValue {
  if (REMOTE_LOCATION_BUCKETS.includes(job.locationBucket) || job.remoteType === 'remote') {
    return { available: true, value: 1 };
  }
  if (!candidate.cityBucket) return { available: false, value: 0 };
  if (job.locationBucket === candidate.cityBucket) return { available: true, value: 1 };
  return { available: true, value: 0.25 };
}

export function jobAgeDays(freshAt: string | null, now: Date): number | null {
  if (!freshAt) return null;
  const ms = new Date(freshAt).getTime();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor((now.getTime() - ms) / DAY_MS));
}

function freshnessSignal(ageDays: number | null): SignalValue {
  if (ageDays === null) return { available: false, value: 0 };
  const value = ageDays <= 7 ? 1 : ageDays <= 14 ? 0.8 : ageDays <= 30 ? 0.6 : ageDays <= 60 ? 0.35 : 0.15;
  return { available: true, value };
}

function compensationSignal(title: string): SignalValue {
  // The feeds carry no salary field; the only real compensation data is a
  // salary printed in the title itself (rare). Presence of a published
  // number earns the small transparency weight; absence renormalizes away.
  if (!TITLE_SALARY.test(title.toLowerCase())) return { available: false, value: 0 };
  return { available: true, value: 1 };
}

/** Score one job for one candidate. Deterministic; `now` is injected. */
export function scoreJob(job: ScorableJob, candidate: CandidateSignals, now: Date): JobScore {
  const titleSkills = extractTitleSkills(job.title);
  const { signal: skills, matched, gaps } = skillsOverlap(titleSkills, candidate);
  const ageDays = jobAgeDays(job.freshAt, now);

  const signals: Record<MatchSignal, SignalValue> = {
    role: roleRelevance(job, candidate),
    skills,
    experience: experienceFit(job, candidate),
    location: locationFit(job, candidate),
    freshness: freshnessSignal(ageDays),
    compensation: compensationSignal(job.title),
  };

  let weightSum = 0;
  let valueSum = 0;
  for (const key of Object.keys(MATCH_WEIGHTS) as MatchSignal[]) {
    if (!signals[key].available) continue;
    weightSum += MATCH_WEIGHTS[key];
    valueSum += MATCH_WEIGHTS[key] * signals[key].value;
  }

  const score = weightSum === 0 ? 0 : Math.min(100, Math.round((valueSum / weightSum) * 100));
  return { score, signals, matchedSkills: matched, gapSkills: gaps, ageDays };
}
