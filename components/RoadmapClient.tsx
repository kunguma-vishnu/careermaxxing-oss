'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { AuditResult } from '@/lib/ai';
import { isRoadmapPlanV3, isRoadmapPlanV4 } from '@/lib/roadmap/validate';
import RoadmapView, { type RoadmapContent as LegacyRoadmapContent } from '@/components/RoadmapView';
import RoadmapOnboarding from '@/components/roadmap/RoadmapOnboarding';
import DualRoadmapView from '@/components/roadmap/DualRoadmapView';
import DualRoadmapViewV4 from '@/components/roadmap/DualRoadmapViewV4';
import { RouteIcon, UploadIcon, AlertIcon } from '@/components/icons';
import Spinner from '@/components/Spinner';
import { useLiveCredits } from '@/lib/creditsBus';
import { trackEvent } from '@/lib/analytics/client';
import type { RoadmapApiState, EvidenceRow } from '@/components/roadmap/types';
import { roadmapApp } from '@/content';

function LoadingPanel() {
  // Same treatment as Job Matching's restore state (components/JobMatching.tsx):
  // a spinner, never raw "Loading…" text, while the initial GET resolves.
  return (
    <div className="flex items-center justify-center py-20">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

function LockedPanel() {
  return (
    <div className="panel relative overflow-hidden p-6">
      <h2 className="text-lg font-semibold text-ink">{roadmapApp.lockedPanel.heading}</h2>
      <p className="mt-1 text-sm text-slate">{roadmapApp.lockedPanel.subheading}</p>
      <div className="mt-4 grid select-none gap-4 blur-sm md:grid-cols-2" aria-hidden>
        {[roadmapApp.sprintLabels.interviewReady, roadmapApp.sprintLabels.buildProject].map((w) => (
          <div key={w} className="rounded-xl border border-hairline p-4">
            <p className="text-sm font-semibold text-primary">{w}</p>
            <div className="mt-3 flex flex-col gap-1.5">
              <div className="h-2.5 w-11/12 rounded bg-hairline" />
              <div className="h-2.5 w-4/5 rounded bg-hairline" />
              <div className="h-2.5 w-3/4 rounded bg-hairline" />
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-gradient-to-t from-surface via-surface/95 to-transparent px-6 pb-6 pt-16 text-center">
        <p className="text-sm font-medium text-ink">{roadmapApp.lockedPanel.footnote}</p>
        <Link href="/pricing" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark">
          {roadmapApp.lockedPanel.unlockCta}
        </Link>
      </div>
    </div>
  );
}

function LegacyBanner({ onRebuild }: { onRebuild: () => void }) {
  return (
    <div className="panel mb-6 border-warning/40 p-6">
      <p className="flex items-center gap-2 text-sm font-medium text-ink">
        <AlertIcon className="h-4 w-4 flex-none text-warning" /> A new roadmap experience is available
      </p>
      <p className="mt-1 text-xs text-slate">
        Your current roadmap uses the older single-plan format shown below. Rebuild it once, free, to get the
        new Interview-Ready Sprint + Upskilling Project Sprint. This doesn&apos;t count against the normal
        30-day limit.
      </p>
      <button
        onClick={onRebuild}
        className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
      >
        Rebuild with the new format
      </button>
    </div>
  );
}

function UpgradeBanner({ canUpdate, onRebuild }: { canUpdate: boolean; onRebuild: () => void }) {
  return (
    <div className="panel mb-6 border-primary/40 p-6">
      <p className="flex items-center gap-2 text-sm font-medium text-ink">
        <AlertIcon className="h-4 w-4 flex-none text-primary" /> Daily practice mode is here
      </p>
      <p className="mt-1 text-xs text-slate">
        Turn your Interview-Ready Sprint into a daily practice system with Today&apos;s Mission, real evidence,
        streaks, and a contribution calendar.{' '}
        {canUpdate
          ? "This upgrade doesn't count against the normal 30-day limit."
          : 'Available once your current 30-day window is up.'}
      </p>
      {canUpdate && (
        <button
          onClick={onRebuild}
          className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
        >
          Upgrade to daily practice
        </button>
      )}
    </div>
  );
}

const EMPTY_RM = (paid: boolean): RoadmapApiState => ({
  paid,
  roadmap: null,
  progress: {},
  generated_at: null,
  next_update_at: null,
  can_update: paid,
  legacy: false,
  legacy_for_v4: false,
});

export default function RoadmapClient({
  email,
  tier,
  paid,
  credits,
  audit,
}: {
  email: string;
  tier: string;
  /** Expiry-aware entitlement (lib/entitlement.ts), computed server-side. */
  paid: boolean;
  credits: { balance: number };
  /** Most recent stored analysis — the roadmap builds on it. Null if the
   * user hasn't analyzed a resume yet. */
  audit: AuditResult | null;
}) {
  const liveCredits = useLiveCredits(credits);
  const [rm, setRm] = useState<RoadmapApiState | null>(null);
  // Bridges a legacy (pre-v3) roadmap into the new onboarding form instead of
  // the old component's own intake, which no longer matches the API contract.
  const [rebuilding, setRebuilding] = useState(false);
  // Reopens the onboarding form to regenerate an existing v3/v4 roadmap.
  const [editing, setEditing] = useState(false);
  const [evidence, setEvidence] = useState<EvidenceRow[]>([]);

  useEffect(() => {
    trackEvent('feature_opened', { feature: 'roadmap' });
  }, []);

  useEffect(() => {
    let alive = true;
    fetch('/api/roadmap')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive) return;
        // A failed/non-JSON response must still resolve the "loading" state —
        // otherwise the Roadmap card below is stuck on "Loading your
        // roadmap…" forever. Fall back to an empty-but-known state so the
        // intake form (or paid gate) renders instead.
        setRm(data ?? EMPTY_RM(paid));
      })
      .catch(() => {
        if (alive) setRm(EMPTY_RM(paid));
      });
    return () => {
      alive = false;
    };
  }, [paid]);

  // Evidence is fetched once, separately, only once we know there's a v4
  // roadmap to hydrate Today's Mission/contribution calendar with — reopening
  // a saved plan and switching tabs/days never re-fetches or calls a model.
  useEffect(() => {
    if (!rm || !isRoadmapPlanV4(rm.roadmap)) return;
    let alive = true;
    fetch('/api/roadmap/evidence')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (alive && data?.evidence) setEvidence(data.evidence);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rm?.roadmap]);

  function upsertEvidence(row: EvidenceRow) {
    setEvidence((prev) => {
      const idx = prev.findIndex((e) => e.day === row.day && e.track_id === row.track_id);
      if (idx === -1) return [...prev, row];
      const next = [...prev];
      next[idx] = row;
      return next;
    });
  }

  let body: React.ReactNode;
  if (!audit) {
    body = (
      <div className="panel flex flex-col items-start gap-3 p-6">
        <p className="text-sm text-ink">Analyze your resume on the Profile page first. The roadmap builds on that analysis.</p>
        <Link
          href="/profile"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
        >
          <UploadIcon className="h-4 w-4" /> Go to Profile
        </Link>
      </div>
    );
  } else if (rm === null) {
    body = <LoadingPanel />;
  } else if (!rm.paid) {
    body = <LockedPanel />;
  } else if (
    rm.legacy &&
    rm.roadmap &&
    !rebuilding &&
    // Belt-and-suspenders: never route v3/v4 content into the old RoadmapView
    // even if `rm.legacy` were ever miscomputed upstream again — v3/v4 rows
    // always have their own type guard resolve true and take precedence.
    !isRoadmapPlanV3(rm.roadmap) &&
    !isRoadmapPlanV4(rm.roadmap)
  ) {
    body = (
      <>
        <LegacyBanner onRebuild={() => setRebuilding(true)} />
        <RoadmapView
          audit={audit}
          paid={paid}
          // can_update forced false here: regenerating a legacy roadmap must
          // go through the new onboarding form above (the old component's
          // own intake posts a body shape the API no longer accepts).
          rm={{
            paid,
            roadmap: rm.roadmap as unknown as LegacyRoadmapContent,
            generated_at: rm.generated_at,
            next_update_at: rm.next_update_at,
            can_update: false,
            legacy: true,
          }}
          onRoadmapChange={() => {}}
        />
      </>
    );
  } else if (!rm.roadmap || rebuilding || editing) {
    const v4 = rm.roadmap && isRoadmapPlanV4(rm.roadmap) ? rm.roadmap : null;
    const v3 = !v4 && rm.roadmap && isRoadmapPlanV3(rm.roadmap) ? rm.roadmap : null;
    const existingOnboarding = v4?.onboarding ?? v3?.onboarding;
    body = (
      <RoadmapOnboarding
        audit={audit}
        // Navigate-away recovery (2026-07-25): GET /api/roadmap reported a
        // generation already in flight — the onboarding attaches and polls
        // for its result instead of showing the idle form.
        initialGenerating={rm.generating === true}
        existing={
          existingOnboarding
            ? {
                role_id: existingOnboarding.role_id,
                target_company: existingOnboarding.target_company,
                skill_ratings: existingOnboarding.skill_ratings,
              }
            : undefined
        }
        onDone={(next) => {
          setRebuilding(false);
          setEditing(false);
          setEvidence([]); // regeneration always clears saved evidence server-side
          setRm(next);
        }}
      />
    );
  } else if (isRoadmapPlanV4(rm.roadmap)) {
    body = (
      <DualRoadmapViewV4
        plan={rm.roadmap}
        progress={rm.progress}
        evidence={evidence}
        generatedAt={rm.generated_at}
        nextUpdateAt={rm.next_update_at}
        canUpdate={rm.can_update}
        onEdit={() => setEditing(true)}
        onProgressChange={(next) => setRm((prev) => (prev ? { ...prev, progress: next } : prev))}
        onEvidenceSaved={upsertEvidence}
        onPlanChange={(next) => setRm((prev) => (prev ? { ...prev, roadmap: next } : prev))}
      />
    );
  } else if (isRoadmapPlanV3(rm.roadmap)) {
    body = (
      <>
        {rm.legacy_for_v4 && <UpgradeBanner canUpdate={rm.can_update} onRebuild={() => setEditing(true)} />}
        <DualRoadmapView
          plan={rm.roadmap}
          progress={rm.progress}
          generatedAt={rm.generated_at}
          nextUpdateAt={rm.next_update_at}
          canUpdate={rm.can_update}
          onEdit={() => setEditing(true)}
          onProgressChange={(next) => setRm((prev) => (prev ? { ...prev, progress: next } : prev))}
        />
      </>
    );
  } else {
    body = <LoadingPanel />;
  }

  return (
    <>
      <main className="mx-auto max-w-7xl px-6 pt-8">
        <div className="mb-6 flex items-start gap-3">
          <span className="mt-1 grid h-9 w-9 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
            <RouteIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold text-ink">{roadmapApp.heading}</h1>
            <p className="mt-1 max-w-xl text-sm text-slate">{roadmapApp.subheading}</p>
          </div>
        </div>
        {body}
      </main>
    </>
  );
}
