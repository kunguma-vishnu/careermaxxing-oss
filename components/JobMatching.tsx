'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { TeachProject } from '@/lib/ai';
import MatchResultView, { type MatchView } from '@/components/MatchResultView';
import TeachResultView from '@/components/TeachResultView';
import RewritePanel, { type ExistingResume } from '@/components/RewritePanel';
import { CREDIT_COSTS, creditBadgeLabel } from '@/lib/pricing';
import { useLiveCredits, notifyCreditsChanged } from '@/lib/creditsBus';
import { buildPlannedBullets, showsResumeCreation, showsInterviewPrep } from '@/lib/matchPlan';
import {
  TargetIcon,
  FileIcon,
  GaugeIcon,
  BookIcon,
  UploadIcon,
  SparkIcon,
  TrashIcon,
  BriefcaseIcon,
  ChevronDownIcon,
  HistoryIcon,
  DownloadIcon,
} from '@/components/icons';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';
import ConfirmModal from '@/components/ConfirmModal';
import Spinner from '@/components/Spinner';
import { trackEvent } from '@/lib/analytics/client';
import LoadingBar from '@/components/LoadingBar';
import StableButtonLabel from '@/components/StableButtonLabel';
import {
  SCAN_STAGES,
  SCAN_STAGE_ICONS,
  URL_SCAN_STAGES,
  URL_SCAN_STAGE_ICONS,
  TEACH_STAGES,
  TEACH_STAGE_ICONS,
} from '@/lib/aiLoadingStages';
import { normalizeForHash } from '@/lib/textNormalize';
import { useMeasuredWidth } from '@/lib/useMeasuredWidth';
import {
  readJobMatchingSession,
  writeJobMatchingSession,
  clearJobMatchingSession,
  clearStaleMatchIdentifiers,
} from '@/lib/jobMatchingSession';
import { jobMatching } from '@/content';

interface Credits {
  balance: number;
}

// A Job Match now has a durable server-side lifecycle (see
// app/api/scan/route.ts / app/api/job-session/route.ts): 'pending' while
// still generating (or while a duplicate/concurrent request is attached to
// an in-flight run), 'completed' with the full MatchView-shaped result, or
// 'failed' with a reason. Only the 'completed' shape actually satisfies
// MatchView — the other two carry just enough to drive the scanning/error UI.
type PendingScan = { id: string; status: 'pending' };
type FailedScan = { id: string; status: 'failed'; error_message?: string | null };
type CompletedScan = MatchView & { id: string; status: 'completed' };
type ScanResult = PendingScan | FailedScan | CompletedScan;

/** How often to poll GET /api/job-session while a match is 'pending' — used both after starting a run and after restoring one still in flight. */
const MATCH_POLL_INTERVAL_MS = 3000;

export default function JobMatching({
  email,
  initialCredits,
  tier,
  initialResume,
}: {
  email: string;
  initialCredits: Credits;
  tier: string;
  /** The user's latest profile resume — reused automatically, no re-upload. */
  initialResume?: { id: string; filename: string; at: string } | null;
}) {
  // Local `credits` used to be the only source of truth here and never saw
  // updates from RewritePanel's "create resume" spend (rendered below, once
  // matched) — the navbar stayed stale until a full reload. Now backed by
  // the shared bus: any spend anywhere (including RewritePanel) broadcasts,
  // and this re-fetches the balance.
  const credits = useLiveCredits(initialCredits);
  // The resume comes from the profile — there is deliberately NO upload here.
  const resume = initialResume ?? null;
  const searchParams = useSearchParams();
  const [job, setJob] = useState<{ id: string; preview: string; title?: string | null; company?: string | null; sourceUrl?: string | null } | null>(
    null
  );
  const [jobUrl, setJobUrl] = useState('');
  const [manualReason, setManualReason] = useState<string | null>(null);
  const [manualText, setManualText] = useState('');
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [teach, setTeach] = useState<{ id: string; projects: TeachProject[] } | null>(null);
  const [resumes, setResumes] = useState<{ standard?: ExistingResume; target_state?: ExistingResume }>({});
  const [busy, setBusy] = useState<string | null>(null);
  // Pins each w-fit trigger-button+LoadingBar column to the button's own
  // measured width, so a longer stage message can never stretch the button
  // via the column's default align-items: stretch — see useMeasuredWidth.
  const [matchBtnRef, matchBtnWidth] = useMeasuredWidth<HTMLButtonElement>();
  const [prepareBtnRef, prepareBtnWidth] = useMeasuredWidth<HTMLButtonElement>();
  // 2026-07-26: which LoadingBar stage list the CURRENT "Run the Match" run
  // uses — URL_SCAN_STAGES only when this exact click will trigger a live
  // server-side URL fetch (no job saved yet, a URL present, no pasted text
  // alongside it); every other path (job already saved, or a pasted-text
  // run) keeps plain SCAN_STAGES, since no fetch happens in those cases.
  const [scanStages, setScanStages] = useState(SCAN_STAGES);
  // Starts TRUE (not false) — see the layout effect below for why. Root
  // cause of the earlier flash-of-empty-form regression: the previous
  // version started `false` and only flipped to `true` inside a plain
  // `useEffect`, which React guarantees runs AFTER the browser has already
  // committed/painted the initial render — so the empty form was genuinely
  // painted for one frame before the effect could react. Defaulting to
  // `true` here means the very first paint (server-rendered HTML and the
  // client's first hydration pass) always agrees on "show the spinner",
  // and the layout effect (which runs BEFORE paint, not after) synchronously
  // resolves it to `false` in the common case (nothing to restore) before
  // the browser ever draws a frame — so most users never see the spinner
  // at all, and nobody sees the form-then-spinner-then-content flash.
  const [restoring, setRestoring] = useState(true);
  // Inline `error` is for field validation only (e.g. pasted job text too
  // short); server/AI/network/credit failures all go through the ErrorModal.
  const [error, setError] = useState<string | null>(null);
  const [outOfCredits, setOutOfCredits] = useState<'match' | 'teach' | null>(null);
  const [modal, setModal] = useState<{ kind: ErrorModalKind; detail?: string | null } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  // Normalized (lib/textNormalize.ts — same algorithm as the Job Match
  // content-hash cache and Profile Analysis's repeat-analysis guard, just
  // client-safe/dependency-free) snapshot of whatever job-posting content
  // the LAST completed match actually ran against. Purely a client-side UX
  // guard (see the `disabled` condition on "Run the Match" below) — never
  // authoritative; the server still decides every charge independently.
  const [matchedContentSnapshot, setMatchedContentSnapshot] = useState<string | null>(null);

  // ---- Accordion chrome (redesign) ----
  // Posting/Resume default OPEN (unlike the imported design's own default
  // for nested content, which starts closed — see below) because a user who
  // just fetched/pasted a posting or just got a fresh match wants to see the
  // card immediately, not re-open it. What DOES follow the imported design's
  // closed-by-default (per its own "all closed by default" note) is the
  // content ONE LEVEL deeper inside each of these: MatchResultView's Major
  // gaps/transformations/readiness/cover letter, and TeachResultView's
  // individual projects (and their sections, nested deeper still) — see
  // TeachResultView.tsx's ProjectCard. "Expand all"/"Collapse all" reaches
  // that nested state by remounting those components (via `key={expandGen}`)
  // with an explicit `startExpanded`, rather than lifting every nested
  // toggle up into this component.
  //
  // Interview Prep's `prepOpen` is DIFFERENT on purpose: it starts CLOSED,
  // because before generation there's nothing to show inside the
  // collapsible body — the "Prepare me" action itself now lives in the
  // always-visible header (see the render below), never inside the
  // collapsible part, so it's reachable whether this is open or closed.
  // The effect below forces it open the moment real content exists (either
  // freshly generated or restored from a previous visit) — deliberate, not
  // incidental, so a future change elsewhere can't silently re-hide it.
  const [postingOpen, setPostingOpen] = useState(true);
  const [resumeOpen, setResumeOpen] = useState(true);
  const [prepOpen, setPrepOpen] = useState(false);
  const [globalExpanded, setGlobalExpanded] = useState<boolean | undefined>(undefined);
  const [expandGen, setExpandGen] = useState(0);

  useEffect(() => {
    if (teach) setPrepOpen(true);
  }, [teach]);

  function expandAll() {
    setGlobalExpanded(true);
    setExpandGen((g) => g + 1);
    setPostingOpen(true);
    setResumeOpen(true);
    setPrepOpen(true);
  }

  function collapseAll() {
    setGlobalExpanded(false);
    setExpandGen((g) => g + 1);
    setPostingOpen(false);
    setResumeOpen(false);
    setPrepOpen(false);
  }

  useEffect(() => {
    trackEvent('feature_opened', { feature: 'job_match' });
  }, []);

  // `resume` comes straight from the `initialResume` prop, which changes
  // whenever this page re-fetches server data (e.g. `router.refresh()` after
  // an upload/re-analyze on the Profile page). A match/teach run tied to the
  // PREVIOUS resume is now stale — clear it rather than showing results for a
  // resume that's no longer the one on the user's profile. The job posting
  // itself is left alone (it's independent of which resume is selected).
  //
  // This effect also fires once on initial mount (same as every effect) —
  // that's fine: the workspace-restore effect below runs independently and,
  // if a persisted/linked match exists, re-populates scan/teach/resumes
  // asynchronously AFTER this mount-time reset, so restoration always wins.
  useEffect(() => {
    setScan(null);
    setTeach(null);
    setResumes({});
    setOutOfCredits(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume?.id]);

  // ---- Workspace persistence: restore on mount ----
  // Source of truth is always the database (see GET /api/job-session) — the
  // client never trusts a locally-cached copy of generated content, only a
  // small persisted identifier (lib/jobMatchingSession.ts). Restore target,
  // in priority order:
  //   1. An explicit ?match=<id> query param — set when the user opens a
  //      past Job Match from History (see HistoryClient's "Open in Job
  //      Matching" link).
  //   2. The last persisted matchRunId (a Job Match already completed).
  //   3. The last persisted jobDescriptionId (a job was saved/processed but
  //      no Job Match has been run against it yet) — this is the path that
  //      was previously missing entirely, which is why a saved-but-unmatched
  //      job never survived navigating away and back.
  // Every path is a single GET to /api/job-session — no AI call, no credit
  // spend, no re-running job-meta extraction, no duplicate job_descriptions
  // row; it only ever re-reads rows that already exist.
  // useLayoutEffect (NOT useEffect) is the actual fix for the flash
  // regression: it runs synchronously right after the DOM is committed but
  // BEFORE the browser paints. For the common case — nothing persisted, no
  // restore needed — this resolves `restoring` back to `false` before any
  // frame is ever drawn, so the form is what's actually painted first, with
  // no interim "spinner" flash either. For the real-restore case, the fetch
  // below is genuinely in flight, so `restoring` staying `true` (the initial
  // state) IS correct — the spinner is the right thing to paint first.
  useLayoutEffect(() => {
    const urlMatchId = searchParams.get('match');

    // Entry from /companies ("Run Job Match" on a specific opening): start a
    // fresh workspace prefilled with that job's URL instead of restoring the
    // previous session. Only the identifiers are dropped — any previous
    // completed match still lives in the database and stays reachable from
    // History. No fetch, no AI call, no credit spend happens here; the user
    // still reviews and submits the match themselves.
    const prefillJobUrl = searchParams.get('jobUrl');
    if (prefillJobUrl && !urlMatchId) {
      clearStaleMatchIdentifiers();
      setJobUrl(prefillJobUrl);
      setRestoring(false);
      return;
    }

    const session = readJobMatchingSession();
    const targetMatchId = urlMatchId || session.matchRunId;
    const targetJobId = !targetMatchId ? session.jobDescriptionId : undefined;

    if (!targetMatchId && !targetJobId) {
      // Nothing saved yet — restore only unsaved job input (pasted text /
      // URL) so an in-progress paste survives a reload. No fetch needed, so
      // resolve `restoring` synchronously right here, before paint.
      if (session.jobUrl) setJobUrl(session.jobUrl);
      if (session.manualText) setManualText(session.manualText);
      setRestoring(false);
      return;
    }

    const query = targetMatchId
      ? `match_run_id=${encodeURIComponent(targetMatchId)}`
      : `job_description_id=${encodeURIComponent(targetJobId!)}`;

    let cancelled = false;
    // Explicit even though `true` is already the initial value — this same
    // effect can re-run later (e.g. opening a different History item's
    // `?match=` without a full navigation), at which point `restoring` may
    // already have settled back to `false` from a previous run.
    setRestoring(true);
    fetch(`/api/job-session?${query}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('not found');
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setJob(data.job);
        setScan(data.scan ?? null);
        setResumes({
          standard: data.resumes?.standard ?? undefined,
          target_state: data.resumes?.target_state ?? undefined,
        });
        setTeach(data.teach ?? null);
        setMatchedContentSnapshot(
          data.scan?.status === 'completed' && data.job?.preview ? normalizeForHash(data.job.preview) : null
        );
        writeJobMatchingSession({
          resumeId: resume?.id,
          jobDescriptionId: data.job.id,
          matchRunId: data.scan?.id,
        });
      })
      .catch(() => {
        if (cancelled) return;
        // Deleted, not owned by this user, or malformed — fail safely: drop
        // the stale identifier and leave the workspace in its fresh state.
        clearStaleMatchIdentifiers();
      })
      .finally(() => {
        if (!cancelled) setRestoring(false);
      });

    return () => {
      cancelled = true;
    };
    // Runs once on mount (and again only if the ?match= param itself
    // changes, e.g. opening a different History item without a full
    // navigation) — never on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // ---- Workspace persistence: persist unsaved job input as the user types ----
  // Only meaningful before a job has been submitted — once `job` exists
  // (whether just-saved or restored) the durable identifier below takes
  // over. Also skipped while a restore is in flight: without this guard,
  // this effect fires on the SAME initial tick as the restore effect above
  // (before its async fetch/setJobUrl calls have flushed into state) and
  // would overwrite the just-read persisted session with the still-stale
  // (empty) `jobUrl`/`manualText` state — a real state-reset risk, not just
  // a theoretical one, since effects in one commit all run against the same
  // pre-update closures.
  useEffect(() => {
    if (job || restoring) return;
    writeJobMatchingSession({ ...readJobMatchingSession(), jobUrl, manualText });
  }, [job, restoring, jobUrl, manualText]);

  // ---- Workspace persistence: persist the durable identifiers once they exist ----
  // Belt-and-suspenders alongside the explicit writeJobMatchingSession call
  // in runMatchFlow (which persists jobDescriptionId the moment POST
  // /api/job returns, per "persist the durable session only after the API
  // returns the saved JD ID") — this additionally keeps the session in
  // sync when `scan`/`resume` change later (Job Match completes, or the
  // profile resume changes).
  useEffect(() => {
    if (!job) return;
    writeJobMatchingSession({
      resumeId: resume?.id,
      jobDescriptionId: job.id,
      matchRunId: scan?.id,
    });
  }, [job, scan?.id, resume?.id]);

  // ---- Poll a still-generating match to completion ----
  // Covers two cases with the same mechanism: (a) this tab started a run and
  // the response came back 'pending' because a duplicate/concurrent request
  // was already in flight, and (b) the mount-restore effect above found a
  // match that was still 'pending' when the user navigated away and came
  // back. Either way: never call POST /api/scan again, never spend another
  // credit — just keep re-reading the database via the same read-only
  // GET /api/job-session restore endpoint until status moves off 'pending'.
  useEffect(() => {
    if (!scan || scan.status !== 'pending') return;
    let cancelled = false;
    const matchRunId = scan.id;
    const interval = setInterval(() => {
      fetch(`/api/job-session?match_run_id=${encodeURIComponent(matchRunId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data?.scan || data.scan.status === 'pending') return;
          setScan(data.scan);
          setResumes({
            standard: data.resumes?.standard ?? undefined,
            target_state: data.resumes?.target_state ?? undefined,
          });
          setTeach(data.teach ?? null);
          if (data.scan.status === 'completed' && job?.preview) {
            setMatchedContentSnapshot(normalizeForHash(job.preview));
          }
          notifyCreditsChanged();
        })
        .catch(() => {
          /* transient network hiccup — the next tick tries again */
        });
    }, MATCH_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan?.id, scan?.status]);

  function requestClearWorkspace() {
    setConfirmClearOpen(true);
  }

  function confirmClearWorkspace() {
    setConfirmClearOpen(false);
    clearJobMatchingSession();
    setJob(null);
    setJobUrl('');
    setManualReason(null);
    setManualText('');
    setScan(null);
    setTeach(null);
    setResumes({});
    setError(null);
    setOutOfCredits(null);
    setModal(null);
    setMatchedContentSnapshot(null);
    trackEvent('job_matching_workspace_cleared');
  }

  // POST /api/scan for an already-saved job description — factored out so
  // both "Run the Match" paths (job already saved, or just parsed a moment
  // ago inside runMatchFlow) share the exact same request/response handling.
  // Caller owns setBusy/setError/try-catch around this. `jobPreviewText` is
  // passed explicitly (rather than read from the `job` state closure) since
  // the inline-fetch-then-match path in runMatchFlow calls this in the same
  // tick as `setJob(newJob)` — the `job` state variable itself hasn't
  // re-rendered yet at that point, so its closure value would still be null.
  // Returns the outcome so callers know whether to keep `busy` set (a
  // genuine 'completed' result — the LoadingBar's success flash, driven by
  // `complete={scan?.status === 'completed'}`, clears busy itself via
  // onDone once that finishes) or clear it immediately (an error already
  // showed its own modal; a 'pending' attach is driven by `scan` state, not
  // `busy`, so nothing depends on busy staying set for it).
  async function performMatch(jobId: string, jobPreviewText: string): Promise<'completed' | 'pending' | 'error'> {
    if (!resume) return 'error';
    trackEvent('job_scan_clicked');
    const res = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resume_id: resume.id, job_description_id: jobId }),
    });
    const data = await res.json().catch(() => null);
    if (res.status === 402) {
      setOutOfCredits('match');
      setModal({ kind: 'credits' });
      return 'error';
    }
    if (!data) {
      setModal({ kind: 'server', detail: 'Job Match failed. Check your connection and try again. Your credit was refunded.' });
      notifyCreditsChanged();
      return 'error';
    }
    // Persist the durable match id THE MOMENT the API returns it —
    // imperative, plain-JS localStorage write, not dependent on this
    // component still being mounted to run a React effect. This is what
    // makes a completed-server-side-but-never-rendered match (the browser
    // navigated away before this fetch resolved) recoverable: even if
    // nothing below this line ever runs against a live component, the
    // identifier is already saved once the response exists.
    if (data.id) {
      writeJobMatchingSession({ resumeId: resume.id, jobDescriptionId: jobId, matchRunId: data.id });
    }
    if (!res.ok) {
      // A 502 with status: 'failed' still carries an id (persisted above)
      // so a later restore shows the recoverable failed state rather than
      // a blank workspace — see the render logic below and
      // app/api/job-session/route.ts.
      const msg = data?.error ?? 'Job Match failed. Check your connection and try again. Your credit was refunded.';
      setModal({ kind: 'server', detail: msg });
      notifyCreditsChanged();
      return 'error';
    }
    if (data.status === 'pending') {
      // A duplicate/concurrent request for this exact resume+job is
      // already generating — attach to it (scanning UI + poll effect
      // above) instead of treating this as a finished result.
      setScan({ id: data.id, status: 'pending' });
      setTeach(null);
      setResumes({});
      return 'pending';
    }
    setScan(data);
    setTeach(null);
    setResumes({});
    setMatchedContentSnapshot(normalizeForHash(jobPreviewText));
    notifyCreditsChanged();
    return 'completed';
  }

  // Client-side UX guard (never authoritative — the server independently
  // decides every charge) against a pointless re-run: reuses the SAME
  // normalization already used by the Job Match content-hash cache and
  // Profile Analysis's repeat-analysis guard (lib/textNormalize.ts), not a
  // new comparison method. Two cases:
  //  1. `job` is already saved and already has a completed match — job rows
  //     are immutable once created, so as long as `job` hasn't been swapped
  //     (see "Use a different posting", which clears `scan`), the content
  //     genuinely hasn't changed.
  //  2. `job` was just cleared (via "Use a different posting") and the user
  //     is retyping into the now-empty input — comparing against the LAST
  //     matched content's snapshot catches the case where they resubmit
  //     byte-identical text, which /api/job would otherwise happily insert
  //     as a brand-new row (it never dedupes) and let this run — and charge
  //     — again for nothing.
  function matchAlreadyCurrent(): boolean {
    if (job) return scan?.status === 'completed';
    if (matchedContentSnapshot === null) return false;
    const typed = (manualText || jobUrl).trim();
    return typed.length > 0 && normalizeForHash(typed) === matchedContentSnapshot;
  }

  // Single user-facing action for the whole "Job & Match" panel. If the job
  // posting isn't saved yet, this parses it first (from the pasted text, or
  // by fetching the URL — 2026-07-26: the separate "Fetch" button was
  // removed; this is now the ONLY action that ever fetches a URL) and then
  // immediately runs the match — one click, one busy state ('match') for
  // both steps. If a job is already saved (restored from a previous visit),
  // this just runs the match. Parsing was never a separately-charged step
  // (see app/api/job/route.ts) — only /api/scan spends CREDIT_COSTS.match,
  // so this never double-charges, and a failed fetch below returns before
  // performMatch is ever called — zero charge on a fetch failure.
  async function runMatchFlow() {
    if (!resume || busy !== null || scan?.status === 'pending' || matchAlreadyCurrent()) return;
    setOutOfCredits(null);
    setError(null);

    if (job) {
      setScanStages(SCAN_STAGES);
      setBusy('match');
      let outcome: 'completed' | 'pending' | 'error' = 'error';
      try {
        outcome = await performMatch(job.id, job.preview);
      } catch {
        setModal({ kind: 'server', detail: 'Job Match failed. Your credit was refunded.' });
        notifyCreditsChanged();
      }
      // 'completed' leaves busy set on purpose — LoadingBar's success flash
      // (complete={scan?.status === 'completed'}) clears it via onDone.
      if (outcome !== 'completed') setBusy(null);
      return;
    }

    const trimmedUrl = jobUrl.trim();
    const trimmedText = manualText.trim();
    if (!trimmedText && !trimmedUrl) {
      setError('Paste the job description, or enter a URL above, then run the match.');
      return;
    }
    if (trimmedText && trimmedText.length < 100) {
      setError('Paste the full job description. That one looks too short.');
      return;
    }

    // A live server-side URL fetch happens THIS run only when there's no
    // pasted text — /api/job only calls fetchJobPosting() when `text` is
    // absent (see its `else if (typeof body.url ...)` branch). Pasted text
    // (with or without a URL alongside it) is parsed directly, no fetch.
    setScanStages(!trimmedText && trimmedUrl ? URL_SCAN_STAGES : SCAN_STAGES);
    setBusy('match');
    setManualReason(null);
    let outcome: 'completed' | 'pending' | 'error' = 'error';
    try {
      const jobRes = await fetch('/api/job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          trimmedText ? { text: manualText, url: trimmedUrl || undefined } : { url: trimmedUrl }
        ),
      });
      const jobData = await jobRes.json().catch(() => null);
      if (!jobRes.ok || !jobData) {
        setModal({ kind: 'server', detail: jobData?.error ?? null });
        return;
      }
      if (!jobData.fetched) {
        // URL-only submission and the fetch failed (walled site, etc.) — the
        // paste zone is already visible, so just point the user at it.
        setManualReason(jobData.reason ?? null);
        setError("We couldn't read that link. Paste the job description below and run the match again.");
        return;
      }
      const newJob = { id: jobData.id, preview: jobData.preview };
      setJob(newJob);
      setScan(null);
      setTeach(null);
      setResumes({});
      writeJobMatchingSession({ resumeId: resume.id, jobDescriptionId: newJob.id });
      outcome = await performMatch(newJob.id, newJob.preview);
    } catch {
      setModal({ kind: 'server' });
    } finally {
      // Same rule as the job-already-saved branch above: 'completed' leaves
      // busy set so LoadingBar's success flash can play before onDone
      // clears it.
      if (outcome !== 'completed') setBusy(null);
    }
  }

  async function runTeach() {
    // Saved/restored Interview Prep already exists for this match — never
    // call the API or spend a credit again; the button itself is disabled
    // for this case too (see the `disabled` prop below), this is
    // defense-in-depth against triggering the click handler some other way.
    if (!scan || teach) return;
    setBusy('teach');
    setOutOfCredits(null);
    // The "Prepare me" trigger lives in the always-visible header (see the
    // render below), not inside the collapsible body — force the body open
    // now so the loading stages (and, on success, the generated content) are
    // immediately visible without a separate click.
    setPrepOpen(true);
    // 'completed' leaves `busy` set on purpose — LoadingBar's success flash
    // (complete={!!teach}) clears it via onDone. Every other outcome clears
    // busy immediately below (an error modal already showed, nothing to flash).
    let outcome: 'completed' | 'error' = 'error';
    try {
      const res = await fetch('/api/teach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ match_run_id: scan.id }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 402) {
        setOutOfCredits('teach');
        setModal({ kind: 'credits' });
      } else if (!res.ok || !data) {
        const msg = data?.error ?? 'Interview Prep failed. Check your connection and try again. Your credit was refunded.';
        setModal({ kind: 'server', detail: msg });
        notifyCreditsChanged();
      } else {
        setTeach({ id: data.id, projects: data.projects });
        notifyCreditsChanged();
        outcome = 'completed';
      }
    } catch {
      setModal({ kind: 'server', detail: 'Interview Prep failed. Your credit was refunded.' });
      notifyCreditsChanged();
    }
    if (outcome !== 'completed') setBusy(null);
  }

  return (
    <>
      <ErrorModal
        open={!!modal}
        kind={modal?.kind ?? 'server'}
        detail={modal?.detail}
        onClose={() => setModal(null)}
      />
      <ConfirmModal
        open={confirmClearOpen}
        title="Start a new job?"
        body="This clears the current Job Matching workspace from this page. Your completed matches, resumes, and Interview Prep will remain available in History."
        confirmLabel="Clear and Try Next Job"
        onConfirm={confirmClearWorkspace}
        onCancel={() => setConfirmClearOpen(false)}
      />
      <main className="mx-auto max-w-4xl px-6 pt-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-1 grid h-9 w-9 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
              <TargetIcon className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold text-ink">{jobMatching.heading}</h1>
              <p className="mt-1 max-w-xl text-sm text-slate">{jobMatching.subheading}</p>
            </div>
          </div>
          <div className="flex flex-none items-center gap-2">
            <Link
              href="/history"
              className="focus-ring pressable flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-slate hover:border-primary hover:text-primary"
            >
              <HistoryIcon className="h-3.5 w-3.5" /> {jobMatching.historyLink}
            </Link>
            {/* Always visible — clears only THIS local workspace (job input,
                Job Match, resumes, Interview Prep shown on this page). Never
                deletes anything from History, never touches credits — the
                database rows this workspace is showing stay exactly as they
                are and remain reachable from History. */}
            {(job || scan) && (
              <button
                onClick={requestClearWorkspace}
                className="focus-ring pressable flex flex-none items-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-slate hover:border-danger hover:text-danger"
              >
                <TrashIcon className="h-3.5 w-3.5" /> {jobMatching.clearWorkspaceButton}
              </button>
            )}
          </div>
        </div>

        {restoring ? (
          // Never show the empty-state form (or any raw "restoring"/"retrying"
          // text) while this resolves — a spinner until we know whether to
          // show the fresh form or a previous result, never both/flickering.
          <div className="flex items-center justify-center py-20">
            <Spinner className="h-8 w-8" />
          </div>
        ) : (
        <>
        {/* Resume validation — no dedicated section/step, resume is used from the profile automatically */}
        {!resume && (
          <div className="mb-6 flex flex-col items-start gap-2 rounded-lg border border-warning/40 bg-warning-soft/50 px-4 py-3">
            <p className="text-sm text-ink">{jobMatching.noResumeNotice}</p>
            <Link
              href="/profile"
              className="focus-ring pressable flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
            >
              <UploadIcon className="h-4 w-4" /> {jobMatching.noResumeCta}
            </Link>
          </div>
        )}

        {/* Sticky jump-nav — pure anchor-scroll chips (the imported design's
            jump-chips are the same: plain `<a href="#id">`, never a "force
            open" toggle) plus Expand all/Collapse all, which DOES reach into
            every accordion via the remount-key trick above. Only shown once
            there's a job to jump around — before that this page is just the
            single-step input panel. */}
        {job && (
          <div className="sticky top-0 z-30 -mx-6 mb-4 bg-bg/95 px-6 py-2.5 backdrop-blur">
            <div className="flex flex-wrap items-center gap-2 border-b border-hairline pb-2.5">
              <nav className="flex flex-1 flex-wrap gap-1.5">
                <a href="#posting" className="focus-ring pressable rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-slate hover:border-primary hover:text-primary">
                  Posting
                </a>
                {scan?.status === 'completed' && (
                  <>
                    <a href="#score" className="focus-ring pressable rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-slate hover:border-primary hover:text-primary">
                      Score
                    </a>
                    <a href="#gaps" className="focus-ring pressable rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-slate hover:border-primary hover:text-primary">
                      Gaps
                    </a>
                    {(scan.project_transformations?.length ?? 0) > 0 && (
                      <a href="#transform" className="focus-ring pressable rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-slate hover:border-primary hover:text-primary">
                        Transformations
                      </a>
                    )}
                    {scan.cover_letter && (
                      <a href="#cover" className="focus-ring pressable rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-slate hover:border-primary hover:text-primary">
                        Cover letter
                      </a>
                    )}
                    {showsResumeCreation(scan.match_band) && (
                      <a href="#resume" className="focus-ring pressable rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-slate hover:border-primary hover:text-primary">
                        Resume
                      </a>
                    )}
                    {showsInterviewPrep(scan.match_band) && (
                      <a href="#prep" className="focus-ring pressable rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-slate hover:border-primary hover:text-primary">
                        Interview prep
                      </a>
                    )}
                  </>
                )}
              </nav>
              {/* <button>, not <span onClick> — as spans these were not
                  reachable by keyboard, were not announced as controls, and
                  had no hover, focus or press state. Same handlers. */}
              <button
                type="button"
                onClick={expandAll}
                className="focus-ring pressable flex-none whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
              >
                {jobMatching.expandAll}
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="focus-ring pressable flex-none whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold text-mist hover:bg-surface-2 hover:text-slate"
              >
                {jobMatching.collapseAll}
              </button>
            </div>
          </div>
        )}

        {/* Job & Match — single-step flow: provide the job (URL fetch or
            paste, both always visible), then one "Run the Match" action
            parses it (if not already saved) and runs the match together —
            one click, one loading state. (create resume + Interview Prep
            appear below once matched, as their own top-level sections)
            2026-07-25: the .scanline-host sweep that used to run here while
            busy === 'match' is removed — LoadingBar is now the sole
            "in progress" indicator for this flow. */}
        <section id="posting" className="panel mb-4 scroll-mt-24">
          {job ? (
            <>
              <button
                type="button"
                onClick={() => setPostingOpen((v) => !v)}
                className="flex w-full items-center gap-4 px-6 py-5 text-left"
              >
                <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
                  <BriefcaseIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[15px] font-bold text-ink">
                      {[job.title, job.company].filter(Boolean).join(' @ ') || 'Job posting saved'}
                    </p>
                    <span className="flex-none rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-success">
                      Scanned
                    </span>
                  </div>
                </div>
                <ChevronDownIcon
                  className={`h-4 w-4 flex-none text-mist transition-transform ${postingOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {postingOpen && (
                <div className="border-t border-hairline px-6 pb-6 pt-5">
                  <p className="text-sm leading-relaxed text-slate">{job.preview}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    {job.sourceUrl && (
                      <a
                        href={job.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="focus-ring text-xs font-medium text-primary hover:underline"
                      >
                        View original posting
                      </a>
                    )}
                    <button
                      onClick={() => {
                        setJob(null);
                        setManualReason(null);
                        setManualText('');
                        // 2026-07-26: also clear jobUrl — leaving the OLD
                        // URL behind meant matchAlreadyCurrent()'s fallback
                        // branch (job is null here) hashed the raw URL
                        // STRING against matchedContentSnapshot (a hash of
                        // the previously FETCHED job text), which can never
                        // match — "Run the Match" would look re-enabled and
                        // could re-fetch/re-charge for byte-identical content
                        // if the user clicked it again without retyping.
                        setJobUrl('');
                        // Bug fix: this used to leave the OLD posting's match,
                        // resume(s), and Interview Prep rendered below the now-
                        // empty input form until a new match completed — a
                        // stale result for a posting that's no longer shown.
                        setScan(null);
                        setTeach(null);
                        setResumes({});
                        setOutOfCredits(null);
                      }}
                      className="focus-ring pressable inline-flex items-center gap-1.5 rounded-lg border border-primary px-3.5 py-2 text-xs font-medium text-primary hover:bg-primary hover:text-on-primary"
                    >
                      <UploadIcon className="h-3.5 w-3.5" /> Use a different posting
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="p-6">
              <p className="readout mb-4 flex items-center gap-2 text-primary">
                <TargetIcon className="h-3.5 w-3.5" /> Job posting
              </p>
              <div className="mb-5 flex flex-col gap-3">
                {/* 2026-07-26: the separate "Fetch" button was removed —
                    "Run the Match" below now fetches this URL inline as
                    part of the same click (see runMatchFlow). No separate
                    preview step; a fetch failure still charges nothing. */}
                <input
                  type="url"
                  placeholder="Paste the job posting URL"
                  value={jobUrl}
                  onChange={(e) => setJobUrl(e.target.value)}
                  className="w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
                />
                {manualReason && (
                  <p className="text-sm text-slate">{manualReason} Paste the job description below instead.</p>
                )}

                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-hairline" />
                  <span className="text-xs font-medium text-mist">OR</span>
                  <span className="h-px flex-1 bg-hairline" />
                </div>

                <label className="flex flex-col gap-2 rounded-lg border-2 border-dashed border-hairline bg-surface-2 p-3 transition-colors focus-within:border-primary hover:border-primary/60">
                  <span className="flex items-center gap-1.5 text-xs text-mist">
                    <FileIcon className="h-3.5 w-3.5 flex-none text-primary" />
                    <span className="font-medium text-ink">Paste</span>
                    <span>· Drop or paste the job description here</span>
                  </span>
                  <textarea
                    rows={6}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    className="w-full resize-none rounded-lg border border-hairline bg-surface px-3 py-2.5 text-left text-sm text-ink outline-none focus:border-primary"
                    placeholder="Paste the full job description here"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="border-t border-hairline px-6 pb-6 pt-5">
            {error && <p className="mb-4 text-sm text-danger">{error}</p>}

            <div className="flex flex-col items-start gap-2">
              {/* w-fit column: the LoadingBar (block-level, fills the
                  wrapper) sizes to exactly the button's width — small bar
                  directly underneath the trigger, per the 2026-07-25 sizing
                  fix, instead of spanning the whole card. Pinned to
                  matchBtnWidth (2026-07-26 width-stability fix): without an
                  explicit width, this column's own w-fit sizing is the max
                  of ALL its children's natural width, button included — a
                  scanStages message longer than the button (align-items:
                  stretch, the default here) would stretch the button along
                  with it. A ref-measured width tracks the button's actual
                  content instead of a number that could go stale. */}
              <div
                className="flex w-fit max-w-full flex-col gap-2"
                style={matchBtnWidth ? { width: matchBtnWidth } : undefined}
              >
                <button
                  ref={matchBtnRef}
                  onClick={runMatchFlow}
                  disabled={!resume || busy !== null || scan?.status === 'pending' || matchAlreadyCurrent()}
                  title={matchAlreadyCurrent() ? 'Already matched. Change the job posting to run again' : undefined}
                  className="focus-ring pressable flex items-center gap-2 self-start rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
                >
                  <GaugeIcon className="h-4 w-4" />
                  <StableButtonLabel
                    current={busy === 'match' || scan?.status === 'pending' ? 'Matching…' : 'Run the Match'}
                    variants={['Matching…', 'Run the Match']}
                  />
                  <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                    {creditBadgeLabel(CREDIT_COSTS.match)}
                  </span>
                </button>
                {busy === 'match' && (
                  <LoadingBar
                    stages={scanStages}
                    icons={scanStages === URL_SCAN_STAGES ? URL_SCAN_STAGE_ICONS : SCAN_STAGE_ICONS}
                    complete={scan?.status === 'completed'}
                    onDone={() => setBusy(null)}
                  />
                )}
              </div>
              {outOfCredits === 'match' && (
                <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
                  <p className="text-xs text-danger">You&apos;re out of credits.</p>
                  <Link href="/pricing" className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-on-primary">
                    Upgrade or top up
                  </Link>
                </div>
              )}
            </div>

            {busy !== 'match' && scan && scan.status === 'pending' && (
              <div className="mt-4 flex flex-col gap-2 rounded-lg border border-hairline bg-surface-2 px-4 py-3 text-sm text-slate">
                {/* Attaching to an already-in-flight duplicate/restored match
                    — driven by `scan` state via the poll effect above, not by
                    `busy` (this tab never started the request), so there's no
                    natural "the real result just arrived" moment to flash a
                    success state from here; it simply shows the real result
                    once the poll effect updates `scan` past 'pending'. No
                    trigger button exists in this box, so the bar takes a
                    fixed button-like width instead of a wrapper match. */}
                <LoadingBar stages={SCAN_STAGES} icons={SCAN_STAGE_ICONS} complete={false} onDone={() => {}} className="w-72 max-w-full" />
                <p className="text-xs text-mist">
                  It&apos;s safe to navigate away; come back any time and this page will pick up the
                  result.
                </p>
              </div>
            )}
            {scan && scan.status === 'failed' && (
              <div className="mt-4 flex flex-col gap-2 rounded-lg border border-danger/40 bg-danger/5 px-4 py-3">
                <p className="text-sm text-danger">
                  {scan.error_message ?? 'Job Match failed. Your credit was refunded, so run it again.'}
                </p>
                <button
                  onClick={() => setScan(null)}
                  className="focus-ring pressable self-start rounded-md border border-danger/40 px-3 py-1 text-xs font-medium text-danger hover:bg-danger/10"
                >
                  Try again
                </button>
              </div>
            )}
          </div>
        </section>

        {scan && scan.status === 'completed' && (
          <div className="mb-4 flex flex-col gap-4">
            <MatchResultView result={scan} startExpanded={globalExpanded} key={expandGen} />

            {/* Below 50% (role_mismatch/not_ready), resume creation is
                intentionally unavailable — see lib/matchPlan.ts's
                showsResumeCreation. Absent match_band (legacy) always
                shows it, same as before this redesign. */}
            {showsResumeCreation(scan.match_band) && (
              <section id="resume" className="panel scroll-mt-24 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setResumeOpen((v) => !v)}
                  className="flex w-full items-center gap-3.5 px-6 py-4 text-left"
                >
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
                    <FileIcon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-ink">Create resume &amp; export</span>
                    <span className="mt-0.5 block text-xs text-mist">
                      Pick a template, then generate a resume tailored to this posting
                    </span>
                  </span>
                  <ChevronDownIcon
                    className={`h-4 w-4 flex-none text-mist transition-transform ${resumeOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {resumeOpen && (
                  <div className="border-t border-hairline px-6 pb-6 pt-4">
                    <RewritePanel
                      matchRunId={scan.id}
                      planned={{
                        bullets: buildPlannedBullets(
                          scan.bullets ?? [],
                          scan.bullet_improvements,
                          scan.project_transformations,
                        ),
                        keywords: scan.keywords_missing ?? [],
                        current_score: scan.match_score,
                        projected_score: scan.tailor_made_projected_score ?? undefined,
                        target_score: 80,
                      }}
                      targetStateEligible={scan.target_state_resume_eligible}
                      existing={resumes}
                      hideHeading
                    />
                  </div>
                )}
              </section>
            )}

            {/* Interview Prep — appears after the match, alongside create
                resume. Same >=50% gating as resume creation above.
                Before generation, the "Prepare me" trigger lives in this
                ALWAYS-VISIBLE header row (never inside the collapsible body
                below) — reachable whether the accordion is open or closed,
                so it's never hidden behind an extra click. Once generated,
                the trigger disappears (nothing left to do here) and the
                body auto-opens to show the content — see the `prepOpen`
                effect near the top of this component. */}
            {showsInterviewPrep(scan.match_band) && (
              <section id="prep" className="panel scroll-mt-24 overflow-hidden">
                {/* 2026-07-26 mobile layout fix: `flex-1 min-w-0` on the text
                    trigger, competing against a `flex-none` action button
                    (Prepare me / DOCX+PDF+chevron), let the browser crush the
                    description column to near-zero width instead of ever
                    wrapping the row — flex-wrap never triggers because
                    min-w-0 always makes shrinking "fit". Stacking vertically
                    below `sm` removes the competition entirely; the Posting/
                    Resume headers above don't have this because their
                    chevron is the only trailing element, never a competing
                    fixed-width button. */}
                <div className="flex w-full flex-col items-start gap-3.5 px-6 py-4 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => teach && setPrepOpen((v) => !v)}
                    className="flex w-full min-w-0 items-center gap-3.5 text-left sm:w-auto sm:flex-1"
                  >
                    <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
                      <BookIcon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[15px] font-bold text-ink">
                        Interview prep
                        {teach && (
                          <span className="rounded-full bg-primary/[0.08] px-2 py-0.5 text-[11px] font-bold text-primary">
                            {teach.projects.length}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-mist">
                        {teach
                          ? 'Defend the projects on your resume. Every project and section stays folded until you open it'
                          : 'How each project on your resume actually works, so you can defend it under questioning'}
                      </span>
                    </span>
                  </button>
                  {/* `teach && busy !== 'teach'` (not just `teach`): the
                      moment setTeach fires, `teach` is truthy but the
                      LoadingBar in the trigger branch below is mid
                      success-flash — switching branches here would unmount
                      it before onDone ever clears `busy`, leaving every
                      button disabled forever. Hold the trigger branch until
                      the flash's onDone resolves busy. */}
                  {teach && busy !== 'teach' ? (
                    <div className="flex w-full flex-none items-center justify-between gap-2 sm:w-auto sm:justify-end">
                      <div className="flex items-center gap-2">
                        <a
                          href={`/api/teach/export?id=${teach.id}&format=docx`}
                          className="focus-ring pressable flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary"
                        >
                          <DownloadIcon className="h-3.5 w-3.5" /> DOCX
                        </a>
                        <a
                          href={`/api/teach/export?id=${teach.id}&format=pdf`}
                          className="focus-ring pressable flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary"
                        >
                          <DownloadIcon className="h-3.5 w-3.5" /> PDF
                        </a>
                      </div>
                      <button type="button" onClick={() => setPrepOpen((v) => !v)} className="flex-none">
                        <ChevronDownIcon
                          className={`h-4 w-4 text-mist transition-transform ${prepOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                    </div>
                  ) : outOfCredits === 'teach' ? (
                    <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 sm:w-auto">
                      <p className="text-xs text-danger">You&apos;re out of credits.</p>
                      <Link href="/pricing" className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-on-primary">
                        Upgrade or top up
                      </Link>
                    </div>
                  ) : (
                    <div
                      className="flex w-fit max-w-full flex-none flex-col gap-2 sm:w-auto"
                      style={prepareBtnWidth ? { width: prepareBtnWidth } : undefined}
                    >
                      {/* w-fit column: LoadingBar sizes to exactly the
                          button's width — small bar directly under the
                          trigger (2026-07-25 sizing fix). Pinned to
                          prepareBtnWidth (2026-07-26 width-stability fix):
                          this is the regression root cause — TEACH_STAGES'
                          "Building your interview questions…" is wider than
                          the button's own reserved content, and without an
                          explicit width this column's w-fit sizing (max of
                          ALL children's natural width) stretches the button
                          along with it via the default align-items: stretch.
                          A ref-measured width tracks the button's actual
                          content instead of a number that could go stale. */}
                      <button
                        ref={prepareBtnRef}
                        onClick={runTeach}
                        disabled={busy !== null}
                        className="focus-ring pressable flex items-center gap-2 self-start rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
                      >
                        <SparkIcon className="h-4 w-4" />
                        <StableButtonLabel
                          current={busy === 'teach' ? 'Preparing…' : 'Prepare me'}
                          variants={['Preparing…', 'Prepare me']}
                        />
                        <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                          {creditBadgeLabel(CREDIT_COSTS.teach)}
                        </span>
                      </button>
                      {busy === 'teach' && (
                        <LoadingBar
                          stages={TEACH_STAGES}
                          icons={TEACH_STAGE_ICONS}
                          complete={!!teach}
                          onDone={() => setBusy(null)}
                        />
                      )}
                    </div>
                  )}
                </div>
                {/* Root cause of the empty-box regression: `prepOpen` can be
                    `true` (set right when the click starts) while there's
                    nothing left to show — a 402/out-of-credits, a server
                    error, or a network failure all leave `busy` cleared and
                    `teach` still null, with nothing resetting `prepOpen`
                    back to `false`. Gating the wrapper itself on "there is
                    actually something to render" (not just "the accordion
                    is open") means this div never mounts as a bordered,
                    padded, empty shell. The loading bar now lives in the
                    always-visible header (under the Prepare me trigger), so
                    this body renders only once real content exists. */}
                {prepOpen && teach && (
                  <div className="border-t border-hairline px-6 pb-6 pt-4">
                    {teach && (
                      <TeachResultView
                        projects={teach.projects}
                        teachRunId={teach.id}
                        startExpanded={globalExpanded}
                        key={expandGen}
                        hideHeading
                      />
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
        </>
        )}
      </main>
    </>
  );
}
