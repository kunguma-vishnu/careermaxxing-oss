'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { AuditResult } from '@/lib/ai';
import { SUPPORTED_ROLES, SKILL_LEVELS, getRoleConfig } from '@/lib/roadmap/roles';
import { suggestedTargets } from '@/lib/data/targetCompanies';
import CompanyLogo from '@/components/CompanyLogo';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';
import { RouteIcon, AlertIcon } from '@/components/icons';
import type { RoadmapApiState } from './types';
import LoadingBar from '@/components/LoadingBar';
import StableButtonLabel from '@/components/StableButtonLabel';
import { ROADMAP_STAGES, ROADMAP_STAGE_ICONS } from '@/lib/aiLoadingStages';
import { useMeasuredWidth } from '@/lib/useMeasuredWidth';

/** Shown before a regeneration — clearing saved practice evidence is
 *  destructive, so this confirms with the user first rather than silently
 *  wiping it (see app/api/roadmap/route.ts POST, which always clears
 *  roadmap_evidence on regeneration). Not shown for first-time generation
 *  (no `existing` roadmap), since there is nothing to lose yet. */
function RegenConfirmModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="regen-confirm-title"
        className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-10 w-10 flex-none place-items-center rounded-full bg-warning/10 text-warning">
            <AlertIcon className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h3 id="regen-confirm-title" className="text-base font-semibold text-ink">
              Rebuild your roadmap?
            </h3>
            <p className="mt-1.5 text-sm text-slate">
              This replaces your current 30-day plan and clears your saved practice evidence and streak
              progress: completed days, drafts, and everything on the contribution calendar. This can&apos;t
              be undone.
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button onClick={onCancel} className="text-sm text-slate hover:text-ink">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
          >
            Yes, rebuild
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * First-time (and rebuild) onboarding for the dual 30-day roadmap. Fast and
 * visually flat by design: only 3 inputs — target role (fixed 12-role
 * catalog, lib/roadmap/roles.ts), target company, and 4 role-specific skill
 * self-ratings. Experience level is derived server-side from the candidate's
 * latest audit (not asked here); time-per-day is fixed at 2 hours for
 * everyone (not a user input) — see app/api/roadmap/route.ts.
 */
/** How often the attach-and-poll loop re-reads GET /api/roadmap while a generation started elsewhere (another tab, or this tab before a navigate-away) is still in flight. Matched to the real generation time (~30-60s total): frequent enough to feel live, far from hammering. */
const ROADMAP_POLL_INTERVAL_MS = 5000;
/** Hard stop for the poll loop — the generation lock goes stale (reclaimable) at 3 minutes (lib/generationLock.ts), so anything still "generating" past this is a crashed attempt; give a margin over that, then surface a retryable error instead of polling forever. */
const ROADMAP_POLL_TIMEOUT_MS = 4 * 60 * 1000;

export default function RoadmapOnboarding({
  audit,
  existing,
  onDone,
  initialGenerating,
}: {
  audit: AuditResult;
  existing?: { role_id: string; target_company: string; skill_ratings: Record<string, string> };
  onDone: (next: RoadmapApiState) => void;
  /** True when GET /api/roadmap reported a generation already in flight at mount (navigate-away-and-return, or a second tab) — this component then attaches and polls for the result instead of showing the idle form. */
  initialGenerating?: boolean;
}) {
  const [roleId, setRoleId] = useState(existing?.role_id ?? '');
  const [company, setCompany] = useState(existing?.target_company ?? '');
  const [ratings, setRatings] = useState<Record<string, string>>(existing?.skill_ratings ?? {});
  // Starts TRUE when a generation is already in flight (navigate-away-and-
  // return): the mount-attach below runs in a plain useEffect, which fires
  // AFTER the first paint — starting `false` painted the idle intake form
  // for a frame before the LoadingBar appeared (same flash class as the
  // Job Matching restore bug). Initializing from the prop means the very
  // first paint already shows the generating state.
  const [busy, setBusy] = useState(!!initialGenerating);
  // Pins the "Build my roadmap" w-fit column to the button's own measured
  // width — see useMeasuredWidth.
  const [buildBtnRef, buildBtnWidth] = useMeasuredWidth<HTMLButtonElement>();
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ kind: ErrorModalKind; detail?: string | null } | null>(null);
  const [confirmingRebuild, setConfirmingRebuild] = useState(false);
  // The real `onDone` PROP (parent callback) swaps this whole component out
  // for the real roadmap view the instant it's called — which would unmount
  // LoadingBar before its success flash ever gets to play. So the fetched
  // result is held here first; only LoadingBar's OWN onDone (fired after the
  // flash) actually calls the parent's onDone with it.
  const [pendingResult, setPendingResult] = useState<RoadmapApiState | null>(null);
  // Cancels the attach-and-poll loop on unmount so a navigated-away tab
  // never keeps polling in the background.
  const pollCancelledRef = useRef(false);
  useEffect(() => {
    return () => {
      pollCancelledRef.current = true;
    };
  }, []);

  const role = getRoleConfig(roleId);
  const suggestions = useMemo(
    () => suggestedTargets(role?.label ?? audit.profile?.top_roles?.[0] ?? audit.profile?.domain ?? ''),
    [role, audit]
  );

  /**
   * Attach to a generation THIS request didn't start (409 from POST, or
   * `initialGenerating` at mount): read-only GET polling until the lock
   * clears, then treat a roadmap row newer than `baselineGeneratedAt` as the
   * successful result — never re-POSTs, so it can never double-generate or
   * double-clear evidence. Mirrors Job Match's attach-to-pending pattern.
   */
  async function attachToInFlightGeneration() {
    setBusy(true);
    setError(null);
    setPendingResult(null);
    const startedAt = Date.now();
    let baselineGeneratedAt: string | null | undefined;
    while (!pollCancelledRef.current) {
      if (Date.now() - startedAt > ROADMAP_POLL_TIMEOUT_MS) {
        setModal({ kind: 'generic', detail: 'The roadmap generation is taking unusually long. It may have failed. Try generating again.' });
        setBusy(false);
        return;
      }
      try {
        const res = await fetch('/api/roadmap');
        const data = res.ok ? ((await res.json()) as RoadmapApiState) : null;
        if (pollCancelledRef.current) return;
        if (data) {
          // First successful read establishes the baseline — a result only
          // counts once generated_at moves PAST whatever already existed
          // when we attached (null baseline = first-ever generation).
          if (baselineGeneratedAt === undefined) baselineGeneratedAt = data.generating ? data.generated_at : undefined;
          const isNewResult = data.roadmap && data.generated_at && data.generated_at !== baselineGeneratedAt;
          if (!data.generating && isNewResult) {
            setPendingResult(data);
            return;
          }
          if (!data.generating && baselineGeneratedAt !== undefined && !isNewResult) {
            // Lock cleared but no new roadmap appeared — the in-flight
            // generation failed server-side (its own tab got the error).
            setModal({ kind: 'generic', detail: 'The roadmap generation did not complete. Try generating again.' });
            setBusy(false);
            return;
          }
          if (!data.generating && baselineGeneratedAt === undefined) {
            // Attached on a stale signal (generation already over before our
            // first read). If a roadmap exists at all, hand it to the parent;
            // otherwise fall back to the idle form.
            if (data.roadmap) {
              setPendingResult(data);
            } else {
              setBusy(false);
            }
            return;
          }
        }
      } catch {
        /* transient network hiccup — the next tick tries again */
      }
      await new Promise((r) => setTimeout(r, ROADMAP_POLL_INTERVAL_MS));
    }
  }

  // Mount-time attach: a generation was already in flight when this page
  // loaded (navigate-away-and-return). Deliberately keyed on the initial
  // prop only — a mid-session 409 goes through generate()'s own call below.
  useEffect(() => {
    if (initialGenerating) void attachToInFlightGeneration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function generate() {
    if (!role) {
      setError('Choose a target role.');
      return;
    }
    if (!company.trim()) {
      setError('Tell us which company you are targeting.');
      return;
    }
    setBusy(true);
    setError(null);
    setPendingResult(null);
    try {
      const skill_ratings = Object.fromEntries(role.pillars.map((p) => [p.id, ratings[p.id] ?? 'Beginner']));
      const res = await fetch('/api/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role_id: role.id, target_company: company.trim(), skill_ratings }),
      });
      // A killed/timed-out function or network hiccup can return a non-JSON
      // body — never let that throw uncaught, or `busy` never clears.
      const data = await res.json().catch(() => null);
      if (res.status === 409 && data?.error === 'generation_in_progress') {
        // Another tab (or a pre-navigate-away request from this one) is
        // already generating — attach to that run and wait for ITS result
        // instead of surfacing an error the user can't act on. Never
        // re-POSTs (see attachToInFlightGeneration).
        await attachToInFlightGeneration();
        return;
      }
      if (!res.ok || !data) {
        setModal(res.status === 402 ? { kind: 'credits' } : { kind: 'server', detail: data?.error ?? null });
        setBusy(false);
        return;
      }
      // Leave `busy` set — LoadingBar's success flash calls its own onDone
      // below, which is what actually calls the parent's onDone(pendingResult).
      setPendingResult({
        paid: true,
        roadmap: data.roadmap,
        progress: data.progress ?? {},
        generated_at: data.generated_at,
        next_update_at: data.next_update_at,
        can_update: data.can_update,
        legacy: false,
        legacy_for_v4: false,
      });
    } catch {
      setModal({ kind: 'server' });
      setBusy(false);
    }
  }

  function handleBuildClick() {
    // Regenerating always clears saved evidence server-side — confirm first
    // rather than silently wiping progress the user may have spent real
    // effort on. First-time generation (no `existing`) has nothing to lose.
    if (existing) {
      setConfirmingRebuild(true);
    } else {
      generate();
    }
  }

  return (
    <section className="panel p-6">
      <ErrorModal open={!!modal} kind={modal?.kind ?? 'server'} detail={modal?.detail} onClose={() => setModal(null)} />
      {confirmingRebuild && (
        <RegenConfirmModal
          onCancel={() => setConfirmingRebuild(false)}
          onConfirm={() => {
            setConfirmingRebuild(false);
            generate();
          }}
        />
      )}
      <h2 className="text-lg font-semibold text-ink">Build your 30-day roadmap</h2>
      <p className="mt-1 text-sm text-slate">
        Two 30-day sprints, generated together: an Interview-Ready Sprint and an Upskilling Project Sprint.
        Both are set to your target role and today's skill levels, at 2 hours a day.
      </p>

      <p className="readout mt-5 text-mist">Target role</p>
      <select
        value={roleId}
        onChange={(e) => setRoleId(e.target.value)}
        className="mt-2 w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
      >
        <option value="">Choose a role…</option>
        {SUPPORTED_ROLES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>

      <p className="readout mt-4 text-mist">Target company</p>
      <input
        value={company}
        onChange={(e) => setCompany(e.target.value)}
        placeholder="e.g. Google, Deloitte, Flipkart…"
        className="mt-2 w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {suggestions.map((c) => (
          <button
            key={c}
            onClick={() => setCompany(c)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
              company === c ? 'border-primary bg-primary/10 text-primary' : 'border-hairline text-slate hover:border-primary hover:text-primary'
            }`}
          >
            <CompanyLogo company={c} className="h-4 w-4" />
            {c}
          </button>
        ))}
      </div>

      {role && (
        <>
          <p className="readout mt-5 text-mist">Where are you today on each core skill?</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {role.pillars.map((p) => (
              <div key={p.id}>
                <p className="mb-1.5 text-xs text-slate">{p.label}</p>
                <div className="flex flex-wrap gap-1">
                  {SKILL_LEVELS.map((lv) => (
                    <button
                      key={lv}
                      onClick={() => setRatings((s) => ({ ...s, [p.id]: lv }))}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                        (ratings[p.id] ?? 'Beginner') === lv
                          ? 'border-primary bg-primary/10 font-medium text-primary'
                          : 'border-hairline text-slate hover:border-primary'
                      }`}
                    >
                      {lv}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      {/* w-fit column: the LoadingBar sizes to exactly the button's width —
          small bar directly under the trigger (2026-07-25 sizing fix).
          Pinned to buildBtnWidth (2026-07-26 width-stability fix): this was
          an ACTIVE bug, not just latent — ROADMAP_STAGES' own first message,
          "Reviewing your profile and audit history…", is wider than the
          button's reserved content, and without an explicit width this
          column's w-fit sizing (max of ALL children's natural width)
          stretches the button along with it via the default align-items:
          stretch. A ref-measured width tracks the button's actual content
          instead of a number that could go stale. */}
      <div
        className="mt-5 flex w-fit max-w-full flex-col gap-2"
        style={buildBtnWidth ? { width: buildBtnWidth } : undefined}
      >
        <button
          ref={buildBtnRef}
          onClick={handleBuildClick}
          disabled={busy || !role}
          className="flex items-center gap-2 self-start rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
        >
          <RouteIcon className="h-4 w-4" />
          <StableButtonLabel
            current={busy ? 'Building your roadmap…' : existing ? 'Rebuild my roadmap' : 'Build my roadmap'}
            variants={['Building your roadmap…', 'Rebuild my roadmap', 'Build my roadmap']}
          />
        </button>
        {busy && (
          <LoadingBar
            stages={ROADMAP_STAGES}
            icons={ROADMAP_STAGE_ICONS}
            complete={!!pendingResult}
            onDone={() => {
              const result = pendingResult;
              setBusy(false);
              if (result) onDone(result);
            }}
          />
        )}
      </div>
      {!busy && (
        <p className="mt-2 text-xs text-mist">Both sprints generate together. You can rebuild once every 30 days.</p>
      )}
    </section>
  );
}
