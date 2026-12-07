'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  AuditResult,
  TeachProject,
  RewrittenResume,
  CoverLetter,
  TargetFitAnalysis,
  BulletImprovement,
  PotentialMatch,
  RoleFamily,
  MatchBand,
  AIReadiness,
  ProofAssignment,
  ProjectTransformation,
} from '@/lib/ai';
import type { ResumeFlag } from '@/lib/resumeFlags';
import MatchResultView, { type MatchView } from '@/components/MatchResultView';
import TeachResultView from '@/components/TeachResultView';
import RewritePanel from '@/components/RewritePanel';
import AuditView from '@/components/AuditView';
import { CREDIT_COSTS } from '@/lib/pricing';
import { useLiveCredits, notifyCreditsChanged } from '@/lib/creditsBus';
import { buildPlannedBullets, showsResumeCreation, showsInterviewPrep } from '@/lib/matchPlan';
import { groupTeachByMatch, groupRewritesByMatch, formatCreditBreakdown } from '@/lib/historyGrouping';
import { fmtDate, fmtTime } from '@/lib/dateFormat';
import ActionSearchBar from '@/components/kokonutui/action-search-bar';
import {
  TargetIcon,
  UserIcon,
  BookIcon,
  FileIcon,
  RouteIcon,
  LinkedinIcon,
  GlobeIcon,
  CoinIcon,
  ChevronDownIcon,
  LinkIcon,
  SparkIcon,
  DownloadIcon,
} from '@/components/icons';
import { purchaseTitle, creditsGrantedLabel, amountPaidInr, formatInrAmount, type PurchaseRow } from '@/lib/purchases';
import { history } from '@/content';
import { SITE_URL as SITE_ORIGIN } from '@/lib/site';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';

/* ---------------- incoming rows ---------------- */

interface MatchRow {
  id: string;
  match_score: number;
  summary: string;
  rewritten_bullets: MatchView['bullets'];
  analysis: {
    gaps?: MatchView['gaps'];
    keywords_missing?: string[];
    ats?: MatchView['ats'];
    /** Absent on match runs created before these features shipped — MatchResultView handles that. */
    cover_letter?: CoverLetter | null;
    target_fit_analysis?: TargetFitAnalysis | null;
    bullet_improvements?: BulletImprovement[];
    potential_match?: PotentialMatch | null;
    /** Shortlist-readiness redesign (2026-07-17) — absent on rows created before this patch. */
    role_family?: RoleFamily;
    match_band?: MatchBand;
    major_gaps?: string[];
    ai_readiness?: AIReadiness;
    proof_assignments?: ProofAssignment[];
    project_transformations?: ProjectTransformation[];
    resume_positioning_potential?: number | null;
    capability_potential_after_proof?: number | null;
    target_state_resume_eligible?: boolean;
    resume_evidence?: import('@/lib/tailorMadeResume').ResumeBulletEvidence[];
    jd_gap_evidence?: import('@/lib/tailorMadeResume').JdGapEvidence[];
    tailor_made_projected_score?: number | null;
    tailor_made_target_reached?: boolean;
  } | null;
  created_at: string;
  job_descriptions: { title: string | null; company: string | null; source_url: string | null } | null;
  resumes: { filename: string } | null;
}
interface TeachRow {
  id: string;
  content: TeachProject[];
  match_run_id: string;
  created_at: string;
}
interface AuditRow {
  id: string;
  content: AuditResult;
  created_at: string;
  resumes: { filename: string } | null;
}
interface RewriteRow {
  id: string;
  content: RewrittenResume;
  match_run_id: string | null;
  audit_run_id: string | null;
  /** Absent on rows created before supabase/2026-07-17-target-state-resume-variant.sql was run — treat as 'standard'. */
  variant?: 'standard' | 'target_state';
  /** Absent on rows created before supabase/2026-07-28-resume-rewrite-flags.sql was run, and always empty for target_state — the resume canvas just shows no highlights then. */
  flags?: ResumeFlag[];
  created_at: string;
}
interface RoadmapRow {
  target_company: string;
  generated_at: string;
}
interface CreditEventRow {
  id: string;
  action: string;
  label: string;
  amount: number;
  meta: { slug?: string; template?: string } | null;
  created_at: string;
}

/* ---------------- unified feed model ---------------- */

type EventType = 'match' | 'resume' | 'audit' | 'teach' | 'roadmap' | 'linkedin' | 'portfolio';

interface FeedEvent {
  key: string;
  type: EventType;
  ts: string;
  /** Credits spent; null means it's included with the plan. */
  credits: number | null;
  /** Shown instead of a number when credits is 0 or free-first. */
  freeBadge?: string;
  title: string;
  subtitle?: string;
  score?: number;
  render?: () => React.ReactNode;
  href?: string;
}

const TYPE_META: Record<EventType, { label: string; Icon: typeof TargetIcon }> = {
  match: { label: 'Job matches', Icon: TargetIcon },
  resume: { label: 'Resumes created', Icon: FileIcon },
  audit: { label: 'Profile analyses', Icon: UserIcon },
  teach: { label: 'Prep guides', Icon: BookIcon },
  roadmap: { label: 'Roadmap', Icon: RouteIcon },
  linkedin: { label: 'LinkedIn & Job Portals', Icon: LinkedinIcon },
  portfolio: { label: 'Portfolio', Icon: GlobeIcon },
};

/* ---------------- component ---------------- */

export default function HistoryClient({
  email,
  tier,
  credits,
  matches,
  teaches,
  audits,
  rewrites,
  roadmap,
  creditEvents,
  purchases,
}: {
  email: string;
  tier: string;
  credits: { balance: number };
  matches: MatchRow[];
  teaches: TeachRow[];
  audits: AuditRow[];
  rewrites: RewriteRow[];
  roadmap: RoadmapRow | null;
  creditEvents: CreditEventRow[];
  purchases: PurchaseRow[];
}) {
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [open, setOpen] = useState<string | null>(null);
  // RewritePanel below (re-creating a resume from a past match) spends
  // credits without any callback into this component — it broadcasts on the
  // shared bus instead, and this hook picks it up so the navbar balance
  // doesn't need a full reload to catch up.
  const liveCredits = useLiveCredits(credits);

  // Job Match + its Interview Prep are ONE feature journey (see the
  // requirement to nest, not duplicate, a linked teach_run). Keyed by
  // match_run_id, seeded from the server-loaded `teaches` prop (already
  // ordered newest-first, so the first row seen per match_run_id is the
  // current one) and updated locally when "Prepare Me" is run from here —
  // a client-generated result must show up immediately without a full
  // reload, same as JobMatching's own current-result flow.
  const [teachByMatchId, setTeachByMatchId] = useState<Record<string, TeachRow>>(() => {
    // Only genuinely completed rows link — a 'pending' row (no content yet)
    // must never surface as a "generated" result.
    const withContent = teaches.filter((t) => Array.isArray(t.content) && t.content.length > 0);
    return groupTeachByMatch(matches, withContent).byMatchId;
  });
  const [preparingMatchId, setPreparingMatchId] = useState<string | null>(null);
  const [prepareModal, setPrepareModal] = useState<{ kind: ErrorModalKind; detail?: string | null } | null>(null);

  /** Runs Interview Prep for a past Job Match directly from History — same
   * server-enforced idempotency/credit rules as JobMatching's "Prepare me"
   * (app/api/teach/route.ts); this is just a second entry point into the
   * same endpoint, not a parallel implementation. */
  async function prepareInterview(matchRunId: string) {
    setPreparingMatchId(matchRunId);
    setPrepareModal(null);
    try {
      const res = await fetch('/api/teach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ match_run_id: matchRunId }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 402) {
        setPrepareModal({ kind: 'credits' });
        return;
      }
      if (!res.ok || !data) {
        setPrepareModal({ kind: 'server', detail: data?.message ?? data?.error ?? null });
        return;
      }
      setTeachByMatchId((prev) => ({
        ...prev,
        [matchRunId]: { id: data.id, content: data.projects, match_run_id: matchRunId, created_at: new Date().toISOString() },
      }));
      notifyCreditsChanged();
    } catch {
      setPrepareModal({ kind: 'server' });
    } finally {
      setPreparingMatchId(null);
    }
  }

  const events = useMemo<FeedEvent[]>(() => {
    const out: FeedEvent[] = [];
    // Only orphan/legacy teach_runs (no valid parent match_run in `matches`)
    // ever become their own top-level card — see lib/historyGrouping.ts.
    const { orphans: orphanTeaches } = groupTeachByMatch(matches, teaches);
    // Same real-match_run_id-only grouping for resume rewrites (created
    // resumes) — a linked rewrite nests inside its Job Match card's
    // "Generated Resumes" section (via RewritePanel's `existing` prop
    // below), never as its own standalone top-level entry. Only rewrites
    // with no valid parent match_run (audit-based, or genuinely orphaned)
    // become their own card, in the loop further below.
    const { byMatchId: rewritesByMatchId, orphans: orphanRewrites } = groupRewritesByMatch(matches, rewrites);

    // Profile analyses — the earliest one was the user's free analysis.
    const freeAuditId =
      audits.length > 0
        ? [...audits].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))[0].id
        : null;

    for (const m of matches) {
      const role = m.job_descriptions?.title;
      const company = m.job_descriptions?.company;
      const jobName =
        role && company
          ? `${role} @ ${company}`
          : role || company || m.job_descriptions?.source_url || 'a pasted job description';
      const linkedTeach = teachByMatchId[m.id];
      const linkedRewrites = rewritesByMatchId[m.id] ?? [];
      const standardRewrite = linkedRewrites.find((r) => (r.variant ?? 'standard') !== 'target_state');
      const targetStateRewrite = linkedRewrites.find((r) => r.variant === 'target_state');

      // Credit breakdown is derived ENTIRELY from what's actually linked to
      // THIS match — never a hardcoded total. Each part is only included
      // when that thing was actually generated for this match.
      const breakdownParts = [
        { label: 'Job Match', credits: CREDIT_COSTS.match },
        ...(standardRewrite ? [{ label: 'Optimized Resume', credits: CREDIT_COSTS.resume_create }] : []),
        ...(targetStateRewrite ? [{ label: 'Tailor-made Resume', credits: CREDIT_COSTS.resume_create }] : []),
        ...(linkedTeach ? [{ label: 'Interview Prep', credits: CREDIT_COSTS.teach }] : []),
      ];
      const { total: totalCredits, text: breakdownText } = formatCreditBreakdown(breakdownParts);

      out.push({
        key: `match-${m.id}`,
        type: 'match',
        ts: m.created_at,
        credits: totalCredits,
        title: `Job match: ${jobName}`,
        subtitle: breakdownParts.length > 1 ? breakdownText : m.resumes?.filename,
        score: m.match_score,
        // Loads this exact job journey (job posting, Job Match, any resumes
        // already created, Interview Prep) into the Job Matching workspace —
        // GET /api/job-session re-reads the stored rows, no regeneration.
        href: `/job-matching?match=${m.id}`,
        render: () => (
          <div>
            <MatchResultView
              result={{
                match_score: m.match_score,
                summary: m.summary,
                bullets: m.rewritten_bullets ?? [],
                ...(m.analysis ?? {}),
              }}
            />
            {/* Below 50% (role_mismatch/not_ready), resume creation and
                Interview Prep are intentionally unavailable — see
                lib/matchPlan.ts's showsResumeCreation/showsInterviewPrep.
                Absent match_band (legacy rows) always shows both, same as
                before this redesign. `existing` pre-populates the "Generated
                Resumes" section from resume_rewrites already linked to THIS
                match_run_id — 0 credits, 0 requests, no re-generation. */}
            {showsResumeCreation(m.analysis?.match_band) && (
              <RewritePanel
                matchRunId={m.id}
                planned={{
                  bullets: buildPlannedBullets(
                    m.rewritten_bullets ?? [],
                    m.analysis?.bullet_improvements,
                    m.analysis?.project_transformations,
                  ),
                  keywords: m.analysis?.keywords_missing ?? [],
                  current_score: m.match_score,
                  projected_score: m.analysis?.tailor_made_projected_score ?? undefined,
                  target_score: 80,
                }}
                targetStateEligible={m.analysis?.target_state_resume_eligible}
                existing={{
                  standard: standardRewrite
                    ? {
                        id: standardRewrite.id,
                        resume: standardRewrite.content,
                        flags: standardRewrite.flags ?? [],
                        created_at: standardRewrite.created_at,
                      }
                    : undefined,
                  target_state: targetStateRewrite
                    ? {
                        id: targetStateRewrite.id,
                        resume: targetStateRewrite.content,
                        flags: targetStateRewrite.flags ?? [],
                        created_at: targetStateRewrite.created_at,
                      }
                    : undefined,
                }}
              />
            )}

            {/* Interview Prep — nested inside the Job Match card, never a
                separate top-level History entry for a linked teach_run. */}
            {showsInterviewPrep(m.analysis?.match_band) && (
              <div className="mt-6 border-t border-hairline pt-5">
                <p className="readout mb-3 flex items-center gap-2 text-primary">
                  <BookIcon className="h-3.5 w-3.5" /> Interview Prep
                </p>
                {linkedTeach ? (
                  <TeachResultView projects={linkedTeach.content} teachRunId={linkedTeach.id} />
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-surface-2 px-4 py-3">
                    <p className="text-xs text-slate">
                      Not generated yet. Full interview notes for every project, with diagrams (
                      {CREDIT_COSTS.teach} credits).
                    </p>
                    <button
                      onClick={() => prepareInterview(m.id)}
                      disabled={preparingMatchId !== null}
                      className="flex flex-none items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
                    >
                      <SparkIcon className="h-3.5 w-3.5" />
                      {preparingMatchId === m.id ? 'Preparing…' : 'Prepare me'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ),
      });
    }

    // Only orphan/legacy rewrites (no valid parent match_run — audit-based
    // creations, or a genuinely orphaned/legacy row) ever become their own
    // top-level card. Any rewrite linked to a match_run_id in `matches` is
    // already rendered inside that Job Match's "Generated Resumes" section
    // above — never duplicated here.
    for (const r of orphanRewrites) {
      out.push({
        key: `resume-${r.id}`,
        type: 'resume',
        ts: r.created_at,
        credits: CREDIT_COSTS.resume_create,
        title: `Resume created${r.content?.name ? `: ${r.content.name}` : ''}`,
        subtitle: r.content?.headline || (r.match_run_id ? 'Tailored to a job match' : 'From your profile analysis'),
        render: () => <ResumePreview id={r.id} resume={r.content} />,
      });
    }

    for (const a of audits) {
      const isFree = a.id === freeAuditId;
      out.push({
        key: `audit-${a.id}`,
        type: 'audit',
        ts: a.created_at,
        credits: isFree ? 0 : CREDIT_COSTS.profile_analyze,
        freeBadge: isFree ? 'First free' : undefined,
        title: a.resumes?.filename ?? 'Resume analysis',
        subtitle: 'Profile analysis',
        score: a.content?.scores?.[0]?.score,
        render: () => <AuditView audit={a.content} />,
      });
    }

    // Only orphan/legacy teach_runs become their own top-level card — a
    // teach_run whose match_run_id points at a match_run in THIS list is
    // already nested inside that match's card above, never duplicated here.
    // A teach_run with no match_run_id, or one whose parent match_run isn't
    // (or is no longer) present, is preserved standalone rather than hidden.
    for (const t of orphanTeaches) {
      out.push({
        key: `teach-${t.id}`,
        type: 'teach',
        ts: t.created_at,
        credits: CREDIT_COSTS.teach,
        title: 'Interview Prep guide',
        subtitle: `${t.content?.length ?? 0} project${(t.content?.length ?? 0) === 1 ? '' : 's'} covered`,
        render: () => <TeachResultView projects={t.content ?? []} teachRunId={t.id} />,
      });
    }

    if (roadmap) {
      out.push({
        key: 'roadmap',
        type: 'roadmap',
        ts: roadmap.generated_at,
        credits: null,
        freeBadge: 'In your plan',
        title: `30-day roadmap → ${roadmap.target_company}`,
        subtitle: 'Personalized interview roadmap',
        href: '/profile',
      });
    }

    // LinkedIn & Job Portals + Portfolio come from the append-only credit
    // ledger, so every past spend shows here even though their generated
    // content is stored as a single (overwritten) row.
    for (const ev of creditEvents) {
      const isPortfolio = ev.action.startsWith('portfolio');
      const slug = ev.meta?.slug;
      out.push({
        key: `event-${ev.id}`,
        type: isPortfolio ? 'portfolio' : 'linkedin',
        ts: ev.created_at,
        credits: ev.amount > 0 ? ev.amount : null,
        freeBadge: ev.amount > 0 ? undefined : isPortfolio ? 'First free' : 'Included',
        title: ev.label,
        subtitle: isPortfolio
          ? ev.meta?.template
            ? `${ev.meta.template} template${slug ? ` · ${slug}` : ''}`
            : undefined
          : 'Rewritten profile fields, both platforms',
        href: isPortfolio ? (slug ? `${SITE_ORIGIN}/p/${slug}` : undefined) : '/profile',
      });
    }

    return out.sort((a, b) => +new Date(b.ts) - +new Date(a.ts));
  }, [matches, teaches, teachByMatchId, preparingMatchId, audits, rewrites, roadmap, creditEvents]);

  const totalSpent = events.reduce((sum, e) => sum + (e.credits ?? 0), 0);

  // History stays ONE chronological list — no category filter tabs that
  // hide entire types of record. Search narrows by title/subtitle text
  // (never removes anything from `events` itself, only what's displayed),
  // and sort order is the only other control; grouped Job Match cards
  // (nested resumes/Interview Prep) are unaffected either way.
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? events.filter((e) => e.title.toLowerCase().includes(q) || (e.subtitle ?? '').toLowerCase().includes(q))
      : events;
    return [...filtered].sort((a, b) =>
      sortOrder === 'newest' ? +new Date(b.ts) - +new Date(a.ts) : +new Date(a.ts) - +new Date(b.ts)
    );
  }, [events, search, sortOrder]);

  return (
    <>
      <ErrorModal
        open={!!prepareModal}
        kind={prepareModal?.kind ?? 'server'}
        detail={prepareModal?.detail}
        onClose={() => setPrepareModal(null)}
      />
      <main className="mx-auto max-w-4xl px-6 pt-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-1 grid h-9 w-9 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
              <CoinIcon className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold text-navy">{history.heading}</h1>
              <p className="mt-1 text-sm text-slate">{history.subheading}</p>
            </div>
          </div>
          <div className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-2 text-center">
            <p className="flex items-center gap-1.5 font-mono text-xl font-semibold text-warning">
              <CoinIcon className="h-5 w-5" /> {totalSpent}
            </p>
            <p className="text-[11px] text-slate">{history.creditsSpentLabel}</p>
          </div>
        </div>

        {/* search + sort */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <ActionSearchBar
            value={search}
            onChange={setSearch}
            placeholder={history.searchPlaceholder}
            aria-label={history.searchPlaceholder}
            className="min-w-[220px] flex-1"
          />
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            className="rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-sm text-slate outline-none focus:border-primary"
          >
            <option value="newest">{history.sortNewest}</option>
            <option value="oldest">{history.sortOldest}</option>
          </select>
        </div>

        {/* feed */}
        <div className="flex flex-col gap-3">
          {shown.length === 0 && events.length > 0 ? (
            <p className="text-sm text-slate">
              {history.noSearchMatchPrefix} &quot;{search}&quot;.
            </p>
          ) : shown.length === 0 ? (
            <p className="text-sm text-slate">
              {history.emptyState.prefix}{' '}
              <Link className="text-primary hover:underline" href="/profile">
                {history.emptyState.analyzeCta}
              </Link>{' '}
              {history.emptyState.middle}{' '}
              <Link className="text-primary hover:underline" href="/job-matching">
                {history.emptyState.matchCta}
              </Link>
              {history.emptyState.suffix}
            </p>
          ) : (
            shown.map((e) => {
              const { Icon } = TYPE_META[e.type];
              const expandable = !!e.render;
              const isOpen = open === e.key;
              return (
                <div key={e.key} className="panel p-5">
                  <div className="flex items-start justify-between gap-4">
                    <button
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      onClick={() => expandable && setOpen(isOpen ? null : e.key)}
                    >
                      <span className="mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-navy">{e.title}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
                          {e.subtitle && (
                            <>
                              <span className="min-w-0 break-words">{e.subtitle}</span>
                              <span className="text-mist">·</span>
                            </>
                          )}
                          <span>{fmtDate(e.ts)}</span>
                          <span className="text-mist">·</span>
                          <span>{fmtTime(e.ts)}</span>
                          <span className="text-mist">·</span>
                          {e.credits && e.credits > 0 ? (
                            <span className="flex items-center gap-1 rounded bg-warning-soft px-1.5 py-0.5 font-medium text-warning">
                              <CoinIcon className="h-3 w-3" /> {e.credits} credit{e.credits === 1 ? '' : 's'}
                            </span>
                          ) : (
                            <span className="rounded bg-success/10 px-1.5 py-0.5 font-medium text-success">
                              {e.freeBadge ?? 'Free'}
                            </span>
                          )}
                        </p>
                      </div>
                    </button>
                    <div className="flex flex-none items-center gap-3">
                      {e.score !== undefined && (
                        <span
                          className={`font-mono text-2xl font-semibold ${
                            e.score >= 70 ? 'text-primary' : e.score >= 40 ? 'text-navy' : 'text-terra'
                          }`}
                        >
                          {e.score}
                        </span>
                      )}
                      {e.href && (
                        <Link
                          href={e.href}
                          target={e.href.startsWith('http') ? '_blank' : undefined}
                          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          <LinkIcon className="h-3.5 w-3.5" /> Open
                        </Link>
                      )}
                      {expandable && (
                        <button onClick={() => setOpen(isOpen ? null : e.key)} aria-label="Toggle details">
                          <ChevronDownIcon
                            className={`h-4 w-4 text-mist transition-transform ${isOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      )}
                    </div>
                  </div>
                  {expandable && isOpen && <div className="mt-4 border-t border-hairline pt-4">{e.render!()}</div>}
                </div>
              );
            })
          )}
        </div>

        {/* Purchase History — a separate section, not merged into the
            AI-activity feed above: this is about credits GRANTED (a
            payment), not credits spent, so it stays a distinct list rather
            than another FeedEvent type. */}
        <div className="mb-6 mt-10 flex items-center gap-3 border-t border-hairline pt-8">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
            <FileIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-xl font-semibold text-navy">Purchase History</h2>
            <p className="mt-0.5 text-sm text-slate">Plans and top-ups you&apos;ve paid for.</p>
          </div>
        </div>

        {purchases.length === 0 ? (
          <p className="text-sm text-slate">
            No purchases yet.{' '}
            <Link className="text-primary hover:underline" href="/pricing">
              See plans &amp; top-ups
            </Link>
            .
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {purchases.map((p) => {
              const credits = creditsGrantedLabel(p);
              return (
                <div key={p.id} className="panel p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
                        <CoinIcon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-navy">{purchaseTitle(p)}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
                          <span>{fmtDate(p.paid_at ?? p.created_at)}</span>
                          {p.razorpay_payment_id && (
                            <>
                              <span className="text-mist">·</span>
                              <span className="min-w-0 break-all">Order ref: {p.razorpay_payment_id}</span>
                            </>
                          )}
                          {credits && (
                            <>
                              <span className="text-mist">·</span>
                              <span className="rounded bg-success/10 px-1.5 py-0.5 font-medium text-success">
                                {credits}
                              </span>
                            </>
                          )}
                          {p.status === 'refunded' && (
                            <>
                              <span className="text-mist">·</span>
                              <span className="rounded bg-danger/10 px-1.5 py-0.5 font-medium text-danger">
                                Refunded
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-none items-center gap-3">
                      <span className="font-mono text-lg font-semibold text-navy">
                        ₹{formatInrAmount(amountPaidInr(p))}
                      </span>
                      <a
                        href={`/api/purchases/export?id=${p.id}`}
                        className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <DownloadIcon className="h-3.5 w-3.5" /> PDF
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}

/* ---------------- small preview for a created resume ---------------- */

function ResumePreview({ id, resume }: { id: string; resume: RewrittenResume }) {
  return (
    <div className="rounded-lg border border-hairline bg-surface-2 p-4 text-sm">
      <p className="text-base font-semibold text-ink">{resume.name}</p>
      {resume.headline && <p className="italic text-slate">{resume.headline}</p>}
      {resume.contact && <p className="mt-1 text-xs text-mist">{resume.contact}</p>}
      {resume.summary && <p className="mt-3 leading-relaxed text-slate">{resume.summary}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <a
          href={`/api/rewrite/export?id=${id}&template=classic&format=docx`}
          className="rounded border border-hairline px-3 py-1.5 text-xs font-medium text-sage hover:border-amber hover:text-amber"
        >
          Download DOCX
        </a>
        <a
          href={`/api/rewrite/export?id=${id}&template=classic&format=pdf`}
          className="rounded border border-hairline px-3 py-1.5 text-xs font-medium text-sage hover:border-amber hover:text-amber"
        >
          Download PDF
        </a>
      </div>
      <p className="mt-3 text-xs text-mist">
        Stored. This resume is reused for free wherever it&apos;s needed, no re-generation.
      </p>
    </div>
  );
}
