import { createHash } from 'node:crypto';
import { normalizeForHash } from '@/lib/textNormalize';

// Re-exported so existing importers (lib/resumeSignature.ts,
// tests/match-content-cache.test.ts) keep working unchanged — the
// normalization itself now lives in lib/textNormalize.ts (a dependency-free
// module, safe to import client-side too; this file stays server-only
// because of the 'node:crypto' hashing below).
export { normalizeForHash };

/** Stable per-user cache key for a Job Match run - see app/api/scan/route.ts. */
export function computeMatchContentHash(resumeText: string, jobText: string): string {
  // Null-byte separator (normalizeForHash never emits one) so a resume
  // ending where a job description begins can't collide across the boundary.
  const normalized = `${normalizeForHash(resumeText)} ${normalizeForHash(jobText)}`;
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
}
