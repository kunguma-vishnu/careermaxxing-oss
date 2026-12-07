/**
 * Groups a user's teach_runs (Interview Prep) AND resume_rewrites (created
 * resumes) under their parent match_runs (Job Match) for History — pure,
 * DOM-free logic extracted out of components/HistoryClient.tsx so it's
 * independently unit-testable (see tests/history-grouping.test.ts),
 * matching the pattern already used by lib/matchPlan.ts / lib/teachSections.ts.
 *
 * Grouping uses ONLY the real match_run_id foreign-key relationship — never
 * company name, role name, resume name, or timestamps. A row whose
 * match_run_id doesn't point at any match_run in the given `matches` list
 * (no match_run_id at all, a genuinely orphaned/legacy row, or a match_run
 * the caller didn't load) is preserved as a standalone/orphan entry rather
 * than dropped.
 */

export interface HistoryMatchLike {
  id: string;
}

export interface HistoryTeachLike {
  id: string;
  match_run_id: string | null;
}

export interface GroupedTeachRuns<T extends HistoryTeachLike> {
  /** match_run_id -> the current (most recent) linked teach_run. */
  byMatchId: Record<string, T>;
  /** teach_runs with no valid parent match_run — never hidden or deleted. */
  orphans: T[];
}

/**
 * `teaches` should already be ordered newest-first (the History page's own
 * query orders by created_at descending) so the first entry seen per
 * match_run_id is treated as the current one — relevant if legacy data ever
 * has more than one teach_run per match (pre-dating the idempotency unique
 * index in supabase/2026-07-17-teach-idempotency.sql).
 */
export function groupTeachByMatch<M extends HistoryMatchLike, T extends HistoryTeachLike>(
  matches: readonly M[],
  teaches: readonly T[]
): GroupedTeachRuns<T> {
  const matchIds = new Set(matches.map((m) => m.id));
  const byMatchId: Record<string, T> = {};
  const orphans: T[] = [];

  for (const t of teaches) {
    if (t.match_run_id && matchIds.has(t.match_run_id)) {
      if (!(t.match_run_id in byMatchId)) byMatchId[t.match_run_id] = t;
    } else {
      orphans.push(t);
    }
  }

  return { byMatchId, orphans };
}

/**
 * Groups a user's resume_rewrites (created resumes) under their parent
 * match_runs (Job Match), same real-FK-only rule as groupTeachByMatch above
 * (added 2026-07-17 for the Tailor-made Resume feature). Unlike teach_runs
 * (at most one per match), a single match can legitimately have UP TO TWO
 * linked rewrites — a 'standard' one and a 'target_state' one — so
 * `byMatchId` maps to an ARRAY, not a single row. A rewrite whose
 * match_run_id is null (audit-based creation) or doesn't point at any
 * match_run in the given `matches` list is preserved as a standalone/orphan
 * entry rather than dropped.
 */
export interface HistoryRewriteLike {
  id: string;
  match_run_id: string | null;
}

export interface GroupedRewrites<T extends HistoryRewriteLike> {
  /** match_run_id -> every linked resume_rewrites row for that match (0-2 in practice: standard + target_state). */
  byMatchId: Record<string, T[]>;
  /** resume_rewrites with no valid parent match_run — never hidden or deleted. */
  orphans: T[];
}

export function groupRewritesByMatch<M extends HistoryMatchLike, T extends HistoryRewriteLike>(
  matches: readonly M[],
  rewrites: readonly T[]
): GroupedRewrites<T> {
  const matchIds = new Set(matches.map((m) => m.id));
  const byMatchId: Record<string, T[]> = {};
  const orphans: T[] = [];

  for (const r of rewrites) {
    if (r.match_run_id && matchIds.has(r.match_run_id)) {
      (byMatchId[r.match_run_id] ??= []).push(r);
    } else {
      orphans.push(r);
    }
  }

  return { byMatchId, orphans };
}

/** One line item in a Job Match card's credit breakdown, e.g. { label: 'Job Match', credits: 1 }. */
export interface CreditBreakdownPart {
  label: string;
  credits: number;
}

/**
 * Builds the "N credits total — 1 Job Match + 1 Optimized Resume + ..."
 * breakdown line from whichever parts actually apply to THIS Job Match —
 * never a hardcoded per-combination string. Only parts with credits > 0 are
 * included (a part representing something not generated for this match
 * should simply be omitted by the caller before calling this).
 */
export function formatCreditBreakdown(parts: CreditBreakdownPart[]): { total: number; text: string } {
  const total = parts.reduce((sum, p) => sum + p.credits, 0);
  const text = `${total} credit${total === 1 ? '' : 's'} total: ${parts.map((p) => `${p.credits} ${p.label}`).join(' + ')}`;
  return { total, text };
}
