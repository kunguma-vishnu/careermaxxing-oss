'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  countCompanyJobs,
  filterTopJobs,
  type FreshnessFilter,
  type HiringCompanyCard,
  type HiringFilters,
  type HiringPayload,
  type RemoteFilter,
} from '@/lib/hiring/aggregate';
import { roleFamilyLabel } from '@/lib/hiring/taxonomy';
import { CITY_BUCKETS, type CityBucket, type LocationBucket } from '@/lib/hiring/types';
import { trackEvent } from '@/lib/analytics/client';
import { ArrowRightIcon, BriefcaseIcon, MapPinIcon, UploadIcon } from '@/components/icons';

/**
 * Client half of /hiring-now. Receives the full aggregated payload from the
 * ISR-cached server page and does ALL filtering locally — changing a filter
 * updates query params (?role=&city=&remote=&fresh=) without any server
 * round-trip, so the page stays static and the URLs stay shareable (and
 * ready to become /hiring-now/[role]/[city] static routes later). Every
 * count shown is summed from the payload's real per-cell counts.
 */

const BUCKET_LABELS: Record<LocationBucket, string> = {
  bangalore: 'Bangalore',
  hyderabad: 'Hyderabad',
  chennai: 'Chennai',
  pune: 'Pune',
  gurgaon_noida: 'Gurgaon/Noida',
  mumbai: 'Mumbai',
  other_india: 'Other India',
  remote_india: 'Remote (India)',
  global_remote: 'Global Remote',
  non_india: 'Outside India',
};

const REMOTE_OPTIONS: { value: RemoteFilter; label: string }[] = [
  { value: 'all', label: 'On-site + remote' },
  { value: 'remote_india', label: 'Remote (India)' },
  { value: 'global_remote', label: 'Global remote' },
  { value: 'onsite', label: 'On-site / hybrid only' },
];

const FRESHNESS_OPTIONS: { value: FreshnessFilter; label: string }[] = [
  { value: 'all', label: 'Any age' },
  { value: '30d', label: 'Last 30 days' },
  { value: '7d', label: 'Last 7 days' },
];

const TOP_JOBS_SHOWN = 5;

const selectCls =
  'w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-sm text-slate outline-none focus:border-primary';

function parseFilters(params: URLSearchParams, validRoles: Set<string>): HiringFilters {
  const role = params.get('role') ?? 'all';
  const city = params.get('city') ?? 'all';
  const remote = params.get('remote') ?? 'all';
  const fresh = params.get('fresh') ?? 'all';
  return {
    role: validRoles.has(role) ? role : 'all',
    city: (CITY_BUCKETS as readonly string[]).includes(city) ? (city as CityBucket) : 'all',
    remote: REMOTE_OPTIONS.some((o) => o.value === remote) ? (remote as RemoteFilter) : 'all',
    freshness: FRESHNESS_OPTIONS.some((o) => o.value === fresh) ? (fresh as FreshnessFilter) : 'all',
  };
}

function formatAge(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}

function formatUpdated(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function SignupCta() {
  return (
    <div className="panel flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
      <span className="grid h-11 w-11 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
        <UploadIcon className="h-5 w-5" />
      </span>
      <div className="flex-1">
        <p className="text-base font-semibold text-navy">Want to know which of these fit YOUR profile?</p>
        <p className="mt-0.5 text-sm text-slate">
          Upload your resume for a free analysis, then match it against any of these openings.
        </p>
      </div>
      <Link
        href="/signup"
        onClick={() => trackEvent('hiring_signup_cta_clicked')}
        className="focus-ring inline-flex flex-none items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary"
      >
        Upload your resume
        <ArrowRightIcon className="h-4 w-4" />
      </Link>
    </div>
  );
}

function CompanyCard({ card, filters }: { card: HiringCompanyCard; filters: HiringFilters }) {
  const count = countCompanyJobs(card, filters);
  const jobs = filterTopJobs(card, filters).slice(0, TOP_JOBS_SHOWN);
  const buckets = Array.from(new Set(card.cells.filter((c) => c.total > 0).map((c) => c.bucket)));

  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold text-navy">{card.name}</h3>
        <span className="text-sm text-slate">
          {count} open {count === 1 ? 'role' : 'roles'}
          {filters.role === 'all' && filters.city === 'all' && filters.remote === 'all' && filters.freshness === 'all'
            ? ''
            : ' matching'}
        </span>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-mist">
        <MapPinIcon className="h-3.5 w-3.5 flex-none" />
        {buckets.map((b) => BUCKET_LABELS[b]).join(' · ')}
        <span aria-hidden>·</span>
        Newest posting {formatAge(card.freshestAgeDays)}
      </p>

      {jobs.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5">
          {jobs.map((job) => (
            <li key={job.url + job.title}>
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent('hiring_job_opened', {
                    company: card.slug,
                    role: job.role ?? 'uncategorized',
                    bucket: job.bucket,
                  })
                }
                className="focus-ring group flex items-baseline justify-between gap-3 rounded-md px-2 py-1.5 -mx-2 hover:bg-primary/5"
              >
                <span className="min-w-0 flex-1 truncate text-sm text-slate group-hover:text-navy">{job.title}</span>
                <span className="flex-none text-xs text-mist">
                  {BUCKET_LABELS[job.bucket]} · {formatAge(job.ageDays)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {count > jobs.length && (
        <p className="mt-2 text-xs text-mist">
          + {count - jobs.length} more on {card.name}&rsquo;s careers board
        </p>
      )}
    </div>
  );
}

export function HiringNowSkeleton() {
  return (
    <main className="mx-auto max-w-3xl px-6 pb-16 pt-8" aria-busy="true" aria-label="Loading companies hiring now">
      <div className="mt-6 h-8 w-3/4 animate-pulse rounded-md bg-surface-2" />
      <div className="mt-3 h-4 w-1/2 animate-pulse rounded-md bg-surface-2" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded-lg bg-surface-2" />
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="panel p-5">
            <div className="h-5 w-1/3 animate-pulse rounded-md bg-surface-2" />
            <div className="mt-2 h-3.5 w-2/3 animate-pulse rounded-md bg-surface-2" />
            <div className="mt-4 h-3.5 w-full animate-pulse rounded-md bg-surface-2" />
            <div className="mt-2 h-3.5 w-5/6 animate-pulse rounded-md bg-surface-2" />
          </div>
        ))}
      </div>
    </main>
  );
}

export default function HiringNowClient({ payload }: { payload: HiringPayload | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const availableRoles = useMemo(() => {
    const roles = new Set<string>();
    for (const card of payload?.companies ?? []) {
      for (const cell of card.cells) if (cell.role) roles.add(cell.role);
    }
    return Array.from(roles).sort((a, b) => roleFamilyLabel(a).localeCompare(roleFamilyLabel(b)));
  }, [payload]);

  const validRoles = useMemo(() => new Set(availableRoles), [availableRoles]);
  const [filters, setFilters] = useState<HiringFilters>(() => parseFilters(new URLSearchParams(searchParams), validRoles));

  const viewTracked = useRef(false);
  useEffect(() => {
    if (viewTracked.current) return;
    viewTracked.current = true;
    trackEvent('hiring_public_page_viewed', {
      companies: payload?.totals.companies ?? 0,
      jobs: payload?.totals.jobs ?? 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateFilter<K extends keyof HiringFilters>(key: K, value: HiringFilters[K]) {
    const next = { ...filters, [key]: value };
    // City and the two remote-only options are mutually exclusive views of
    // the same location bucket; clear the other side so filters never
    // silently zero everything out.
    if (key === 'city' && value !== 'all' && (next.remote === 'remote_india' || next.remote === 'global_remote')) {
      next.remote = 'all';
    }
    if (key === 'remote' && (value === 'remote_india' || value === 'global_remote')) {
      next.city = 'all';
    }
    setFilters(next);
    trackEvent('hiring_filter_changed', { filter: key, value: String(value) });

    const params = new URLSearchParams();
    if (next.role !== 'all') params.set('role', next.role);
    if (next.city !== 'all') params.set('city', next.city);
    if (next.remote !== 'all') params.set('remote', next.remote);
    if (next.freshness !== 'all') params.set('fresh', next.freshness);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const visible = useMemo(() => {
    if (!payload) return [];
    return payload.companies
      .map((card) => ({ card, count: countCompanyJobs(card, filters) }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count || a.card.name.localeCompare(b.card.name));
  }, [payload, filters]);

  const totalJobs = visible.reduce((sum, c) => sum + c.count, 0);
  const roleLabel = filters.role === 'all' ? null : roleFamilyLabel(filters.role);
  const placeLabel =
    filters.city !== 'all'
      ? BUCKET_LABELS[filters.city]
      : filters.remote === 'remote_india'
        ? 'Remote (India)'
        : filters.remote === 'global_remote'
          ? 'Global Remote'
          : 'India';

  return (
    <main className="mx-auto max-w-3xl px-6 pb-16 pt-8">
      <h1 className="mt-6 text-3xl font-semibold text-navy">
        Companies hiring{roleLabel ? ` ${roleLabel}s` : ''} in {placeLabel} right now
      </h1>
      <p className="mt-2 text-sm text-slate">
        {payload ? (
          <>
            {visible.length} {visible.length === 1 ? 'company' : 'companies'} · {totalJobs} active{' '}
            {totalJobs === 1 ? 'job' : 'jobs'} · updated {formatUpdated(payload.generatedAt)}.
          </>
        ) : (
          'Live data is being refreshed. Check back shortly.'
        )}{' '}
        Real openings from official career boards. Free, no signup needed.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-mist">Role</span>
          <select className={selectCls} value={filters.role} onChange={(e) => updateFilter('role', e.target.value)}>
            <option value="all">All roles</option>
            {availableRoles.map((role) => (
              <option key={role} value={role}>
                {roleFamilyLabel(role)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-mist">City</span>
          <select
            className={selectCls}
            value={filters.city}
            onChange={(e) => updateFilter('city', e.target.value as HiringFilters['city'])}
          >
            <option value="all">All cities</option>
            {CITY_BUCKETS.map((city) => (
              <option key={city} value={city}>
                {BUCKET_LABELS[city]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-mist">Remote</span>
          <select
            className={selectCls}
            value={filters.remote}
            onChange={(e) => updateFilter('remote', e.target.value as RemoteFilter)}
          >
            {REMOTE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-mist">Freshness</span>
          <select
            className={selectCls}
            value={filters.freshness}
            onChange={(e) => updateFilter('freshness', e.target.value as FreshnessFilter)}
          >
            {FRESHNESS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-6">
        <SignupCta />
      </div>

      {visible.length === 0 ? (
        <div className="panel mt-6 flex flex-col items-center gap-2 p-10 text-center">
          <BriefcaseIcon className="h-6 w-6 text-mist" />
          <p className="text-sm font-medium text-navy">
            {payload ? 'No openings match these filters.' : 'Job data is being refreshed.'}
          </p>
          <p className="text-sm text-slate">
            {payload
              ? 'Try a different role or city, or widen the freshness window.'
              : 'The live list of companies hiring in India will appear here shortly.'}
          </p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {visible.map(({ card }) => (
            <CompanyCard key={card.slug} card={card} filters={filters} />
          ))}
        </div>
      )}

      {visible.length > 3 && (
        <div className="mt-8">
          <SignupCta />
        </div>
      )}
    </main>
  );
}
