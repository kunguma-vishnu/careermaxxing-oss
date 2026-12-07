/**
 * Pure, dependency-free text normalization — no Node built-ins (unlike
 * lib/matchCache.ts, which imports 'node:crypto' for hashing and therefore
 * can't be safely imported into a 'use client' component). Extracted so the
 * SAME normalization used server-side for content-hash comparison
 * (lib/matchCache.ts's computeMatchContentHash, lib/resumeSignature.ts) can
 * also be reused client-side for a lightweight "did this content actually
 * change" UX check (see components/JobMatching.tsx) — one algorithm, not a
 * second reimplementation that could silently drift from the original.
 */

/**
 * Common bullet-point glyphs seen across resume/JD exports (Word, Google
 * Docs, PDF-to-text, LinkedIn copy-paste) - stripped from the START of each
 * line so re-uploading the same content with a different bullet style (e.g.
 * "bullet" vs "-" vs "*") still normalizes identically. Order doesn't matter;
 * this is a character class, not a sequence.
 */
// '-' is placed LAST in the class deliberately — inside a middle position
// (e.g. between '*' and '–') it would form an unintended Unicode RANGE
// ('*'-'–' covers most of ASCII, matching ordinary letters) instead of a
// literal hyphen.
const BULLET_CHARS = '•◦▪‣●○∙·*–—-';
const LEADING_BULLET_RE = new RegExp(`^[ \\t]*[${BULLET_CHARS}]+[ \\t]*`, 'gm');

/**
 * Normalizes resume/job-description text for content comparison only - never
 * used for display or sent to the model. Collapses cosmetic differences
 * (Unicode compatibility variants, smart quotes/dashes, bullet glyphs,
 * whitespace/case) so visually-identical content normalizes the same, while
 * any real wording/content change still produces a different result.
 */
export function normalizeForHash(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\r\n/g, '\n')
    .replace(LEADING_BULLET_RE, '')
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”‟]/g, '"')
    .replace(/[–—]/g, '-')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
