import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { VERIFIED_BOARDS } from '@/lib/hiring/boards';
import { fetchBoardJobs } from '@/lib/hiring/providers';
import { classifyTitle } from '@/lib/hiring/taxonomy';
import { normalizeLocation } from '@/lib/hiring/locations';
import type { FetchedJob, HiringBoard } from '@/lib/hiring/types';

export const runtime = 'nodejs';
export const maxDuration = 120;

/**
 * Protected sync for /hiring-now job data. Pulls every verified board's
 * public feed (lib/hiring/boards.ts), classifies deterministically (no AI,
 * no credits), and upserts into job_openings on (source_id, external_id) —
 * fully idempotent, safe to re-run.
 *
 * Lifecycle rules:
 *  - a job present in a successful fetch is upserted with last_seen_at=now
 *    and active=true (reactivating it if it had gone inactive);
 *  - after a SUCCESSFUL fetch, jobs of that source whose last_seen_at
 *    predates this sync pass are marked inactive (they left the feed);
 *  - a FAILED fetch records the failure on company_job_sources and touches
 *    nothing else — a provider outage can never mass-close jobs.
 *
 * Auth: `Authorization: Bearer ${CRON_SECRET}` — exactly the header Vercel
 * Cron sends automatically when the CRON_SECRET env var is set (see
 * vercel.json's crons entry). GET is what cron issues; POST is for manual
 * runs with the same header. Uses the service-role client because the
 * hiring tables deliberately have no write policies (public read-only data,
 * written only here).
 */

interface SourceStats {
  slug: string;
  provider: string;
  status: 'ok' | string;
  fetched: number;
  upserted: number;
  deactivated: number;
}

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get('authorization') === `Bearer ${secret}`;
}

async function syncBoard(
  supabase: ReturnType<typeof createServiceClient>,
  board: HiringBoard,
  syncStartedAt: string
): Promise<SourceStats> {
  const stats: SourceStats = {
    slug: board.slug,
    provider: board.provider,
    status: 'ok',
    fetched: 0,
    upserted: 0,
    deactivated: 0,
  };

  const { data: company, error: companyErr } = await supabase
    .from('companies')
    .upsert({ slug: board.slug, name: board.name, website: board.website }, { onConflict: 'slug' })
    .select('id')
    .single();
  if (companyErr || !company) {
    stats.status = 'company_upsert_failed';
    return stats;
  }

  const { data: source, error: sourceErr } = await supabase
    .from('company_job_sources')
    .upsert(
      { company_id: company.id, provider: board.provider, board_token: board.boardToken },
      { onConflict: 'provider,board_token' }
    )
    .select('id')
    .single();
  if (sourceErr || !source) {
    stats.status = 'source_upsert_failed';
    return stats;
  }

  const result = await fetchBoardJobs(board);
  if (!result.ok) {
    stats.status = `fetch_failed:${result.reason}`;
    await supabase
      .from('company_job_sources')
      .update({ last_synced_at: syncStartedAt, last_sync_status: stats.status })
      .eq('id', source.id);
    return stats;
  }
  stats.fetched = result.jobs.length;

  // Providers occasionally list the same posting twice (multi-location
  // duplicates) — keep the first occurrence so the upsert batch never
  // contains two rows with the same conflict key.
  const seen = new Set<string>();
  const rows = result.jobs
    .filter((job: FetchedJob) => {
      if (seen.has(job.externalId)) return false;
      seen.add(job.externalId);
      return true;
    })
    .map((job: FetchedJob) => {
      const { bucket, remoteType } = normalizeLocation(job.locationRaw, job.remoteHint);
      return {
        source_id: source.id,
        company_id: company.id,
        external_id: job.externalId,
        title: job.title.slice(0, 300),
        role_family: classifyTitle(job.title),
        location_raw: job.locationRaw.slice(0, 500),
        location_bucket: bucket,
        remote_type: remoteType,
        apply_url: job.applyUrl,
        source_url: job.sourceUrl,
        posted_at: job.postedAt,
        last_seen_at: new Date().toISOString(),
        active: true,
      };
    });

  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error: upsertErr } = await supabase
      .from('job_openings')
      .upsert(rows.slice(i, i + CHUNK), { onConflict: 'source_id,external_id' });
    if (upsertErr) {
      console.error(`hiring sync upsert failed (${board.slug}):`, upsertErr);
      stats.status = 'upsert_failed';
      return stats; // partial upsert is fine (idempotent); skip deactivation to stay safe
    }
    stats.upserted += Math.min(CHUNK, rows.length - i);
  }

  // Only reached on a fully successful fetch+upsert: anything this source
  // owns that this pass didn't touch has left the employer's feed.
  const { data: deactivated, error: deactErr } = await supabase
    .from('job_openings')
    .update({ active: false })
    .eq('source_id', source.id)
    .eq('active', true)
    .lt('last_seen_at', syncStartedAt)
    .select('id');
  if (deactErr) {
    console.error(`hiring sync deactivation failed (${board.slug}):`, deactErr);
    stats.status = 'deactivate_failed';
  } else {
    stats.deactivated = deactivated?.length ?? 0;
  }

  await supabase
    .from('company_job_sources')
    .update({ last_synced_at: syncStartedAt, last_sync_status: stats.status })
    .eq('id', source.id);

  return stats;
}

async function runSync(req: NextRequest): Promise<NextResponse> {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const syncStartedAt = new Date().toISOString();
  const supabase = createServiceClient();
  const results: SourceStats[] = [];

  // Small fetch concurrency: fast enough for ~40 boards well inside
  // maxDuration, gentle on the provider APIs.
  const CONCURRENCY = 4;
  let next = 0;
  async function worker() {
    while (next < VERIFIED_BOARDS.length) {
      const board = VERIFIED_BOARDS[next++];
      try {
        results.push(await syncBoard(supabase, board, syncStartedAt));
      } catch (err) {
        console.error(`hiring sync failed (${board.slug}):`, err);
        results.push({
          slug: board.slug,
          provider: board.provider,
          status: 'unexpected_error',
          fetched: 0,
          upserted: 0,
          deactivated: 0,
        });
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  results.sort((a, b) => a.slug.localeCompare(b.slug));
  const ok = results.filter((r) => r.status === 'ok');
  return NextResponse.json({
    startedAt: syncStartedAt,
    sources: results.length,
    succeeded: ok.length,
    failed: results.length - ok.length,
    jobsUpserted: results.reduce((s, r) => s + r.upserted, 0),
    jobsDeactivated: results.reduce((s, r) => s + r.deactivated, 0),
    results,
  });
}

export async function GET(req: NextRequest) {
  return runSync(req);
}

export async function POST(req: NextRequest) {
  return runSync(req);
}
