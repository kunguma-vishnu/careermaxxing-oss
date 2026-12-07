'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { AuditResult } from '@/lib/ai';
import { AUDIT_FIELD_UNAVAILABLE } from '@/lib/auditConstants';
import { buildDashboard, type Severity } from '@/lib/dashboard';
import { DualToneBar, SegmentedBar, bandTextClass } from '@/components/DualToneBar';
import { targetCompaniesFor, careerUrl } from '@/lib/data/targetCompanies';
import RewritePanel from '@/components/RewritePanel';
import CompanyLogo from '@/components/CompanyLogo';
import { CREDIT_COSTS, creditBadgeLabel } from '@/lib/pricing';
import { LinkedInTab, PortfolioTab } from '@/components/ProfileExtras';
import ApplyNowTab from '@/components/companies/ApplyNowTab';
import AtsBreakdownCard from '@/components/AtsBreakdownCard';
import TechnicalBreakdownCard from '@/components/TechnicalBreakdownCard';
import LeadershipBreakdownCard from '@/components/LeadershipBreakdownCard';
import { type RoadmapState, fmtDay } from '@/components/RoadmapView';
import {
  GlobeIcon,
  LinkedinIcon,
  GithubIcon,
  SparkIcon,
  ZapIcon,
  CheckIcon,
  FileIcon,
  BriefcaseIcon,
  TuneIcon,
  ChevronRightIcon,
  GaugeIcon,
  MapPinIcon,
  MailIcon,
  PhoneIcon,
  XIcon,
  RobotIcon,
  ReviewerIcon,
  DecisionBriefcaseIcon,
  SearchIcon,
  TrophyIcon,
  RocketIcon,
  LayersIcon,
  SparkleIcon,
  CopyIcon,
} from '@/components/icons';
import LoadingRing, { SCORE_RING_GEOMETRY } from '@/components/LoadingRing';
import StableButtonLabel from '@/components/StableButtonLabel';
import { AUDIT_STAGES, AUDIT_STAGE_ICONS } from '@/lib/aiLoadingStages';
import { useCountUp } from '@/lib/useCountUp';
import { scoreBandFor } from '@/lib/scoreBand';
import { buildPlannedBullets } from '@/lib/matchPlan';
import { profile as profileContent } from '@/content';
import SmoothTab from '@/components/kokonutui/smooth-tab';
import FileUpload from '@/components/kokonutui/file-upload';

const SEV: Record<Severity, { label: string; text: string; soft: string; dot: string }> = {
  critical: { label: 'CRITICAL', text: 'text-danger', soft: 'bg-danger-soft', dot: 'bg-danger' },
  high: { label: 'HIGH', text: 'text-warning', soft: 'bg-warning-soft', dot: 'bg-warning' },
  medium: { label: 'MEDIUM', text: 'text-warning', soft: 'bg-warning-soft', dot: 'bg-warning' },
  low: { label: 'LOW', text: 'text-mist', soft: 'bg-hairline/40', dot: 'bg-mist' },
};

type Tab = 'overview' | 'optimize' | 'matches' | 'linkedin' | 'apply' | 'portfolio';

// Locale + time zone are pinned explicitly (not `undefined`) so the date/time
// strings are byte-identical between the server render and the client
// hydration pass. `undefined` defers to the runtime's default locale/TZ,
// which differs between the Vercel server (UTC/en-US) and a visitor's
// browser (their local TZ/locale) — that mismatch was causing React
// hydration errors (#418/#423/#425) on every /profile load. When hydration
// fails, React discards and re-renders the affected subtree client-side;
// a tap that lands during that replacement window (more likely on slower
// mobile CPUs) can be lost, which is what presented as "upload/analyze
// silently does nothing" on mobile-sized viewports.
const DATE_LOCALE = 'en-IN';
const DATE_TZ = 'Asia/Kolkata';

/** Date + time, e.g. "Jul 9, 2026 · 6:48 PM" — used in the intake status bar. */
function fmtDateTime(iso: string): { date: string; time: string } {
  const dt = new Date(iso);
  return {
    date: dt.toLocaleDateString(DATE_LOCALE, { dateStyle: 'medium', timeZone: DATE_TZ }),
    time: dt.toLocaleTimeString(DATE_LOCALE, { hour: 'numeric', minute: '2-digit', timeZone: DATE_TZ }),
  };
}

/* ---------- small pieces ---------- */

/**
 * The resume-score ring (2026-07-27: band-colored + animated).
 *
 * `runId` is forwarded straight to useCountUp — 0 renders the final value
 * immediately (a stored score on a plain page reload), non-zero animates
 * 0 -> value once. Crucially the band is recomputed from the CURRENT
 * interpolated number every frame, not from the final target, so a climb to
 * e.g. 92 visibly sweeps red -> amber -> blue -> green (and the label
 * underneath changes with it) instead of sitting in the destination color
 * the whole way up.
 *
 * Geometry comes from the shared SCORE_RING_GEOMETRY so the LoadingRing that
 * replaces this card during an analysis is pixel-identical.
 */
function ScoreRing({ value, runId }: { value: number; runId: number }) {
  const displayed = useCountUp(value, runId);
  const band = scoreBandFor(displayed);
  const { diameter, stroke, radius } = SCORE_RING_GEOMETRY;
  const c = 2 * Math.PI * radius;
  const off = c * (1 - Math.max(0, Math.min(100, displayed)) / 100);
  // One gradient def per band so both stops switch together mid-animation.
  const gradientId = `score-ring-${band.token}`;
  return (
    <>
      <div className="relative grid place-items-center">
        <svg width={diameter} height={diameter} viewBox={`0 0 ${diameter} ${diameter}`} className="-rotate-90">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={`rgb(var(--score-${band.token}-from))`} />
              <stop offset="100%" stopColor={`rgb(var(--score-${band.token}-to))`} />
            </linearGradient>
          </defs>
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            fill="none"
            stroke="rgb(var(--hairline))"
            strokeWidth={stroke}
          />
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={off}
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-3xl font-bold" style={{ color: `rgb(var(--score-${band.token}-text))` }}>
            {displayed}
          </span>
          <span className="text-xs text-mist">/100</span>
        </div>
      </div>
      {/* Label + note live INSIDE this component, not in the card, so they
          read from the same `displayed` value the ring is drawing — during a
          count-up they change in lockstep with the colour instead of showing
          the destination band while the ring is still climbing through
          earlier ones. Pill shape (not plain bold text) matches the
          "Overview screen visual redesign" mockup's "Strong profile"
          tag — background is the band's own text color at low opacity, the
          same /10-tint-plus-solid-text badge pattern used elsewhere in this
          file (e.g. ChecklistChip), just inline since the color is dynamic. */}
      <span
        className="mt-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold"
        style={{ color: `rgb(var(--score-${band.token}-text))`, background: `rgb(var(--score-${band.token}-text) / 0.12)` }}
      >
        {band.label}
      </span>
      <p className="mt-2 text-xs leading-relaxed text-slate">{band.note}</p>
    </>
  );
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  // min-w-0: on mobile this card becomes a direct CSS Grid item (see the
  // `contents` layout in ProfileDashboard below) rather than a flex child of
  // `<aside>` — grid items default to `min-width: auto`, which lets a card
  // with long unbroken content push the single mobile column wider than the
  // viewport. Harmless at every other breakpoint/context.
  return <section className={`panel min-w-0 p-6 ${className}`}>{children}</section>;
}

/* ---------- premium identity header ---------- */

function initials(name?: string): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '★';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function normalizeUrl(u: string): string {
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

function PersonalHeader({
  header,
  currentRole,
}: {
  header?: AuditResult['header'];
  currentRole: string;
}) {
  const h = header ?? {};
  const name = h.name?.trim() || 'Your profile';
  const chips: { Icon: typeof MapPinIcon; label: string; href?: string }[] = [];
  if (h.location?.trim()) chips.push({ Icon: MapPinIcon, label: h.location.trim() });
  if (h.email?.trim()) chips.push({ Icon: MailIcon, label: h.email.trim(), href: `mailto:${h.email.trim()}` });
  if (h.phone?.trim()) chips.push({ Icon: PhoneIcon, label: h.phone.trim(), href: `tel:${h.phone.trim()}` });
  if (h.website?.trim())
    chips.push({ Icon: GlobeIcon, label: h.website.trim().replace(/^https?:\/\//i, ''), href: normalizeUrl(h.website.trim()) });
  if (h.linkedin?.trim())
    chips.push({
      Icon: LinkedinIcon,
      label: h.linkedin.trim().replace(/^https?:\/\//i, '').replace(/^(www\.)?linkedin\.com\/(in\/)?/i, 'in/'),
      href: normalizeUrl(h.linkedin.trim()),
    });
  if (h.github?.trim())
    chips.push({
      Icon: GithubIcon,
      label: h.github.trim().replace(/^https?:\/\//i, '').replace(/^(www\.)?github\.com\//i, ''),
      href: normalizeUrl(h.github.trim()),
    });

  return (
    <section className="panel identity-card relative h-full overflow-hidden p-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-br from-primary/10 via-indigo/5 to-transparent" />
      <div className="relative flex flex-wrap items-center gap-5">
        {/* Identity chip keeps its gradient — it's decoration, not a control.
            The foreground is tokenised though: --on-primary clears AA against
            both gradient stops in both themes, which plain white did not. */}
        <span className="grid h-16 w-16 flex-none place-items-center rounded-2xl bg-gradient-to-br from-primary to-indigo text-xl font-bold text-on-primary shadow-sm">
          {initials(h.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold text-ink">{name}</h1>
          {currentRole && (
            <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-primary">
              <BriefcaseIcon className="h-4 w-4 flex-none" /> {currentRole}
            </p>
          )}
          {chips.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map(({ Icon, label, href }, i) => {
                const inner = (
                  <>
                    <Icon className="h-3.5 w-3.5 flex-none text-primary" />
                    <span className="truncate">{label}</span>
                  </>
                );
                return href ? (
                  <a
                    key={i}
                    href={href}
                    target={href.startsWith('http') ? '_blank' : undefined}
                    rel="noreferrer"
                    className="flex max-w-[15rem] items-center gap-1.5 rounded-full border border-hairline bg-surface-2 px-3 py-1 text-xs text-slate transition-colors hover:border-primary hover:text-primary"
                  >
                    {inner}
                  </a>
                ) : (
                  <span
                    key={i}
                    className="flex max-w-[15rem] items-center gap-1.5 rounded-full border border-hairline bg-surface-2 px-3 py-1 text-xs text-slate"
                  >
                    {inner}
                  </span>
                );
              })}
            </div>
          )}
          {chips.length === 0 && (
            <p className="mt-2 text-xs text-mist">
              Add your contact details, location and links to your resume and re-analyze to show them here.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Lays the identity header out beside optional side cards (e.g. the
 * Workshop/Counselling discovery cards) — full-width stacked on mobile,
 * header-left/cards-right on desktop, same row. */
function HeaderRow({
  header,
  currentRole,
  sideCards,
}: {
  header?: AuditResult['header'];
  currentRole: string;
  sideCards?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row">
      <div className="min-w-0 flex-1">
        <PersonalHeader header={header} currentRole={currentRole} />
      </div>
      {sideCards && <div className="flex flex-none flex-col gap-3 lg:w-72">{sideCards}</div>}
    </div>
  );
}

/* ---------- main ---------- */

export default function ProfileDashboard({
  audit,
  auditRunId,
  paid,
  hasPortfolio,
  portfolioUrl,
  filename,
  analyzedAt,
  busy,
  analyzeComplete = false,
  onAnalyzeDone,
  scoreRunId = 0,
  nextAnalyzeFree,
  pendingUpload,
  canAnalyze = true,
  onReanalyze,
  onFileSelected,
  onDiscardUpload,
  onProfileResumeCreated,
  systemNotice,
  sideCards,
  rawText,
}: {
  audit: AuditResult;
  auditRunId?: string;
  /** Expiry-aware entitlement (lib/entitlement.ts), computed server-side. */
  paid: boolean;
  /** Server-derived: true if the user already has a `portfolios` row. Feeds the Optimize tab's portfolio-redirect nudge — not paid-gated, so kept separate from `paid`. Undefined if the lookup itself failed — never treat that as "no portfolio". */
  hasPortfolio?: boolean;
  /** Server-derived: the live `/p/[slug]` URL of the user's app-generated portfolio, from the same lookup as `hasPortfolio`. Undefined unless `hasPortfolio` is confirmed true. Feeds the Optimize tab's sidebar Portfolio link section. */
  portfolioUrl?: string;
  filename?: string;
  /** ISO timestamp of the current analysis (formatted to date + time here). */
  analyzedAt?: string;
  /** 'upload' while a file is being read/parsed, 'audit' while analysis is running. */
  busy?: 'upload' | 'audit' | null;
  /** True the instant a real analysis succeeds — drives LoadingRing's honest jump-to-100% flash before onAnalyzeDone clears `busy`. */
  analyzeComplete?: boolean;
  /** Called once LoadingRing's success flash finishes — the parent clears `busy` here. */
  onAnalyzeDone?: () => void;
  /** Count-up nonce for the score ring: 0 = show the stored score immediately (plain page reload), any non-zero value animates 0 -> score once. Bumped by ProfileClient in onAnalyzeDone, so both a first-ever analysis and a re-analysis animate, but a reload never does. */
  scoreRunId?: number;
  /** True when the user still has their one free profile analysis available. */
  nextAnalyzeFree?: boolean;
  /** Filename of a resume uploaded but not yet analyzed (shows a discardable chip). */
  pendingUpload?: string;
  /** False when no valid resume is currently selected — disables the analyze button rather than relying on a silent client-side no-op. */
  canAnalyze?: boolean;
  onReanalyze?: () => void;
  onFileSelected?: (file: File) => void;
  onDiscardUpload?: () => void;
  /** Forwarded to RewritePanel (Optimize tab): the Profile page adopts a resume created via "update profile with this resume" as the selected/pending resume. */
  onProfileResumeCreated?: (row: { id: string; filename: string }) => void;
  /** Set when the current resume is a system-generated one (free short-circuit, no AI call — see app/api/audit/route.ts; seeded server-side on reload by app/profile/page.tsx). Renders an explanatory banner with a Roadmap redirect. */
  systemNotice?: { generatedAt?: string; kind?: 'audit' | 'match' } | null;
  /** Rendered beside the identity header (right column on desktop, stacked below on mobile). */
  sideCards?: ReactNode;
  /** Raw resume text behind the currently displayed audit — feeds the
   *  isolated ATS Breakdown panel (lib/atsKeywordBreakdown.ts) and the Job
   *  Portal tab's deterministic Education/Certifications/Honors extraction
   *  (lib/resumeSections.ts). Undefined for audits whose resume row predates
   *  this field or lacks raw_text; both consumers render their own empty
   *  state in that case. */
  rawText?: string;
}) {
  const d = buildDashboard(audit);
  const h = audit.header;
  const currentRole = h?.current_role?.trim() || d.role.title;
  const [tab, setTab] = useState<Tab>('overview');
  const [rm, setRm] = useState<RoadmapState | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/roadmap')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (alive && data) setRm(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Roadmap is no longer an in-page tab — it moved to its own route (/myroadmap)
  // so it always fetches fresh profile/resume state on navigation instead of
  // being able to show a stale roadmap tied to an old resume while the user
  // stays on this page. It's still reachable from here via the sidebar
  // summary card below (and from the shared NavBar's Roadmap link).
  const tabs: { id: Tab; label: string; Icon: typeof GaugeIcon }[] = [
    { id: 'overview', label: profileContent.tabs.overview, Icon: GaugeIcon },
    { id: 'optimize', label: profileContent.tabs.optimize, Icon: TuneIcon },
    { id: 'matches', label: profileContent.tabs.matches, Icon: BriefcaseIcon },
    { id: 'linkedin', label: profileContent.tabs.linkedin, Icon: LinkedinIcon },
    { id: 'apply', label: profileContent.tabs.apply, Icon: RocketIcon },
    { id: 'portfolio', label: profileContent.tabs.portfolio, Icon: GlobeIcon },
  ];

  // Intake status bar (filename · date · time) — rendered twice: on mobile it
  // sits right under the identity header at the top; on desktop in the main column.
  const intakeBar = (filename || analyzedAt) && (
    <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mist">
      <FileIcon className="h-3.5 w-3.5" />
      {filename && <span className="break-all font-mono text-slate">{filename}</span>}
      {analyzedAt && (
        <>
          <span>· analyzed {fmtDateTime(analyzedAt).date}</span>
          <span>· {fmtDateTime(analyzedAt).time}</span>
        </>
      )}
    </div>
  );

  return (
    <div className="min-w-0">
      {systemNotice && (
        <div className="mb-5 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm font-semibold text-ink">
            This resume was generated by Careermaxxing. No new analysis was run, and nothing was charged.
          </p>
          <p className="mt-1 text-sm text-slate">
            {systemNotice.kind === 'match'
              ? 'It was created from one of your Job Matches'
              : "You're seeing the improvement plan it was built from"}
            {systemNotice.generatedAt ? ` (created ${fmtDateTime(systemNotice.generatedAt).date})` : ''}. Wording-level
            optimization is exhausted for this resume. Re-analyzing it can only echo this same plan. Further gains
            come from real evidence: new projects, measurable outcomes, and interview-ready proof.
          </p>
          <Link
            href="/myroadmap"
            className="mt-3 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
          >
            Build real evidence in your Roadmap
          </Link>
        </div>
      )}
      {/* Mobile order: profile details first, then uploaded-resume details —
          before the sidebar cards. Hidden on desktop (main column shows them). */}
      <div className="lg:hidden">
        <HeaderRow header={audit.header} currentRole={currentRole} sideCards={sideCards} />
        {intakeBar}
      </div>

    {/* MOBILE STACKING ORDER (2026-08-04 fix): required scroll order is
        Score → Tabs → Sidebar(dynamic per tab) → Main tab content. Score
        lives in <aside>, Tabs/Content live in the sibling "MAIN" element
        below — two different source elements, so plain DOM order can't
        interleave them. Both <aside> and the MAIN div collapse to
        `display: contents` below `lg`, which promotes their children to
        direct items of THIS grid; every promoted child then carries an
        explicit `order-N` (Score=1, Tabs=2, sidebar cards=3-10, tab content
        =last). At `lg` both wrappers revert to real boxes (`lg:flex` /
        `lg:block`) and the `lg:order-none` on every child restores the
        original two-column desktop layout untouched. */}
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
      {/* ============ SIDEBAR ============ */}
      {/* `contents` on mobile: this element drops its own box so its Card
          children become direct items of the outer single-column grid,
          letting `order-N` place them relative to the Tabs/Content items
          below (which live in a DIFFERENT source element) — see the
          "MOBILE STACKING ORDER" note above the grid container. Reverts to a
          real sticky flex column at `lg`, identical to the pre-fix markup. */}
      <aside className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5 lg:sticky lg:top-24 lg:self-start">
        <Card className="order-1 flex flex-col items-center text-center lg:order-none">
          <p className="readout mb-4 text-mist">Resume score</p>
          {/* During an analysis the score ring is REPLACED in place by the
              loading ring at identical geometry (SCORE_RING_GEOMETRY), rather
              than a second smaller ring appearing elsewhere on the page —
              this is the card the user is watching, so it's the card that
              should show progress. Once the analysis lands, ProfileClient
              bumps scoreRunId and the real score counts up from 0 here. */}
          {busy === 'audit' ? (
            <LoadingRing
              stages={AUDIT_STAGES}
              icons={AUDIT_STAGE_ICONS}
              complete={analyzeComplete}
              onDone={onAnalyzeDone ?? (() => {})}
              size="score"
            />
          ) : (
            <ScoreRing value={d.overall} runId={scoreRunId} />
          )}

          <div className="my-4 h-px w-full bg-hairline" />

          {systemNotice ? (
            // Signature short-circuit view only (gated on the same flag as
            // the banner above) — showing a "potential" upside number here
            // would directly contradict the banner's "wording-level
            // optimization is exhausted, go build real evidence" message.
            // The potential FORMULA (lib/dashboard.ts) is untouched and
            // still renders normally on every other screen — first-time
            // analysis, a genuinely new resume, and the Part 3 repeat modal.
            <>
              <p className="readout text-mist">Wording ceiling reached</p>
              <p className="mt-1 text-xs leading-relaxed text-slate">
                You&apos;ve reached the practical ceiling for wording-level changes on this resume. Further gains
                come from real evidence, not another rewrite.
              </p>
            </>
          ) : (
            <>
              <p className="readout text-mist">Score after fixes</p>
              <p className="mt-1 flex items-baseline gap-1">
                <span className="text-2xl font-bold text-primary">{d.potential}</span>
                <span className="text-xs text-mist">/100</span>
              </p>
              <p className="text-xs text-slate">With recommended improvements</p>
            </>
          )}

          <div className="my-4 h-px w-full bg-hairline" />

          {/* Upload a resume (up) — selecting a file does NOT auto-analyze;
              the user reviews, then clicks Update profile below. Disabled
              while an upload or analysis is already in flight so a second
              upload can't be started mid-request. */}
          <FileUpload
            variant="compact"
            accept=".pdf,.docx,.txt"
            disabled={busy === 'audit'}
            busy={busy === 'upload'}
            busyLabel="Uploading…"
            label={pendingUpload ? 'Upload a different resume' : 'Upload a resume'}
            onFileSelected={onFileSelected ?? (() => {})}
            className="w-full"
            // Solid --primary, not the old from-primary/to-indigo gradient:
            // this is the sidebar's primary action and every other primary
            // button in the app is a solid fill, so the gradient was a
            // one-off affordance. It also failed contrast in dark mode —
            // white sat on gold (2.0:1) at one end and periwinkle (3.0:1) at
            // the other.
            buttonClassName="pressable flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-on-primary duration-150 hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
          />

          {/* Update profile (down) — this is what actually runs the analysis.
              Disabled during BOTH the upload and the analysis itself — the
              upload must fully complete (and the resume become "pending")
              before analysis can start. Two explicit rows (icon+label, then
              the pill) rather than one flex row — this Card sits in a fixed
              260px sidebar column (see the lg:grid-cols-[260px_1fr] grid
              below), and icon + the widest label variant + pill together
              don't fit on one line at that width: StableButtonLabel reserves
              width for the WIDEST variant at all times (by design, so the
              button never resizes on a label swap), so the reserved space
              plus the pill overflowed the button and wrapped ugly,
              regardless of which label was actually showing (2026-07-27 bug
              fix — confirmed via a live-DOM repro: identical ~12px overflow
              in every state, not just the longer labels). A deterministic
              two-row stack has no such width dependency. `group` +
              `group-hover:` on the pill mirrors RewritePanel.tsx's
              CreateActionButton pattern for an outline (not always-filled)
              button — the pill needs its own hover-state colors since the
              button itself only fills solid on hover. */}
          <button
            onClick={onReanalyze}
            disabled={!!busy || !canAnalyze}
            title={
              !canAnalyze
                ? 'Upload a resume before analyzing'
                : nextAnalyzeFree
                ? 'Your first analysis is free. Failed runs are refunded automatically.'
                : `Re-analyzing your resume uses ${CREDIT_COSTS.profile_analyze} credit. Failed runs are refunded automatically.`
            }
            className="group mt-2 flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-primary px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="flex items-center gap-2">
              <SparkIcon className="h-4 w-4" />
              <StableButtonLabel
                current={
                  busy === 'upload'
                    ? 'Waiting for upload…'
                    : busy === 'audit'
                    ? 'Analyzing…'
                    : pendingUpload
                    ? 'Analyze uploaded resume'
                    : 'Update profile'
                }
                variants={['Waiting for upload…', 'Analyzing…', 'Analyze uploaded resume', 'Update profile']}
              />
            </span>
            <span className="rounded-full bg-primary/[0.08] px-1.5 py-0.5 text-[9px] font-bold leading-none text-primary group-hover:bg-white/20 group-hover:text-white">
              {nextAnalyzeFree ? 'FREE' : creditBadgeLabel(CREDIT_COSTS.profile_analyze)}
            </span>
          </button>
          {/* No loading ring here any more (2026-07-27): progress is shown by
              the score card above, which swaps its ScoreRing for a
              same-geometry LoadingRing. A second, smaller ring next to the
              button was the "small ring appearing in the wrong place" bug. */}

          {/* Uploaded-file chip — moved below the action buttons (2026-07-27):
              was previously shown above the upload/analyze buttons; click to
              discard the just-uploaded resume before analyzing it. */}
          {pendingUpload && (
            <button
              onClick={onDiscardUpload}
              title="Click to discard this upload"
              className="group mt-3 flex w-full items-center gap-2 rounded-lg border border-success/40 bg-success/5 px-3 py-2 text-left text-xs"
            >
              <CheckIcon className="h-3.5 w-3.5 flex-none text-success" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{pendingUpload}</span>
                <span className="text-mist">Uploaded · click to discard</span>
              </span>
              <XIcon className="h-3.5 w-3.5 flex-none text-mist group-hover:text-danger" />
            </button>
          )}
        </Card>

        {/* Target Role / Roadmap: hidden on Optimize (Suggestions/Portfolio
            take this space instead) AND on Overview (2026-07-31 — kept on
            Best Fit Jobs, Job Portal, and Portfolio Site tabs, unchanged). */}
        {tab !== 'optimize' && tab !== 'overview' && (
          <>
            <Card className="order-3 lg:order-none">
              <p className="readout mb-3 text-mist">Target role</p>
              <p className="text-sm font-semibold text-primary">{d.role.title}</p>
              <p className="mt-2 text-xs text-slate">{d.role.experience} experience</p>
              <p className="text-xs font-medium text-ink">{d.role.salary}</p>
            </Card>

            {/* Roadmap now lives at its own route (/myroadmap) — this card is just a
                summary + entry point, always visible so it stays discoverable
                without a "Roadmap" tab. It reflects whatever `rm` was last
                fetched here; the /myroadmap page itself always re-fetches fresh
                state on navigation, so this summary going briefly stale between
                visits is harmless. */}
            <Card className="order-4 lg:order-none">
              <p className="readout mb-3 text-mist">Roadmap</p>
              {rm?.roadmap && rm.generated_at ? (
                <>
                  <p className="text-sm font-semibold text-ink">Targeting {rm.roadmap.target_company}</p>
                  <p className="mt-2 text-xs text-slate">Generated {fmtDay(rm.generated_at)}</p>
                  {rm.next_update_at && (
                    <p className={`mt-1 text-xs ${rm.can_update ? 'font-medium text-success' : 'text-slate'}`}>
                      {rm.can_update ? 'Update available now' : `Next update ${fmtDay(rm.next_update_at)}`}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate">Get a personalized 30-day plan to your next role.</p>
              )}
              <Link href="/myroadmap" className="mt-3 inline-block text-xs font-medium text-primary hover:underline">
                {rm?.roadmap ? 'Open roadmap →' : 'Build your roadmap →'}
              </Link>
            </Card>
          </>
        )}

        {/* Resume Health / Where You Stand / Issues Found: Overview only
            (2026-07-31 — extended from "hidden on Optimize + Best Fit Jobs"
            to also hide on Job Portal and Portfolio Site, per follow-up). */}
        {tab === 'overview' && (
          <>
            <Card className="order-5 lg:order-none">
              <p className="readout mb-4 text-mist">Resume health</p>
              <div className="flex flex-col gap-3">
                {/* Dual-tone (inverted) restyle 2026-07-31: color follows each
                    bar's own value via scoreBandFor() — the SAME 4-band system
                    as the Score ring above, not lib/dashboard.ts's coarser
                    3-tone `tone` field (still computed there, no longer read
                    here). */}
                {d.health.map((h) => (
                  <div key={h.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate">{h.label}</span>
                      <span className={`font-mono font-semibold ${bandTextClass(h.value)}`}>{h.value}</span>
                    </div>
                    <div className="mt-1">
                      <DualToneBar value={h.value} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Compact — moved here from the Overview tab's own 2-column grid,
                directly under Resume health, matching that card's density. */}
            <Card className="order-6 lg:order-none">
              <p className="readout mb-4 text-mist">Where you stand</p>
              <div className="flex flex-col gap-3">
                {d.stand.map((s) => (
                  <div key={s.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate">{s.label}</span>
                      <span className="font-mono font-semibold text-ink">Top {s.percentile}%</span>
                    </div>
                    <div className="mt-1">
                      <DualToneBar value={s.value} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="order-7 lg:order-none">
              <p className="readout mb-3 text-mist">Issues found</p>
              <div className="flex flex-col gap-2 text-sm">
                {(['critical', 'high', 'medium', 'low'] as Severity[]).map((s) => (
                  <div key={s} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate">
                      <span className={`h-2.5 w-2.5 rounded-full ${SEV[s].dot}`} />
                      {s[0].toUpperCase() + s.slice(1)}
                    </span>
                    <span className="font-mono font-semibold text-ink">{d.counts[s]}</span>
                  </div>
                ))}
              </div>
              {/* Severity distribution strip (dual-tone restyle 2026-07-31) —
                  high+medium fold into one warning segment, matching SEV's
                  own tone mapping above. SegmentedBar renders nothing when
                  there are no issues; the caption is gated the same way. */}
              {d.issues.length > 0 && (
                <>
                  <SegmentedBar
                    className="mt-3"
                    segments={[
                      { tone: 'danger', count: d.counts.critical },
                      { tone: 'warning', count: d.counts.high + d.counts.medium },
                      { tone: 'mist', count: d.counts.low },
                    ]}
                  />
                  <p className="mt-2 text-[11px] text-slate">
                    {d.issues.length} total · {d.counts.critical + d.counts.high} high-priority
                  </p>
                </>
              )}
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-primary/5 p-3">
                <ZapIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <p className="text-xs text-slate">
                  <span className="font-medium text-primary">Improve your score up to {d.gain} points</span>. Fix
                  the issues and apply the suggestions.
                </p>
              </div>
            </Card>
          </>
        )}

        {/* Suggestions — moved here from the Optimize tab's main column to
            fill the space freed up by hiding the 5 cards above. Reads
            straight off `audit` (lib/dashboard.ts doesn't carry
            `suggestions`), mirroring the old Optimize() local `sug`
            variable. Visual redesign 2026-07-30: grouped rows with tinted
            icon tiles + count badges replace the flat monospace chip list —
            see the design canvas "Overview screen visual redesign"
            (Canvas.dc.html, card 1b) this was built from.
            order-8 lg:order-none (renumbered 2026-08-04: sidebar cards now
            run 3-10, after Score=1 and Tabs=2 — see the "MOBILE STACKING
            ORDER" note above the grid container). Never co-renders with the
            other tab-conditional cards, so it just needs to sit after them. */}
        {tab === 'optimize' && audit.suggestions && (
          <SuggestionsCard suggestions={audit.suggestions} role={d.role} className="order-8 lg:order-none" />
        )}

        {/* Portfolio link — directly under Suggestions (2026-07-31). Two
            independent signals: whether the RESUME TEXT mentions a
            portfolio URL (audit.header.website — the AI-extracted "personal
            site/portfolio URL" field, NOT lib/missingContactFields.ts, which
            only reports what's missing) vs whether the user has actually
            GENERATED a hosted portfolio via this app (`portfolioUrl`, same
            `hasPortfolio` lookup as RewritePanel's nudge). order-9 lg:order-none
            for the same mobile-ordering reason as Suggestions above. */}
        {tab === 'optimize' && (
          <PortfolioLinkCard
            resumeUrl={audit.header?.website?.trim() || undefined}
            portfolioUrl={hasPortfolio ? portfolioUrl : undefined}
            onGoToPortfolio={() => setTab('portfolio')}
            className="order-9 lg:order-none"
          />
        )}

        {/* Free-plan upsell — moved here from a full-width banner at the
            bottom of the Optimize tab's main column (2026-07-31). Sits last
            in the sidebar (order-10) so it stacks after Suggestions/Portfolio
            on mobile, never above the Score card. Same `!paid` gate as
            before, just relocated. */}
        {tab === 'optimize' && !paid && (
          <Card className="order-10 lg:order-none">
            <p className="readout mb-3 text-mist">Free plan</p>
            <p className="text-sm leading-relaxed text-slate">
              You&apos;re on the free plan. Paid plans get the full optimization.
            </p>
            <Link
              href="/pricing"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
            >
              Upgrade
            </Link>
          </Card>
        )}

        {/* Honest verdict — desktop only. The sidebar column is `self-start`
            (doesn't stretch to match the main column), and the ATS/Technical/
            Leadership Breakdown additions to Overview made the main column
            much taller, leaving this column visibly short. Appending Honest
            Verdict here fills that leftover space instead of it sitting
            stacked below everything in the main column. Rendered a second
            time below (mobile only, in its original main-column position) —
            same dual-render pattern as `intakeBar` above: cheap since this
            component is pure/presentational with no AI call or side effect. */}
        {tab === 'overview' && (
          <div className="hidden lg:block">
            <HonestVerdict verdict={audit.verdict} stacked hideSummary />
          </div>
        )}
      </aside>

      {/* ============ MAIN ============ */}
      {/* `contents` on mobile for the same reason as <aside> above — its
          Tabs/Content children become direct items of the outer grid so
          they can be ordered relative to <aside>'s Score/sidebar cards.
          Reverts to a real box at `lg` (original desktop markup). */}
      <div className="contents lg:block lg:min-w-0">
        {/* premium identity header + intake bar — desktop position (mobile
            shows them at the very top of the page instead) */}
        <div className="hidden lg:block">
          <HeaderRow header={audit.header} currentRole={currentRole} sideCards={sideCards} />
          {intakeBar}
        </div>

        {/* tabs — on mobile only the ACTIVE tab shows its title; the rest are
            icons, so the bar always fits the screen with no horizontal scroll.
            order-2: second in the mobile stack, right after the Score card. */}
        <SmoothTab
          items={tabs.map(({ id, label, Icon }) => ({ id, label, icon: Icon }))}
          value={tab}
          onChange={(id) => setTab(id as Tab)}
          className="order-2 mb-6 min-w-0 lg:order-none"
        />

        {/* order-last: always the final item in the mobile stack, after every
            Score/Tabs/sidebar card above regardless of which tab is active. */}
        <div className="order-last min-w-0 lg:order-none">
          {tab === 'overview' && (
            <Overview d={d} audit={audit} rawText={rawText} filename={filename} onGoOptimize={() => setTab('optimize')} />
          )}
          {tab === 'optimize' && (
            <Optimize
              audit={audit}
              auditRunId={auditRunId}
              onProfileResumeCreated={onProfileResumeCreated}
              rawText={rawText}
              hasPortfolio={hasPortfolio}
              onGoToPortfolio={() => setTab('portfolio')}
              onGoToMatches={() => setTab('matches')}
            />
          )}
          {tab === 'matches' && <BestFitJobs audit={audit} onGoToJobPortals={() => setTab('linkedin')} />}
          {tab === 'linkedin' && (
            <LinkedInTab
              paid={paid}
              header={audit.header}
              technicalBreakdown={audit.technical_breakdown}
              rawText={rawText}
            />
          )}
          {tab === 'apply' && <ApplyNowTab paid={paid} />}
          {tab === 'portfolio' && <PortfolioTab paid={paid} />}
        </div>
      </div>
    </div>
    </div>
  );
}

/* ---------- OVERVIEW ---------- */

/**
 * Moved here from the Roadmap page (2026-07-17) — the verdict fields
 * (brutal_feedback / ats_verdict / hr_verdict / hiring_manager_verdict) are
 * already part of the SAME audit_runs.content the rest of this page renders;
 * this component is purely presentational and triggers no AI call. Renders
 * nothing for an old/malformed audit that lacks even brutal_feedback, so a
 * legacy row degrades safely instead of showing an empty card.
 */
function HonestVerdict({
  verdict,
  stacked = false,
  hideSummary = false,
  onGoOptimize,
}: {
  verdict: AuditResult['verdict'] | undefined;
  /** Forces the perspective cards to a single column regardless of viewport
   *  width — required when this renders inside the fixed 260px sidebar
   *  column, where a viewport-based `md:grid-cols-3` still fires on wide
   *  screens even though the actual container is far too narrow for 3
   *  columns (confirmed via browser check: text wrapped to ~1 char/line). */
  stacked?: boolean;
  /** Omits the trailing `brutal_feedback` paragraph — used by the desktop
   *  sidebar instance, which shows only the 3 per-audience cards. The
   *  summary itself renders separately via `OverallVerdict` in the main
   *  column. When there are no perspective cards to show either (legacy
   *  audit), this renders nothing at all rather than an empty-looking card. */
  hideSummary?: boolean;
  /** When provided, renders the same "Continue Optimization" CTA as
   *  `OverallVerdict` at the end of the card — used ONLY by `Overview`'s
   *  mobile-only render (2026-08-04 fix: this CTA existed on desktop via
   *  `OverallVerdict` but was missing from the mobile tab content entirely).
   *  The desktop sidebar instance (`hideSummary`) never passes this. */
  onGoOptimize?: () => void;
}) {
  if (!verdict?.brutal_feedback) return null;
  const hasPerspectives = !!(verdict.ats_verdict || verdict.hr_verdict || verdict.hiring_manager_verdict);
  if (hideSummary && !hasPerspectives) return null;
  const perspectives: { title: string; body?: string; Icon: typeof RobotIcon }[] = [
    { title: 'ATS verdict', body: verdict.ats_verdict, Icon: RobotIcon },
    { title: 'HR screen verdict', body: verdict.hr_verdict, Icon: ReviewerIcon },
    { title: 'Hiring manager verdict', body: verdict.hiring_manager_verdict, Icon: DecisionBriefcaseIcon },
  ];
  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink">The honest verdict</h2>
      {hasPerspectives ? (
        <>
          <p className="mt-1 text-sm text-slate">How the three people between you and an offer see this resume.</p>
          <div className={`mt-4 grid gap-4 ${stacked ? '' : 'md:grid-cols-3'}`}>
            {perspectives.map(({ title, body, Icon }) => {
              // A pre-2026-07-09 legacy row omits the key entirely (body is
              // undefined) — no box, same as before. AUDIT_FIELD_UNAVAILABLE
              // means runAudit tried (and retried) to generate this specific
              // perspective and the model still didn't produce it — say so
              // honestly instead of silently rendering nothing.
              if (!body) return null;
              const unavailable = body === AUDIT_FIELD_UNAVAILABLE;
              return (
                <div key={title} className="rounded-xl bg-surface-2 p-4">
                  <Icon className="h-10 w-10 text-primary" />
                  <p className="mt-3 text-sm font-semibold text-primary">{title}</p>
                  <p className={`mt-2 text-xs leading-relaxed ${unavailable ? 'italic text-mist' : 'text-slate'}`}>
                    {unavailable ? 'Not generated for this analysis. Re-run to get this perspective.' : body}
                  </p>
                </div>
              );
            })}
          </div>
          {!hideSummary && <p className="mt-4 text-sm leading-relaxed text-slate">{verdict.brutal_feedback}</p>}
        </>
      ) : (
        !hideSummary && (
          <>
            <p className="mt-3 text-sm leading-relaxed text-slate">{verdict.brutal_feedback}</p>
            <p className="mt-3 text-xs text-mist">
              Re-run your analysis to get separate ATS, HR, and hiring-manager verdicts.
            </p>
          </>
        )
      )}
      {onGoOptimize && <ContinueOptimizationButton onGoOptimize={onGoOptimize} className="mt-5" />}
    </Card>
  );
}

/** Shared "Continue Optimization" CTA — used by both `OverallVerdict`
 *  (desktop, main column) and `HonestVerdict`'s mobile-only `onGoOptimize`
 *  render, so the two call sites can never drift visually. */
function ContinueOptimizationButton({
  onGoOptimize,
  className = '',
}: {
  onGoOptimize: () => void;
  className?: string;
}) {
  return (
    <button
      onClick={onGoOptimize}
      className={`flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark ${className}`}
    >
      Continue Optimization <ChevronRightIcon className="h-4 w-4" />
    </button>
  );
}

/**
 * The overall-verdict summary (`brutal_feedback`), split out of HonestVerdict
 * (2026-07-28) — desktop only, in the main column, its own section separate
 * from Executive Summary. On mobile HonestVerdict keeps rendering the
 * summary inline instead (unsplit), so this component is never mounted below
 * `lg`. See the `hidden lg:block` call site in `Overview`.
 */
function OverallVerdict({
  verdict,
  onGoOptimize,
}: {
  verdict: AuditResult['verdict'] | undefined;
  /** Reuses the pre-existing tab-switch mechanism (ProfileDashboard's
   *  `setTab('optimize')`) — the same one the removed "Next Steps" card's
   *  "Continue Optimization" button called via `onGoOptimize` before that
   *  card was retired earlier tonight. */
  onGoOptimize: () => void;
}) {
  if (!verdict?.brutal_feedback) return null;
  const hasPerspectives = !!(verdict.ats_verdict || verdict.hr_verdict || verdict.hiring_manager_verdict);
  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink">Overall verdict</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate">{verdict.brutal_feedback}</p>
      {!hasPerspectives && (
        <p className="mt-3 text-xs text-mist">
          Re-run your analysis to get separate ATS, HR, and hiring-manager verdicts.
        </p>
      )}
      <ContinueOptimizationButton onGoOptimize={onGoOptimize} className="mt-5" />
    </Card>
  );
}

function Overview({
  d,
  audit,
  rawText,
  filename,
  onGoOptimize,
}: {
  d: ReturnType<typeof buildDashboard>;
  audit: AuditResult;
  rawText?: string;
  filename?: string;
  onGoOptimize: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* Executive summary */}
      <Card>
        <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink">Executive Summary</h2>
        <p className="mt-1.5 text-sm text-slate">Here&apos;s how your resume is performing and what to focus on.</p>

        {/* Compact, purely deterministic ATS keyword scan — isolated component,
            see components/AtsBreakdownCard.tsx + lib/atsKeywordBreakdown.ts.
            Replaces the old Top Strength / Biggest Weakness / Opportunity grid. */}
        <div className="mt-5 flex flex-col gap-4">
          {rawText ? (
            <AtsBreakdownCard
              rawText={rawText}
              domain={audit.profile?.domain}
              topRoles={audit.profile?.top_roles}
              filename={filename}
              yearsExperience={audit.profile?.years_experience}
              level={audit.profile?.level}
            />
          ) : (
            <div className="rounded-xl border border-hairline p-4 text-xs text-mist">
              Resume ATS Breakdown isn&apos;t available for this analysis. Re-run your analysis to see it.
            </div>
          )}
          {/* AI-judged — see components/TechnicalBreakdownCard.tsx,
              components/LeadershipBreakdownCard.tsx. Generated in the SAME
              runAudit() call as everything else on this page. No inline
              AI-vs-deterministic disclosure on this page as of 2026-07-28 —
              that disclosure moved to Terms and Conditions (separate task). */}
          <TechnicalBreakdownCard data={audit.technical_breakdown} />
          <LeadershipBreakdownCard data={audit.leadership_breakdown} rawText={rawText} />
        </div>
      </Card>

      {/* Overall verdict — desktop only, its own section right after
          Executive Summary. On mobile the summary stays inline inside
          HonestVerdict below instead (unsplit), so this never mounts <lg. */}
      <div className="hidden lg:block">
        <OverallVerdict verdict={audit.verdict} onGoOptimize={onGoOptimize} />
      </div>

      {/* Honest verdict — mobile only here (immediately below Executive
          Summary, moved from Roadmap, 2026-07-17), unsplit: 3 cards +
          summary together, exactly as before. On desktop this splits into
          two pieces instead — the 3 cards render inside the sidebar (see
          the `hidden lg:block` render in ProfileDashboard's <aside> above),
          and the summary renders as `OverallVerdict` right above.
          onGoOptimize (2026-08-04 fix): the mobile render was missing the
          "Continue Optimization" CTA that OverallVerdict shows on desktop —
          passing it here renders the same shared button at the end of this
          card, the last thing in the Overview tab's mobile content. */}
      <div className="lg:hidden">
        <HonestVerdict verdict={audit.verdict} onGoOptimize={onGoOptimize} />
      </div>
    </div>
  );
}

/* ---------- OPTIMIZE ---------- */

function Chips({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((k, i) => (
        <span
          key={i}
          className="rounded-full border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
        >
          {k}
        </span>
      ))}
    </div>
  );
}

function SuggestionRows({ items }: { items: string[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div
          key={i}
          className="rounded-lg border border-hairline bg-surface-2/50 px-3 py-2.5 text-xs font-medium leading-snug text-ink transition-colors hover:border-primary/30 hover:bg-primary/5"
        >
          {item}
        </div>
      ))}
    </div>
  );
}

type SuggestionTone = 'info' | 'danger' | 'warning' | 'success';

const SUGGESTION_TILE: Record<SuggestionTone, string> = {
  info: 'bg-info/10 text-info',
  danger: 'bg-danger/10 text-danger',
  warning: 'bg-warning/10 text-warning',
  success: 'bg-success/10 text-success',
};

const SUGGESTION_GROUPS: {
  key: 'keywords' | 'certifications' | 'projects' | 'technologies';
  label: string;
  icon: typeof SearchIcon;
  tone: SuggestionTone;
  render: 'chips' | 'rows';
}[] = [
  { key: 'keywords', label: 'Keywords to add', icon: SearchIcon, tone: 'info', render: 'chips' },
  { key: 'certifications', label: 'Certifications to take', icon: TrophyIcon, tone: 'danger', render: 'rows' },
  { key: 'projects', label: 'Projects to build', icon: RocketIcon, tone: 'warning', render: 'rows' },
  { key: 'technologies', label: 'Technologies to learn', icon: LayersIcon, tone: 'success', render: 'chips' },
];

/** Visual redesign 2026-07-30 of the flat monospace-chip Suggestions list —
 *  grouped rows with tinted icon tiles, a total-count badge, and app-standard
 *  pills/rows. Built from the design canvas "Overview screen visual
 *  redesign" (Canvas.dc.html, card 1b). Purely presentational: reads
 *  straight off `audit.suggestions` (string arrays only), no new data. */
function SuggestionsCard({
  suggestions,
  role,
  className = '',
}: {
  suggestions: NonNullable<AuditResult['suggestions']>;
  role: { title: string; salary: string };
  /** Mobile stacking order in the sidebar's flex column — see the order-N/lg:order-none convention on every other aside Card in this file. Was missing here (pre-existing gap, confirmed on origin/main before tonight's changes), which sorted this card ABOVE the Score card on mobile. */
  className?: string;
}) {
  const groups = SUGGESTION_GROUPS.map((g) => ({ ...g, items: suggestions[g.key] ?? [] })).filter(
    (g) => g.items.length > 0
  );
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  if (!total) return null;

  return (
    <Card className={className}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="readout text-mist">Suggestions</p>
        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">{total}</span>
      </div>
      <p className="mb-4 text-xs leading-relaxed text-slate">
        The additions that will count most for a {role.title} at {role.salary}.
      </p>
      <div className="flex flex-col divide-y divide-hairline">
        {groups.map((g) => {
          const Icon = g.icon;
          return (
            <div key={g.key} className="py-4 first:pt-0 last:pb-0">
              <div className="mb-2.5 flex items-center gap-2">
                <span
                  className={`grid h-[26px] w-[26px] flex-none place-items-center rounded-lg ${SUGGESTION_TILE[g.tone]}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <p className="flex-1 text-sm font-semibold text-ink">{g.label}</p>
                <span className="text-xs font-semibold text-mist">{g.items.length}</span>
              </div>
              {g.render === 'chips' ? <Chips items={g.items} /> : <SuggestionRows items={g.items} />}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

type PortfolioLinkChoice = 'resume' | 'generated';

/**
 * Portfolio link section, sidebar (2026-07-31) — sits directly under
 * SuggestionsCard on the Optimize tab. Reconciles two independent signals:
 * `resumeUrl` (the resume TEXT already mentions a portfolio URL —
 * audit.header.website, the AI-extracted field) vs `portfolioUrl` (the user
 * actually GENERATED a hosted portfolio via this app's own Portfolio
 * feature). When both exist and differ, a pill toggle lets the user pick
 * which one this section treats as "the" link — defaulting to the resume's,
 * never auto-overridden. Deliberately does NOT hook into RewritePanel's
 * missing-field accept-in-place chip system (that state is local to the
 * pre-generation canvas, scoped to the Locked bullet-review workflow) — the
 * "add this to your resume" suggestion here is plain text + a copy-link
 * button, mirroring ProfileExtras.tsx's PortfolioTab "Your site is live" card.
 */
function PortfolioLinkCard({
  resumeUrl,
  portfolioUrl,
  onGoToPortfolio,
  className = '',
}: {
  /** From audit.header.website — the resume's own mentioned portfolio/personal-site URL, if any. */
  resumeUrl?: string;
  /** The user's app-generated portfolio's live URL — only ever set when hasPortfolio is confirmed true. */
  portfolioUrl?: string;
  /** Switches ProfileDashboard's tab state to 'portfolio' — same mechanism as RewritePanel's nudge. */
  onGoToPortfolio?: () => void;
  /** Mobile stacking order in the sidebar's flex column — see the order-N/lg:order-none convention on every other aside Card in this file. Without it this card defaults to CSS order 0, sorting ABOVE the Score card (order-1) on mobile. */
  className?: string;
}) {
  const [choice, setChoice] = useState<PortfolioLinkChoice>('resume');
  const [copied, setCopied] = useState(false);

  const hasResumeUrl = !!resumeUrl;
  const hasGenerated = !!portfolioUrl;

  if (!hasResumeUrl && !hasGenerated) {
    return (
      <Card className={className}>
        <p className="readout mb-3 text-mist">Portfolio</p>
        <p className="text-sm leading-relaxed text-slate">
          Your resume doesn&apos;t mention a portfolio link yet, and you haven&apos;t generated one here.
        </p>
        <button
          onClick={onGoToPortfolio}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
        >
          Generate one using Portfolio
        </button>
      </Card>
    );
  }

  const showToggle = hasResumeUrl && hasGenerated && resumeUrl !== portfolioUrl;
  const activeUrl = showToggle ? (choice === 'resume' ? resumeUrl! : portfolioUrl!) : (resumeUrl ?? portfolioUrl)!;

  async function copy() {
    try {
      await navigator.clipboard.writeText(normalizeUrl(activeUrl));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <Card className={className}>
      <p className="readout mb-3 text-mist">Portfolio</p>

      {showToggle && (
        <div className="mb-3 inline-flex rounded-full border border-hairline p-0.5 text-xs">
          <button
            onClick={() => setChoice('resume')}
            className={`rounded-full px-3 py-1 font-medium transition-colors ${
              choice === 'resume' ? 'bg-primary text-on-primary' : 'text-slate hover:text-primary'
            }`}
          >
            From resume
          </button>
          <button
            onClick={() => setChoice('generated')}
            className={`rounded-full px-3 py-1 font-medium transition-colors ${
              choice === 'generated' ? 'bg-primary text-on-primary' : 'text-slate hover:text-primary'
            }`}
          >
            Generated
          </button>
        </div>
      )}

      <a
        href={normalizeUrl(activeUrl)}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2 rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-xs text-primary hover:border-primary"
      >
        <GlobeIcon className="h-3.5 w-3.5 flex-none" />
        <span className="truncate">{activeUrl.replace(/^https?:\/\//i, '')}</span>
      </a>

      <button
        onClick={copy}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs text-slate hover:border-primary hover:text-primary"
      >
        {copied ? <CheckIcon className="h-3.5 w-3.5 text-success" /> : <CopyIcon className="h-3.5 w-3.5" />}
        {copied ? 'Copied' : 'Copy link'}
      </button>

      {!hasResumeUrl && hasGenerated && (
        <p className="mt-3 text-xs leading-relaxed text-slate">
          This isn&apos;t in your resume text yet. Add it, then re-analyze to reflect it.
        </p>
      )}
    </Card>
  );
}

function Optimize({
  audit,
  auditRunId,
  onProfileResumeCreated,
  rawText,
  hasPortfolio,
  onGoToPortfolio,
  onGoToMatches,
}: {
  audit: AuditResult;
  auditRunId?: string;
  onProfileResumeCreated?: (row: { id: string; filename: string }) => void;
  /** Feeds the pre-generation canvas's missing-contact-field check (lib/atsKeywordBreakdown.ts) — same field ProfileDashboard's Overview already uses, undefined for audits whose resume row predates it. */
  rawText?: string;
  /** Server-derived: true if the user already has a `portfolios` row — feeds RewritePanel's post-generation "you don't have a portfolio yet" nudge. */
  hasPortfolio?: boolean;
  /** Switches ProfileDashboard's own tab state to 'portfolio' — the nudge's CTA. */
  onGoToPortfolio?: () => void;
  /** Switches ProfileDashboard's own tab state to 'matches' (labelled "Best Fit Jobs" in the tab bar) — feeds the mobile-only "See Best Fit Jobs" CTA below, same tab-switch mechanism as onGoToPortfolio. */
  onGoToMatches?: () => void;
}) {
  // `bullets` still feeds RewritePanel's `planned` prop below (the confirm-
  // changes modal) even though the "AI-Powered Improvements" before/after
  // card that used to render them here was removed — Suggestions also moved
  // out, to the sidebar (see the aside in the parent ProfileDashboard,
  // gated `tab === 'optimize'`), filling the space freed by hiding the
  // Target Role / Roadmap / Resume Health / Where You Stand / Issues Found
  // cards on this tab.
  const bullets = audit.improvements?.bullets ?? [];
  const sug = audit.suggestions;
  return (
    <div className="flex flex-col gap-6">
      {/* Create the optimized resume from these findings */}
      {auditRunId && (
        <Card>
          <h2 className="text-lg font-semibold text-ink">Create your optimized resume</h2>
          <p className="mt-1 text-sm text-slate">
            Review, Edit, Accept, Reject, Cancel suggested optimizations, Pick a template. Create a
            Optimized Resume.
          </p>
          <RewritePanel
            auditRunId={auditRunId}
            planned={{
              bullets: buildPlannedBullets(
                bullets.map((bullet) => ({ original: bullet.original, rewritten: bullet.improved })),
                null,
              ),
              keywords: sug?.keywords ?? [],
            }}
            onProfileUpdated={onProfileResumeCreated}
            hasPortfolio={hasPortfolio}
            onGoToPortfolio={onGoToPortfolio}
          />
        </Card>
      )}

      {/* See Best Fit Jobs — mobile only (2026-08-04 fix: this tab had no
          CTA into Best Fit Jobs at all; desktop reaches it via the tab bar
          itself, but the mobile tab bar only shows icons for inactive tabs,
          so this gives mobile users an explicit next step at the end of the
          tab's content). Mirrors BestFitJobs' own "Setup Job portals" card
          below — same heading/description/button shape, switching tabs via
          the same mechanism as onGoToPortfolio. */}
      <div className="lg:hidden">
        <Card>
          <h2 className="text-lg font-semibold text-ink">See Best Fit Jobs</h2>
          <p className="mt-1 text-sm text-slate">
            Roles, industries, and companies your profile is strongest for right now.
          </p>
          <button
            onClick={onGoToMatches}
            className="mt-4 flex-none rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
          >
            See Best Fit Jobs
          </button>
        </Card>
      </div>
    </div>
  );
}

/* ---------- BEST FIT JOBS ---------- */

function BestFitJobs({
  audit,
  onGoToJobPortals,
}: {
  audit: AuditResult;
  /** Switches ProfileDashboard's tab state to 'linkedin' (labelled "Job Portal" in the tab bar — LinkedInTab already renders PortalPicker as a sub-section, see components/ProfileExtras.tsx). Same tab-switch mechanism as onGoToPortfolio. */
  onGoToJobPortals?: () => void;
}) {
  const jm = audit.job_matching;
  const role = audit.profile?.top_roles?.[0] ?? audit.profile?.domain ?? '';
  const years = audit.profile?.years_experience ?? '';
  // Companies come from the analysis itself (role-specific, any industry).
  // Older audits lack the field — fall back to the static tech table.
  const targets = jm?.companies_to_target?.length
    ? jm.companies_to_target
    : targetCompaniesFor(role, years);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <h2 className="text-lg font-semibold text-ink">Best-fit job titles</h2>
        <p className="mt-1 text-sm text-slate">Roles your profile is strongest for right now.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(jm?.titles ?? []).map((t, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-hairline p-3">
              <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
                <BriefcaseIcon className="h-4 w-4" />
              </span>
              <span className="text-sm text-ink">{t}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {([
          ['High-growth paths', jm?.growth_paths],
          ['Industries to target', jm?.industries],
        ] as [string, string[] | undefined][]).map(([label, items]) => (
          <Card key={label}>
            <p className="readout mb-3 text-mist">{label}</p>
            <ul className="flex flex-col gap-2 text-sm text-slate">
              {(items ?? []).map((it, i) => (
                <li key={i} className="flex items-start gap-2">
                  <ChevronRightIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-primary" />
                  {it}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      {/* Companies to target — kept as the last section on this tab. */}
      <Card>
        <h2 className="text-lg font-semibold text-ink">Companies to target</h2>
        <p className="mt-1 text-sm text-slate">
          Top-paying companies for your role and experience, with the pay band you can realistically
          target (India, base + typical stock/bonus).
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {targets.map((t, i) => (
            <a
              key={i}
              href={careerUrl(t.company)}
              target="_blank"
              rel="noreferrer"
              title={`Open ${t.company}'s careers page`}
              className="flex items-center justify-between gap-3 rounded-xl border border-hairline p-3 transition-colors hover:border-primary hover:bg-primary/[0.03]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CompanyLogo company={t.company} className="h-8 w-8" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-sm font-medium text-ink">
                    {t.company}
                    <ChevronRightIcon className="h-3.5 w-3.5 flex-none text-mist" />
                  </p>
                  <p className="truncate text-xs text-slate">{t.level}</p>
                </div>
              </div>
              <span className="flex-none font-mono text-sm font-semibold text-success">{t.pay}</span>
            </a>
          ))}
        </div>
        <p className="mt-3 text-xs text-mist">
          Pay bands are estimates for your role and experience. Actual offers vary by interview
          performance and negotiation.
        </p>
      </Card>

      {/* Setup Job portals — routes to the 'linkedin' tab (labelled "Job
          Portal" in the tab bar), which already renders PortalPicker
          (LinkedIn/Naukri/Indeed/Instahyre/Glassdoor/Monster) as a
          sub-section. Reuses the same tab-switch mechanism as
          onGoToPortfolio, no new navigation built. */}
      <Card>
        <h2 className="text-lg font-semibold text-ink">Setup Job portals for maximum job visibility</h2>
        <p className="mt-1 text-sm text-slate">
          Being discoverable on the right job portals matters as much as applying directly. Set up
          your profiles on LinkedIn, Naukri, Indeed, and more.
        </p>
        <button
          onClick={onGoToJobPortals}
          className="mt-4 flex-none rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
        >
          Setup
        </button>
      </Card>
    </div>
  );
}
