'use client';

import type { ProjectProgressState } from '@/lib/roadmap/projectSprintProgress';
import {
  PROJECT_PHASES_V4,
  projectPhaseForDay,
  projectPhaseLabel,
  projectDayCompletionRatio,
  isProjectDayFullyComplete,
  computeProjectStats,
} from '@/lib/roadmap/projectSprintProgress';
import { CheckIcon, RocketIcon } from '@/components/icons';

/**
 * Build a Project's own progress visualization — deliberately NOT the same
 * component or visual language as SprintProgressHeatmap (Interview Ready's
 * compact LeetCode/GitHub-style square-cell activity grid). This is a
 * phase-grouped project tracker: a segmented phase progress bar plus
 * numbered, fill-by-percentage day cells wrapped under each of the 7 phase
 * headings (lib/roadmap/projectSprintProgress.ts's PROJECT_PHASES_V4) —
 * built to answer "how close am I to shipping," not "did I show up today."
 * Every number here comes from lib/roadmap/projectSprintProgress.ts, never
 * lib/roadmap/contribution.ts (Interview Ready's own module).
 *
 * Takes pre-computed `dayToSubtaskIds` (works for BOTH project formats —
 * the caller derives it via lib/roadmap/projectBlocks.ts's
 * dayToSubtaskIdsForSprint) plus an optional `lockedDays` set: 5-day-block
 * plans dim the days whose detailed block hasn't been generated yet (they
 * stay clickable — clicking shows the day's outline/locked panel below).
 */
export default function ProjectProgressTracker({
  dayToSubtaskIds,
  lockedDays,
  progressState,
  selectedDay,
  currentDay,
  onSelectDay,
}: {
  dayToSubtaskIds: Record<number, string[]>;
  lockedDays?: ReadonlySet<number>;
  progressState: ProjectProgressState;
  selectedDay: number;
  currentDay: number;
  onSelectDay: (day: number) => void;
}) {
  const stats = computeProjectStats(dayToSubtaskIds, progressState, currentDay);
  const currentPhase = projectPhaseForDay(currentDay);

  return (
    <section className="panel p-4 sm:p-6" aria-label="Build a Project progress tracker">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-mist">Project progress</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate">
          <span className="flex items-center gap-1">
            <RocketIcon className="h-3 w-3 flex-none text-primary" />
            <span className="font-semibold text-ink">{projectPhaseLabel(currentPhase)}</span> phase
          </span>
          <span>
            <span className="font-semibold text-ink">{stats.daysCompleted}</span>/30 days done
          </span>
          <span>
            <span className="font-semibold text-ink">{stats.subtasksCompleted}</span> tasks completed
          </span>
          <span>
            <span className="font-semibold text-ink">{stats.overallCompletionPercent}%</span> overall
          </span>
        </div>
      </div>

      {/* Phase progress bar — segments sized by day-count, current phase outlined. */}
      <div className="mt-3 flex gap-0.5" role="img" aria-label={`Project phases, currently in the ${projectPhaseLabel(currentPhase)} phase`}>
        {PROJECT_PHASES_V4.map((phase) => {
          const days = Array.from({ length: phase.lastDay - phase.firstDay + 1 }, (_, i) => phase.firstDay + i);
          const totalRatio = days.reduce(
            (sum, d) => sum + projectDayCompletionRatio(d, dayToSubtaskIds[d] ?? [], progressState),
            0
          );
          const pct = days.length > 0 ? Math.round((totalRatio / days.length) * 100) : 0;
          const isCurrent = phase.id === currentPhase;
          return (
            <div
              key={phase.id}
              title={`${phase.label}: ${pct}% (Days ${phase.firstDay}-${phase.lastDay})`}
              style={{ flexGrow: phase.lastDay - phase.firstDay + 1 }}
              className={`relative h-2 overflow-hidden rounded-full bg-hairline ${isCurrent ? 'ring-1 ring-primary' : ''}`}
            >
              <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          );
        })}
      </div>

      {/* Phase-grouped day timeline — numbered, fill-by-percentage cells. */}
      <div className="mt-4 flex flex-col gap-3">
        {PROJECT_PHASES_V4.map((phase) => {
          const days = Array.from({ length: phase.lastDay - phase.firstDay + 1 }, (_, i) => phase.firstDay + i);
          const isCurrentPhase = phase.id === currentPhase;
          return (
            <div key={phase.id}>
              <p className={`mb-1.5 text-[11px] font-semibold ${isCurrentPhase ? 'text-primary' : 'text-mist'}`}>
                {phase.label} · Days {phase.firstDay}-{phase.lastDay}
              </p>
              <div className="flex flex-wrap gap-1">
                {days.map((day) => {
                  const ratio = projectDayCompletionRatio(day, dayToSubtaskIds[day] ?? [], progressState);
                  const pct = Math.round(ratio * 100);
                  const fullyComplete = isProjectDayFullyComplete(day, dayToSubtaskIds[day] ?? [], progressState);
                  const isSelected = day === selectedDay;
                  const isLocked = lockedDays?.has(day) ?? false;
                  const label = isLocked
                    ? `Day ${day} · ${phase.label}: detailed guidance not generated yet`
                    : `Day ${day} · ${phase.label}: ${pct}% complete${fullyComplete ? ' (done)' : ''}`;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => onSelectDay(day)}
                      title={label}
                      aria-label={label}
                      className={`relative flex h-8 w-8 flex-none items-center justify-center overflow-hidden rounded-md border text-[10px] font-semibold transition-colors ${
                        isSelected ? 'border-primary ring-2 ring-primary ring-offset-1 ring-offset-surface' : 'border-hairline'
                      } ${fullyComplete ? 'text-white' : 'text-ink'} ${isLocked && !isSelected ? 'opacity-40' : ''}`}
                    >
                      <span className="absolute inset-x-0 bottom-0 bg-primary/70" style={{ height: `${pct}%` }} aria-hidden />
                      <span className="relative">{fullyComplete ? <CheckIcon className="h-3.5 w-3.5" /> : day}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
