/**
 * Pure, deterministic streak/contribution-calendar/mission-day logic for the
 * Interview Sprint daily-practice system. No AI imports, no I/O — everything
 * here is computed client- or server-side from already-fetched data
 * (generated_at, the generated plan's day/task shape, and saved evidence
 * rows). Never makes a model call.
 */

import type { InterviewSprintV4, InterviewTaskV4 } from './validate';
import type { RolePracticeConfig } from './practiceConfig';
import { isDayActive, type EvidenceRow } from './evidence';

const DAY_MS = 24 * 60 * 60 * 1000;
export const TOTAL_DAYS = 30;

/** Which day (1-30) "Today's Mission" should default to, given when the
 *  plan was generated. Clamped to [1, 30] — future days are never locked,
 *  this only picks the default selection. */
export function currentMissionDay(generatedAt: string, now: Date = new Date()): number {
  const generated = new Date(generatedAt);
  if (Number.isNaN(generated.getTime())) return 1;
  const elapsedDays = Math.floor((now.getTime() - generated.getTime()) / DAY_MS);
  return Math.min(TOTAL_DAYS, Math.max(1, elapsedDays + 1));
}

/** Distinct track ids scheduled for each day, keyed by day number — the
 *  input `isDayActive`/`isDayFullyComplete`/contribution-level calculations
 *  need to know what a day's tasks actually cover. */
export function trackIdsByDay(interviewSprint: InterviewSprintV4): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  for (const d of interviewSprint.days) {
    out[d.day] = Array.from(new Set(d.tasks.map((t) => t.track_id)));
  }
  return out;
}

/** Days (1-30) that have at least one completed track — computed with zero AI calls. */
export function activeDaysSet(dayTrackIds: Record<number, string[]>, evidence: readonly EvidenceRow[]): Set<number> {
  const out = new Set<number>();
  for (const [dayStr, trackIds] of Object.entries(dayTrackIds)) {
    const day = Number(dayStr);
    if (isDayActive(trackIds, evidence, day)) out.add(day);
  }
  return out;
}

/**
 * Current streak: walks backward from `uptoDay` to find the most recent
 * active day (so a not-yet-done "today" doesn't zero out yesterday's
 * streak), then counts consecutive active days ending there.
 */
export function currentStreak(activeDays: ReadonlySet<number>, uptoDay: number): number {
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

/** Longest run of consecutive active days across the full 1-30 range. */
export function longestStreak(activeDays: ReadonlySet<number>, totalDays: number = TOTAL_DAYS): number {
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

export function activeDaysCount(activeDays: ReadonlySet<number>): number {
  return activeDays.size;
}

/**
 * Contribution intensity level for a single day, purely from the count of
 * that day's completed tracks — the exact formula from the product spec:
 * 0 -> 0, 1 -> 1, 2 -> 2, 3 -> 3, 4+ -> 4.
 */
export function contributionLevel(completedTrackCount: number): 0 | 1 | 2 | 3 | 4 {
  if (completedTrackCount <= 0) return 0;
  if (completedTrackCount === 1) return 1;
  if (completedTrackCount === 2) return 2;
  if (completedTrackCount === 3) return 3;
  return 4;
}

/**
 * Human-readable label for what one day actually covers, derived from that
 * day's scheduled tracks — e.g. "DSA + Behavioural", "LLD/HLD" — so the
 * 30-day plan never shows a bare "Day N" with no content hint. Track ids
 * that don't resolve against the practice config are skipped (never
 * rendered raw); an empty result means the caller should fall back to no
 * suffix at all.
 */
export function dayTrackLabel(
  trackIds: readonly string[],
  practiceConfig: RolePracticeConfig
): string {
  const labelByTrack = new Map(practiceConfig.tracks.map((t) => [t.id, t.label] as const));
  const labels = Array.from(new Set(trackIds))
    .map((id) => labelByTrack.get(id))
    .filter((l): l is string => !!l);
  return labels.join(' + ');
}

/**
 * Concrete card title for one day in the 5-day roadmap navigator — e.g.
 * "DSA: Arrays & Hashing" or "Behavioural: Ownership" — derived from the
 * day's PRIMARY (first) generated task: its track's configured label plus
 * the task's own topic, so a card is never just a generic track-combination
 * label. Falls back to the track label alone when the topic is missing, and
 * to the joined track labels (dayTrackLabel) when nothing else resolves.
 */
export function dayCardTitle(
  tasks: readonly InterviewTaskV4[],
  practiceConfig: RolePracticeConfig
): string {
  const primary = tasks[0];
  if (primary) {
    const trackLabel = practiceConfig.tracks.find((t) => t.id === primary.track_id)?.label;
    const topic = primary.topic?.trim();
    if (trackLabel && topic) return `${trackLabel}: ${topic}`;
    if (trackLabel) return trackLabel;
    if (topic) return topic;
  }
  return dayTrackLabel(
    tasks.map((t) => t.track_id),
    practiceConfig
  );
}

export interface RoleSpecificTotal {
  category: string;
  count: number;
}

/** Factual per-track completed-task totals, labeled with each track's
 *  contribution category (e.g. "coding problems completed"). No readiness
 *  score, no AI — just counts. */
export function roleSpecificTotals(
  practiceConfig: RolePracticeConfig,
  evidence: readonly EvidenceRow[]
): RoleSpecificTotal[] {
  const countByTrack: Record<string, number> = {};
  for (const row of evidence) {
    if (row.status === 'completed') {
      countByTrack[row.track_id] = (countByTrack[row.track_id] ?? 0) + 1;
    }
  }
  return practiceConfig.tracks.map((t) => ({
    category: t.contributionCategory,
    count: countByTrack[t.id] ?? 0,
  }));
}
