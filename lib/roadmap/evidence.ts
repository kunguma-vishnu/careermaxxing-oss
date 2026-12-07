/**
 * Pure, deterministic evidence-completion logic for the Interview Sprint
 * daily-practice system. No AI imports, no I/O — this file decides whether
 * a saved evidence submission counts as "completed" for a track, and
 * whether a day is active/fully-complete, purely from the central practice
 * config (lib/roadmap/practiceConfig.ts) and already-saved evidence rows.
 *
 * Deliberately never trusts AI-generated wording (e.g. a task's
 * `completion_criteria` text) — required fields and their minimum-length
 * thresholds come entirely from the practice config, per the product rule
 * that a checkbox alone, a blank field, or an empty draft never completes
 * a task.
 */

import type { TrackConfig } from './practiceConfig';

export type EvidenceStatus = 'draft' | 'completed';

export interface EvidenceRow {
  day: number;
  track_id: string;
  fields: Record<string, string>;
  status: EvidenceStatus;
  created_at: string;
  updated_at: string;
}

/** Blank and whitespace-only values never count, regardless of threshold. */
export function isFieldMeaningful(value: string | undefined | null, minLength: number): boolean {
  return typeof value === 'string' && value.trim().length >= minLength;
}

/** Strips any field id not declared on the track and coerces to strings —
 *  defends against a client posting arbitrary/extra keys. */
export function sanitizeEvidenceFields(track: TrackConfig, rawFields: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rawFields || typeof rawFields !== 'object') return out;
  const raw = rawFields as Record<string, unknown>;
  for (const f of track.evidenceFields) {
    const v = raw[f.id];
    if (typeof v === 'string') out[f.id] = v;
  }
  return out;
}

/** A task is complete only when every REQUIRED field for its track has
 *  meaningful (non-blank, non-whitespace, minimum-length) saved content.
 *  Optional fields never block completion. Computed server-side only —
 *  never trust a client-supplied `status`. */
export function computeEvidenceStatus(track: TrackConfig, fields: Record<string, string>): EvidenceStatus {
  const requiredFields = track.evidenceFields.filter((f) => f.required);
  const allMet = requiredFields.every((f) => isFieldMeaningful(fields[f.id], f.minLength));
  return allMet ? 'completed' : 'draft';
}

/** Track ids with completed evidence for a specific day. */
export function completedTrackIdsForDay(day: number, evidence: readonly EvidenceRow[]): Set<string> {
  const out = new Set<string>();
  for (const row of evidence) {
    if (row.day === day && row.status === 'completed') out.add(row.track_id);
  }
  return out;
}

/** A day is "active" on the contribution calendar when at least one of its
 *  scheduled tracks has completed evidence. `dayTrackIds` should be the
 *  distinct track ids of the tasks the generated plan scheduled for that day. */
export function isDayActive(dayTrackIds: readonly string[], evidence: readonly EvidenceRow[], day: number): boolean {
  const completed = completedTrackIdsForDay(day, evidence);
  return dayTrackIds.some((id) => completed.has(id));
}

/** A day is "fully completed" only when every one of its scheduled tracks
 *  has completed evidence — not just one. */
export function isDayFullyComplete(
  dayTrackIds: readonly string[],
  evidence: readonly EvidenceRow[],
  day: number
): boolean {
  if (dayTrackIds.length === 0) return false;
  const completed = completedTrackIdsForDay(day, evidence);
  return dayTrackIds.every((id) => completed.has(id));
}

/** Count of the day's scheduled tracks that have completed evidence — the
 *  input to the contribution-intensity formula (lib/roadmap/contribution.ts). */
export function completedTrackCountForDay(
  dayTrackIds: readonly string[],
  evidence: readonly EvidenceRow[],
  day: number
): number {
  const completed = completedTrackIdsForDay(day, evidence);
  return new Set(dayTrackIds).size === 0
    ? 0
    : Array.from(new Set(dayTrackIds)).filter((id) => completed.has(id)).length;
}
