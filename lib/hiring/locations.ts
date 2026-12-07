import type { LocationBucket, RemoteType } from '@/lib/hiring/types';

/**
 * Deterministic location normalization for /hiring-now. Pure string rules —
 * no AI, no network. A job whose location can't be placed in India (and
 * isn't globally remote) is bucketed `non_india` and excluded from the
 * public page, so the headline counts stay honest rather than inflated by
 * an employer's US/SEA openings.
 */

interface CityRule {
  bucket: LocationBucket;
  keywords: string[];
}

/** Metro buckets, matched earliest-occurrence-first in the location string. */
const CITY_RULES: CityRule[] = [
  { bucket: 'bangalore', keywords: ['bangalore', 'bengaluru'] },
  { bucket: 'hyderabad', keywords: ['hyderabad'] },
  { bucket: 'chennai', keywords: ['chennai'] },
  { bucket: 'pune', keywords: ['pune'] },
  {
    bucket: 'gurgaon_noida',
    keywords: ['gurgaon', 'gurugram', 'noida', 'new delhi', 'delhi', 'ncr', 'ghaziabad', 'faridabad'],
  },
  { bucket: 'mumbai', keywords: ['mumbai', 'thane'] },
];

/** Signals that a location is in India but not one of the metro buckets. */
const OTHER_INDIA_KEYWORDS = [
  'india',
  'ahmedabad',
  'kolkata',
  'jaipur',
  'indore',
  'kochi',
  'cochin',
  'coimbatore',
  'thiruvananthapuram',
  'trivandrum',
  'chandigarh',
  'mohali',
  'lucknow',
  'bhubaneswar',
  'nagpur',
  'surat',
  'vadodara',
  'visakhapatnam',
  'vizag',
  'mysore',
  'mysuru',
  'goa',
];

const REMOTE_KEYWORDS = ['remote', 'work from home', 'wfh', 'anywhere', 'distributed'];
const GLOBAL_REMOTE_KEYWORDS = ['anywhere', 'worldwide', 'global'];

function findEarliest(haystack: string, keywords: string[]): number {
  let earliest = -1;
  for (const kw of keywords) {
    const idx = haystack.indexOf(kw);
    if (idx !== -1 && (earliest === -1 || idx < earliest)) earliest = idx;
  }
  return earliest;
}

function matchCityBucket(normalized: string): LocationBucket | null {
  let best: { bucket: LocationBucket; idx: number } | null = null;
  for (const rule of CITY_RULES) {
    const idx = findEarliest(normalized, rule.keywords);
    if (idx !== -1 && (best === null || idx < best.idx)) best = { bucket: rule.bucket, idx };
  }
  return best?.bucket ?? null;
}

export interface NormalizedLocation {
  bucket: LocationBucket;
  remoteType: RemoteType;
}

export function normalizeLocation(
  locationRaw: string,
  remoteHint: RemoteType | null
): NormalizedLocation {
  const normalized = locationRaw.toLowerCase();

  const mentionsRemote = REMOTE_KEYWORDS.some((kw) => normalized.includes(kw));
  const mentionsHybrid = normalized.includes('hybrid');
  const isRemote = remoteHint === 'remote' || (remoteHint === null && mentionsRemote && !mentionsHybrid);
  const isHybrid = remoteHint === 'hybrid' || (remoteHint !== 'remote' && mentionsHybrid);

  const cityBucket = matchCityBucket(normalized);
  const mentionsIndia = cityBucket !== null || OTHER_INDIA_KEYWORDS.some((kw) => normalized.includes(kw));

  const remoteType: RemoteType = isRemote ? 'remote' : isHybrid ? 'hybrid' : remoteHint ?? (locationRaw.trim() ? 'onsite' : 'unknown');

  if (isRemote) {
    if (mentionsIndia) return { bucket: 'remote_india', remoteType };
    // "Remote" with any other geography named (Remote - US, Remote EMEA…) is
    // geo-restricted elsewhere; only an unqualified/global remote counts.
    const stripped = normalized
      .replace(/remote|work from home|wfh|distributed/g, ' ')
      .replace(/[^a-z]/g, ' ')
      .trim();
    const isGlobal = stripped === '' || GLOBAL_REMOTE_KEYWORDS.some((kw) => normalized.includes(kw));
    return { bucket: isGlobal ? 'global_remote' : 'non_india', remoteType };
  }

  if (cityBucket) return { bucket: cityBucket, remoteType };
  if (mentionsIndia) return { bucket: 'other_india', remoteType };
  return { bucket: 'non_india', remoteType };
}
