/**
 * Pure, model-agnostic normalization for the Interview Sprint v4 (daily
 * practice) raw response. Same convention as normalizeInterviewSprint.ts —
 * self-contained, no lib/ai.ts imports, tolerates mechanical Gemini shape
 * deviations (wrapper keys, numeric strings) without ever fabricating or
 * defaulting MEANINGFUL content (title/question/topic/why_asked/
 * completion_criteria/track_id all stay strict — a missing or vague
 * question fails the task, checked later by validateInterviewDaysV4's
 * isVagueQuestion). `track_id` is first passed through
 * lib/roadmap/practiceConfig.ts's `normalizeTrackId` (resolves known-safe
 * aliases like Backend Engineer's "hld"/"lld" -> the canonical "lld_hld"
 * deterministically, with zero network calls, so a known alias never
 * triggers a full regeneration) and only THEN checked against the
 * caller-supplied `validTrackIds` set (the role's practice config) — a task
 * naming a genuinely unknown track still fails rather than being silently kept.
 *
 * `difficulty`/`expected_time_complexity`/`expected_space_complexity`/`hint`
 * are genuinely optional and normalized leniently (kept only if a
 * meaningful value is present). `resource_id` is likewise optional: a value
 * is kept only when it resolves against the trusted catalog
 * (lib/roadmap/curriculum.ts's getResource — the model can only ever
 * reference curated ids, never a raw URL, so dropping an unresolvable id
 * loses nothing trustworthy). An unknown id is dropped with a warning
 * rather than failing the task — the question and every other field stay
 * exactly as generated, and no regeneration/retry is triggered over an
 * optional link. validateInterviewDaysV4 still rejects any unresolvable
 * resource_id that reaches it (defense-in-depth for persisted plans).
 */
import { ROADMAP_DAYS_V3, type InterviewDayV4, type InterviewTaskV4 } from './validate';
import { normalizeTrackId } from './practiceConfig';
import { getResource } from './curriculum';

const WRAPPER_KEYS = ['interview_sprint', 'result', 'data'] as const;
const MAX_TASKS_PER_DAY = 3;
const DIFFICULTY_LEVELS = new Set(['Easy', 'Medium', 'Hard']);

export interface InterviewSprintV4Diagnostic {
  topLevelKeys: string[];
  wrapperKey: string | null;
  dayCount: number | null;
  missingOrMismatchedFields: string[];
}

export interface NormalizeInterviewSprintV4Result {
  ok: boolean;
  days?: InterviewDayV4[];
  diagnostic: InterviewSprintV4Diagnostic;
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

function normalizeTask(
  raw: unknown,
  dayIndex: number,
  taskIndex: number,
  validTrackIds: ReadonlySet<string>,
  roleId: string,
  missing: string[]
): InterviewTaskV4 | null {
  if (!raw || typeof raw !== 'object') {
    missing.push(`days[${dayIndex}].tasks[${taskIndex}] is not an object`);
    return null;
  }
  const t = raw as Record<string, unknown>;
  const path = (field: string) => `days[${dayIndex}].tasks[${taskIndex}].${field}`;

  const rawTrackId = typeof t.track_id === 'string' ? t.track_id.trim() : '';
  // Deterministic, zero-network alias resolution (e.g. Backend Engineer's
  // "hld"/"lld"/"system_design" -> the canonical "lld_hld") BEFORE the
  // validity check — a known-safe mismatch is fixed locally here rather
  // than failing normalization and forcing a full ~9,000-token regeneration.
  // An unknown id that isn't a recognized alias still fails below exactly
  // as before; this never invents or accepts a track that doesn't exist.
  const track_id = rawTrackId ? normalizeTrackId(roleId, rawTrackId) : '';
  if (!track_id || !validTrackIds.has(track_id)) {
    missing.push(`${path('track_id')} (got "${rawTrackId}")`);
    return null;
  }

  const estimated_minutes = toNumber(t.estimated_minutes) ?? 40;

  // Mechanical/optional: kept only if meaningfully present, never fail the task over these.
  const difficulty = isNonEmptyString(t.difficulty) && DIFFICULTY_LEVELS.has(t.difficulty) ? t.difficulty : undefined;
  const expected_time_complexity = isNonEmptyString(t.expected_time_complexity) ? t.expected_time_complexity : undefined;
  const expected_space_complexity = isNonEmptyString(t.expected_space_complexity) ? t.expected_space_complexity : undefined;
  const hint = isNonEmptyString(t.hint) ? t.hint : undefined;
  // Kept only when it resolves against the curated catalog — an unknown id
  // is dropped (warned, not failed): resource_id is optional, so losing an
  // invented link must never fail the plan or trigger a regeneration.
  const rawResourceId = isNonEmptyString(t.resource_id) ? t.resource_id.trim() : undefined;
  let resource_id = rawResourceId;
  if (rawResourceId && !getResource(rawResourceId)) {
    console.warn(
      `roadmap_interview_sprint_v4: dropping unknown resource_id "${rawResourceId}" (days[${dayIndex}].tasks[${taskIndex}]) — not in the curated resource catalog`
    );
    resource_id = undefined;
  }

  const meaningful: Record<string, unknown> = {
    title: t.title,
    question: t.question,
    topic: t.topic,
    why_asked: t.why_asked,
    completion_criteria: t.completion_criteria,
  };
  let hasMissing = false;
  for (const [field, value] of Object.entries(meaningful)) {
    if (!isNonEmptyString(value)) {
      missing.push(path(field));
      hasMissing = true;
    }
  }
  if (hasMissing) return null;

  return {
    track_id,
    title: meaningful.title as string,
    question: meaningful.question as string,
    topic: meaningful.topic as string,
    why_asked: meaningful.why_asked as string,
    ...(difficulty ? { difficulty: difficulty as 'Easy' | 'Medium' | 'Hard' } : {}),
    ...(expected_time_complexity ? { expected_time_complexity } : {}),
    ...(expected_space_complexity ? { expected_space_complexity } : {}),
    ...(hint ? { hint } : {}),
    ...(resource_id ? { resource_id } : {}),
    estimated_minutes,
    completion_criteria: meaningful.completion_criteria as string,
  };
}

function normalizeDay(
  raw: unknown,
  index: number,
  validTrackIds: ReadonlySet<string>,
  roleId: string,
  missing: string[]
): InterviewDayV4 | null {
  if (!raw || typeof raw !== 'object') {
    missing.push(`days[${index}] is not an object`);
    return null;
  }
  const d = raw as Record<string, unknown>;

  let day = toNumber(d.day) ?? index + 1;
  if (day < 1 || day > ROADMAP_DAYS_V3) day = index + 1;
  const estimated_minutes = toNumber(d.estimated_minutes) ?? 120;

  const rawTasksFull = Array.isArray(d.tasks) ? d.tasks : [];
  const rawTasks = rawTasksFull.slice(0, MAX_TASKS_PER_DAY);
  if (rawTasks.length === 0) {
    missing.push(`days[${index}].tasks (expected 1-${MAX_TASKS_PER_DAY}, got ${rawTasksFull.length})`);
    return null;
  }

  const tasks: InterviewTaskV4[] = [];
  rawTasks.forEach((rt, ti) => {
    const normalized = normalizeTask(rt, index, ti, validTrackIds, roleId, missing);
    if (normalized) tasks.push(normalized);
  });
  if (tasks.length !== rawTasks.length) return null;

  return { day, estimated_minutes, tasks };
}

/**
 * Normalizes an already-JSON-parsed Interview Sprint v4 response. Never
 * makes a network/model call — pure local repair. Returns `ok: false` (with
 * a sanitized diagnostic — field names/counts only, never content) if any
 * meaningful field is missing, a task's track_id doesn't resolve against
 * `validTrackIds`, the day count isn't exactly 30 after normalization, or a
 * configured track is never scheduled across any of the 30 days.
 */
export function normalizeInterviewSprintV4Response(
  parsed: unknown,
  validTrackIds: ReadonlySet<string>,
  roleId: string
): NormalizeInterviewSprintV4Result {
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

  const days: InterviewDayV4[] = [];
  const seenTrackIds = new Set<string>();
  rawDays.forEach((rd, i) => {
    const normalized = normalizeDay(rd, i, validTrackIds, roleId, missing);
    if (normalized) {
      days.push(normalized);
      normalized.tasks.forEach((t) => seenTrackIds.add(t.track_id));
    }
  });

  if (missing.length > 0 || days.length !== ROADMAP_DAYS_V3) {
    return { ok: false, diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: missing } };
  }

  Array.from(validTrackIds).forEach((trackId) => {
    if (!seenTrackIds.has(trackId)) {
      missing.push(`no task ever uses track_id "${trackId}"`);
    }
  });
  if (missing.length > 0) {
    return { ok: false, diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: missing } };
  }

  return { ok: true, days, diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: [] } };
}
