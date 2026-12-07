/**
 * Deterministic (no AI call) post-processing safety nets for the
 * structure-only pass (lib/ai.ts's runStructureResume) and the rewrite
 * passes (runRewrite/runTargetStateResume) — added after a confirmed
 * real-resume incident (2026-07-29, mock_resume_call_center.txt):
 *
 *  1. An award mentioned inside an experience bullet got extracted into
 *     `achievements` but ALSO left duplicated in the original bullet — the
 *     prompt said "sort into whichever section it actually is" but never
 *     said to remove it from the source, so the model copied instead of
 *     moved. `dedupeListedItemsFromBullets` fixes this deterministically
 *     rather than trusting the (now-strengthened, but still just prose)
 *     prompt instruction alone — same "verify, don't just ask nicely"
 *     lesson as normalizeFlags/alias normalization elsewhere in this file's
 *     siblings.
 *  2. Separately, `checkContentCoverage` is a coarse tripwire for the
 *     CLASS of bug that caused the SHIFT/LANGUAGES sections to vanish
 *     entirely (fixed structurally via RewrittenResume's `other_sections`
 *     catch-all) — logs a warning if a chunk of the original resume isn't
 *     traceable anywhere in the structured output, so a genuinely NEW,
 *     not-yet-anticipated failure mode gets noticed instead of silently
 *     recurring.
 */
import type { RewrittenResume } from '@/lib/ai';
import { isMatch, normalize, significantTokens } from '@/lib/preGenFlags';

/**
 * Removes any experience/project bullet that closely matches an entry
 * already captured in `achievements` or `certifications` — the deterministic
 * backstop for the "move, not copy" prompt instruction. Only ever REMOVES a
 * bullet whose text as a WHOLE matches a listed item; a bullet that merely
 * mentions an award as part of a longer, otherwise-distinct sentence is left
 * alone (best-effort, same "don't overclaim precision" caution as
 * lib/preGenFlags.ts's own matcher — a partial in-sentence duplicate isn't
 * something a bullet-level removal can safely handle without rewriting it,
 * which would violate the structure pass's verbatim contract).
 */
export function dedupeListedItemsFromBullets(resume: RewrittenResume): RewrittenResume {
  const listed = [...(resume.achievements ?? []), ...(resume.certifications ?? [])];
  if (listed.length === 0) return resume;
  const isDuplicate = (bullet: string) => listed.some((item) => isMatch(bullet, item));
  const experience = (resume.experience ?? []).map((e) => ({ ...e, bullets: e.bullets.filter((b) => !isDuplicate(b)) }));
  const projects = (resume.projects ?? []).map((p) => ({ ...p, bullets: p.bullets.filter((b) => !isDuplicate(b)) }));
  return { ...resume, experience, projects };
}

const MIN_LINE_CHARS = 15;
const COVERAGE_OVERLAP_FLOOR = 0.5;

/**
 * Flattens every string field of a structured resume into one normalized
 * haystack for coverage checking. Intentionally simple (a plain join, not
 * per-field tracking) — this is a coarse tripwire, not a precise locator; a
 * flagged gap still needs a human (or the schema fix that inspired this) to
 * find where it actually belongs.
 */
function flattenResumeText(resume: RewrittenResume): string {
  const parts: string[] = [
    resume.name,
    resume.contact,
    resume.headline,
    resume.summary,
    ...(resume.skills ?? []).flatMap((s) => [s.category, ...(s.items ?? [])]),
    ...(resume.experience ?? []).flatMap((e) => [e.company, e.role, e.dates, ...(e.bullets ?? [])]),
    ...(resume.projects ?? []).flatMap((p) => [p.name, p.tech, ...(p.bullets ?? [])]),
    ...(resume.education ?? []).flatMap((e) => [e.degree, e.school, e.year]),
    ...(resume.certifications ?? []),
    ...(resume.achievements ?? []),
    ...(resume.other_sections ?? []).flatMap((s) => [s.heading, ...(s.items ?? [])]),
  ];
  return normalize(parts.filter(Boolean).join(' '));
}

/**
 * Coarse content-coverage check: for every non-trivial line of the ORIGINAL
 * resume text, confirm at least half its significant words appear somewhere
 * in the structured output. Returns the original (un-normalized) lines that
 * fail this — empty array means no gap detected. Deliberately best-effort:
 * a false positive (flagging a line that's actually fine, just reworded
 * across multiple structured fields) is an acceptable cost for a server-log
 * tripwire that must never block or retry a generation.
 */
export function checkContentCoverage(originalText: string, resume: RewrittenResume): string[] {
  const haystack = flattenResumeText(resume);
  if (!haystack) return [];
  const lines = originalText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= MIN_LINE_CHARS);
  const missing: string[] = [];
  for (const line of lines) {
    const normalizedLine = normalize(line);
    if (!normalizedLine || haystack.includes(normalizedLine)) continue;
    const tokens = significantTokens(line);
    if (tokens.size === 0) continue;
    let hits = 0;
    tokens.forEach((t) => {
      if (haystack.includes(t)) hits++;
    });
    if (hits / tokens.size < COVERAGE_OVERLAP_FLOOR) missing.push(line);
  }
  return missing;
}
