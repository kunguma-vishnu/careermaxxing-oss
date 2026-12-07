'use client';

import { useState } from 'react';
import Link from 'next/link';
import type {
  MatchGap,
  MatchAts,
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
import {
  CheckIcon,
  CopyIcon,
  ChevronDownIcon,
  AlertIcon,
  SparkIcon,
  RefreshIcon,
  ArrowRightIcon,
  TrendingUpIcon,
  FileIcon,
  MailIcon,
  RouteIcon,
} from '@/components/icons';

export interface MatchView {
  match_score: number;
  summary: string;
  gaps?: MatchGap[];
  keywords_missing?: string[];
  ats?: MatchAts;
  bullets: { original: string; rewritten: string; rationale: string }[];
  /** Optional — absent on match runs created before this feature shipped. */
  cover_letter?: CoverLetter | null;
  /** Optional — absent on match runs created before this feature shipped. */
  target_fit_analysis?: TargetFitAnalysis | null;
  /** Optional — absent on match runs created before this feature shipped. */
  bullet_improvements?: BulletImprovement[];
  /** Optional — absent on match runs created before this feature shipped. */
  potential_match?: PotentialMatch | null;

  // ---- shortlist-readiness redesign (2026-07-17) — all optional so a row
  // created before this patch (no match_band at all) safely falls back to
  // the legacy rendering below instead of crashing on missing fields. ----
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
}

const BAND_LABELS: Record<MatchBand, string> = {
  role_mismatch: 'Role mismatch',
  not_ready: 'Not ready yet',
  viable: 'Viable but not competitive',
  strong: 'Strong candidate',
  apply_now: 'Apply now',
};

/** Real 5-band shortlist-readiness system (computeMatchBand: <30/<50/<75/<85/100) expressed as segment widths — mirrors the identical MATCH_BANDS array on the landing page's Job Match glimpse (app/page.tsx). */
const BAND_SEGMENTS: { id: MatchBand; width: number }[] = [
  { id: 'role_mismatch', width: 30 },
  { id: 'not_ready', width: 20 },
  { id: 'viable', width: 25 },
  { id: 'strong', width: 10 },
  { id: 'apply_now', width: 15 },
];

function bandPillTone(score: number): { bg: string; text: string } {
  if (score >= 75) return { bg: 'bg-success-soft', text: 'text-success' };
  if (score >= 50) return { bg: 'bg-warning-soft', text: 'text-warning' };
  return { bg: 'bg-danger-soft', text: 'text-danger' };
}

/**
 * "Match against this job" — the always-visible dark summary card (design's
 * fixed #0F172A card, reproduced here via the bg-ink/text-bg token pair the
 * same way app/page.tsx's landing-page Job Match glimpse already does, so it
 * reads consistently dark in both light and dark site themes). Band/segments
 * only render when `band` is present — legacy (pre-band) rows still get the
 * same polished shell around their score + summary, just without the
 * band-specific pieces they never had data for.
 */
function ScoreCard({
  score,
  band,
  summary,
  gap,
  positioning,
  capability,
}: {
  score: number;
  band?: MatchBand;
  summary: string;
  gap?: string | null;
  positioning: number | null;
  capability: number | null;
}) {
  const pill = bandPillTone(score);
  return (
    <div id="score" className="scroll-mt-24 rounded-[18px] bg-ink px-5 py-6 sm:px-7 sm:py-7">
      <p className="text-lg font-extrabold tracking-tight text-bg sm:text-xl">Match against this job</p>
      <p className="mt-1.5 text-[13px] text-bg/60">
        The read-out for this posting: score, band and what&apos;s holding it back.
      </p>

      <div className="mt-5 rounded-[13px] bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:gap-7">
          <div className="flex-none sm:w-[190px]">
            <p className="leading-none">
              <span className="text-[44px] font-extrabold tracking-tight text-primary">{score}</span>
              <span className="text-sm font-medium text-mist">/100</span>
            </p>
            {band && (
              <span className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold ${pill.bg} ${pill.text}`}>
                {BAND_LABELS[band]}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            {band && (
              <>
                <p className="readout text-mist">Shortlist-readiness band</p>
                <div className="mt-2 flex gap-1.5">
                  {BAND_SEGMENTS.map((seg) => (
                    <div key={seg.id} className="min-w-0 flex-1">
                      <div className={`h-[7px] rounded-full ${seg.id === band ? 'bg-primary' : 'bg-surface-2'}`} />
                      <p
                        className={`mt-1.5 text-[10.5px] leading-snug ${
                          seg.id === band ? 'font-bold text-ink' : 'font-medium text-mist'
                        }`}
                      >
                        {BAND_LABELS[seg.id]}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className={`rounded-[10px] bg-bg px-3.5 py-3 ${band ? 'mt-4' : ''}`}>
              <p className="text-[13px] leading-relaxed text-ink">{summary}</p>
              {gap && (
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate">
                  <span className="font-semibold text-danger">Gap:</span> {gap}
                </p>
              )}
            </div>
          </div>
        </div>

        {(positioning !== null || capability !== null) && (
          <div className="mt-4 flex flex-col gap-2 border-t border-hairline pt-4 sm:flex-row sm:items-center">
            <div className="flex-1 rounded-[10px] bg-bg px-3.5 py-3">
              <p className="readout text-mist">Current evidence</p>
              <p className="mt-1 text-lg font-extrabold text-ink">{score}%</p>
            </div>
            {positioning !== null && (
              <>
                <ArrowRightIcon className="hidden h-3.5 w-3.5 flex-none text-mist sm:block" />
                <div className="flex-1 rounded-[10px] bg-primary/[0.06] px-3.5 py-3">
                  <p className="readout text-primary">After resume positioning</p>
                  <p className="mt-1 text-lg font-extrabold text-primary">{positioning}%</p>
                </div>
              </>
            )}
            {capability !== null && (
              <>
                <ArrowRightIcon className="hidden h-3.5 w-3.5 flex-none text-mist sm:block" />
                <div className="flex-1 rounded-[10px] bg-success-soft px-3.5 py-3">
                  <p className="readout text-success">After completing proof</p>
                  <p className="mt-1 text-lg font-extrabold text-success">{capability}%</p>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-2">
          <TrendingUpIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-indigo" />
          <p className="text-xs leading-relaxed text-bg/60">
            Beyond today&apos;s score, every match estimates two potentials: what truthful rewriting alone could
            reach, and what building real proof could reach. Estimates only, not a guarantee.
          </p>
        </div>
        {band && band !== 'role_mismatch' && band !== 'not_ready' && (
          <div className="flex items-start gap-2">
            <FileIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-indigo" />
            <p className="text-xs leading-relaxed text-bg/60">
              At 50%+ the same run also writes you a tailored resume and a personal cover letter for this job.
              Both are below.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** One row inside the grouped Major gaps / Project transformations / AI readiness card — a "+/−" symbol toggle, matching the imported design exactly (distinct from the chevron used on standalone cards like Cover letter/Create resume). `startExpanded`, when explicitly set, seeds the initial open state — used for the page-level "Expand all/Collapse all" control (see JobMatching.tsx), which remounts this whole tree via a key change rather than reaching into this local state directly. */
function AccordionRow({
  id,
  icon,
  iconBg,
  iconColor,
  title,
  badge,
  trailing,
  defaultOpen,
  startExpanded,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  title: string;
  badge?: { value: string | number; bg: string; color: string } | null;
  trailing?: React.ReactNode;
  defaultOpen: boolean;
  startExpanded?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(startExpanded ?? defaultOpen);
  return (
    <div id={id} className="scroll-mt-24">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3.5 px-5 py-4.5 text-left sm:px-6 sm:py-5"
      >
        <span className={`grid h-9 w-9 flex-none place-items-center rounded-[10px] ${iconBg} ${iconColor}`}>
          {icon}
        </span>
        <span className="flex flex-1 flex-wrap items-center gap-2.5 text-[15px] font-bold tracking-tight text-ink">
          {title}
          {badge && (
            <span
              className={`inline-grid h-5 min-w-[20px] place-items-center rounded-full px-1.5 text-[11px] font-bold ${badge.bg} ${badge.color}`}
            >
              {badge.value}
            </span>
          )}
        </span>
        {trailing}
        <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-hairline text-base font-medium leading-none text-ink">
          {open ? '−' : '+'}
        </span>
      </button>
      {open && <div className="px-5 pb-5 sm:px-6">{children}</div>}
    </div>
  );
}

function InsightsCard({ children }: { children: React.ReactNode }) {
  return <div className="panel divide-y divide-hairline overflow-hidden">{children}</div>;
}

function MajorGapsRow({ gaps, startExpanded }: { gaps: string[]; startExpanded?: boolean }) {
  if (gaps.length === 0) return null;
  return (
    <AccordionRow
      id="gaps"
      icon={<AlertIcon className="h-4 w-4" />}
      iconBg="bg-danger-soft"
      iconColor="text-danger"
      title="Major gaps"
      badge={{ value: gaps.length, bg: 'bg-danger', color: 'text-white' }}
      defaultOpen
      startExpanded={startExpanded}
    >
      <div className="flex flex-col gap-3">
        {gaps.map((g, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-danger" />
            <p className="text-sm leading-relaxed text-ink">{g}</p>
          </div>
        ))}
      </div>
    </AccordionRow>
  );
}

function ProofAssignmentsRow({ items, startExpanded }: { items: ProofAssignment[]; startExpanded?: boolean }) {
  if (items.length === 0) return null;
  return (
    <AccordionRow
      id="proof"
      icon={<RouteIcon className="h-4 w-4" />}
      iconBg="bg-primary/10"
      iconColor="text-primary"
      title="Proof-building assignments"
      badge={{ value: items.length, bg: 'bg-primary', color: 'text-white' }}
      defaultOpen={false}
      startExpanded={startExpanded}
    >
      <div className="flex flex-col gap-3">
        {items.map((p, i) => (
          <div key={i} className="rounded-[10px] border border-hairline p-4">
            <p className="text-sm font-bold text-ink">{p.title}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-slate">{p.what_to_build}</p>
            <p className="mt-2 text-[11.5px] italic text-mist">Evidence required: {p.evidence_required}</p>
          </div>
        ))}
      </div>
    </AccordionRow>
  );
}

/** Unsupported JD requirements shown only as proposed standalone Personal Projects/POCs. */
function TransformationsRow({ items, startExpanded }: { items: ProjectTransformation[]; startExpanded?: boolean }) {
  if (items.length === 0) return null;
  return (
    <AccordionRow
      id="transform"
      icon={<RefreshIcon className="h-4 w-4" />}
      iconBg="bg-primary/10"
      iconColor="text-primary"
      title="Proposed Personal Projects / POCs"
      badge={{ value: items.length, bg: 'bg-primary', color: 'text-white' }}
      defaultOpen={false}
      startExpanded={startExpanded}
    >
      <div className="flex flex-col gap-4">
        {items.map((t, i) => (
          <div key={i} className="rounded-[12px] border border-hairline p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                {i + 1}
              </span>
              <p className="text-[12.5px] leading-relaxed text-slate">
                <span className="font-bold text-ink">Status:</span> Proposed, not yet completed
              </p>
            </div>
            <div className="mt-3.5 grid gap-3 sm:grid-cols-[1fr_1.4fr]">
              <div className="rounded-[10px] bg-danger-soft px-3.5 py-3">
                <p className="readout text-danger">Closes gap</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink">{t.target_gap}</p>
              </div>
              <div className="rounded-[10px] bg-primary/[0.06] px-3.5 py-3">
                <p className="readout text-primary">Do this</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink">{t.recommended_extension}</p>
              </div>
            </div>
            {t.skills_to_apply.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {t.skills_to_apply.map((s, j) => (
                  <span
                    key={j}
                    className="rounded-full bg-primary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
              {t.proof_required.length > 0 && (
                <div>
                  <p className="text-[11.5px] font-bold text-mist">Proof required</p>
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {t.proof_required.map((d, j) => (
                      <span key={j} className="flex items-start gap-1.5 text-xs leading-relaxed text-slate">
                        <CheckIcon className="mt-0.5 h-3 w-3 flex-none text-mist" />
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {t.future_resume_bullets.length > 0 && (
                <div>
                  <p className="text-[11.5px] font-bold text-success">Use only after completion</p>
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {t.future_resume_bullets.map((b, j) => (
                      <p key={j} className="rounded-[9px] bg-success-soft px-3 py-2 text-xs leading-relaxed text-success">
                        {b}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </AccordionRow>
  );
}

const AI_READINESS_LABELS: Record<AIReadiness['status'], string> = {
  ready: 'Ready',
  basic_missing: 'Basic AI knowledge missing',
  role_specific_missing: 'Role-specific AI capability missing',
};

function AIReadinessRow({ readiness, startExpanded }: { readiness: AIReadiness; startExpanded?: boolean }) {
  const isReady = readiness.status === 'ready';
  return (
    <AccordionRow
      id="readiness"
      icon={<SparkIcon className="h-4 w-4" />}
      iconBg="bg-warning-soft"
      iconColor="text-warning"
      title="AI readiness"
      trailing={
        <span
          className={`hidden flex-none rounded-full px-2.5 py-1 text-[11px] font-bold sm:inline-block ${
            isReady ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'
          }`}
        >
          {AI_READINESS_LABELS[readiness.status]}
        </span>
      }
      defaultOpen={false}
      startExpanded={startExpanded}
    >
      <p className="text-sm leading-relaxed text-slate">{readiness.note}</p>
      {!isReady && (
        <Link
          href="/myroadmap"
          className="focus-ring mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          Close this in AI Foundations / Roadmap
          <ArrowRightIcon className="h-3 w-3" />
        </Link>
      )}
    </AccordionRow>
  );
}

/** Editable, copy-pasteable cover letter card — generated in the same Job Scan call, never a second AI request. Its own standalone card (id="cover"), collapsed by default, matching the imported design's separate "Tailored cover letter" section. */
function CoverLetterCard({ letter, startExpanded }: { letter: CoverLetter; startExpanded?: boolean }) {
  const [open, setOpen] = useState(startExpanded ?? false);
  const [text, setText] = useState(letter.full_text);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div id="cover" className="panel scroll-mt-24 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3.5 px-5 py-4 text-left sm:px-6"
      >
        <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
          <MailIcon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-ink">Tailored cover letter</span>
          <span className="mt-0.5 block text-xs text-mist">
            Written only from your resume and this posting. Edit freely before sending
          </span>
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 flex-none text-mist transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="border-t border-hairline px-5 pb-5 pt-4 sm:px-6">
          <textarea
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full resize-y rounded-[10px] border border-hairline bg-surface-2 p-4 text-sm leading-relaxed text-ink outline-none focus:border-primary"
          />
          <div className="mt-2.5 flex items-center justify-end">
            <button
              onClick={copy}
              className="focus-ring pressable flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 text-xs font-semibold text-slate hover:border-primary hover:text-primary"
            >
              {copied ? <CheckIcon className="h-3.5 w-3.5 text-success" /> : <CopyIcon className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy letter'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Legacy current-vs-potential score block (pre-2026-07-17 rows only). Both numbers come straight from the SAME Job Scan response — no extra AI call. */
function PotentialMatchSection({ potential }: { potential: PotentialMatch }) {
  return (
    <div className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3">
        <div>
          <p className="readout text-slate">Current resume match</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{potential.current_score}%</p>
        </div>
        <div>
          <p className="readout text-primary">Estimated potential after improvements</p>
          <p className="mt-1 text-2xl font-extrabold text-primary">{potential.potential_score}%</p>
        </div>
        <div>
          <p className="readout text-success">Potential increase</p>
          <p className="mt-1 text-2xl font-extrabold text-success">+{potential.score_increase} pts</p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate">{potential.explanation}</p>
      {potential.assumptions.length > 0 && (
        <div className="mt-3">
          <p className="readout mb-1 text-slate">Assumptions behind this estimate</p>
          <ul className="ml-4 list-disc text-xs text-slate">
            {potential.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[11px] italic text-mist">
        Estimate only, assuming the suggested improvements are applied. Not a guarantee.
      </p>
    </div>
  );
}

/** Structured role/level/company/team fit — goes beyond ATS keyword matching. */
function TargetFitSection({ fit }: { fit: TargetFitAnalysis }) {
  const targetLine = [
    fit.target_role,
    fit.target_company && `@ ${fit.target_company}`,
    fit.target_team && fit.target_team.toLowerCase() !== 'not stated' && `· ${fit.target_team}`,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="panel p-5 sm:p-6">
      <p className="readout mb-3 text-primary">Role, level &amp; company fit</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[10px] border border-hairline bg-surface-2 p-3">
          <p className="readout text-slate">Target</p>
          <p className="mt-1 text-sm text-ink">{targetLine || '—'}</p>
          <p className="mt-1 text-xs text-slate">Expected level: {fit.expected_level || '—'}</p>
        </div>
        <div className="rounded-[10px] border border-hairline bg-surface-2 p-3">
          <p className="readout text-slate">Current experience strength</p>
          <p className="mt-1 text-sm text-ink">{fit.current_experience_strength}</p>
        </div>
        <div className="rounded-[10px] border border-hairline bg-surface-2 p-3">
          <p className="readout text-slate">Project quality</p>
          <p className="mt-1 text-sm text-ink">{fit.project_quality_assessment}</p>
        </div>
        <div className="rounded-[10px] border border-hairline bg-surface-2 p-3">
          <p className="readout text-slate">Company/team alignment</p>
          <p className="mt-1 text-sm text-ink">{fit.company_team_alignment}</p>
        </div>
      </div>
      {fit.biggest_evidence_gaps.length > 0 && (
        <div className="mt-3">
          <p className="readout mb-2 text-danger">Evidence gaps that remain even after rewriting</p>
          <ul className="ml-4 list-disc text-sm text-slate">
            {fit.biggest_evidence_gaps.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Up to 3 score-ranked, one-source-to-one-output bullet rewrites. */
function BulletImprovementsSection({ items }: { items: BulletImprovement[] }) {
  return (
    <div className="panel p-5 sm:p-6">
      <p className="readout mb-3 text-primary">High-impact bullet rewrites</p>
      <div className="flex flex-col gap-3">
        {items.map((b, i) => (
          <div key={i} className="rounded-[10px] border border-hairline bg-surface-2 p-4">
            <p className="readout mb-1 text-slate">From</p>
            <p className="text-sm text-slate">{b.source_context}</p>
            <p className="readout mb-1 mt-3 text-primary">Rewritten</p>
            <p className="text-sm text-ink">{b.rewritten_bullet}</p>
            <p className="mt-2 text-xs italic text-slate">{b.why_it_is_stronger}</p>
            {b.matched_requirements.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {b.matched_requirements.map((r, j) => (
                  <span
                    key={j}
                    className="rounded-full bg-primary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function GapsSection({ gaps }: { gaps: MatchGap[] }) {
  if (gaps.length === 0) return null;
  return (
    <div id="gaps" className="panel scroll-mt-24 p-5 sm:p-6">
      <p className="readout mb-3 text-danger">What&apos;s missing</p>
      <div className="flex flex-col gap-2">
        {gaps.map((g, i) => (
          <div key={i} className="rounded-[10px] border border-hairline bg-surface-2 p-3">
            <div className="flex items-center gap-2">
              <span className={`readout ${g.status === 'missing' ? 'text-danger' : 'text-warning'}`}>
                {g.status}
              </span>
              <span className="text-sm font-medium text-ink">{g.requirement}</span>
            </div>
            <p className="mt-1 text-xs text-slate">{g.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function KeywordsSection({ keywords }: { keywords: string[] }) {
  if (keywords.length === 0) return null;
  return (
    <div className="panel p-5 sm:p-6">
      <p className="readout mb-3 text-primary">Keywords to add (if you truly have them)</p>
      <div className="flex flex-wrap gap-2">
        {keywords.map((k, i) => (
          <span key={i} className="rounded-full bg-primary/[0.08] px-2.5 py-1 text-xs font-semibold text-primary">
            {k}
          </span>
        ))}
      </div>
    </div>
  );
}

function AtsSection({ ats }: { ats: MatchAts }) {
  if (ats.spelling.length === 0 && ats.issues.length === 0) return null;
  return (
    <div className="panel p-5 sm:p-6">
      <p className="readout mb-3 text-slate">ATS checks</p>
      <div className="flex flex-col gap-2">
        {ats.spelling.map((s, i) => (
          <p key={`s${i}`} className="text-sm">
            <span className="text-danger line-through">{s.found}</span>
            <span className="text-slate"> → </span>
            <span className="text-primary">{s.suggestion}</span>
            <span className="ml-2 readout text-slate">spelling</span>
          </p>
        ))}
        {ats.issues.map((issue, i) => (
          <p key={`i${i}`} className="text-sm text-slate">
            <span className="mr-2 text-warning">▲</span>
            {issue}
          </p>
        ))}
      </div>
    </div>
  );
}

function BulletsSection({ bullets }: { bullets: MatchView['bullets'] }) {
  return (
    <div className="panel p-5 sm:p-6">
      <p className="readout mb-3 text-primary">Rewritten bullets</p>
      <div className="flex flex-col gap-4">
        {bullets.map((b, i) => (
          <div key={i} className="rounded-[10px] border border-hairline bg-surface-2 p-4">
            <p className="readout mb-1 text-slate">Original</p>
            <p className="text-sm text-slate">{b.original}</p>
            <p className="readout mb-1 mt-3 text-primary">Rewritten</p>
            <p className="text-sm text-ink">{b.rewritten}</p>
            <p className="mt-2 text-xs italic text-slate">{b.rationale}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 50%+ (viable / strong / apply_now) — the compact shortlist-readiness view: score card, up to 3 major gaps, AI readiness, up to 2 project transformations (proof required + future resume bullets), and the cover letter. Deliberately does NOT render the old exhaustive "Rewritten bullets" list, the curated bullet-improvements list, or the 4-part target-fit breakdown — those are gone from new generation entirely (see runMatch/MATCH_SYSTEM). "Create Resume"/"Prepare me" actions render OUTSIDE this component (JobMatching.tsx/HistoryClient.tsx), unaffected by this view. */
function ReadyBandView({ result, startExpanded }: { result: MatchView; startExpanded?: boolean }) {
  const hasGaps = (result.major_gaps ?? []).length > 0;
  const hasTransform = (result.project_transformations ?? []).length > 0;
  const hasReadiness = !!result.ai_readiness;

  return (
    <div className="flex flex-col gap-4">
      <ScoreCard
        score={result.match_score}
        band={result.match_band}
        summary={result.summary}
        gap={result.major_gaps?.[0]}
        positioning={result.resume_positioning_potential ?? null}
        capability={result.capability_potential_after_proof ?? null}
      />
      {(hasGaps || hasTransform || hasReadiness) && (
        <InsightsCard>
          <MajorGapsRow gaps={result.major_gaps ?? []} startExpanded={startExpanded} />
          <TransformationsRow items={result.project_transformations ?? []} startExpanded={startExpanded} />
          {result.ai_readiness && <AIReadinessRow readiness={result.ai_readiness} startExpanded={startExpanded} />}
        </InsightsCard>
      )}
      {result.cover_letter && <CoverLetterCard letter={result.cover_letter} startExpanded={startExpanded} />}
    </div>
  );
}

/** Below 30% — minimal output only: score, verdict, up to 3 gaps, AI readiness, a Roadmap CTA. No bullets/cover letter/resume/Interview Prep — this band never even renders RewritePanel/TeachResultView (see lib/matchPlan.ts's showsResumeCreation/showsInterviewPrep, used by JobMatching.tsx/HistoryClient.tsx). */
function RoleMismatchCard({ result, startExpanded }: { result: MatchView; startExpanded?: boolean }) {
  const hasGaps = (result.major_gaps ?? []).length > 0;
  const hasReadiness = !!result.ai_readiness;
  return (
    <div className="flex flex-col gap-4">
      <ScoreCard
        score={result.match_score}
        band={result.match_band}
        summary={result.summary}
        gap={result.major_gaps?.[0]}
        positioning={null}
        capability={null}
      />
      {(hasGaps || hasReadiness) && (
        <InsightsCard>
          <MajorGapsRow gaps={result.major_gaps ?? []} startExpanded={startExpanded} />
          {result.ai_readiness && <AIReadinessRow readiness={result.ai_readiness} startExpanded={startExpanded} />}
        </InsightsCard>
      )}
      <Link
        href="/myroadmap"
        className="focus-ring pressable inline-flex w-fit items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-dark"
      >
        Go to Roadmap and Upskill
      </Link>
    </div>
  );
}

/** 30-49% — proof-building guidance, no resume/cover-letter/Interview-Prep-enabling content. */
function NotReadyCard({ result, startExpanded }: { result: MatchView; startExpanded?: boolean }) {
  const hasGaps = (result.major_gaps ?? []).length > 0;
  const hasProof = (result.proof_assignments ?? []).length > 0;
  const hasReadiness = !!result.ai_readiness;
  return (
    <div className="flex flex-col gap-4">
      <ScoreCard
        score={result.match_score}
        band={result.match_band}
        summary={result.summary}
        gap={result.major_gaps?.[0]}
        positioning={null}
        capability={result.capability_potential_after_proof ?? null}
      />
      {(hasGaps || hasProof || hasReadiness) && (
        <InsightsCard>
          <MajorGapsRow gaps={result.major_gaps ?? []} startExpanded={startExpanded} />
          <ProofAssignmentsRow items={result.proof_assignments ?? []} startExpanded={startExpanded} />
          {result.ai_readiness && <AIReadinessRow readiness={result.ai_readiness} startExpanded={startExpanded} />}
        </InsightsCard>
      )}
      <Link
        href="/myroadmap"
        className="focus-ring pressable inline-flex w-fit items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-dark"
      >
        Go to Roadmap / Project Build Sprint
      </Link>
    </div>
  );
}

function BandedMatchView({ result, startExpanded }: { result: MatchView; startExpanded?: boolean }) {
  if (result.match_band === 'role_mismatch') return <RoleMismatchCard result={result} startExpanded={startExpanded} />;
  if (result.match_band === 'not_ready') return <NotReadyCard result={result} startExpanded={startExpanded} />;
  return <ReadyBandView result={result} startExpanded={startExpanded} />;
}

/* ==================== legacy (pre-2026-07-17) rendering ==================== */

/**
 * Every match_runs row created before this patch has no `match_band` field
 * at all — MatchResultView (below) dispatches those straight here, UNCHANGED
 * in DATA/behavior from how this component rendered before the redesign (same
 * fields, same order, same optional-field guards), just restyled onto the
 * current design system so a user re-opening an old result from History sees
 * the same content in today's visual language. Never retroactively apply
 * band-gating to old rows.
 */
function LegacyMatchView({ result, startExpanded }: { result: MatchView; startExpanded?: boolean }) {
  const gaps = result.gaps ?? [];
  const keywords = result.keywords_missing ?? [];
  const ats = result.ats ?? { spelling: [], issues: [] };
  const bulletImprovements = result.bullet_improvements ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ScoreCard score={result.match_score} summary={result.summary} positioning={null} capability={null} />

      {/* Current vs potential score (optional: absent on pre-feature or malformed runs) */}
      {result.potential_match && <PotentialMatchSection potential={result.potential_match} />}

      {/* Role/level/company/team fit (optional: absent on pre-feature or malformed runs) */}
      {result.target_fit_analysis && <TargetFitSection fit={result.target_fit_analysis} />}

      {/* 1 — What's missing, first */}
      <GapsSection gaps={gaps} />

      {/* 2 — Keywords to add */}
      <KeywordsSection keywords={keywords} />

      {/* 3 — ATS & spelling checks */}
      <AtsSection ats={ats} />

      {/* High-impact bullet rewrites (optional: absent on pre-feature or malformed runs) — a
          smaller, higher-signal selection distinct from the exhaustive list below. */}
      {bulletImprovements.length > 0 && <BulletImprovementsSection items={bulletImprovements} />}

      {/* 4 — Rewritten bullets (exhaustive, unchanged) */}
      <BulletsSection bullets={result.bullets} />

      {/* 5 — Tailored cover letter (optional: absent on pre-feature or malformed runs) */}
      {result.cover_letter && <CoverLetterCard letter={result.cover_letter} startExpanded={startExpanded} />}
    </div>
  );
}

/**
 * `startExpanded` is optional and purely additive — when omitted (every
 * existing call site: HistoryClient.tsx, ProfileDashboard.tsx) every
 * accordion below falls back to its own sensible default (Major gaps open,
 * everything else closed), identical to previous behavior. JobMatching.tsx's
 * page-level "Expand all/Collapse all" passes it explicitly AND changes this
 * component's `key`, so the whole tree remounts with every accordion's local
 * state re-seeded from the new value.
 */
export default function MatchResultView({ result, startExpanded }: { result: MatchView; startExpanded?: boolean }) {
  if (result.match_band) return <BandedMatchView result={result} startExpanded={startExpanded} />;
  return <LegacyMatchView result={result} startExpanded={startExpanded} />;
}
