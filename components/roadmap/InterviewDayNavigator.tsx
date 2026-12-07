'use client';

import { useEffect, useState } from 'react';
import {
  DAY_GROUP_COUNT,
  clampGroupIndex,
  dayGroupIndex,
  dayGroupLabel,
  daysInGroup,
} from '@/lib/roadmap/dayGroups';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from '@/components/icons';

export interface NavigatorDayModel {
  day: number;
  /** Concrete content title, e.g. "DSA: Arrays & Hashing" — never a bare
   *  generic track combination (lib/roadmap/contribution.ts dayCardTitle). */
  title: string;
  completed: boolean;
  inProgress: boolean;
}

/**
 * The 5-day paginated roadmap navigator for Interview Ready — replaces the
 * old scrollable 30-day list. Exactly 5 day cards are visible at a time
 * (Days 1-5, 6-10, … 26-30; lib/roadmap/dayGroups.ts owns the math), with
 * left/right arrows to move between groups and NO horizontal scrolling
 * (cards stack vertically on mobile, sit in a 5-column grid from `sm:` up).
 * The visible group auto-follows the selected day (clicking "Jump to
 * today", the heatmap, or prev/next below the navigator re-opens the right
 * group automatically); clicking a card opens that day below via
 * `onSelectDay`. Purely presentational + local pagination state — all
 * completion/active flags are computed by the parent from evidence.
 */
export default function InterviewDayNavigator({
  days,
  selectedDay,
  currentDay,
  onSelectDay,
}: {
  days: readonly NavigatorDayModel[];
  selectedDay: number;
  currentDay: number;
  onSelectDay: (day: number) => void;
}) {
  const [group, setGroup] = useState(() => dayGroupIndex(selectedDay));

  // Auto-open the group containing the selected day whenever the selection
  // changes from anywhere (heatmap click, prev/next buttons, jump-to-today).
  useEffect(() => {
    setGroup(dayGroupIndex(selectedDay));
  }, [selectedDay]);

  const dayByNumber = new Map(days.map((d) => [d.day, d] as const));
  const visibleDays = daysInGroup(group);

  return (
    <section className="panel p-4 sm:p-6" aria-label="30-day roadmap navigator">
      <div className="flex items-center justify-between gap-2">
        <p className="readout text-mist">30-day roadmap</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGroup((g) => clampGroupIndex(g - 1))}
            disabled={group <= 0}
            aria-label="Previous five days"
            className="grid h-7 w-7 place-items-center rounded-lg border border-hairline text-slate hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <span className="min-w-[84px] text-center text-xs font-medium text-ink">{dayGroupLabel(group)}</span>
          <button
            type="button"
            onClick={() => setGroup((g) => clampGroupIndex(g + 1))}
            disabled={group >= DAY_GROUP_COUNT - 1}
            aria-label="Next five days"
            className="grid h-7 w-7 place-items-center rounded-lg border border-hairline text-slate hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Exactly 5 cards — stacked on mobile, one row of 5 from sm: up. */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
        {visibleDays.map((day) => {
          const model = dayByNumber.get(day);
          const isSelected = day === selectedDay;
          const isToday = day === currentDay;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-current={isSelected ? 'true' : undefined}
              className={`flex min-h-[72px] flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors ${
                isSelected
                  ? 'border-primary bg-primary/5 ring-1 ring-primary'
                  : 'border-hairline hover:border-primary/50'
              }`}
            >
              <span className="flex w-full items-center justify-between gap-1">
                <span
                  className={`text-[11px] font-bold ${
                    isSelected ? 'text-primary' : model?.completed ? 'text-success' : 'text-ink'
                  }`}
                >
                  Day {day}
                </span>
                {model?.completed ? (
                  <CheckIcon className="h-3.5 w-3.5 flex-none text-success" aria-label="Completed" />
                ) : model?.inProgress ? (
                  <span className="h-2 w-2 flex-none rounded-full bg-primary" aria-label="In progress" />
                ) : isToday ? (
                  <span className="flex-none text-[9px] font-semibold uppercase tracking-wide text-primary">Today</span>
                ) : null}
              </span>
              <span className="line-clamp-2 text-[11px] leading-snug text-slate">{model?.title ?? ''}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
