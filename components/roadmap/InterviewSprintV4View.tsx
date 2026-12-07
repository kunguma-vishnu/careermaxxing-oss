'use client';

import { useState } from 'react';
import type { InterviewSprintV4 } from '@/lib/roadmap/validate';
import { milestoneForDay } from '@/lib/roadmap/validate';
import type { RolePracticeConfig } from '@/lib/roadmap/practiceConfig';
import type { EvidenceRow } from '@/lib/roadmap/evidence';
import { isDayFullyComplete, isDayActive, completedTrackCountForDay } from '@/lib/roadmap/evidence';
import {
  TOTAL_DAYS,
  trackIdsByDay,
  dayCardTitle,
  currentMissionDay,
  activeDaysSet,
  currentStreak,
  longestStreak,
  activeDaysCount,
  contributionLevel,
} from '@/lib/roadmap/contribution';
import SprintProgressHeatmap from './SprintProgressHeatmap';
import InterviewDayNavigator from './InterviewDayNavigator';
import TodaysMission from './TodaysMission';

/**
 * Interview Ready v4 container, rendered top-to-bottom in this fixed order:
 *   1. SprintProgressHeatmap (a compact LeetCode/GitHub-style activity grid
 *      — Interview Ready's own, NOT shared with Build a Project's
 *      ProjectProgressTracker),
 *   2. the 5-day paginated roadmap navigator (InterviewDayNavigator —
 *      exactly 5 day cards visible at a time with left/right arrows, no
 *      scrolling; each card titled with its day's concrete content, e.g.
 *      "Day 1 — DSA: Arrays & Hashing", derived from the generated tasks
 *      via dayCardTitle, never hardcoded),
 *   3. the selected day's exact questions with their notes forms underneath
 *      — clicking a day card opens it here.
 * Future days are never locked. Owns which day is selected; evidence is
 * fetched once by the parent and passed down, so switching days/tabs makes
 * zero AI calls and zero extra network round-trips. All activity/streak
 * numbers come from lib/roadmap/contribution.ts + lib/roadmap/evidence.ts —
 * never from lib/roadmap/projectSprintProgress.ts (Build a Project's own
 * module).
 */
export default function InterviewSprintV4View({
  interviewSprint,
  practiceConfig,
  generatedAt,
  evidence,
  onEvidenceSaved,
}: {
  interviewSprint: InterviewSprintV4;
  practiceConfig: RolePracticeConfig;
  generatedAt: string | null;
  evidence: EvidenceRow[];
  onEvidenceSaved: (row: EvidenceRow) => void;
}) {
  const today = generatedAt ? currentMissionDay(generatedAt) : 1;
  const [selectedDay, setSelectedDay] = useState(today);

  const dayPlan = interviewSprint.days[selectedDay - 1] ?? interviewSprint.days[0];
  const dayTrackIds = trackIdsByDay(interviewSprint);

  const active = activeDaysSet(dayTrackIds, evidence);
  const completedDays = interviewSprint.days.filter((d) =>
    isDayFullyComplete(dayTrackIds[d.day] ?? [], evidence, d.day)
  ).length;
  const totalChallengesCompleted = evidence.filter((e) => e.status === 'completed').length;

  const dailyLevels = interviewSprint.days.map((d) =>
    contributionLevel(completedTrackCountForDay(dayTrackIds[d.day] ?? [], evidence, d.day))
  );
  const dailyTooltips = interviewSprint.days.map((d) => {
    const trackIds = dayTrackIds[d.day] ?? [];
    const count = completedTrackCountForDay(trackIds, evidence, d.day);
    return `Day ${d.day}: ${count} of ${trackIds.length} challenges completed`;
  });

  return (
    <div className="flex flex-col gap-5">
      <SprintProgressHeatmap
        sprintLabel="Interview Ready"
        dailyLevels={dailyLevels}
        dailyTooltips={dailyTooltips}
        currentStreak={currentStreak(active, today)}
        longestStreak={longestStreak(active)}
        activeDays={activeDaysCount(active)}
        completedDays={completedDays}
        totalCompletedItems={totalChallengesCompleted}
        totalCompletedItemsLabel="challenges completed"
        selectedDay={selectedDay}
        currentDay={today}
        onSelectDay={setSelectedDay}
      />

      <InterviewDayNavigator
        days={interviewSprint.days.map((d) => ({
          day: d.day,
          title: dayCardTitle(d.tasks, practiceConfig),
          completed: isDayFullyComplete(dayTrackIds[d.day] ?? [], evidence, d.day),
          inProgress:
            isDayActive(dayTrackIds[d.day] ?? [], evidence, d.day) &&
            !isDayFullyComplete(dayTrackIds[d.day] ?? [], evidence, d.day),
        }))}
        selectedDay={selectedDay}
        currentDay={today}
        onSelectDay={setSelectedDay}
      />

      <div className="flex items-center gap-2">
        <button
          onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
          disabled={selectedDay <= 1}
          className="rounded-lg border border-hairline px-2.5 py-1.5 text-xs text-slate hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          ← Prev day
        </button>
        <button
          onClick={() => setSelectedDay((d) => Math.min(TOTAL_DAYS, d + 1))}
          disabled={selectedDay >= TOTAL_DAYS}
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

      <TodaysMission
        dayPlan={dayPlan}
        milestone={milestoneForDay(selectedDay)}
        practiceConfig={practiceConfig}
        evidence={evidence}
        isToday={selectedDay === today}
        onEvidenceSaved={onEvidenceSaved}
      />
    </div>
  );
}
