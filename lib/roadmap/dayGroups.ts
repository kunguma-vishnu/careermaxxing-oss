/**
 * Pure 5-day pagination math for the Interview Ready roadmap navigator
 * (Days 1-5, 6-10, … 26-30). No AI imports, no I/O — the UI component
 * (components/roadmap/InterviewDayNavigator.tsx) renders entirely from
 * these helpers so the pagination contract (exactly 5 day cards visible at
 * a time, 6 groups, auto-open the group containing the selected day) is
 * unit-testable without a DOM.
 */

export const DAY_GROUP_SIZE = 5;
export const DAY_GROUP_COUNT = 6;

/** 0-based group index for a day (1-30). Clamped so an out-of-range day
 *  never produces a group that doesn't exist. */
export function dayGroupIndex(day: number): number {
  if (!Number.isFinite(day) || day < 1) return 0;
  return Math.min(DAY_GROUP_COUNT - 1, Math.floor((day - 1) / DAY_GROUP_SIZE));
}

export function clampGroupIndex(group: number): number {
  if (!Number.isFinite(group) || group < 0) return 0;
  return Math.min(DAY_GROUP_COUNT - 1, Math.floor(group));
}

/** The exactly-5 day numbers a group shows, e.g. group 1 -> [6,7,8,9,10]. */
export function daysInGroup(group: number): number[] {
  const g = clampGroupIndex(group);
  return Array.from({ length: DAY_GROUP_SIZE }, (_, i) => g * DAY_GROUP_SIZE + i + 1);
}

/** Header label for a group, e.g. "Days 6–10". */
export function dayGroupLabel(group: number): string {
  const days = daysInGroup(group);
  return `Days ${days[0]}–${days[days.length - 1]}`;
}
