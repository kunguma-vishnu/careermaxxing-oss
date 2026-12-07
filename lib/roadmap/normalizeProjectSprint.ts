/**
 * Pure, model-agnostic normalization for the Upskilling Project Sprint's raw
 * (already-JSON-parsed) response. No imports from lib/ai.ts, so this can be
 * unit-tested deterministically with plain fixtures — same convention as
 * lib/roadmap/validate.ts.
 *
 * Why this exists: even with a Gemini structured-output `responseSchema`
 * (see UPSKILLING_PROJECT_RESPONSE_SCHEMA in lib/ai.ts) constraining SHAPE,
 * providers still commonly deviate in ways that are mechanically fixable
 * without losing any real content:
 *   - wrapping the whole object in a named top-level key
 *     ({ project_sprint: ... } / { result: ... } / { data: ... })
 *   - emitting a purely mechanical numeric field (day/week/estimated_minutes)
 *     as a numeric string instead of a number
 *   - emitting `tools` as a single string instead of a one-item array
 *   - omitting the optional `visibility_action`
 *   - getting `week`/`week_label` wrong or omitting them — both are fully
 *     mechanical (derivable from `day`), so they are ALWAYS recomputed here
 *     rather than trusted from the model
 *
 * None of this touches MEANINGFUL content (project title, what to learn,
 * what to build, the deliverable, completion criteria, etc.) — those are
 * validated strictly and never defaulted/fabricated. A day missing any of
 * them is dropped and reported in the diagnostic, not silently patched.
 */
import {
  ROADMAP_DAYS_V3,
  WEEK_LABELS_V3,
  weekForDay,
  type ProjectDay,
  type ProjectSprintV3,
} from './validate';

const WRAPPER_KEYS = ['project_sprint', 'result', 'data'] as const;

export interface ProjectSprintDiagnostic {
  topLevelKeys: string[];
  wrapperKey: string | null;
  dayCount: number | null;
  missingOrMismatchedFields: string[];
}

export interface NormalizeProjectSprintResult {
  ok: boolean;
  plan?: ProjectSprintV3;
  diagnostic: ProjectSprintDiagnostic;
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
 *  already look like the expected shape. Never unwraps more than one level. */
function unwrapTopLevel(parsed: unknown): { value: unknown; wrapperKey: string | null } {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { value: parsed, wrapperKey: null };
  }
  const obj = parsed as Record<string, unknown>;
  if ('days' in obj || 'project_title' in obj) {
    return { value: parsed, wrapperKey: null };
  }
  for (const key of WRAPPER_KEYS) {
    const inner = obj[key];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      return { value: inner, wrapperKey: key };
    }
  }
  return { value: parsed, wrapperKey: null };
}

function normalizeDay(raw: unknown, index: number, missing: string[]): ProjectDay | null {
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
  const tools = toStringArray(d.tools);
  const visibility_action = isNonEmptyString(d.visibility_action) ? d.visibility_action : undefined;

  // Meaningful fields: strict — missing/empty fails this day.
  const meaningful: Record<string, unknown> = {
    learn: d.learn,
    build: d.build,
    why_it_matters: d.why_it_matters,
    design_decisions: d.design_decisions,
    deliverable: d.deliverable,
    completion_criteria: d.completion_criteria,
    suggested_commit: d.suggested_commit,
  };
  let hasMissing = false;
  for (const [field, value] of Object.entries(meaningful)) {
    if (!isNonEmptyString(value)) {
      missing.push(path(field));
      hasMissing = true;
    }
  }
  if (tools.length === 0) {
    missing.push(path('tools'));
    hasMissing = true;
  }
  if (hasMissing) return null;

  return {
    day,
    week,
    week_label: WEEK_LABELS_V3[week],
    estimated_minutes,
    learn: meaningful.learn as string,
    build: meaningful.build as string,
    why_it_matters: meaningful.why_it_matters as string,
    design_decisions: meaningful.design_decisions as string,
    tools,
    deliverable: meaningful.deliverable as string,
    completion_criteria: meaningful.completion_criteria as string,
    suggested_commit: meaningful.suggested_commit as string,
    ...(visibility_action ? { visibility_action } : {}),
  };
}

/**
 * Normalizes an already-JSON-parsed Upskilling Project response. Never makes
 * a network/model call — pure local repair. Returns `ok: false` (with a
 * sanitized diagnostic — field names/counts only, never content) if any
 * MEANINGFUL field is missing anywhere, or the day count isn't exactly 30
 * after normalization.
 */
export function normalizeProjectSprintResponse(parsed: unknown): NormalizeProjectSprintResult {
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

  if (!isNonEmptyString(obj.project_title)) missing.push('project_title');
  if (!isNonEmptyString(obj.project_summary)) missing.push('project_summary');
  const stack = toStringArray(obj.stack);

  const rawDays = Array.isArray(obj.days) ? obj.days : [];
  const dayCount = Array.isArray(obj.days) ? rawDays.length : null;
  if (rawDays.length !== ROADMAP_DAYS_V3) {
    missing.push(`days (expected ${ROADMAP_DAYS_V3}, got ${rawDays.length})`);
  }

  const days: ProjectDay[] = [];
  rawDays.forEach((rd, i) => {
    const normalized = normalizeDay(rd, i, missing);
    if (normalized) days.push(normalized);
  });

  if (missing.length > 0 || days.length !== ROADMAP_DAYS_V3) {
    return { ok: false, diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: missing } };
  }

  return {
    ok: true,
    plan: {
      project_title: obj.project_title as string,
      project_summary: obj.project_summary as string,
      stack,
      days,
    },
    diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: [] },
  };
}
