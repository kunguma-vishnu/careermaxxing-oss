'use client';

import { useState } from 'react';
import type { ProjectSprintBlocksV4, RoadmapPlanV4 } from '@/lib/roadmap/validate';
import type { ProjectProgressState } from '@/lib/roadmap/projectSprintProgress';
import { PROJECT_TOTAL_DAYS, projectPhaseForDay, projectPhaseLabel } from '@/lib/roadmap/projectSprintProgress';
import {
  dayToSubtaskIdsForSprint,
  getProjectDayPlan,
  isDayDetailAvailable,
  nextGeneratableBlock,
  projectBlockNumberForDay,
  projectBlockRange,
  projectOverviewModel,
} from '@/lib/roadmap/projectBlocks';
import { currentMissionDay } from '@/lib/roadmap/contribution';
import ProjectProgressTracker from './ProjectProgressTracker';
import ProjectOverviewCard from './ProjectOverviewCard';
import ProjectDayMission from './ProjectDayMission';
import { LockIcon, SparkleIcon, AlertIcon } from '@/components/icons';
import LoadingBar from '@/components/LoadingBar';
import StableButtonLabel from '@/components/StableButtonLabel';
import { PROJECT_BLOCK_STAGES, PROJECT_BLOCK_STAGE_ICONS } from '@/lib/aiLoadingStages';

/**
 * Build a Project container for the 5-day-block format (new plans):
 *   - responsive grid: project overview card FIRST in the DOM (mobile shows
 *     it above the navigator), desktop flips via lg:order-* — miniature
 *     30-day navigator left, overview card right;
 *   - the complete 30-day outline is always visible in the navigator; days
 *     whose detailed block hasn't been generated yet are dimmed/locked;
 *   - selecting a generated day shows the full guided-teaching day
 *     (ProjectDayMission); selecting a locked day shows its outline title +
 *     intended outcome and where the detailed content unlocks;
 *   - once every day of the current block is fully complete, a single
 *     explicit "Generate Days X–Y" button appears — the AI call NEVER fires
 *     automatically, the button shows a loading state and is disabled while
 *     a request is in flight (duplicate requests are also rejected
 *     server-side), and a 409 (block already generated elsewhere)
 *     reconciles state from the server's copy instead of overwriting.
 */
export default function ProjectSprintBlocksView({
  projectSprint,
  generatedAt,
  progressState,
  onToggleSubtask,
  onToggleArtefact,
  onToggleDod,
  onPlanUpdated,
}: {
  projectSprint: ProjectSprintBlocksV4;
  generatedAt: string | null;
  progressState: ProjectProgressState;
  onToggleSubtask: (day: number, subtaskId: string, completed: boolean) => void;
  onToggleArtefact: (day: number, completed: boolean) => void;
  onToggleDod: (day: number, completed: boolean) => void;
  /** Called with the full updated plan after a block generation (or a 409
   *  reconciliation) so the parent swaps in the new content. */
  onPlanUpdated: (plan: RoadmapPlanV4) => void;
}) {
  const today = generatedAt ? currentMissionDay(generatedAt) : 1;
  const [selectedDay, setSelectedDay] = useState(today);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  // Calling `onPlanUpdated` swaps in fresh `projectSprint` props, which
  // recomputes `nextBlock` below — the just-generated block is no longer
  // "ready", so the wrapping `{nextBlock && nextBlock.ready && (...)}` block
  // (and the LoadingBar inside it) would unmount immediately, before its
  // success flash ever gets to play. So the result is held here first;
  // LoadingBar's own onDone (after the flash) is what actually calls
  // `onPlanUpdated` and clears `generating`.
  const [pendingBlock, setPendingBlock] = useState<{ plan: RoadmapPlanV4; jumpToFirstDay: boolean } | null>(null);

  const dayToSubtaskIds = dayToSubtaskIdsForSprint(projectSprint);
  const overview = projectOverviewModel(projectSprint);
  const lockedDays = new Set(
    Array.from({ length: PROJECT_TOTAL_DAYS }, (_, i) => i + 1).filter(
      (day) => !isDayDetailAvailable(projectSprint, day)
    )
  );
  const nextBlock = nextGeneratableBlock(projectSprint, progressState);

  const dayPlan = getProjectDayPlan(projectSprint, selectedDay);
  const outlineDay = projectSprint.outline[selectedDay - 1];

  async function generateNextBlock() {
    if (!nextBlock || !nextBlock.ready || generating) return; // in-flight guard: no duplicate requests
    setGenerating(true);
    setGenerateError(null);
    setPendingBlock(null);
    try {
      const res = await fetch('/api/roadmap/project-block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ block: nextBlock.block }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.roadmap) {
        // Leave `generating` set — LoadingBar's success flash calls its own
        // onDone below, which applies the plan and jumps to the new block.
        setPendingBlock({ plan: data.roadmap as RoadmapPlanV4, jumpToFirstDay: true });
      } else if (res.status === 409 && data?.roadmap) {
        // Already generated in another window — reconcile, never regenerate.
        setPendingBlock({ plan: data.roadmap as RoadmapPlanV4, jumpToFirstDay: false });
      } else {
        setGenerateError(data?.error ?? 'Could not generate the next five days. Try again.');
        setGenerating(false);
      }
    } catch {
      setGenerateError('Could not generate the next five days. Try again.');
      setGenerating(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Mobile: overview first, navigator below. Desktop: navigator left, overview right. */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
        <div className="lg:order-2">
          <ProjectOverviewCard overview={overview} />
        </div>
        <div className="flex flex-col gap-3 lg:order-1">
          <ProjectProgressTracker
            dayToSubtaskIds={dayToSubtaskIds}
            lockedDays={lockedDays}
            progressState={progressState}
            selectedDay={selectedDay}
            currentDay={today}
            onSelectDay={setSelectedDay}
          />
          {nextBlock && nextBlock.ready && (
            <div className="panel flex flex-col gap-2 border-primary/40 p-4">
              <p className="text-sm font-medium text-ink">
                Block complete. Ready for Days {nextBlock.firstDay}–{nextBlock.lastDay}
              </p>
              <p className="text-xs text-slate">
                Your mentor will pick up exactly where your finished work leaves off. Same project, same
                blueprint. Nothing gets regenerated.
              </p>
              <button
                type="button"
                onClick={generateNextBlock}
                disabled={generating}
                className="flex w-fit items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                <SparkleIcon className="h-4 w-4 flex-none" />
                <StableButtonLabel
                  current={
                    generating
                      ? `Generating Days ${nextBlock.firstDay}–${nextBlock.lastDay}…`
                      : `Generate Days ${nextBlock.firstDay}–${nextBlock.lastDay}`
                  }
                  variants={[
                    `Generating Days ${nextBlock.firstDay}–${nextBlock.lastDay}…`,
                    `Generate Days ${nextBlock.firstDay}–${nextBlock.lastDay}`,
                  ]}
                />
              </button>
              {generating && (
                // w-72: button-like width directly under the trigger (the
                // button above is w-fit, so a wrapper-match would collapse
                // this panel's layout — fixed small width instead, same
                // 2026-07-25 sizing fix).
                <LoadingBar
                  className="w-72 max-w-full"
                  stages={PROJECT_BLOCK_STAGES}
                  icons={PROJECT_BLOCK_STAGE_ICONS}
                  complete={!!pendingBlock}
                  onDone={() => {
                    const block = pendingBlock;
                    setGenerating(false);
                    if (block) {
                      onPlanUpdated(block.plan);
                      if (block.jumpToFirstDay) setSelectedDay(nextBlock!.firstDay);
                    }
                  }}
                />
              )}
              {generateError && (
                <p className="flex items-center gap-1.5 text-xs text-warning">
                  <AlertIcon className="h-3.5 w-3.5 flex-none" /> {generateError}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
          disabled={selectedDay <= 1}
          className="rounded-lg border border-hairline px-2.5 py-1.5 text-xs text-slate hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          ← Prev day
        </button>
        <button
          onClick={() => setSelectedDay((d) => Math.min(PROJECT_TOTAL_DAYS, d + 1))}
          disabled={selectedDay >= PROJECT_TOTAL_DAYS}
          className="rounded-lg border border-hairline px-2.5 py-1.5 text-xs text-slate hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next day →
        </button>
        {selectedDay !== today && (
          <button onClick={() => setSelectedDay(today)} className="text-xs font-medium text-primary hover:underline">
            Jump to today
          </button>
        )}
      </div>

      {dayPlan ? (
        <ProjectDayMission
          dayPlan={dayPlan}
          phase={projectPhaseForDay(selectedDay)}
          isToday={selectedDay === today}
          state={progressState}
          onToggleSubtask={(subtaskId, completed) => onToggleSubtask(dayPlan.day, subtaskId, completed)}
          onToggleArtefact={(completed) => onToggleArtefact(dayPlan.day, completed)}
          onToggleDod={(completed) => onToggleDod(dayPlan.day, completed)}
        />
      ) : (
        <section className="panel p-4 sm:p-6">
          <p className="readout text-mist">Day {selectedDay}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-ink">{outlineDay?.title ?? `Day ${selectedDay}`}</h3>
            <span className="rounded-full border border-hairline px-2.5 py-0.5 text-[11px] text-slate">
              {projectPhaseLabel(projectPhaseForDay(selectedDay))}
            </span>
          </div>
          {outlineDay?.outcome && (
            <p className="mt-2 text-sm leading-relaxed text-slate">
              <span className="font-medium text-ink">Intended outcome: </span>
              {outlineDay.outcome}
            </p>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-xs text-mist">
            <LockIcon className="h-3.5 w-3.5 flex-none" />
            Detailed step-by-step guidance for Days {projectBlockRange(projectBlockNumberForDay(selectedDay)).firstDay}–
            {projectBlockRange(projectBlockNumberForDay(selectedDay)).lastDay} unlocks after you complete the days
            before it. Finish the current block and generate the next one.
          </p>
        </section>
      )}
    </div>
  );
}
