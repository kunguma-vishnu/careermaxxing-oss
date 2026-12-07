import { createHash } from 'node:crypto';
import { normalizeForHash } from '@/lib/matchCache';
import { toSections, capToTwoPages } from '@/lib/export/templates';
import type { RewrittenResume } from '@/lib/ai';

/**
 * Content signature for system-generated resumes (Resume tools) and for the
 * repeat-analysis guard on Profile Analysis — see app/api/audit/route.ts and
 * app/api/rewrite/route.ts.
 *
 * Deliberately reuses lib/matchCache.ts's `normalizeForHash` (the Job Match
 * content-cache normalization: NFKC, leading-bullet stripping, smart
 * quote/dash folding, case + whitespace collapse) rather than inventing a
 * second normalization — the whole point is that a generated resume, its
 * exported DOCX re-extracted by mammoth, and the canonical text written by
 * "update profile from this resume" all normalize to the SAME string.
 */

/**
 * Canonical plain-text rendering of a generated resume. Two hard
 * requirements keep every signature consumer in agreement:
 *
 *  1. Content parity with the exports: built from `capToTwoPages` +
 *     `toSections` — the exact same content shaping lib/export/docx.ts uses —
 *     so a downloaded DOCX contains the same text this function emits.
 *  2. Reading order matches the SINGLE-COLUMN templates (header, then
 *     toSections order). The Two-Column template reorders sections into
 *     left/right rails, so its re-uploaded extraction may not hash-match —
 *     that's an accepted degradation (it falls through to the generic
 *     repeat-analysis warning instead of the free short-circuit), verified in
 *     tests/resume-signature.test.ts.
 *
 * Also used verbatim as the `resumes.raw_text` written by
 * app/api/resume/from-rewrite/route.ts — which is what guarantees the
 * "update profile" path always signature-matches.
 */
export function rewrittenResumeToPlainText(r: RewrittenResume): string {
  const capped = capToTwoPages(r);
  const lines: string[] = [];
  if (capped.name) lines.push(capped.name);
  if (capped.headline) lines.push(capped.headline);
  if (capped.contact) lines.push(capped.contact);
  for (const section of toSections(capped)) {
    lines.push(section.heading);
    for (const block of section.blocks) {
      if (block.title) lines.push(block.subtitle ? `${block.title} ${block.subtitle}` : block.title);
      for (const bullet of block.bullets ?? []) lines.push(`- ${bullet}`);
      if (block.text) lines.push(block.text);
    }
  }
  return lines.join('\n');
}

/**
 * Bullet glyphs that survive INLINE in extracted text. PDF extraction (unpdf
 * with merged pages, see app/api/resume/route.ts) returns list bullets
 * mid-line rather than at line starts, where normalizeForHash's line-anchored
 * LEADING_BULLET_RE can't strip them — measured in
 * tests/resume-signature.test.ts, this alone broke the PDF round-trip for
 * every template. Replaced with a space BEFORE the shared normalization.
 * Dash-like characters are deliberately NOT included: they're legitimate
 * inline content (date ranges, compound words).
 *
 * Signature-specific pre-pass only — `computeMatchContentHash` (Job Match
 * cache) is untouched; changing normalizeForHash itself would silently
 * invalidate every stored match_runs.content_hash.
 */
const INLINE_BULLET_GLYPHS = /[•◦▪‣●○∙·]/g;

/**
 * Single-text content hash — the audit-side half of the signature check.
 * NOT interchangeable with `computeMatchContentHash` (that one hashes a
 * resume+JD pair); both share `normalizeForHash` underneath.
 */
export function computeTextSignature(text: string): string {
  const preStripped = text.replace(INLINE_BULLET_GLYPHS, ' ');
  return createHash('sha256').update(normalizeForHash(preStripped), 'utf8').digest('hex');
}

/** Signature stored on resume_rewrites.content_hash at generation/edit time. */
export function computeResumeSignature(r: RewrittenResume): string {
  return computeTextSignature(rewrittenResumeToPlainText(r));
}
