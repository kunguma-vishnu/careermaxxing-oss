/**
 * Deterministic (no AI call) matcher that anchors a Profile Analysis's
 * already-generated bullet improvements (`audit.improvements.bullets[]` —
 * `{original, improved}`, quoted verbatim from the source resume) onto
 * specific positions in the structure-only parse of that SAME resume
 * (lib/ai.ts's runStructureResume). This is what lets the Optimize tab's
 * PRE-generation canvas highlight real spots on the original resume before
 * any credit is spent.
 *
 * `audit.problems[].detail` is deliberately NOT used here — it's only
 * best-effort quoted ("where possible"), not guaranteed verbatim, and
 * overclaiming a precise position from it would repeat the exact mistake
 * the retracted Annotated Resume View made. An unmatched improvement simply
 * doesn't render on the canvas — it's still available in the bulk "Review
 * changes before creating" confirm modal, so nothing is lost, only not
 * pre-highlighted.
 */
import type { RewrittenResume } from '@/lib/ai';
import { bulletPath } from '@/lib/resumeFlags';

export interface PreGenFlag {
  path: string;
  /** The structured resume's own text at `path` — may differ slightly in whitespace/punctuation from `original` due to extraction artifacts. */
  current: string;
  /** The exact `original` text from the source bullet-improvement pair — the correlation key back into PlannedChanges.bullets (matched by string equality), since PlannedChanges has no notion of `path`. */
  original: string;
  suggested: string;
}

const STOPWORDS = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'over', 'across']);

/**
 * Exported for reuse by lib/resumeContentFidelity.ts (achievement/
 * certification duplicate detection + content-coverage checking) — one
 * normalization/matching algorithm for "is this the same real-world text",
 * not a second reimplementation.
 */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[•▪◦●∙·➢‣]/g, ' ')
    // Keep ASCII alphanumerics + common Latin-1 accented letters (covers
    // English + most European names); drop everything else. Avoids `\p{L}`
    // unicode property escapes, which need an ES6+ tsconfig target this
    // repo's `tsc --noEmit` doesn't set — same constraint lib/textNormalize.ts
    // works around.
    .replace(/[^a-z0-9À-ÿ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function significantTokens(s: string): Set<string> {
  return new Set(normalize(s).split(' ').filter((w) => w.length > 2 && !STOPWORDS.has(w)));
}

/**
 * Containment first (handles minor truncation/whitespace drift), then
 * token-overlap as a fallback for reordered/lightly-edited quotes — never
 * claims a match below a 60% overlap floor, matching the "best-effort, not
 * a guarantee" caution called out in the doc comment above.
 */
export function isMatch(a: string, b: string): boolean {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const ta = significantTokens(a);
  const tb = significantTokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let overlap = 0;
  ta.forEach((w) => {
    if (tb.has(w)) overlap++;
  });
  return overlap / Math.min(ta.size, tb.size) >= 0.6;
}

/** Finds the first not-yet-used bullet across experience then projects matching `original`, or null. */
function findBulletPath(
  structured: RewrittenResume,
  original: string,
  used: Set<string>,
): { path: string; text: string } | null {
  for (const [section, entries] of [
    ['experience', structured.experience] as const,
    ['projects', structured.projects] as const,
  ]) {
    for (let i = 0; i < (entries?.length ?? 0); i++) {
      const bullets = entries![i].bullets ?? [];
      for (let j = 0; j < bullets.length; j++) {
        const path = bulletPath(section, i, j);
        if (used.has(path)) continue;
        if (isMatch(bullets[j], original)) return { path, text: bullets[j] };
      }
    }
  }
  return null;
}

/**
 * `bullets` uses `{original, proposed}` — the SAME shape as
 * components/ConfirmChangesModal.tsx's `PlannedBullet`, so callers can pass
 * a RewritePanel `planned.bullets` list directly with no remapping.
 */
export function matchPreGenFlags(
  structured: RewrittenResume,
  bullets: { original: string; proposed: string }[] | undefined | null,
): PreGenFlag[] {
  const out: PreGenFlag[] = [];
  const used = new Set<string>();
  for (const b of bullets ?? []) {
    if (!b.original?.trim() || !b.proposed?.trim()) continue;
    const hit = findBulletPath(structured, b.original, used);
    if (!hit) continue;
    used.add(hit.path);
    out.push({ path: hit.path, current: hit.text, original: b.original, suggested: b.proposed.trim() });
  }
  return out;
}

export interface KeywordPlacement {
  keyword: string;
  /** The structured resume's OWN category label this keyword confidently matched, or null when no honest match exists — falls back to a generic (ungrouped) suggestion rather than guessing. */
  matchedCategory: string | null;
}

/**
 * Anchors each `audit.keyword_placements[]` entry to one of the structured
 * resume's ACTUAL Skills-section category labels — the model names a
 * category from its own judgment (e.g. "Cloud & Infrastructure"), which
 * rarely matches the resume's exact label verbatim, so this re-resolves it
 * deterministically against ground truth rather than trusting the model's
 * string as-is.
 */
export function matchKeywordPlacements(
  structured: RewrittenResume,
  placements: { keyword: string; category: string }[] | undefined | null,
): KeywordPlacement[] {
  const categories = (structured.skills ?? []).map((s) => s.category);
  const out: KeywordPlacement[] = [];
  for (const p of placements ?? []) {
    if (!p.keyword?.trim() || !p.category?.trim()) continue;
    const match = categories.find((c) => isMatch(c, p.category));
    out.push({ keyword: p.keyword.trim(), matchedCategory: match ?? null });
  }
  return out;
}
