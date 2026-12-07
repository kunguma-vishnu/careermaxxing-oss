'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { AuditResult } from '@/lib/ai';
import ProfileDashboard from '@/components/ProfileDashboard';
import FileUpload from '@/components/kokonutui/file-upload';
import ResumeIntakeForm from '@/components/ResumeIntakeForm';
import { UserIcon, FileIcon, SparkIcon, BookIcon, PhoneIcon, ArrowRightIcon } from '@/components/icons';
import { useLiveCredits, notifyCreditsChanged } from '@/lib/creditsBus';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';
import ConfirmModal from '@/components/ConfirmModal';
import { buildDashboard } from '@/lib/dashboard';
import { trackEvent } from '@/lib/analytics/client';
import LoadingRing from '@/components/LoadingRing';
import { profile as profileContent } from '@/content';
import { AUDIT_STAGES, AUDIT_STAGE_ICONS } from '@/lib/aiLoadingStages';

interface ResumeRow {
  id: string;
  filename: string;
  created_at: string;
}
interface AuditRow {
  id: string;
  content: AuditResult;
  created_at: string;
  resumes: { filename: string } | null;
}

export default function ProfileClient({
  email,
  tier,
  paid,
  hasPortfolio,
  portfolioUrl,
  credits,
  resumes,
  initialAudit,
  initialAuditRawText,
  freeAnalysisUsed,
  initialSystemNotice,
}: {
  email: string;
  /** Display-only plan id (e.g. NavBar badge) — do NOT use this to gate access. */
  tier: string;
  /** Expiry-aware entitlement (lib/entitlement.ts), computed server-side. Use this to gate paid features. */
  paid: boolean;
  /** Server-derived (app/profile/page.tsx): true if a `portfolios` row already exists for this user — feeds the Optimize tab's "you don't have a portfolio yet" nudge. Available free-tier too (portfolios aren't paid-gated), so this is NOT the same signal as `paid`. Undefined means the lookup itself failed (even after retry) — the nudge must never fire on an unconfirmed `false`. */
  hasPortfolio?: boolean;
  /** Server-derived (app/profile/page.tsx): the live `/p/[slug]` URL of the user's app-generated portfolio, from the same `portfolios` row lookup as `hasPortfolio`. Undefined whenever `hasPortfolio` isn't confirmed true. Feeds the Optimize tab's Portfolio link sidebar section. */
  portfolioUrl?: string;
  credits: { balance: number };
  resumes: ResumeRow[];
  initialAudit: AuditRow | null;
  /** Raw text of the resume behind initialAudit — feeds only the isolated ATS
   *  Breakdown panel (lib/atsKeywordBreakdown.ts via components/AtsBreakdownCard.tsx). */
  initialAuditRawText?: string;
  /** True once the user has run their one free profile analysis. */
  freeAnalysisUsed: boolean;
  /** Server-derived (app/profile/page.tsx): set when the user's LATEST resume
   *  signature-matches a system-generated one, so the "already optimized"
   *  banner survives page reloads instead of living only in session state. */
  initialSystemNotice?: { generatedAt?: string; kind?: 'audit' | 'match' } | null;
}) {
  const router = useRouter();
  const [list, setList] = useState(resumes);
  // Deliberately starts at null, never `resumes[0]?.id` — `selected` must
  // reflect an EXPLICIT resume chosen/uploaded in THIS workspace visit, not
  // a fallback to history. Analyzing an already-existing resume from a past
  // session requires uploading (or otherwise explicitly selecting) it again
  // here; a previous audit result being displayed must never by itself
  // enable "Update profile" — see canAnalyze below and
  // app/api/audit/route.ts's server-side resume_required guard.
  const [selected, setSelected] = useState<string | null>(null);
  const [audit, setAudit] = useState<AuditResult | null>(initialAudit?.content ?? null);
  // Feeds only the isolated ATS Breakdown panel — never read by buildDashboard
  // or any other Overview section's logic. Updated alongside `audit` in every
  // branch that sets it (system-generated short-circuit, real analysis,
  // repeat-analysis notice) so the panel always matches what's on screen.
  const [rawText, setRawText] = useState<string | undefined>(initialAuditRawText);
  const [auditRunId, setAuditRunId] = useState<string | null>(initialAudit?.id ?? null);
  const [auditMeta, setAuditMeta] = useState<{ filename: string; created_at: string } | null>(
    initialAudit
      ? { filename: initialAudit.resumes?.filename ?? 'your resume', created_at: initialAudit.created_at }
      : null
  );
  const [freeUsed, setFreeUsed] = useState(freeAnalysisUsed);
  // A resume that's been uploaded but not yet analyzed. Shown as a chip above
  // the Upload box; clicking it discards the pending upload.
  const [pending, setPending] = useState<{ id: string; filename: string } | null>(null);
  // Toggles the empty state between file upload and the guided "No Resume"
  // intake form. Only relevant pre-audit — see EmptyState below.
  const [intakeMode, setIntakeMode] = useState(false);
  // 'upload' while the file is being read/parsed, 'audit' while the analysis
  // is running. Kept distinct (not a single boolean) so the UI can tell the
  // two loading states apart instead of showing "Analyzing…" during an
  // upload that hasn't started analysis yet.
  const [busy, setBusy] = useState<'upload' | 'audit' | null>(null);
  // True the instant a REAL model-backed analysis succeeds (never for the
  // system_generated free short-circuit, 402/409/error exits, or plain
  // uploads) — drives LoadingRing's `complete` prop so it plays its honest
  // jump-to-100%-then-flash before onAnalyzeDone actually clears `busy`.
  // Mirrors Job Matching's `complete={scan?.status === 'completed'}`.
  const [justCompletedAudit, setJustCompletedAudit] = useState(false);
  // Count-up nonce for ProfileDashboard's score ring. Starts at 0, which
  // means "don't animate" — a stored score on a plain page reload must not
  // replay the animation. Bumped once per REAL analysis in onAnalyzeDone,
  // which covers a first-ever analysis and a re-analysis identically.
  const [scoreRunId, setScoreRunId] = useState(0);
  // Successful analysis payload, held here until LoadingRing's success flash
  // finishes. Committing `audit` immediately is what caused the first-ever
  // analysis to look broken: `audit` going truthy instantly swapped
  // EmptyState (and the full-size ring mid-climb) for ProfileDashboard, so
  // the ring vanished before it could ever show 100%. Deferring the commit
  // to onAnalyzeDone keeps whichever view is on screen mounted until the
  // flash completes, then swaps once, with the count-up starting from 0.
  const pendingResultRef = useRef<{
    audit: AuditResult;
    auditRunId: string | null;
    meta: { filename: string; created_at: string };
    rawText: string | undefined;
  } | null>(null);
  // All failures here (upload/parse, credits, server) surface through the
  // ErrorModal only — no inline banner duplicating the same failure.
  const [modal, setModal] = useState<{ kind: ErrorModalKind; detail?: string | null } | null>(null);
  // Repeat-analysis notice (server ALWAYS returns 409 repeat_analysis for an
  // exact-content repeat — see app/api/audit/route.ts; there is no way to
  // charge through it). Purely informational: closing it just displays the
  // stored previous result. Nothing was charged, no model was called.
  const [repeatWarn, setRepeatWarn] = useState<{
    resumeId: string;
    filename?: string;
    prior: { id: string; created_at: string; audit: AuditResult; raw_text?: string };
  } | null>(null);
  // Set while the displayed audit is the stored generation-time plan of a
  // system-generated resume (free short-circuit, audit-sourced) — renders the
  // ProfileDashboard banner with the Roadmap redirect. Seeded server-side
  // (initialSystemNotice) so the banner persists across reloads.
  const [systemNotice, setSystemNotice] = useState<{ generatedAt?: string; kind?: 'audit' | 'match' } | null>(
    initialSystemNotice ?? null
  );
  // System-generated resume whose source was a Job Match (no stored
  // AuditResult to display) — explained in a modal instead of the dashboard.
  const [matchSourceNotice, setMatchSourceNotice] = useState<{ score?: number; summary?: string } | null>(null);
  const liveCredits = useLiveCredits(credits);

  useEffect(() => {
    trackEvent('feature_opened', { feature: 'audit' });
  }, []);

  async function upload(file: File) {
    trackEvent('resume_upload_started');
    setBusy('upload');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/resume', { method: 'POST', body: form });
      // A killed/timed-out function or a network hiccup can return a
      // non-JSON body — never let that throw uncaught, or `setBusy` below
      // never clears and the upload spinner is stuck forever.
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        const msg = data?.error ?? 'Upload failed. Check your connection and try again.';
        trackEvent('resume_upload_failed_client', { status: res.status });
        setModal({ kind: 'parse', detail: msg });
        setBusy(null);
        return;
      }
      const row = { id: data.id, filename: data.filename, created_at: new Date().toISOString() };
      setList((l) => [row, ...l]);
      setSelected(row.id);
      // Resume state changed server-side (a new row exists) — invalidate the
      // Router Cache so other routes (Job Matching, Roadmap) pick up the new
      // resume instead of serving a stale cached RSC payload on next visit.
      router.refresh();
      // NOTE: uploading no longer auto-analyzes. The user reviews, then clicks
      // "Update profile" to run the analysis (which spends credits after the
      // first free run). For the very first-ever upload (no profile yet), we
      // kick the free analysis off automatically so the empty state resolves.
      if (!audit) {
        // run() now owns clearing `busy` itself from here on — deferred
        // until LoadingRing's success flash finishes on a real analysis, or
        // cleared immediately on any error/short-circuit exit. Don't also
        // clear it here, or the ring would vanish before the flash plays.
        await run(row.id, row.filename);
        return;
      }
      setPending({ id: row.id, filename: row.filename });
      setBusy(null);
    } catch {
      trackEvent('resume_upload_failed_client', { status: 0 });
      setModal({ kind: 'server' });
      setBusy(null);
    }
  }

  function discardUpload() {
    if (!pending) return;
    setList((l) => l.filter((r) => r.id !== pending.id));
    // Clears the explicit selection entirely — never falls back to any
    // other resume in `list` (that would just be a different way of
    // deriving eligibility from history). If the user wants to analyze a
    // different resume now, they explicitly upload/select one again.
    setSelected(null);
    setPending(null);
  }

  /** A resume created via the guided "No Resume" intake builder — adopt it
   *  exactly like a fresh upload (see upload() above). If no profile exists
   *  yet, auto-run the one free analysis so the empty state resolves the
   *  same way a first upload does; otherwise stage it as a pending chip for
   *  an explicit "Update profile" click. Unlike adoptCreatedResume (always
   *  free by construction, from an already-generated system resume), this
   *  can be a genuine second-or-later analysis — the normal free-once-then-
   *  charged rule applies exactly as it would for any uploaded file. */
  function onIntakeGenerated(row: { id: string; filename: string }) {
    const entry = { id: row.id, filename: row.filename, created_at: new Date().toISOString() };
    setList((l) => [entry, ...l]);
    setSelected(row.id);
    setIntakeMode(false);
    router.refresh();
    if (!audit) {
      void run(row.id, row.filename);
      return;
    }
    setPending({ id: row.id, filename: row.filename });
  }

  async function run(resumeId?: string, filename?: string, opts?: { auto?: boolean }) {
    const id = resumeId ?? selected;
    if (!id) return;
    // `auto: true` = kicked off by adoptCreatedResume() after "update profile
    // with this resume", not a user click — tracked separately so the
    // analyze_clicked funnel stays a real-click metric.
    trackEvent(opts?.auto ? 'analyze_auto_after_profile_update' : 'analyze_clicked', { first_run: !audit });
    setBusy('audit');
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_id: id }),
      });
      // See upload() above — a killed/timed-out function can return a
      // non-JSON body; never let that throw uncaught here or the "Analyzing…"
      // state is stuck forever.
      const data = await res.json().catch(() => null);
      if (res.status === 402) {
        setModal({ kind: 'credits' });
        setBusy(null);
        return;
      }
      // Exact-content repeat: the server ALWAYS blocks this (409, no charge,
      // no model call, no override) — show the stored previous result in an
      // informational modal with a single Close action.
      if (res.status === 409 && data?.error === 'repeat_analysis' && data?.prior?.audit) {
        setRepeatWarn({ resumeId: id, filename, prior: data.prior });
        setBusy(null);
        return;
      }
      if (!res.ok || !data) {
        const msg = data?.error ?? 'The analysis failed. Check your connection and try again.';
        setModal({ kind: 'server', detail: msg });
        // A credit may have been spent-then-refunded server-side even on
        // failure; refresh the navbar balance either way.
        notifyCreditsChanged();
        setBusy(null);
        return;
      }
      // System-generated resume (signature match): the server short-circuited
      // for FREE — no model call, no credit, no new audit row. Show the
      // stored generation-time plan instead. No LoadingRing flash here (that's
      // reserved for a real model-backed analysis below) — this exits fast.
      if (data.system_generated) {
        setPending(null);
        setSelected(null);
        if (data.source?.kind === 'audit' && data.source.audit) {
          setAudit(data.source.audit);
          setRawText(data.raw_text ?? undefined);
          setAuditRunId(data.source.audit_run_id ?? null);
          setSystemNotice({ generatedAt: data.generated_at, kind: 'audit' });
          const name = filename ?? list.find((r) => r.id === id)?.filename ?? 'your resume';
          setAuditMeta({ filename: name, created_at: data.source.analyzed_at ?? data.generated_at });
        } else {
          // Match-sourced (or the stored plan couldn't be loaded): keep the
          // current dashboard and explain in a modal instead.
          setMatchSourceNotice({ score: data.source?.match_score, summary: data.source?.summary ?? undefined });
        }
        setBusy(null);
        return;
      }
      setSystemNotice(null);
      // Held, NOT committed — see pendingResultRef's declaration. Committing
      // `audit` here would unmount the in-flight ring mid-flash.
      const name = filename ?? list.find((r) => r.id === id)?.filename ?? 'your resume';
      pendingResultRef.current = {
        audit: data.audit,
        auditRunId: data.id ?? null,
        meta: { filename: name, created_at: new Date().toISOString() },
        rawText: data.raw_text ?? undefined,
      };
      setFreeUsed(true);
      setPending(null); // the pending upload is now the analyzed resume
      // Clear the explicit selection too — it's now the analyzed resume, not
      // a new one waiting to be analyzed, so "Update profile" (canAnalyze)
      // must go back to disabled until the user explicitly uploads again.
      // Without this, `selected` stays truthy after success and the button
      // stays clickable, silently re-charging a credit for an identical,
      // deterministic re-run of the same resume.
      setSelected(null);
      notifyCreditsChanged();
      // Profile state changed server-side (new audit_runs row, and — for paid
      // tiers — a freshly upserted profile_optimizations row generated in the
      // SAME audit call server-side, see app/api/audit/route.ts) — invalidate
      // the Router Cache so Job Matching/Roadmap/History/the LinkedIn & Job
      // Portals tabs fetch fresh data on next visit instead of a stale cached
      // RSC payload. LinkedIn/Portals content is no longer generated by a
      // separate client-triggered call here — see docs/AI_USAGE.md.
      router.refresh();
      // Real analysis succeeded — do NOT clear `busy` yet. Flipping this
      // flows into LoadingRing's `complete` prop (see JSX below), which
      // plays its honest jump-to-100%-then-flash, then calls
      // onAnalyzeDone() (below), which is what actually clears `busy`.
      // Mirrors Job Matching's `complete={scan?.status === 'completed'}`.
      setJustCompletedAudit(true);
    } catch {
      setModal({ kind: 'server' });
      notifyCreditsChanged();
      setBusy(null);
    }
  }

  /**
   * Called by LoadingRing once its success flash finishes — see the
   * `setJustCompletedAudit(true)` comment in run() above. This is where the
   * analysis result is actually committed to the UI, so the ring is never
   * unmounted mid-animation, and where the score count-up is armed.
   *
   * The nonce bump covers BOTH entry points with one mechanism: a first-ever
   * analysis (ProfileDashboard mounts for the first time here, already
   * holding a non-zero nonce, so its mount effect animates) and a
   * re-analysis (already mounted, the nonce simply changes). A plain page
   * reload never runs this, so `scoreRunId` stays 0 and the stored score
   * renders instantly — no animation, as agreed.
   */
  function onAnalyzeDone() {
    const result = pendingResultRef.current;
    if (result) {
      setAudit(result.audit);
      setRawText(result.rawText);
      setAuditRunId(result.auditRunId);
      setAuditMeta(result.meta);
      pendingResultRef.current = null;
      setScoreRunId((n) => n + 1);
    }
    setJustCompletedAudit(false);
    setBusy(null);
  }

  /** The ONLY action on the repeat-analysis notice: closing it just displays
   *  the previously stored result. No charge, no request, no override — the
   *  server already made this decision (409); this is purely informational. */
  function repeatClose() {
    const w = repeatWarn;
    setRepeatWarn(null);
    if (!w) return;
    trackEvent('analyze_repeat_shown_prior');
    setAudit(w.prior.audit);
    setRawText(w.prior.raw_text);
    setAuditRunId(w.prior.id);
    setSystemNotice(null);
    const name = w.filename ?? list.find((r) => r.id === w.resumeId)?.filename ?? 'your resume';
    setAuditMeta({ filename: name, created_at: w.prior.created_at });
    setPending(null);
    setSelected(null);
  }

  /** A resume created via RewritePanel's "update profile with this resume" —
   *  adopt it exactly like a fresh upload (selected + pending chip), then
   *  immediately run the analysis on it. That analysis is FREE by
   *  construction: from-rewrite writes the exact canonical text the rewrite's
   *  stored signature hashes (tests/resume-signature.test.ts "update-profile
   *  path exactness"), so /api/audit short-circuits with the stored plan —
   *  zero AI calls, zero credits — and the dashboard reflects the update
   *  right away instead of sitting stale until a manual click. */
  function adoptCreatedResume(row: { id: string; filename: string }) {
    const entry = { id: row.id, filename: row.filename, created_at: new Date().toISOString() };
    setList((l) => [entry, ...l]);
    setSelected(row.id);
    setPending({ id: row.id, filename: row.filename });
    router.refresh();
    void run(row.id, row.filename, { auto: true });
  }

  const priorOverall = repeatWarn ? buildDashboard(repeatWarn.prior.audit).overall : null;

  return (
    <>
      <ErrorModal
        open={!!modal}
        kind={modal?.kind ?? 'server'}
        detail={modal?.detail}
        onClose={() => setModal(null)}
      />
      {repeatWarn && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={repeatClose}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="repeat-analysis-title"
            aria-describedby="repeat-analysis-body"
            className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="repeat-analysis-title" className="text-base font-semibold text-ink">
              You already analyzed this exact resume
            </h3>
            <p id="repeat-analysis-body" className="mt-1.5 text-sm text-slate">
              It scored {priorOverall ?? '—'}/100 on {new Date(repeatWarn.prior.created_at).toLocaleDateString()}. The
              content hasn&apos;t changed, so re-analyzing can&apos;t show any real new improvement. Nothing was
              charged. Here&apos;s the result you already have.
            </p>
            <div className="mt-6 flex items-center justify-end">
              <button
                onClick={repeatClose}
                className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        open={!!matchSourceNotice}
        title="This resume was generated by Careermaxxing"
        body={`No new analysis was run and nothing was charged.${
          typeof matchSourceNotice?.score === 'number'
            ? ` It was created from your Job Match (${matchSourceNotice.score}% match).`
            : ''
        } Wording-level optimization is exhausted for this resume. Further gains need real evidence: projects, measurable outcomes, and interview-ready proof.`}
        confirmLabel="Open your Roadmap"
        cancelLabel="Close"
        onConfirm={() => {
          setMatchSourceNotice(null);
          router.push('/myroadmap');
        }}
        onCancel={() => setMatchSourceNotice(null)}
      />
      <main className="mx-auto max-w-7xl px-6 pt-8">
      {audit ? (
        <ProfileDashboard
          audit={audit}
          rawText={rawText}
          auditRunId={auditRunId ?? undefined}
          paid={paid}
          hasPortfolio={hasPortfolio}
          portfolioUrl={portfolioUrl}
          filename={auditMeta?.filename}
          analyzedAt={auditMeta?.created_at}
          busy={busy}
          analyzeComplete={justCompletedAudit}
          onAnalyzeDone={onAnalyzeDone}
          scoreRunId={scoreRunId}
          nextAnalyzeFree={!freeUsed}
          pendingUpload={pending?.filename}
          // A valid, user-owned resume must be selected before analysis can
          // run — the button itself must reflect this, not just a silent
          // no-op inside run() (see app/api/audit/route.ts's `resume_required`
          // check for the server-side half of this guarantee).
          canAnalyze={!!selected}
          onReanalyze={() => run()}
          onFileSelected={upload}
          onDiscardUpload={discardUpload}
          onProfileResumeCreated={adoptCreatedResume}
          systemNotice={systemNotice}
          sideCards={<ComingSoonCards />}
        />
      ) : (
        <>
          <EmptyState
            busy={busy}
            analyzeComplete={justCompletedAudit}
            onAnalyzeDone={onAnalyzeDone}
            onFileSelected={upload}
            intakeMode={intakeMode}
            onEnterIntakeMode={() => setIntakeMode(true)}
            onExitIntakeMode={() => setIntakeMode(false)}
            onIntakeGenerated={onIntakeGenerated}
          />
          <ComingSoonLinks />
        </>
      )}
      </main>
    </>
  );
}

const COMING_SOON_CARDS = [
  { href: '/workshop', label: 'Workshop', desc: 'Live sessions on resume strategy & interview performance.', Icon: BookIcon, tone: 'primary' as const },
  { href: '/counselling', label: 'Counselling', desc: '1:1 calls to work through your specific situation.', Icon: PhoneIcon, tone: 'success' as const },
];

const COMING_SOON_ICON_TONE: Record<'primary' | 'success', string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success-soft text-success',
};

function ComingSoonCard({
  href,
  label,
  desc,
  Icon,
  tone,
}: (typeof COMING_SOON_CARDS)[number]) {
  return (
    // group/card so the arrow can respond to a hover anywhere on the card,
    // not just on itself.
    <Link
      href={href}
      className="panel panel-interactive focus-ring group/card flex items-center gap-3 p-4"
    >
      <span className={`grid h-9 w-9 flex-none place-items-center rounded-lg ${COMING_SOON_ICON_TONE[tone]}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
          {label}
          {/* Amber "soon" badge (bg-warning-soft/text-warning), not the
              primary purple used elsewhere on this card — matches the
              "Overview screen visual redesign" mockup's SOON
              tag, which is amber (#FDF0DC/#B45309, near-identical to this
              app's existing --warning-soft/--warning tokens). */}
          <span className="readout rounded-full bg-warning-soft px-1.5 py-0.5 text-[9px] text-warning">Soon</span>
        </span>
        {/* Was `truncate`: at this card's 288px width every description was
            cut mid-word on its first line ("Live sessions on resume strat…"),
            so the card never actually said what it was for. Two lines fit the
            full copy without changing the row height in practice. */}
        <span className="mt-0.5 block line-clamp-2 text-xs leading-relaxed text-slate">{desc}</span>
      </span>
      {/* The nudge states the affordance — this card navigates. Transform
          only, so it stays off the main thread, and it inherits the
          reduced-motion and coarse-pointer gating from .panel-interactive's
          siblings via the same media query. */}
      <ArrowRightIcon className="h-4 w-4 flex-none text-mist transition-transform duration-fast ease-out-strong motion-safe:group-hover/card:translate-x-0.5" />
    </Link>
  );
}

/** Rendered inside ProfileDashboard's header row, to the right of the
 * identity/contact card once a profile exists (stacked below it on mobile). */
function ComingSoonCards() {
  return (
    <>
      {COMING_SOON_CARDS.map((card) => (
        <ComingSoonCard key={card.href} {...card} />
      ))}
    </>
  );
}

/** Low-weight discovery point for the two demand-validation "coming soon"
 * pages, shown at the bottom of the empty-state Profile page (no profile
 * card yet to sit beside — see ComingSoonCards for the post-analysis position). */
function ComingSoonLinks() {
  return (
    <div className="mx-auto mt-10 grid max-w-2xl gap-3 sm:grid-cols-2">
      {COMING_SOON_CARDS.map((card) => (
        <ComingSoonCard key={card.href} {...card} />
      ))}
    </div>
  );
}

function EmptyState({
  busy,
  analyzeComplete,
  onAnalyzeDone,
  onFileSelected,
  intakeMode,
  onEnterIntakeMode,
  onExitIntakeMode,
  onIntakeGenerated,
}: {
  busy: string | null;
  analyzeComplete: boolean;
  onAnalyzeDone: () => void;
  onFileSelected: (file: File) => void;
  /** True once the candidate has chosen "Build one instead" over uploading a file. */
  intakeMode: boolean;
  onEnterIntakeMode: () => void;
  onExitIntakeMode: () => void;
  onIntakeGenerated: (row: { id: string; filename: string }) => void;
}) {
  if (intakeMode && busy !== 'audit') {
    // Wider than the plain-upload empty state below (max-w-2xl) — the
    // guided intake form needs room for its two-column form+preview layout
    // on desktop (ResumeIntakeForm).
    return (
      <div className="mx-auto max-w-5xl">
        <ResumeIntakeForm onDone={onIntakeGenerated} onCancel={onExitIntakeMode} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-start gap-3">
        <span className="mt-1 grid h-9 w-9 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
          <UserIcon className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold text-ink">{profileContent.emptyState.heading}</h1>
          <p className="mt-1 text-sm text-slate">{profileContent.emptyState.intro}</p>
        </div>
      </div>

      <div className="panel grid place-items-center px-6 py-16 text-center">
        {busy !== 'audit' && (
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            {busy ? <SparkIcon className="h-6 w-6" /> : <FileIcon className="h-6 w-6" />}
          </span>
        )}
        <p className={`text-lg font-medium text-ink ${busy !== 'audit' ? 'mt-4' : ''}`}>
          {busy === 'upload' ? 'Reading your resume…' : busy === 'audit' ? 'Analyzing your profile…' : 'No profile yet'}
        </p>
        {busy === 'audit' ? (
          <LoadingRing
            stages={AUDIT_STAGES}
            icons={AUDIT_STAGE_ICONS}
            complete={analyzeComplete}
            onDone={onAnalyzeDone}
            className="mt-4"
          />
        ) : (
          <p className="mt-1 max-w-sm text-sm text-slate">{profileContent.emptyState.description}</p>
        )}
        <FileUpload
          variant="compact"
          accept=".pdf,.docx,.txt"
          disabled={!!busy}
          busy={!!busy}
          busyLabel="Working…"
          label={profileContent.emptyState.uploadButton}
          onFileSelected={onFileSelected}
          className="mt-5"
          buttonClassName="flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 font-medium text-on-primary transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
        />
        <span className="mt-3 readout text-mist">{profileContent.emptyState.hint}</span>
        {!busy && (
          <button onClick={onEnterIntakeMode} className="mt-4 text-xs font-medium text-primary hover:text-primary-dark">
            Don&apos;t have a resume? Build one from scratch — free
          </button>
        )}
      </div>
    </div>
  );
}
