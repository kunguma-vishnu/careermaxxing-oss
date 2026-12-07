'use client';

import type { ProjectOverviewModel } from '@/lib/roadmap/projectBlocks';
import { RocketIcon, TrophyIcon } from '@/components/icons';

function OverviewField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-mist">{label}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-ink">{children}</p>
    </div>
  );
}

/**
 * The project overview card shown beside the miniature 30-day navigator on
 * desktop (and above it on mobile — layout owned by the parent view).
 * Renders the pure projectOverviewModel (lib/roadmap/projectBlocks.ts):
 * blocks-format plans show the full blueprint (problem, target user, what
 * you'll build, final showcase outcome); older full-30-day v4 plans fall
 * back to title/summary/stack and simply omit the missing fields — an old
 * plan never loses its overview card.
 */
export default function ProjectOverviewCard({ overview }: { overview: ProjectOverviewModel }) {
  return (
    <section className="panel h-fit p-4 sm:p-5" aria-label="Project overview">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-mist">
        <RocketIcon className="h-3.5 w-3.5 flex-none text-primary" /> Project overview
      </p>
      <h3 className="mt-2 text-base font-semibold leading-snug text-ink">{overview.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate">{overview.description}</p>

      <div className="mt-3 flex flex-col gap-2.5 border-t border-hairline pt-3">
        {overview.problem && <OverviewField label="Problem it solves">{overview.problem}</OverviewField>}
        {overview.targetUser && <OverviewField label="Who it's for">{overview.targetUser}</OverviewField>}
        {overview.whatYouWillBuild && (
          <OverviewField label="What you'll build">{overview.whatYouWillBuild}</OverviewField>
        )}
        {overview.stack.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-mist">Tools &amp; stack</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {overview.stack.map((s) => (
                <span key={s} className="rounded-full border border-hairline px-2 py-0.5 text-[10px] text-slate">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
        {overview.finalOutcome && (
          <div className="rounded-xl bg-primary/5 p-2.5">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
              <TrophyIcon className="h-3 w-3 flex-none" /> By Day 30
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink">{overview.finalOutcome}</p>
          </div>
        )}
      </div>
    </section>
  );
}
