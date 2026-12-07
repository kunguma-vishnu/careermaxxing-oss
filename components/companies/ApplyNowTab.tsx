'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '@/components/Modal';
import { PaidTeaser } from '@/components/ProfileExtras';
import { trackEvent } from '@/lib/analytics/client';
import {
  rankTopRoles,
  RELEVANT_JOB_SCORE,
  STRONG_COMPANY_SCORE,
  TOP_ROLES_LIMIT,
  type CompanyJobRow,
  type ScoredJob,
  type TopRole,
} from '@/lib/companies/aggregate';
import { toCandidateSignals, type CandidateProfileView } from '@/lib/companies/candidate';
import { EXPERIENCE_BAND_LABELS } from '@/lib/companies/score';
import { skillLabel } from '@/lib/companies/skills';
import type { LocationBucket } from '@/lib/hiring/types';
import { ArrowRightIcon, BriefcaseIcon, MapPinIcon, SparkIcon, TargetIcon, UploadIcon } from '@/components/icons';

/**
 * "Apply Now" tab on /profile — the personalized job-discovery experience.
 * Receives NOTHING at mount time except `paid`: the companies data is
 * fetched lazily from GET /api/companies only when this tab is actually
 * selected (this component only mounts then — same lazy pattern as
 * PortfolioTab's /api/portfolio fetch), so the Overview tab never runs the
 * companies query.
 *
 * The list unit is the individual ROLE: top 10 role cards, one best-matching
 * opening per company, ranked across companies by match score. Every action
 * (Apply / Run Job Match / Source) sits inline on the card; a company's
 * other matched openings open in the "Similar roles" modal.
 *
 * All ranking runs locally with the deterministic matcher (lib/companies/*),
 * zero AI calls, zero credits.
 *
 * The view is FULLY profile-driven — there are deliberately no user-facing
 * controls. The target role and experience band come from the roadmap's
 * target role when one exists, else from the latest resume analysis
 * (candidate.basis, resolved server-side in lib/companies/candidate.ts);
 * the "Matched on" line tells the user which source and how to change it.
 * Location and remote are ranking signals only, so every India-relevant
 * opening stays visible for every user, with its location shown clearly
 * for an informed relocation choice.
 */

interface RealCounts {
  companies: number;
  openings: number;
}

export type CompaniesState =
  | { kind: 'locked' }
  | { kind: 'no_profile'; counts: RealCounts }
  | {
      kind: 'ready';
      rows: CompanyJobRow[];
      dataFreshAt: string | null;
      candidate: CandidateProfileView;
      generatedAt: string;
    };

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

function formatAge(days: number | null): string {
  if (days === null) return 'unknown age';
  if (days <= 0) return 'today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}

function formatDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatCount(n: number): string {
  return n.toLocaleString('en-IN');
}

function scoreTone(score: number): { bg: string; text: string } {
  if (score >= STRONG_COMPANY_SCORE) return { bg: 'bg-success-soft', text: 'text-success' };
  if (score >= RELEVANT_JOB_SCORE) return { bg: 'bg-warning-soft', text: 'text-warning' };
  return { bg: 'bg-surface-2', text: 'text-mist' };
}

function ScoreChip({ score }: { score: number }) {
  const tone = scoreTone(score);
  return (
    <span className={`flex-none rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${tone.bg} ${tone.text}`}>
      {score}
    </span>
  );
}

function hiringStatus(freshestAgeDays: number | null): string {
  if (freshestAgeDays === null) return 'Hiring';
  if (freshestAgeDays <= 7) return 'Actively hiring';
  if (freshestAgeDays <= 30) return 'Hiring this month';
  return 'Older postings';
}

/**
 * Honest first segment of the header summary: "top" only when the list is
 * actually a curated cut (10 shown, or more qualified than shown) — a short
 * list is reported as exactly what it is, never dressed up.
 */
function rolesLabel(shown: number, matchedCompanies: number): string {
  if (shown === 0) return 'No matches yet';
  if (matchedCompanies > shown || shown === TOP_ROLES_LIMIT) return `Your top ${shown} roles`;
  return shown === 1 ? 'Your 1 matched role' : `Your ${shown} matched roles`;
}

/**
 * /job-matching pre-fill: the smallest clean entry param the existing flow
 * accepts (see the ?jobUrl= branch in components/JobMatching.tsx). The
 * apply URL is a public ATS posting page, which /api/job can fetch.
 */
function jobMatchHref(job: ScoredJob): string {
  return `/job-matching?${new URLSearchParams({ jobUrl: job.row.applyUrl }).toString()}`;
}

export function ApplyNowSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading roles for you">
      <div className="h-6 w-1/3 animate-pulse rounded-md bg-surface-2" />
      <div className="mt-3 h-4 w-2/3 animate-pulse rounded-md bg-surface-2" />
      <div className="mt-6 flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="panel p-5">
            <div className="h-5 w-1/3 animate-pulse rounded-md bg-surface-2" />
            <div className="mt-2 h-3.5 w-2/3 animate-pulse rounded-md bg-surface-2" />
            <div className="mt-4 h-3.5 w-full animate-pulse rounded-md bg-surface-2" />
            <div className="mt-2 h-3.5 w-5/6 animate-pulse rounded-md bg-surface-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

function NoProfileState({ counts }: { counts: RealCounts }) {
  return (
    <div className="panel flex flex-col items-center gap-3 p-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-[10px] bg-primary/10 text-primary">
        <UploadIcon className="h-5 w-5" />
      </span>
      <p className="text-base font-semibold text-navy">Analyze your resume first</p>
      <p className="max-w-md text-sm text-slate">
        Your matches are computed from your latest profile analysis: target role, skills, experience and location.
        Run an analysis on the Overview tab and this tab fills in automatically.
        {counts.openings > 0 && (
          <> We&rsquo;re tracking {counts.openings} active India-relevant openings across {counts.companies} companies.</>
        )}
      </p>
    </div>
  );
}

/**
 * Inline action row shared by the top-10 role cards and the similar-roles
 * modal entries. `dedupeSource` (cards only) hides the Source link when the
 * provider gave the same URL for apply and source — Greenhouse always does,
 * and Lever does when the feed omits a separate applyUrl — so the card never
 * shows two links to one page; the modal keeps Source unconditionally.
 */
function JobActions({
  job,
  companySlug,
  dedupeSource = false,
  className = 'mt-3',
}: {
  job: ScoredJob;
  companySlug: string;
  dedupeSource?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const showSource = !!job.row.sourceUrl && (!dedupeSource || job.row.sourceUrl !== job.row.applyUrl);
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 ${className}`.trim()}>
      <a
        href={job.row.applyUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackEvent('job_opened_from_company', {
            company: companySlug,
            role: job.row.roleFamily ?? 'uncategorized',
            bucket: job.row.locationBucket,
          })
        }
        className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-primary-dark"
      >
        Apply
        <ArrowRightIcon className="h-3 w-3" />
      </a>
      <button
        onClick={() => {
          trackEvent('job_match_started_from_company', {
            company: companySlug,
            role: job.row.roleFamily ?? 'uncategorized',
          });
          router.push(jobMatchHref(job));
        }}
        className="focus-ring inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
      >
        <TargetIcon className="h-3.5 w-3.5" />
        Run Job Match
      </button>
      {showSource && job.row.sourceUrl && (
        <a
          href={job.row.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-mist hover:text-ink hover:underline"
        >
          Source
        </a>
      )}
    </div>
  );
}

function SkillChips({ matched, gaps }: { matched: string[]; gaps: string[] }) {
  if (matched.length === 0 && gaps.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {matched.map((s) => (
        <span key={s} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
          {skillLabel(s)}
        </span>
      ))}
      {gaps.map((s) => (
        <span key={s} className="rounded-full border border-hairline px-2 py-0.5 text-[11px] font-medium text-mist">
          Gap: {skillLabel(s)}
        </span>
      ))}
    </div>
  );
}

function RoleCard({ role, onOpenSimilar }: { role: TopRole; onOpenSimilar: (role: TopRole) => void }) {
  const { job, company, similarCount } = role;
  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <ScoreChip score={job.score.score} />
          <h3 className="min-w-0 truncate text-base font-semibold text-navy">{job.row.title}</h3>
        </div>
        <span className="text-xs text-mist">
          {job.row.postedAt ? `Posted ${formatDate(job.row.postedAt)}` : `Listed ${formatAge(job.score.ageDays)}`}
        </span>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-mist">
        <span className="font-medium text-slate">{company.name}</span>
        <span aria-hidden>·</span>
        <MapPinIcon className="h-3.5 w-3.5 flex-none" />
        {BUCKET_LABELS[job.row.locationBucket]}
        {job.row.remoteType !== 'unknown' && (
          <>
            <span aria-hidden>·</span>
            {job.row.remoteType}
          </>
        )}
      </p>

      <SkillChips matched={job.score.matchedSkills.slice(0, 5)} gaps={job.score.gapSkills.slice(0, 3)} />

      {/* One row: actions left, similar-roles right. ml-auto keeps the link
          right-aligned even when flex-wrap pushes it to its own line. */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <JobActions job={job} companySlug={company.slug} dedupeSource className="" />
        {similarCount > 0 && (
          <button
            onClick={() => onOpenSimilar(role)}
            className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-md text-right text-sm font-medium text-primary hover:underline"
          >
            Similar roles at {company.name} · {similarCount}
            <ArrowRightIcon className="h-3.5 w-3.5 flex-none" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The company modal, now reached only through a card's "Similar roles at X"
 * button: it lists the company's OTHER matched openings (the featured role
 * already has its own card), ranked best-first — never the company's full
 * unmatched board.
 */
function SimilarRolesModal({
  role,
  onClose,
}: {
  role: TopRole | null;
  onClose: () => void;
}) {
  const company = role?.company ?? null;
  const otherJobs = role ? role.company.jobs.filter((j) => j.row.id !== role.job.row.id) : [];
  return (
    <Modal
      open={role !== null}
      onClose={onClose}
      title={company?.name ?? ''}
      titleId="company-detail-title"
      size="lg"
    >
      {role && company && (
        <div>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-mist">
            <span>
              Company match score <span className="font-semibold text-ink">{company.score}</span>
            </span>
            <span aria-hidden>·</span>
            <span>{hiringStatus(company.freshestAgeDays)}</span>
            <span aria-hidden>·</span>
            <span>
              {otherJobs.length === 1
                ? '1 more role matched your profile'
                : `${otherJobs.length} more roles matched your profile`}
            </span>
            {company.website && (
              <>
                <span aria-hidden>·</span>
                <a
                  href={company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  Website
                </a>
              </>
            )}
          </p>

          <ul className="mt-4 flex flex-col gap-3">
            {otherJobs.map((job) => (
              <li key={job.row.id} className="rounded-xl border border-hairline p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{job.row.title}</p>
                    <p className="mt-0.5 text-xs text-mist">
                      {BUCKET_LABELS[job.row.locationBucket]}
                      {job.row.remoteType !== 'unknown' && ` · ${job.row.remoteType}`}
                      {' · '}
                      {job.row.postedAt
                        ? `posted ${formatDate(job.row.postedAt)}`
                        : `listed ${formatAge(job.score.ageDays)}`}
                    </p>
                  </div>
                  <ScoreChip score={job.score.score} />
                </div>
                <SkillChips matched={job.score.matchedSkills} gaps={job.score.gapSkills} />
                <JobActions job={job} companySlug={company.slug} />
              </li>
            ))}
          </ul>

          {company.boardUrl && company.totalOpeningCount > company.jobs.length && (
            <p className="mt-4 text-xs text-mist">
              {company.name} has {company.totalOpeningCount - company.jobs.length} more{' '}
              {company.totalOpeningCount - company.jobs.length === 1 ? 'opening' : 'openings'} that didn&rsquo;t match
              your profile.{' '}
              <a
                href={company.boardUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('company_board_opened', { company: company.slug })}
                className="font-medium text-primary hover:underline"
              >
                View all {company.totalOpeningCount} openings on their board
              </a>
              .
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

function ReadyState({
  rows,
  dataFreshAt,
  candidate,
  generatedAt,
}: {
  rows: CompanyJobRow[];
  dataFreshAt: string | null;
  candidate: CandidateProfileView;
  generatedAt: string;
}) {
  const [openRole, setOpenRole] = useState<TopRole | null>(null);

  const now = useMemo(() => new Date(generatedAt), [generatedAt]);

  const ranked = useMemo(() => rankTopRoles(rows, toCandidateSignals(candidate), now), [rows, candidate, now]);

  const viewTracked = useRef(false);
  useEffect(() => {
    if (viewTracked.current) return;
    viewTracked.current = true;
    trackEvent('companies_page_viewed', {
      companies: ranked.summary.companies,
      strong_matches: ranked.summary.strongMatches,
      relevant_openings: ranked.summary.relevantOpenings,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openSimilarRoles(role: TopRole) {
    setOpenRole(role);
    trackEvent('company_opened', { company: role.company.slug, score: role.company.score });
  }

  const { roles, summary } = ranked;
  const fromRoadmap = candidate.basis === 'roadmap_target';
  const matchedOn = [
    candidate.displayRole,
    candidate.experienceBand ? EXPERIENCE_BAND_LABELS[candidate.experienceBand] : null,
    candidate.cityBucket ? BUCKET_LABELS[candidate.cityBucket] : candidate.displayLocation,
  ]
    .filter(Boolean)
    .join(' · ');
  // How to steer these matches — names the actual source so the user knows
  // which lever moves the list.
  const changeHint = fromRoadmap
    ? 'To change it, regenerate your roadmap with a different target role.'
    : 'To change it, update your resume and run a fresh analysis, or generate a roadmap to set a target role.';

  return (
    <div>
      <h2 className="text-lg font-semibold text-ink">Apply Now</h2>
      <p className="mt-1 text-sm text-slate">
        {rolesLabel(roles.length, summary.matchedCompanies)} · {formatCount(summary.companies)}{' '}
        {summary.companies === 1 ? 'company' : 'companies'} scanned · {formatCount(summary.totalOpenings)}{' '}
        {summary.totalOpenings === 1 ? 'opening' : 'openings'} ranked
        {dataFreshAt && <> · refreshed {formatDate(dataFreshAt)}</>}
      </p>
      {matchedOn && (
        <p className="mt-1 flex items-start gap-1.5 text-xs text-mist">
          <SparkIcon className="mt-0.5 h-3.5 w-3.5 flex-none" />
          <span>
            {fromRoadmap ? 'Matched on your roadmap target role' : 'Matched on your current profile'}: {matchedOn}.{' '}
            {changeHint} Location only affects ranking. Every India-relevant opening is listed.
          </span>
        </p>
      )}

      {roles.length > 0 && summary.strongMatches === 0 && (
        <div className="panel mt-6 border-warning/40 p-4">
          <p className="text-sm font-medium text-ink">No strong matches (70+) right now.</p>
          <p className="mt-0.5 text-sm text-slate">
            These are your closest real options with honest scores. The gap tags on each card show what&rsquo;s
            holding the score down. {changeHint}
          </p>
        </div>
      )}

      {roles.length === 0 ? (
        <div className="panel mt-6 flex flex-col items-center gap-2 p-10 text-center">
          <BriefcaseIcon className="h-6 w-6 text-mist" />
          {rows.length === 0 ? (
            <>
              <p className="text-sm font-medium text-navy">Job data is being refreshed.</p>
              <p className="text-sm text-slate">Your personalized role list will appear here shortly.</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-navy">No relevant matches right now.</p>
              <p className="text-sm text-slate">
                We ranked {summary.totalOpenings} {summary.totalOpenings === 1 ? 'opening' : 'openings'} across{' '}
                {summary.companies} {summary.companies === 1 ? 'company' : 'companies'} and none scored as a relevant
                match for this profile. We won&rsquo;t pad the list with weak fits. {changeHint} New openings also
                land here as the job feed refreshes.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {roles.map((role) => (
            <RoleCard key={role.job.row.id} role={role} onOpenSimilar={openSimilarRoles} />
          ))}
        </div>
      )}

      <SimilarRolesModal role={openRole} onClose={() => setOpenRole(null)} />
    </div>
  );
}

export default function ApplyNowTab({ paid }: { paid: boolean }) {
  const [state, setState] = useState<CompaniesState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!paid) {
      trackEvent('upgrade_prompt_shown', { surface: 'companies' });
    }
  }, [paid]);

  // Lazy data load: this effect (and this component) only runs once the
  // Apply Now tab is selected — never on Overview.
  useEffect(() => {
    if (!paid) return;
    let alive = true;
    fetch('/api/companies')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { state: CompaniesState }) => {
        if (alive && d?.state) setState(d.state);
        else if (alive) setFailed(true);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [paid]);

  if (!paid || state?.kind === 'locked') {
    return (
      <PaidTeaser
        title="Roles hiring for you, ranked"
        blurb="Every active opening from real company career boards, scored against your resume on role fit, skills overlap, experience, location and freshness. Zero credits to browse."
      />
    );
  }
  if (failed) {
    return (
      <div className="panel flex flex-col items-center gap-2 p-10 text-center">
        <BriefcaseIcon className="h-6 w-6 text-mist" />
        <p className="text-sm font-medium text-navy">Couldn&rsquo;t load your role matches.</p>
        <p className="text-sm text-slate">Nothing was changed. Switch tabs and come back to retry.</p>
      </div>
    );
  }
  if (!state) return <ApplyNowSkeleton />;
  if (state.kind === 'no_profile') return <NoProfileState counts={state.counts} />;
  return (
    <ReadyState
      rows={state.rows}
      dataFreshAt={state.dataFreshAt}
      candidate={state.candidate}
      generatedAt={state.generatedAt}
    />
  );
}
