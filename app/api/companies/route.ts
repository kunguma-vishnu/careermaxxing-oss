import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isEntitled } from '@/lib/entitlement';
import type { AuditResult } from '@/lib/ai';
import type { LocationBucket, RemoteType } from '@/lib/hiring/types';
import type { CompanyJobRow } from '@/lib/companies/aggregate';
import { deriveCandidateProfile } from '@/lib/companies/candidate';

export const runtime = 'nodejs';

/**
 * GET /api/companies — data for the /profile "Apply Now" tab. Fetched
 * LAZILY by components/companies/ApplyNowTab.tsx only when that tab is
 * selected, so opening /profile on Overview never runs this query.
 *
 * Read-only, zero credits, zero AI calls: the hiring-now dataset (public
 * RLS SELECT on companies + active job_openings) plus the candidate
 * signals derived from the caller's own latest audit. Paid access is
 * re-checked server-side here — the client's `paid` prop is only a
 * render hint, never the authorization boundary.
 */

const PAGE_SIZE = 1000;
const MAX_ROWS = 20_000;

interface LoadedJobs {
  rows: CompanyJobRow[];
  /** Newest last_seen_at across rows — when the sync last confirmed data. */
  dataFreshAt: string | null;
}

async function loadJobRows(supabase: ReturnType<typeof createClient>): Promise<LoadedJobs> {
  const rows: CompanyJobRow[] = [];
  let dataFreshAt: string | null = null;
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('job_openings')
      .select(
        'id, title, role_family, location_bucket, remote_type, apply_url, source_url, posted_at, first_seen_at, last_seen_at, companies(name, slug, website)'
      )
      .eq('active', true)
      .neq('location_bucket', 'non_india')
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    for (const r of data ?? []) {
      const company = Array.isArray(r.companies) ? r.companies[0] : r.companies;
      if (!company) continue;
      if (r.last_seen_at && (!dataFreshAt || r.last_seen_at > dataFreshAt)) dataFreshAt = r.last_seen_at;
      rows.push({
        id: r.id,
        title: r.title,
        roleFamily: r.role_family,
        locationBucket: r.location_bucket as LocationBucket,
        remoteType: r.remote_type as RemoteType,
        applyUrl: r.apply_url,
        sourceUrl: r.source_url,
        postedAt: r.posted_at,
        firstSeenAt: r.first_seen_at,
        companySlug: company.slug,
        companyName: company.name,
        companyWebsite: company.website,
      });
    }
    if (!data || data.length < PAGE_SIZE) break;
  }
  return { rows, dataFreshAt };
}

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('tier, plan_kind, tier_renews_at')
      .eq('id', user.id)
      .single();

    if (!isEntitled(profile)) {
      // Server-authoritative gate: the tab renders its teaser without ever
      // receiving job data. No rows are loaded for this branch.
      return NextResponse.json({ state: { kind: 'locked' } });
    }

    const [{ data: lastAudit }, { data: roadmap }, jobs] = await Promise.all([
      supabase
        .from('audit_runs')
        .select('content')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      // Target role precedence: a generated roadmap's target role/level wins
      // over the audit-derived current role — see deriveCandidateProfile.
      supabase.from('roadmaps').select('content').eq('user_id', user.id).maybeSingle(),
      loadJobRows(supabase),
    ]);

    const candidate = deriveCandidateProfile((lastAudit?.content as AuditResult | null) ?? null, roadmap?.content ?? null);
    if (!candidate) {
      const companySlugs = new Set(jobs.rows.map((r) => r.companySlug));
      return NextResponse.json({
        state: {
          kind: 'no_profile',
          counts: { companies: companySlugs.size, openings: jobs.rows.length },
        },
      });
    }

    return NextResponse.json({
      state: {
        kind: 'ready',
        rows: jobs.rows,
        dataFreshAt: jobs.dataFreshAt,
        candidate,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    // Expected before the hiring-now migration/first sync; also covers a
    // transient DB failure. The tab renders an honest retry state — never
    // fabricated rows or counts.
    console.error('companies tab load failed:', err);
    return NextResponse.json({ error: 'Could not load company matches.' }, { status: 503 });
  }
}
