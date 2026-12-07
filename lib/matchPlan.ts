import type { BulletImprovement, MatchBand, ProjectTransformation } from '@/lib/ai';

export type ReviewBulletKind = 'real_experience' | 'proposed_poc';
export type ReviewDecision = 'accepted' | 'edited' | 'rejected';

export interface PlannedBullet {
  id: string;
  kind: ReviewBulletKind;
  original: string;
  proposed: string;
  context?: string;
  source_bullet_id?: string;
  source_company?: string;
  score_gain?: number;
  projected_score_after?: number;
  project_name?: string;
  target_gap_ids?: string[];
  project_status?: 'proposed_not_completed';
}

export interface ReviewedBullet extends PlannedBullet {
  decision: ReviewDecision;
}

export interface PlannedChanges {
  bullets: PlannedBullet[];
  keywords: string[];
  current_score?: number;
  projected_score?: number;
  target_score?: number;
}

/**
 * Deterministic FNV-1a hash. Match results are immutable once stored, so an
 * id derived from the bullet's kind, source, proposed wording, and occurrence
 * remains identical in the live workspace and when the same match is reopened
 * from History.
 */
function stableBulletId(kind: ReviewBulletKind, parts: string[], occurrence: number): string {
  const input = `${kind}\u001f${parts.join('\u001f')}\u001f${occurrence}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${kind}:${(hash >>> 0).toString(36)}`;
}

/** The accepted/edited list sent to resume generation. Rejected items never leave the review screen. */
export function finalizeReviewedBullets(items: ReviewedBullet[]): PlannedBullet[] {
  return items
    .filter((item) => item.decision !== 'rejected' && item.proposed.trim().length > 0)
    .map(({ decision: _decision, ...item }) => ({ ...item, proposed: item.proposed.trim() }));
}

/** POCs never contribute; rejected work changes immediately stop contributing. */
export function projectedScoreForReviewedBullets(
  currentScore: number | undefined,
  items: ReviewedBullet[],
  fallback?: number,
): number | undefined {
  if (typeof currentScore !== 'number') return fallback;
  const acceptedWorkGain = items
    .filter((item) => item.kind === 'real_experience' && item.decision !== 'rejected')
    .reduce((total, item) => total + (item.score_gain ?? 0), 0);
  return Math.min(100, Math.round(currentScore) + acceptedWorkGain);
}

/**
 * Server-safe reconciliation of the browser's reviewed payload with the
 * immutable plan stored on the match. User-edited wording is preserved, but
 * provenance/kind/company/score metadata always comes from the server plan.
 */
export function validateReviewedBulletsAgainstPlan(
  reviewed: PlannedBullet[] | undefined,
  planned: PlannedBullet[],
): PlannedBullet[] | null {
  if (!reviewed) return [];
  const allowed = new Map(planned.map((item) => [item.id, item]));
  const seenIds = new Set<string>();
  const seenSourceIds = new Set<string>();
  const out: PlannedBullet[] = [];
  let workCount = 0;

  for (const item of reviewed) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string') return null;
    const source = allowed.get(item.id);
    if (!source || seenIds.has(item.id) || item.kind !== source.kind || item.original !== source.original) return null;
    if (typeof item.proposed !== 'string' || !item.proposed.trim()) return null;
    seenIds.add(item.id);
    if (source.kind === 'real_experience') {
      workCount += 1;
      if (workCount > 3) return null;
      const sourceId = source.source_bullet_id?.trim();
      if (!sourceId || /[\s,|]/.test(sourceId) || !source.source_company?.trim()) return null;
      if (seenSourceIds.has(sourceId)) return null;
      seenSourceIds.add(sourceId);
    }
    out.push({ ...source, proposed: item.proposed.trim() });
  }
  return out;
}

/**
 * Builds the bullet list fed into RewritePanel's ConfirmChangesModal from a
 * completed Job Scan: the curated, high-impact bullet_improvements FIRST
 * (source_context -> original, rewritten_bullet -> proposed) — these are the
 * score-ranked positioning-focused rewrites, the ones most worth surfacing — followed
 * by the exhaustive per-bullet rewrites, de-duplicated by the rewritten text
 * so the same improvement is never offered twice. Proposed POC bullets from
 * project transformations are appended to the same list with a distinct kind.
 * Used by both JobMatching.tsx (a fresh scan) and HistoryClient.tsx
 * (re-opening a past scan), so both review paths behave identically. Pure —
 * no network/DOM — so it is independently testable.
 */
export function buildPlannedBullets(
  bullets: { original: string; rewritten: string }[],
  bulletImprovements: BulletImprovement[] | undefined | null,
  projectTransformations: ProjectTransformation[] | undefined | null = [],
): PlannedBullet[] {
  const usedSources = new Set<string>();
  const fromImprovements: PlannedBullet[] = [];
  const improvements = bulletImprovements ?? [];
  for (let index = 0; index < improvements.length; index++) {
    const b = improvements[index];
    if (fromImprovements.length >= 3) break;
    const sourceKey = (b.source_bullet_id ?? b.source_context).trim().toLowerCase();
    if (!sourceKey || usedSources.has(sourceKey)) continue;
    usedSources.add(sourceKey);
    fromImprovements.push({
      id: stableBulletId(
        'real_experience',
        [b.source_bullet_id ?? b.source_context, b.source_context, b.rewritten_bullet],
        index,
      ),
      kind: 'real_experience',
      original: b.source_context,
      proposed: b.rewritten_bullet,
      context: b.why_it_is_stronger,
      source_bullet_id: b.source_bullet_id,
      source_company: b.source_company,
      score_gain: b.score_gain,
      projected_score_after: b.projected_score_after,
    });
  }
  const seen = new Set(fromImprovements.map((b) => b.proposed.trim().toLowerCase()));
  const fallbackSources = new Set(usedSources);
  const fromBullets: PlannedBullet[] = bullets
    .filter((b) => {
      const originalKey = b.original.trim().toLowerCase();
      if (seen.has(b.rewritten.trim().toLowerCase()) || fallbackSources.has(originalKey)) return false;
      fallbackSources.add(originalKey);
      return true;
    })
    .slice(0, Math.max(0, 3 - fromImprovements.length))
    .map((b, index) => ({
      id: stableBulletId('real_experience', [b.original, b.rewritten], index),
      kind: 'real_experience',
      original: b.original,
      proposed: b.rewritten,
    }));
  const fromPocs: PlannedBullet[] = (projectTransformations ?? []).flatMap((transformation, transformationIndex) =>
    (transformation.future_resume_bullets ?? []).map((bullet, bulletIndex) => ({
      id: stableBulletId(
        'proposed_poc',
        [
          transformation.project_name ?? '',
          transformation.source_experience,
          transformation.target_gap,
          transformation.recommended_extension,
          bullet,
          String(transformationIndex),
          String(bulletIndex),
        ],
        0,
      ),
      kind: 'proposed_poc' as const,
      original: transformation.source_experience,
      proposed: /^\s*(?:\[?proposed|not yet completed)/i.test(bullet)
        ? bullet
        : `[Proposed — not yet completed] ${bullet}`,
      context: `${transformation.project_name ? `${transformation.project_name} · ` : ''}${transformation.recommended_extension} · Gap addressed: ${transformation.target_gap}`,
      project_name: transformation.project_name,
      target_gap_ids: transformation.target_gap_ids?.length
        ? transformation.target_gap_ids
        : transformation.target_gap_id
          ? [transformation.target_gap_id]
          : [],
      project_status: transformation.project_status,
    })),
  );
  return [...fromImprovements, ...fromBullets, ...fromPocs];
}

/**
 * Band-visibility helpers for the shortlist-readiness redesign (2026-07-17).
 * Shared by JobMatching.tsx and HistoryClient.tsx so "should the Create
 * resume / Interview Prep block even render" is decided identically in both
 * places, same pattern as buildPlannedBullets above.
 *
 * `band` is `undefined` for every match_runs row created before this patch
 * (no match_band field ever stored) — those must keep behaving exactly as
 * they did pre-redesign, so `undefined` always resolves to "show it".
 * role_mismatch (<30%) and not_ready (30-49%) are the only bands that hide
 * these blocks entirely, per the redesign's token-efficiency requirement:
 * resume rewriting/Interview Prep aren't just visually de-emphasized there,
 * the whole code path is skipped.
 */
export function showsResumeCreation(band?: MatchBand): boolean {
  return band !== 'role_mismatch' && band !== 'not_ready';
}

export function showsInterviewPrep(band?: MatchBand): boolean {
  return band !== 'role_mismatch' && band !== 'not_ready';
}
