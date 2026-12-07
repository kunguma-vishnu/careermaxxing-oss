'use client';

import { ZapIcon, TrophyIcon, CheckIcon } from '@/components/icons';

const LEVEL_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-hairline',
  1: 'bg-primary/25',
  2: 'bg-primary/45',
  3: 'bg-primary/70',
  4: 'bg-primary',
};

/**
 * Interview Ready's compact LeetCode/GitHub-style activity heatmap —
 * deliberately used ONLY by Interview Ready (InterviewSprintV4View). Build
 * a Project uses its own, visually and structurally different
 * ProjectProgressTracker component (a phase-grouped project tracker, not a
 * uniform square-cell grid) — the two tabs share only small presentational
 * primitives (icons, panel styling), never this component, so they don't
 * look or behave like the same widget. Accepts only pre-computed, plain
 * data; contains no interview-specific logic beyond the label props passed
 * in by its one caller — activity levels/tooltips/stats are computed in
 * lib/roadmap/contribution.ts + lib/roadmap/evidence.ts.
 *
 * Deliberately compact: fixed-size small cells (not a stretching percentage
 * grid) so the section stays visually secondary to the 30-day roadmap below
 * it. `max-w-[320px]` is a ceiling, not a fill target; the actual grid (7
 * columns of ~13px cells) is far narrower than that.
 */
export default function SprintProgressHeatmap({
  sprintLabel,
  dailyLevels,
  dailyTooltips,
  currentStreak,
  longestStreak,
  activeDays,
  completedDays,
  totalCompletedItems,
  totalCompletedItemsLabel,
  extraStat,
  selectedDay,
  currentDay,
  onSelectDay,
}: {
  sprintLabel: string;
  dailyLevels: readonly (0 | 1 | 2 | 3 | 4)[];
  dailyTooltips: readonly string[];
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  completedDays: number;
  totalCompletedItems: number;
  totalCompletedItemsLabel: string;
  extraStat?: { label: string; value: string };
  selectedDay: number;
  currentDay?: number;
  onSelectDay?: (day: number) => void;
}) {
  return (
    <section className="panel p-3 sm:p-4" aria-label={`${sprintLabel} progress and activity`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-mist">{sprintLabel} progress</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate">
          <span className="flex items-center gap-1">
            <ZapIcon className="h-3 w-3 flex-none text-primary" />
            <span className="font-semibold text-ink">{currentStreak}</span> streak
          </span>
          <span className="flex items-center gap-1">
            <TrophyIcon className="h-3 w-3 flex-none text-mist" />
            <span className="font-semibold text-ink">{longestStreak}</span> best
          </span>
          <span className="flex items-center gap-1">
            <CheckIcon className="h-3 w-3 flex-none text-mist" />
            <span className="font-semibold text-ink">{completedDays}</span> days done
          </span>
          <span>
            <span className="font-semibold text-ink">{activeDays}</span> active
          </span>
          <span>
            <span className="font-semibold text-ink">{totalCompletedItems}</span> {totalCompletedItemsLabel}
          </span>
          {extraStat && (
            <span>
              <span className="font-semibold text-ink">{extraStat.value}</span> {extraStat.label}
            </span>
          )}
        </div>
      </div>

      <div
        role="grid"
        aria-label={`${sprintLabel} 30-day activity`}
        className="mt-2.5 grid w-fit max-w-[320px] grid-cols-[repeat(7,10px)] gap-[3px] sm:grid-cols-[repeat(7,13px)]"
      >
        {dailyLevels.map((level, i) => {
          const day = i + 1;
          const isSelected = day === selectedDay;
          const isToday = currentDay !== undefined && day === currentDay;
          const tooltip = dailyTooltips[i] ?? `Day ${day}`;
          const Tag = onSelectDay ? 'button' : 'div';
          return (
            <Tag
              key={day}
              type={onSelectDay ? 'button' : undefined}
              role="gridcell"
              title={tooltip}
              aria-label={tooltip}
              aria-current={isSelected ? 'date' : undefined}
              onClick={onSelectDay ? () => onSelectDay(day) : undefined}
              className={`h-[10px] w-[10px] rounded-[2px] sm:h-[13px] sm:w-[13px] ${LEVEL_CLASS[level]} ${
                isSelected
                  ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface'
                  : isToday
                    ? 'ring-1 ring-primary/50'
                    : ''
              } ${onSelectDay ? 'cursor-pointer' : ''}`}
            />
          );
        })}
      </div>
    </section>
  );
}
