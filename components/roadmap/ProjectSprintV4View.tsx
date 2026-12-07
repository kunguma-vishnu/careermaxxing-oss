'use client';

import { useState } from 'react';
import type { ProjectSprintV4 } from '@/lib/roadmap/validate';
import type { ProjectProgressState } from '@/lib/roadmap/projectSprintProgress';
import { PROJECT_TOTAL_DAYS, projectPhaseForDay } from '@/lib/roadmap/projectSprintProgress';
import { dayToSubtaskIdsForSprint, projectOverviewModel } from '@/lib/roadmap/projectBlocks';
import { currentMissionDay } from '@/lib/roadmap/contribution';
import ProjectProgressTracker from './ProjectProgressTracker';
import ProjectOverviewCard from './ProjectOverviewCard';
import ProjectDayMission from './ProjectDayMission';

/**
 * Build a Project sprint v4 container for the FULL-30-day format (plans
 * generated before the 5-day-block redesign — they must keep rendering
 * unchanged; new plans render via ProjectSprintBlocksView instead).
 *
 * Layout: the project overview card + the miniature 30-day navigator share
 * a responsive grid — the overview card comes FIRST in the DOM so mobile
 * stacks it above the navigator, and `lg:order-*` flips them on desktop
 * (navigator left, overview right column).
 *
 * Every activity/streak/stat number comes from lib/roadmap/
 * projectSprintProgress.ts (never lib/roadmap/contribution.ts's Interview
 * Ready calculations) so the two sprints' activity is never mixed.
 */
export default function ProjectSprintV4View({
  projectSprint,
  generatedAt,
  progressState,
  onToggleSubtask,
  onToggleArtefact,
  onToggleDod,
}: {
  projectSprint: ProjectSprintV4;
  generatedAt: string | null;
  progressState: ProjectProgressState;
  onToggleSubtask: (day: number, subtaskId: string, completed: boolean) => void;
  onToggleArtefact: (day: number, completed: boolean) => void;
  onToggleDod: (day: number, completed: boolean) => void;
}) {
  const today = generatedAt ? currentMissionDay(generatedAt) : 1;
  const [selectedDay, setSelectedDay] = useState(today);

  const dayPlan = projectSprint.days[selectedDay - 1] ?? projectSprint.days[0];
  const dayToSubtaskIds = dayToSubtaskIdsForSprint(projectSprint);
  const overview = projectOverviewModel(projectSprint);

  return (
    <div className="flex flex-col gap-5">
      {/* Mobile: overview first, navigator below. Desktop: navigator left, overview right. */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
        <div className="lg:order-2">
          <ProjectOverviewCard overview={overview} />
        </div>
        <div className="lg:order-1">
          <ProjectProgressTracker
            dayToSubtaskIds={dayToSubtaskIds}
            progressState={progressState}
            selectedDay={selectedDay}
            currentDay={today}
            onSelectDay={setSelectedDay}
          />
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

      <ProjectDayMission
        dayPlan={dayPlan}
        phase={projectPhaseForDay(selectedDay)}
        isToday={selectedDay === today}
        state={progressState}
        onToggleSubtask={(subtaskId, completed) => onToggleSubtask(dayPlan.day, subtaskId, completed)}
        onToggleArtefact={(completed) => onToggleArtefact(dayPlan.day, completed)}
        onToggleDod={(completed) => onToggleDod(dayPlan.day, completed)}
      />
    </div>
  );
}
