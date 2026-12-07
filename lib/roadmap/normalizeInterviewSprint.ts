/**
 * Pure, model-agnostic normalization for the Interview-Ready Sprint's raw
 * (already-JSON-parsed) response. No imports from lib/ai.ts, so this can be
 * unit-tested deterministically with plain fixtures — same convention as
 * lib/roadmap/validate.ts and lib/roadmap/normalizeProjectSprint.ts.
 *
 * Deliberately self-contained rather than sharing helpers with
 * normalizeProjectSprint.ts — that module is a separate, already-shipped fix
 * still pending the user's own real-generation verification; duplicating a
 * few small pure helpers here keeps this change narrowly scoped to the
 * Interview Sprint only, with zero risk of regressing the Upskilling Project
 * fix.
 *
 * Why this exists: same root cause as the Upskilling Project fix — without a
 * Gemini structured-output `responseSchema` (see
 * INTERVIEW_SPRINT_RESPONSE_SCHEMA in lib/ai.ts), free-text fields can still
 * occasionally break JSON string escaping, which lib/ai.ts's Gemini
 * completion path reclassifies as a non-retryable `schema_mismatch`. The
 * schema fixes that at the source; this normalizer tolerates the remaining
 * mechanical shape variations Gemini may still produce, without ever
 * fabricating or defaulting MEANINGFUL content (learn/practice/where to
 * practice/exercises/expected output/completion criteria all stay strict).
 *
 * `company_intel` is never read from the model's response at all — it is
 * always built in code by runInterviewSprint (see lib/ai.ts) — so any extra
 * top-level "company intel"-shaped field the model might add is simply
 * ignored here, not validated or unwrapped.
 */
import { ROADMAP_DAYS_V3, WEEK_LABELS_V3, weekForDay, type InterviewDay } from './validate';

const WRAPPER_KEYS = ['interview_sprint', 'result', 'data'] as const;

export interface InterviewSprintDiagnostic {
  topLevelKeys: string[];
  wrapperKey: string | null;
  dayCount: number | null;
  missingOrMismatchedFields: string[];
}

export interface NormalizeInterviewSprintResult {
  ok: boolean;
  days?: InterviewDay[];
  diagnostic: InterviewSprintDiagnostic;
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/** Accepts a real number OR a numeric string ("120") — never a non-numeric string. */
function toNumber(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return undefined;
}

function toStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
  if (typeof v === 'string' && v.trim().length > 0) return [v.trim()];
  return [];
}

/** Unwraps a single common top-level wrapper key, if the object doesn't
 *  already look like the expected shape (a top-level `days` array). Never
 *  unwraps more than one level. Any other top-level key (e.g. a stray
 *  company-intel-shaped field the model added despite not being asked) is
 *  left alone and simply never read. */
function unwrapTopLevel(parsed: unknown): { value: unknown; wrapperKey: string | null } {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { value: parsed, wrapperKey: null };
  }
  const obj = parsed as Record<string, unknown>;
  if ('days' in obj) return { value: parsed, wrapperKey: null };
  for (const key of WRAPPER_KEYS) {
    const inner = obj[key];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      return { value: inner, wrapperKey: key };
    }
  }
  return { value: parsed, wrapperKey: null };
}

function normalizeDay(raw: unknown, index: number, missing: string[]): InterviewDay | null {
  if (!raw || typeof raw !== 'object') {
    missing.push(`days[${index}] is not an object`);
    return null;
  }
  const d = raw as Record<string, unknown>;
  const path = (field: string) => `days[${index}].${field}`;

  // Mechanical fields: normalize/default, never fail the day over these.
  let day = toNumber(d.day) ?? index + 1;
  if (day < 1 || day > ROADMAP_DAYS_V3) day = index + 1;
  const week = weekForDay(day);
  const estimated_minutes = toNumber(d.estimated_minutes) ?? 120;
  const exercises = toStringArray(d.exercises);

  // Meaningful fields: strict — missing/empty fails this day.
  const meaningful: Record<string, unknown> = {
    learn: d.learn,
    practice: d.practice,
    where_to_practice: d.where_to_practice,
    expected_output: d.expected_output,
    completion_criteria: d.completion_criteria,
  };
  let hasMissing = false;
  for (const [field, value] of Object.entries(meaningful)) {
    if (!isNonEmptyString(value)) {
      missing.push(path(field));
      hasMissing = true;
    }
  }
  if (exercises.length === 0) {
    missing.push(path('exercises'));
    hasMissing = true;
  }
  if (hasMissing) return null;

  return {
    day,
    week,
    week_label: WEEK_LABELS_V3[week],
    estimated_minutes,
    learn: meaningful.learn as string,
    practice: meaningful.practice as string,
    where_to_practice: meaningful.where_to_practice as string,
    exercises,
    expected_output: meaningful.expected_output as string,
    completion_criteria: meaningful.completion_criteria as string,
  };
}

/**
 * Normalizes an already-JSON-parsed Interview Sprint response. Never makes a
 * network/model call — pure local repair. Returns `ok: false` (with a
 * sanitized diagnostic — field names/counts only, never content) if any
 * MEANINGFUL field is missing anywhere, or the day count isn't exactly 30
 * after normalization.
 */
export function normalizeInterviewSprintResponse(parsed: unknown): NormalizeInterviewSprintResult {
  const topLevelKeys =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? Object.keys(parsed as object) : [];
  const { value, wrapperKey } = unwrapTopLevel(parsed);

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {
      ok: false,
      diagnostic: { topLevelKeys, wrapperKey, dayCount: null, missingOrMismatchedFields: ['root is not an object'] },
    };
  }
  const obj = value as Record<string, unknown>;
  const missing: string[] = [];

  const rawDays = Array.isArray(obj.days) ? obj.days : [];
  const dayCount = Array.isArray(obj.days) ? rawDays.length : null;
  if (rawDays.length !== ROADMAP_DAYS_V3) {
    missing.push(`days (expected ${ROADMAP_DAYS_V3}, got ${rawDays.length})`);
  }

  const days: InterviewDay[] = [];
  rawDays.forEach((rd, i) => {
    const normalized = normalizeDay(rd, i, missing);
    if (normalized) days.push(normalized);
  });

  if (missing.length > 0 || days.length !== ROADMAP_DAYS_V3) {
    return { ok: false, diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: missing } };
  }

  return {
    ok: true,
    days,
    diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: [] },
  };
}
