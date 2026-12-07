import type { Metadata } from 'next';
import { Suspense } from 'react';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { buildHiringPayload, type HiringJobRow, type HiringPayload } from '@/lib/hiring/aggregate';
import type { LocationBucket } from '@/lib/hiring/types';
import HiringNowClient, { HiringNowSkeleton } from '@/components/hiring/HiringNowClient';

/**
 * Public, free, signed-out page: companies actively hiring in India right
 * now, from real job data synced off employers' own public ATS feeds (see
 * app/api/hiring/sync/route.ts). Zero AI calls, zero credits, no login.
 *
 * Statically cached with periodic revalidation. This page deliberately does
 * NOT use lib/supabase/server.ts's clients: createClient() reads cookies
 * (forces dynamic rendering) and createServiceClient() pins fetch to
 * no-store (also forces dynamic). Instead it reads with a plain anon-key
 * client whose fetches inherit this segment's `revalidate`, so the page is
 * ISR-cached and refreshed every 30 minutes. RLS still applies: the anon
 * role can only SELECT companies and ACTIVE job_openings (see
 * supabase/2026-08-18-hiring-now.sql).
 *
 * Filters live client-side over the aggregated payload (query params only,
 * never a server read), which keeps the page static and leaves room for
 * /hiring-now/[role]/[city] static pages later without changing the data
 * shape. Counts are computed from real rows — never estimated. If the read
 * fails (or the tables don't exist yet), the page renders an honest empty
 * state instead of failing the build or inventing numbers.
 */
export const revalidate = 1800;

export const metadata: Metadata = {
  title: 'Companies Hiring in India Right Now | Careermaxxing',
  description:
    'Live list of companies actively hiring in India. Real openings from official career boards, grouped by company, filterable by role and city. Updated daily, free, no signup.',
  alternates: { canonical: '/hiring-now' },
};

const PAGE_SIZE = 1000;
const MAX_ROWS = 20_000;

async function loadPayload(): Promise<HiringPayload | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const supabase = createSupabaseClient(url, anonKey, { auth: { persistSession: false } });

  try {
    const rows: HiringJobRow[] = [];
    for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from('job_openings')
        .select('title, role_family, location_bucket, apply_url, posted_at, first_seen_at, companies(name, slug)')
        .eq('active', true)
        .neq('location_bucket', 'non_india')
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      for (const r of data ?? []) {
        const company = Array.isArray(r.companies) ? r.companies[0] : r.companies;
        if (!company) continue;
        rows.push({
          title: r.title,
          roleFamily: r.role_family,
          locationBucket: r.location_bucket as LocationBucket,
          applyUrl: r.apply_url,
          postedAt: r.posted_at,
          firstSeenAt: r.first_seen_at,
          companySlug: company.slug,
          companyName: company.name,
        });
      }
      if (!data || data.length < PAGE_SIZE) break;
    }
    return buildHiringPayload(rows, new Date());
  } catch (err) {
    // Expected before the migration + first sync have run; also covers a
    // transient DB failure at revalidation time. Render the empty state —
    // never a fabricated count, never a build failure.
    console.error('hiring-now load failed:', err);
    return null;
  }
}

export default async function HiringNowPage() {
  const payload = await loadPayload();

  return (
    <Suspense fallback={<HiringNowSkeleton />}>
      <HiringNowClient payload={payload} />
    </Suspense>
  );
}
