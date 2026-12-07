/**
 * Pure, model-agnostic normalization for the Build a Project sprint v4
 * (sub-task based) raw response. Same convention as
 * normalizeInterviewSprintV4.ts/normalizeProjectSprint.ts — self-contained,
 * no lib/ai.ts imports, tolerates mechanical Gemini shape deviations
 * (wrapper keys, numeric strings) without ever fabricating or defaulting
 * MEANINGFUL content (learn/build/objective/expected_artefact/
 * definition_of_done/how_to_verify/subtask title all stay strict — the
 * guided-teaching fields are required for every freshly-generated day).
 */
import { ROADMAP_DAYS_V3, PROJECT_MIN_SUBTASKS_V4, PROJECT_MAX_SUBTASKS_V4, type ProjectDayV4, type ProjectSprintV4, type ProjectSubtask } from './validate';

const WRAPPER_KEYS = ['project_sprint', 'result', 'data'] as const;

export interface ProjectSprintV4Diagnostic {
  topLevelKeys: string[];
  wrapperKey: string | null;
  dayCount: number | null;
  missingOrMismatchedFields: string[];
}

export interface NormalizeProjectSprintV4Result {
  ok: boolean;
  plan?: ProjectSprintV4;
  diagnostic: ProjectSprintV4Diagnostic;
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

function normalizeSubtask(
  raw: unknown,
  dayIndex: number,
  subtaskIndex: number,
  seenIds: Set<string>,
  missing: string[]
): ProjectSubtask | null {
  if (!raw || typeof raw !== 'object') {
    missing.push(`days[${dayIndex}].subtasks[${subtaskIndex}] is not an object`);
    return null;
  }
  const s = raw as Record<string, unknown>;
  // Mechanical: id only needs to be unique within its own day — default to a
  // stable positional slug if the model omits/duplicates it, never fail the
  // subtask over this alone (unlike title, which is meaningful content).
  let id = typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `task-${subtaskIndex + 1}`;
  if (seenIds.has(id)) id = `${id}-${subtaskIndex + 1}`;
  seenIds.add(id);

  if (!isNonEmptyString(s.title)) {
    missing.push(`days[${dayIndex}].subtasks[${subtaskIndex}].title`);
    return null;
  }
  return { id, title: s.title as string };
}

function normalizeDay(raw: unknown, index: number, missing: string[]): ProjectDayV4 | null {
  if (!raw || typeof raw !== 'object') {
    missing.push(`days[${index}] is not an object`);
    return null;
  }
  const d = raw as Record<string, unknown>;
  const path = (field: string) => `days[${index}].${field}`;

  let day = toNumber(d.day) ?? index + 1;
  if (day < 1 || day > ROADMAP_DAYS_V3) day = index + 1;
  const estimated_minutes = toNumber(d.estimated_minutes) ?? 120;

  const rawSubtasksFull = Array.isArray(d.subtasks) ? d.subtasks : toStringArray(d.subtasks).map((title) => ({ title }));
  const rawSubtasks = rawSubtasksFull.slice(0, PROJECT_MAX_SUBTASKS_V4);
  if (rawSubtasks.length < PROJECT_MIN_SUBTASKS_V4) {
    missing.push(`${path('subtasks')} (expected ${PROJECT_MIN_SUBTASKS_V4}-${PROJECT_MAX_SUBTASKS_V4}, got ${rawSubtasksFull.length})`);
    return null;
  }
  const seenIds = new Set<string>();
  const subtasks: ProjectSubtask[] = [];
  rawSubtasks.forEach((rs, si) => {
    const normalized = normalizeSubtask(rs, index, si, seenIds, missing);
    if (normalized) subtasks.push(normalized);
  });
  if (subtasks.length !== rawSubtasks.length) return null;

  const meaningful: Record<string, unknown> = {
    learn: d.learn,
    build: d.build,
    objective: d.objective,
    expected_artefact: d.expected_artefact,
    definition_of_done: d.definition_of_done,
    how_to_verify: d.how_to_verify,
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
    day,
    estimated_minutes,
    learn: meaningful.learn as string,
    build: meaningful.build as string,
    objective: meaningful.objective as string,
    subtasks,
    expected_artefact: meaningful.expected_artefact as string,
    definition_of_done: meaningful.definition_of_done as string,
    how_to_verify: meaningful.how_to_verify as string,
  };
}

/**
 * Normalizes an already-JSON-parsed Build a Project v4 response. Never
 * makes a network/model call — pure local repair. Returns `ok: false` (with
 * a sanitized diagnostic — field names/counts only, never content) if any
 * meaningful field is missing anywhere, a day has fewer than 2 or more than
 * 5 subtasks, or the day count isn't exactly 30 after normalization.
 */
export function normalizeProjectSprintV4Response(parsed: unknown): NormalizeProjectSprintV4Result {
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

  const days: ProjectDayV4[] = [];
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
