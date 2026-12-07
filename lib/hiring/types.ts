/**
 * Shared types for the public /hiring-now feature: real job openings pulled
 * from employers' own public ATS feeds (Greenhouse / Lever / Ashby job-board
 * APIs — no scraping), classified deterministically (no AI calls anywhere in
 * this feature) and served on a free, signed-out page.
 */

export type HiringProvider = 'greenhouse' | 'lever' | 'ashby';

/**
 * Normalized location buckets. `non_india` rows are stored (so a company's
 * board syncs whole and counts stay honest) but never shown on /hiring-now.
 */
export const LOCATION_BUCKETS = [
  'bangalore',
  'hyderabad',
  'chennai',
  'pune',
  'gurgaon_noida',
  'mumbai',
  'other_india',
  'remote_india',
  'global_remote',
  'non_india',
] as const;
export type LocationBucket = (typeof LOCATION_BUCKETS)[number];

/** City-only buckets (everything a "city" filter can select). */
export const CITY_BUCKETS = [
  'bangalore',
  'hyderabad',
  'chennai',
  'pune',
  'gurgaon_noida',
  'mumbai',
  'other_india',
] as const;
export type CityBucket = (typeof CITY_BUCKETS)[number];

export type RemoteType = 'onsite' | 'remote' | 'hybrid' | 'unknown';

/** One job posting as normalized from a provider's public feed. */
export interface FetchedJob {
  externalId: string;
  title: string;
  locationRaw: string;
  /** Provider-level remote signal (Ashby isRemote, Lever workplaceType). */
  remoteHint: RemoteType | null;
  applyUrl: string;
  sourceUrl: string | null;
  postedAt: string | null; // ISO timestamp when the provider exposes one
}

export type BoardFetchResult =
  | { ok: true; jobs: FetchedJob[] }
  | { ok: false; reason: string };

/** A verified employer job board (see lib/hiring/boards.ts). */
export interface HiringBoard {
  name: string;
  slug: string;
  provider: HiringProvider;
  boardToken: string;
  website: string | null;
}
