/**
 * Guards against a real observed failure mode: when a resume has no contact
 * info, runPortfolioContent's model call can leak its own reasoning into
 * contact.email instead of leaving it empty ("N/A (not provided in resume,
 * please update if available)... Note that your contact section requires
 * these fields per schema requirements... Leaving these empty strings as
 * requested by prompt logic"). PORTFOLIO_SYSTEM (lib/ai.ts) now explicitly
 * forbids this, but these are the runtime backstop for whenever it slips
 * through anyway — same "instruction plus regex backstop" pattern lib/ai.ts
 * already uses for cover letters (GENERIC_PHRASE_PATTERNS). A real
 * email/phone/link is always short and never reads like a sentence, so
 * neither check needs to be exhaustive.
 *
 * Deliberately its OWN module, not lib/ai.ts: lib/portfolio/themes/shared.ts
 * (every theme's contactEntries()) is imported by client components
 * (ProfileClient.tsx's live portfolio preview) as well as server code, and
 * lib/ai.ts transitively pulls in next/headers via lib/aiRetry ->
 * lib/aiTelemetry -> lib/analytics/server -> lib/supabase/server — a
 * server-only import that breaks the client bundle. Same reasoning as
 * lib/portfolio/extras.ts staying out of lib/ai.ts, for a different boundary.
 */

const CONTACT_FIELD_MAX_LENGTH = 80;
const CONTACT_REASONING_LEAK_PATTERNS = [
  /\bnot\s+provided\b/i,
  /\bplease\s+update\b/i,
  /\bschema\b/i,
  /\bnote\s*:/i,
  /\bplaceholder\b/i,
  /\bprompt\s+logic\b/i,
  /\bas\s+requested\b/i,
  /\bleaving\s+(?:these|this|it)\s+(?:empty|blank)\b/i,
  /\bif\s+available\b/i,
  /\brequirements?\b/i,
  /\b(?:none|not)\s+found\b/i,
];

/** True for a value short/plain enough to plausibly be a real contact field (or genuinely empty). */
function isCleanContactValue(v: string): boolean {
  if (!v) return true;
  if (v.length > CONTACT_FIELD_MAX_LENGTH) return false;
  return !CONTACT_REASONING_LEAK_PATTERNS.some((p) => p.test(v));
}

/** Returns `value` trimmed, or '' if it's empty/absent/a reasoning-leak — never throws. */
export function sanitizeContactField(value: string | undefined | null): string {
  const v = typeof value === 'string' ? value.trim() : '';
  return isCleanContactValue(v) ? v : '';
}

/** Same guard for contact.links — drops individual bad entries rather than the whole array. */
export function sanitizeContactLinks(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((l): l is string => typeof l === 'string')
    .map((l) => l.trim())
    .filter((l) => l && isCleanContactValue(l));
}

/**
 * Verbatim-presence grounding check — the fix for a real observed failure
 * mode distinct from the reasoning-leak above: an INVENTED phone number, and
 * real LinkedIn/GitHub links being DROPPED. A hallucinated value is often
 * short and clean (passes isCleanContactValue easily), so the phrase-based
 * backstop above can't catch it — this checks the value actually occurs in
 * the source resume text before letting it through.
 *
 * Matching is loose on purpose (formatting, not identity, is what varies
 * between a real value and how the model echoes it back):
 * - phone: compared as digits only, so "+91 90000 00000" written in the
 *   resume still matches a model output of "+91-90000-00000" — real
 *   short-code differences, not different numbers. A minimum digit length
 *   guard avoids a trivial/short fragment coincidentally matching.
 * - email/linkedin/github/links: case-insensitive substring match, with a
 *   leading "https://"/"www." stripped from the model's value first — the
 *   resume may write a bare domain ("linkedin.com/in/x") while the model
 *   normalizes it to a full URL; substring matching still finds the bare
 *   form inside the fuller one either way.
 *
 * Never throws; a missing/absent field is untouched (empty stays empty).
 */
const MIN_PHONE_DIGITS = 7;

function digitsOnly(v: string): string {
  return v.replace(/\D/g, '');
}

function normalizeUrlish(v: string): string {
  return v.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
}

function isPhoneGrounded(resumeText: string, phone: string): boolean {
  if (!phone) return true;
  const needle = digitsOnly(phone);
  if (needle.length < MIN_PHONE_DIGITS) return false;
  return digitsOnly(resumeText).includes(needle);
}

function isUrlishGrounded(resumeText: string, value: string): boolean {
  if (!value) return true;
  const needle = normalizeUrlish(value);
  if (!needle) return false;
  return resumeText.toLowerCase().includes(needle);
}

function isEmailGrounded(resumeText: string, email: string): boolean {
  if (!email) return true;
  return resumeText.toLowerCase().includes(email.trim().toLowerCase());
}

export interface SanitizedContact {
  email: string;
  phone: string;
  linkedin: string;
  github: string;
  links: string[];
}

export function verifyContactGrounding(resumeText: string, contact: SanitizedContact): SanitizedContact {
  const text = resumeText ?? '';
  return {
    email: isEmailGrounded(text, contact.email) ? contact.email : '',
    phone: isPhoneGrounded(text, contact.phone) ? contact.phone : '',
    linkedin: isUrlishGrounded(text, contact.linkedin) ? contact.linkedin : '',
    github: isUrlishGrounded(text, contact.github) ? contact.github : '',
    links: contact.links.filter((l) => isUrlishGrounded(text, l)),
  };
}
