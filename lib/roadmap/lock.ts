/**
 * Pure 30-day regeneration lock math for the roadmap, extracted out of
 * app/api/roadmap/route.ts so it can be unit-tested without a Supabase
 * client. No behavior change from the original inline version — same
 * MIN_DAYS_BETWEEN_UPDATES, same legacy-bypass rule (a legacy/missing
 * roadmap can always regenerate; a current v3 roadmap is locked until
 * `nextRoadmapUpdateAt(generatedAt)`).
 */

export const ROADMAP_MIN_DAYS_BETWEEN_UPDATES = 30;

export function nextRoadmapUpdateAt(generatedAt: string, minDays: number = ROADMAP_MIN_DAYS_BETWEEN_UPDATES): Date {
  const d = new Date(generatedAt);
  d.setDate(d.getDate() + minDays);
  return d;
}

/** True if the user is allowed to (re)generate right now. */
export function canRegenerateRoadmap(params: {
  hasExisting: boolean;
  isLegacy: boolean;
  generatedAt: string | null;
  now?: number;
}): boolean {
  if (!params.hasExisting || params.isLegacy) return true;
  if (!params.generatedAt) return true;
  const next = nextRoadmapUpdateAt(params.generatedAt);
  return (params.now ?? Date.now()) >= next.getTime();
}
