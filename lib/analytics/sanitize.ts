/**
 * Metadata sanitizer for analytics_events. Both client and server tracking
 * helpers funnel through here before anything is inserted — treat this as
 * the one allowlist gate, don't add a second one elsewhere.
 *
 * Rules (deliberately conservative):
 *  - Only flat primitives survive (string/number/boolean). Objects, arrays,
 *    null and undefined values are dropped, not recursed into — nesting is
 *    exactly how resume/job JSON blobs would sneak in by accident.
 *  - Any key matching a blocked pattern (email, phone, resume, job text,
 *    prompts/responses, secrets/keys/tokens, raw content) is dropped
 *    regardless of its value.
 *  - Strings are hard-truncated; the table is for counts and short labels
 *    (a filename extension, a tier id, a reason code), not free text.
 *  - A hard cap on key count keeps a single bad call site from writing an
 *    unbounded row.
 *
 * NEVER pass resume text, job description text, email addresses, phone
 * numbers, API keys, prompts, raw AI responses, or uploaded file contents
 * into metadata — this function is a safety net, not a license to try.
 */

const BLOCKED_KEY_PATTERNS: RegExp[] = [
  /email/i,
  /phone/i,
  /resume/i,
  /job.*desc/i,
  /prompt/i,
  /response/i,
  /api.*key/i,
  /token/i,
  /secret/i,
  /password/i,
  /raw.?text/i,
  /content/i,
  /address/i,
];

const MAX_KEYS = 12;
const MAX_STRING_LEN = 200;

export type SanitizedMetadata = Record<string, string | number | boolean>;

export function sanitizeMetadata(input: unknown): SanitizedMetadata {
  const out: SanitizedMetadata = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;

  let count = 0;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (count >= MAX_KEYS) break;
    if (!key || key.length > 60) continue;
    if (BLOCKED_KEY_PATTERNS.some((pattern) => pattern.test(key))) continue;

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) continue;
      out[key] = trimmed.slice(0, MAX_STRING_LEN);
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = value;
    } else if (typeof value === 'boolean') {
      out[key] = value;
    } else {
      // Objects, arrays, null, undefined — dropped, not recursed into.
      continue;
    }
    count++;
  }
  return out;
}
