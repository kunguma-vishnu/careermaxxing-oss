import type { BoardFetchResult, FetchedJob, HiringBoard, RemoteType } from '@/lib/hiring/types';

/**
 * Fetchers for the three supported public ATS job-board APIs. These are the
 * employers' own published feeds (the same JSON their careers pages render
 * from) — no scraping, no auth, no HTML parsing. A fetch failure is an
 * expected outcome ({ ok: false, reason }) that the sync records and moves
 * past; it must never throw and never cause previously-seen jobs to be
 * closed (only a SUCCESSFUL fetch is allowed to mark missing jobs inactive
 * — see lib/hiring/sync in app/api/hiring/sync/route.ts).
 */

const FETCH_TIMEOUT_MS = 20_000;
const HEADERS = { 'User-Agent': 'careermaxxing-hiring-sync/1.0 (+https://careermaxxing.kungumavishnu.com)' };

async function fetchJson(url: string): Promise<{ ok: true; data: unknown } | { ok: false; reason: string }> {
  try {
    const res = await fetch(url, {
      headers: HEADERS,
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    return { ok: true, data: await res.json() };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.name : 'fetch_failed' };
  }
}

function asString(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function asIso(v: unknown): string | null {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const s = asString(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

async function fetchGreenhouse(token: string): Promise<BoardFetchResult> {
  const res = await fetchJson(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=false`
  );
  if (!res.ok) return res;
  const jobs = (res.data as { jobs?: unknown[] })?.jobs;
  if (!Array.isArray(jobs)) return { ok: false, reason: 'unexpected_shape' };

  const out: FetchedJob[] = [];
  for (const raw of jobs) {
    const j = raw as Record<string, unknown>;
    const id = j.id != null ? String(j.id) : null;
    const title = asString(j.title);
    const url = asString(j.absolute_url);
    if (!id || !title || !url) continue;
    const location = asString((j.location as Record<string, unknown> | undefined)?.name) ?? '';
    out.push({
      externalId: id,
      title,
      locationRaw: location,
      remoteHint: null, // Greenhouse encodes remote in the location name only
      applyUrl: url,
      sourceUrl: url,
      postedAt: asIso(j.first_published) ?? asIso(j.updated_at),
    });
  }
  return { ok: true, jobs: out };
}

async function fetchLever(token: string): Promise<BoardFetchResult> {
  const res = await fetchJson(`https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`);
  if (!res.ok) return res;
  if (!Array.isArray(res.data)) return { ok: false, reason: 'unexpected_shape' };

  const out: FetchedJob[] = [];
  for (const raw of res.data) {
    const j = raw as Record<string, unknown>;
    const id = asString(j.id);
    const title = asString(j.text);
    const url = asString(j.hostedUrl);
    if (!id || !title || !url) continue;
    const categories = (j.categories as Record<string, unknown> | undefined) ?? {};
    const workplaceType = asString(j.workplaceType);
    const remoteHint: RemoteType | null =
      workplaceType === 'remote' ? 'remote' : workplaceType === 'hybrid' ? 'hybrid' : workplaceType === 'on-site' || workplaceType === 'onsite' ? 'onsite' : null;
    out.push({
      externalId: id,
      title,
      locationRaw: [asString(categories.location), asString(j.country)].filter(Boolean).join(', '),
      remoteHint,
      applyUrl: asString(j.applyUrl) ?? url,
      sourceUrl: url,
      postedAt: asIso(j.createdAt),
    });
  }
  return { ok: true, jobs: out };
}

async function fetchAshby(token: string): Promise<BoardFetchResult> {
  const res = await fetchJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}?includeCompensation=false`
  );
  if (!res.ok) return res;
  const jobs = (res.data as { jobs?: unknown[] })?.jobs;
  if (!Array.isArray(jobs)) return { ok: false, reason: 'unexpected_shape' };

  const out: FetchedJob[] = [];
  for (const raw of jobs) {
    const j = raw as Record<string, unknown>;
    const id = asString(j.id);
    const title = asString(j.title);
    const url = asString(j.jobUrl) ?? asString(j.applyUrl);
    if (!id || !title || !url) continue;
    const secondary = Array.isArray(j.secondaryLocations)
      ? (j.secondaryLocations as Record<string, unknown>[]).map((l) => asString(l.location)).filter(Boolean)
      : [];
    out.push({
      externalId: id,
      title,
      locationRaw: [asString(j.location), ...secondary].filter(Boolean).join('; '),
      remoteHint: j.isRemote === true ? 'remote' : null,
      applyUrl: asString(j.applyUrl) ?? url,
      sourceUrl: asString(j.jobUrl),
      postedAt: asIso(j.publishedAt),
    });
  }
  return { ok: true, jobs: out };
}

/** Fetch one board's live openings via its provider's public API. */
export async function fetchBoardJobs(board: HiringBoard): Promise<BoardFetchResult> {
  switch (board.provider) {
    case 'greenhouse':
      return fetchGreenhouse(board.boardToken);
    case 'lever':
      return fetchLever(board.boardToken);
    case 'ashby':
      return fetchAshby(board.boardToken);
  }
}
