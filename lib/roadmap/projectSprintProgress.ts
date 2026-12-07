/**
 * Pure, deterministic heatmap/streak/stats logic for the Build a Project
 * sprint (schema v4, sub-task based). Deliberately self-contained — no
 * imports from lib/roadmap/contribution.ts or lib/roadmap/evidence.ts
 * (Interview Ready's equivalent modules), and vice versa, so Interview
 * Ready streak/activity calculations can never accidentally read project
 * data and project calculations can never read interview evidence. Mirrors
 * the existing "duplicate a few small pure helpers instead of sharing"
 * convention already used between normalizeInterviewSprint.ts and
 * normalizeProjectSprint.ts.
 *
 * A project day is fully complete only when every sub-task is done AND the
 * expected-artefact confirmation AND the definition-of-done confirmation
 * are BOTH separately true — never inferred merely from all sub-tasks being
 * checked. The heatmap ratio treats the artefact/DoD confirmations as two
 * additional "units" alongside the sub-tasks specifically so that a ratio
 * of 100% (heatmap level 4) always coincides exactly with
 * isProjectDayFullyComplete — a day can never show "fully green" while a
 * confirmation is still pending.
 */

export const PROJECT_TOTAL_DAYS = 30;

/**
 * Build a Project's own 7-phase structure — deliberately separate from
 * Interview Ready's 5 milestones (MILESTONES_V4 in lib/roadmap/validate.ts).
 * Phases are a pure function of the day number, never stored per day (same
 * "compute, don't persist" pattern as milestones), so the UI can group any
 * day into a phase without regenerating content.
 */
export type ProjectPhaseId =
  | 'direction'
  | 'setup'
  | 'core_build'
  | 'production_quality'
  | 'deployment'
  | 'demo'
  | 'resume_proof';

/** Ranges follow the fixed project learning sequence (2026-07-19): Days 1-3
 *  problem/target user/scope, 4-8 PRD + architecture + environment +
 *  boilerplate, 9-18 guided core implementation, 19-22 testing/quality/
 *  security, 23-25 deployment or publication, 26-28 docs + demo, 29-30
 *  interview story + resume proof. */
export const PROJECT_PHASES_V4: { id: ProjectPhaseId; label: string; firstDay: number; lastDay: number }[] = [
  { id: 'direction', label: 'Understand the Problem', firstDay: 1, lastDay: 3 },
  { id: 'setup', label: 'Plan & Setup', firstDay: 4, lastDay: 8 },
  { id: 'core_build', label: 'Core Build', firstDay: 9, lastDay: 18 },
  { id: 'production_quality', label: 'Quality & Testing', firstDay: 19, lastDay: 22 },
  { id: 'deployment', label: 'Deployment', firstDay: 23, lastDay: 25 },
  { id: 'demo', label: 'Docs & Demo', firstDay: 26, lastDay: 28 },
  { id: 'resume_proof', label: 'Story & Resume Proof', firstDay: 29, lastDay: 30 },
];

/** Pure day -> phase mapping. Clamped so an out-of-range day never throws. */
export function projectPhaseForDay(day: number): ProjectPhaseId {
  const found = PROJECT_PHASES_V4.find((p) => day >= p.firstDay && day <= p.lastDay);
  if (found) return found.id;
  return day < 1 ? PROJECT_PHASES_V4[0].id : PROJECT_PHASES_V4[PROJECT_PHASES_V4.length - 1].id;
}

export function projectPhaseLabel(id: ProjectPhaseId): string {
  return PROJECT_PHASES_V4.find((p) => p.id === id)?.label ?? id;
}

export interface ProjectProgressState {
  /** Key "<day>:<subtaskId>". */
  subtasks: Record<string, boolean>;
  /** Key "<day>". */
  artefacts: Record<string, boolean>;
  /** Key "<day>". */
  dod: Record<string, boolean>;
}

export function emptyProjectProgressState(): ProjectProgressState {
  return { subtasks: {}, artefacts: {}, dod: {} };
}

function subtaskKey(day: number, subtaskId: string): string {
  return `${day}:${subtaskId}`;
}

export function isSubtaskComplete(day: number, subtaskId: string, state: ProjectProgressState): boolean {
  return state.subtasks[subtaskKey(day, subtaskId)] === true;
}

export function isArtefactConfirmed(day: number, state: ProjectProgressState): boolean {
  return state.artefacts[String(day)] === true;
}

export function isDefinitionOfDoneConfirmed(day: number, state: ProjectProgressState): boolean {
  return state.dod[String(day)] === true;
}

export function completedSubtaskCountForDay(
  day: number,
  subtaskIds: readonly string[],
  state: ProjectProgressState
): number {
  return subtaskIds.filter((id) => isSubtaskComplete(day, id, state)).length;
}

/** A day is fully complete only when every sub-task is done AND both
 *  confirmations are true — a checked-off task list alone is never enough. */
export function isProjectDayFullyComplete(
  day: number,
  subtaskIds: readonly string[],
  state: ProjectProgressState
): boolean {
  if (subtaskIds.length === 0) return false;
  const allSubtasksDone = subtaskIds.every((id) => isSubtaskComplete(day, id, state));
  return allSubtasksDone && isArtefactConfirmed(day, state) && isDefinitionOfDoneConfirmed(day, state);
}

/** A day is "active" on the contribution calendar when at least one unit
 *  (a sub-task, the artefact confirmation, or the DoD confirmation) is done. */
export function isProjectDayActive(day: number, subtaskIds: readonly string[], state: ProjectProgressState): boolean {
  return (
    subtaskIds.some((id) => isSubtaskComplete(day, id, state)) ||
    isArtefactConfirmed(day, state) ||
    isDefinitionOfDoneConfirmed(day, state)
  );
}

/**
 * Ratio of completed units to total units for a day, where a "unit" is
 * either a sub-task, the artefact confirmation, or the DoD confirmation.
 */
export function projectDayCompletionRatio(
  day: number,
  subtaskIds: readonly string[],
  state: ProjectProgressState
): number {
  const totalUnits = subtaskIds.length + 2;
  if (totalUnits <= 0) return 0;
  const completedUnits =
    completedSubtaskCountForDay(day, subtaskIds, state) +
    (isArtefactConfirmed(day, state) ? 1 : 0) +
    (isDefinitionOfDoneConfirmed(day, state) ? 1 : 0);
  return completedUnits / totalUnits;
}

/** Exact formula from the product spec: 0% -> 0, 1-25% -> 1, 26-50% -> 2, 51-99% -> 3, 100% -> 4. */
export function projectContributionLevel(ratio: number): 0 | 1 | 2 | 3 | 4 {
  if (ratio >= 1) return 4;
  if (ratio <= 0) return 0;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  return 3;
}

export function projectActiveDaysSet(
  dayToSubtaskIds: Record<number, string[]>,
  state: ProjectProgressState
): Set<number> {
  const out = new Set<number>();
  for (const [dayStr, subtaskIds] of Object.entries(dayToSubtaskIds)) {
    const day = Number(dayStr);
    if (isProjectDayActive(day, subtaskIds, state)) out.add(day);
  }
  return out;
}

/** Duplicated from lib/roadmap/contribution.ts on purpose — see module docblock. */
export function projectCurrentStreak(activeDays: ReadonlySet<number>, uptoDay: number): number {
  let mostRecentActive = -1;
  for (let d = uptoDay; d >= 1; d--) {
    if (activeDays.has(d)) {
      mostRecentActive = d;
      break;
    }
  }
  if (mostRecentActive === -1) return 0;
  let streak = 0;
  for (let d = mostRecentActive; d >= 1; d--) {
    if (activeDays.has(d)) streak++;
    else break;
  }
  return streak;
}

/** Duplicated from lib/roadmap/contribution.ts on purpose — see module docblock. */
export function projectLongestStreak(activeDays: ReadonlySet<number>, totalDays: number = PROJECT_TOTAL_DAYS): number {
  let longest = 0;
  let current = 0;
  for (let d = 1; d <= totalDays; d++) {
    if (activeDays.has(d)) {
      current++;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  return longest;
}

export function projectActiveDaysCount(activeDays: ReadonlySet<number>): number {
  return activeDays.size;
}

export interface ProjectStats {
  subtasksCompleted: number;
  daysCompleted: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  /** 0-100, rounded. */
  overallCompletionPercent: number;
}

export function computeProjectStats(
  dayToSubtaskIds: Record<number, string[]>,
  state: ProjectProgressState,
  uptoDay: number
): ProjectStats {
  const days = Object.keys(dayToSubtaskIds).map(Number);
  let subtasksCompleted = 0;
  let daysCompleted = 0;
  let totalRatio = 0;
  for (const day of days) {
    const subtaskIds = dayToSubtaskIds[day] ?? [];
    subtasksCompleted += completedSubtaskCountForDay(day, subtaskIds, state);
    if (isProjectDayFullyComplete(day, subtaskIds, state)) daysCompleted++;
    totalRatio += projectDayCompletionRatio(day, subtaskIds, state);
  }
  const activeDays = projectActiveDaysSet(dayToSubtaskIds, state);
  return {
    subtasksCompleted,
    daysCompleted,
    activeDays: projectActiveDaysCount(activeDays),
    currentStreak: projectCurrentStreak(activeDays, uptoDay),
    longestStreak: projectLongestStreak(activeDays),
    overallCompletionPercent: days.length > 0 ? Math.round((totalRatio / days.length) * 100) : 0,
  };
}
