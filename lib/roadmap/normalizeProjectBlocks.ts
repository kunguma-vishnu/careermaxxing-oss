/**
 * Pure, model-agnostic normalization for the Build a Project 5-day-block
 * generation responses (blocks format — lib/roadmap/validate.ts). Same
 * convention as normalizeProjectSprintV4.ts — self-contained, no lib/ai.ts
 * imports, tolerates mechanical Gemini shape deviations (wrapper keys,
 * numeric strings) without ever fabricating MEANINGFUL content.
 *
 * Two entry points:
 *   - normalizeProjectBlueprintResponse: the INITIAL generation payload —
 *     blueprint + lightweight 30-day outline + the detailed Days 1-5 block.
 *   - normalizeProjectBlockDaysResponse: a subsequent 5-day block (Days
 *     6-10, 11-15, …).
 *
 * Field strictness (the "stable generation architecture" rules):
 *   - CORE teaching/day fields stay strict: today_goal, first_action,
 *     learn, build_steps (3-8 named-artefact steps), objective,
 *     expected_artefact, definition_of_done, how_to_verify, if_stuck (2-3
 *     blocker/fix pairs), subtask titles — a missing one fails the day
 *     (same bar as normalizeProjectSprintV4).
 *   - OPTIONAL teaching fields (`understand`, `common_mistakes`,
 *     `code_or_template_example`) are normalized leniently: kept only when
 *     meaningfully present, and their absence NEVER fails an
 *     otherwise-valid day/block — so an optional model omission can never
 *     trigger a full expensive regeneration.
 *   - `build` (the pre-concrete-tutorial prose field) is no longer asked
 *     of the model; it is SYNTHESIZED here from build_steps (numbered,
 *     newline-joined) so every pre-existing render/validation path that
 *     reads `build` keeps working unchanged.
 */
import {
  ROADMAP_DAYS_V3,
  PROJECT_MIN_SUBTASKS_V4,
  PROJECT_MAX_SUBTASKS_V4,
  PROJECT_MIN_BUILD_STEPS_V4,
  PROJECT_MAX_BUILD_STEPS_V4,
  PROJECT_MIN_STUCK_ITEMS_V4,
  PROJECT_MAX_STUCK_ITEMS_V4,
  PROJECT_BLOCK_SIZE_V4,
  projectBlockKey,
  projectBlockRange,
  type ProjectBlueprintV4,
  type ProjectBlockV4,
  type ProjectDayV4,
  type ProjectOutlineDayV4,
  type ProjectSprintBlocksV4,
  type ProjectStuckItem,
  type ProjectSubtask,
} from './validate';

const WRAPPER_KEYS = ['project_sprint', 'project', 'result', 'data'] as const;

export interface ProjectBlocksDiagnostic {
  topLevelKeys: string[];
  wrapperKey: string | null;
  dayCount: number | null;
  missingOrMismatchedFields: string[];
}

export interface NormalizeProjectBlueprintResult {
  ok: boolean;
  sprint?: ProjectSprintBlocksV4;
  diagnostic: ProjectBlocksDiagnostic;
}

export interface NormalizeProjectBlockDaysResult {
  ok: boolean;
  block?: ProjectBlockV4;
  diagnostic: ProjectBlocksDiagnostic;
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
  if ('days' in obj || 'blueprint' in obj || 'outline' in obj) {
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
  // stable positional slug if the model omits/duplicates it.
  let id = typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `task-${subtaskIndex + 1}`;
  if (seenIds.has(id)) id = `${id}-${subtaskIndex + 1}`;
  seenIds.add(id);

  if (!isNonEmptyString(s.title)) {
    missing.push(`days[${dayIndex}].subtasks[${subtaskIndex}].title`);
    return null;
  }
  return { id, title: s.title as string };
}

/** `expectedDay` pins the absolute day number (blocks don't start at 1). */
function normalizeDetailedDay(
  raw: unknown,
  index: number,
  expectedDay: number,
  missing: string[]
): ProjectDayV4 | null {
  if (!raw || typeof raw !== 'object') {
    missing.push(`days[${index}] is not an object`);
    return null;
  }
  const d = raw as Record<string, unknown>;
  const path = (field: string) => `days[${index}].${field}`;

  // Mechanical: a wrong/missing day number is pinned to the expected one —
  // the block's range decides day numbers, never the model.
  const day = expectedDay;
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

  const core: Record<string, unknown> = {
    today_goal: d.today_goal,
    first_action: d.first_action,
    learn: d.learn,
    objective: d.objective,
    expected_artefact: d.expected_artefact,
    definition_of_done: d.definition_of_done,
    how_to_verify: d.how_to_verify,
  };
  let hasMissing = false;
  for (const [field, value] of Object.entries(core)) {
    if (!isNonEmptyString(value)) {
      missing.push(path(field));
      hasMissing = true;
    }
  }

  // Strict: 3-8 ordered build steps. Mechanical overshoot (a 9th step) is
  // trimmed; a genuinely thin list (< 3) fails the day.
  const buildStepsFull = toStringArray(d.build_steps);
  const build_steps = buildStepsFull.slice(0, PROJECT_MAX_BUILD_STEPS_V4);
  if (build_steps.length < PROJECT_MIN_BUILD_STEPS_V4) {
    missing.push(`${path('build_steps')} (expected ${PROJECT_MIN_BUILD_STEPS_V4}-${PROJECT_MAX_BUILD_STEPS_V4}, got ${buildStepsFull.length})`);
    hasMissing = true;
  }

  // Strict: 2-3 named blocker/fix pairs. Same trim-overshoot rule.
  const stuckRaw = Array.isArray(d.if_stuck) ? d.if_stuck : [];
  const if_stuck: ProjectStuckItem[] = [];
  for (const item of stuckRaw.slice(0, PROJECT_MAX_STUCK_ITEMS_V4)) {
    if (item && typeof item === 'object') {
      const s = item as Record<string, unknown>;
      if (isNonEmptyString(s.blocker) && isNonEmptyString(s.fix)) {
        if_stuck.push({ blocker: s.blocker.trim(), fix: s.fix.trim() });
      }
    }
  }
  if (if_stuck.length < PROJECT_MIN_STUCK_ITEMS_V4) {
    missing.push(`${path('if_stuck')} (expected ${PROJECT_MIN_STUCK_ITEMS_V4}-${PROJECT_MAX_STUCK_ITEMS_V4} blocker/fix pairs, got ${stuckRaw.length})`);
    hasMissing = true;
  }

  if (hasMissing) return null;

  // Optional teaching fields — kept only when meaningfully present; their
  // absence never fails the day (see module docblock).
  const understand = isNonEmptyString(d.understand) ? d.understand : undefined;
  const common_mistakes = isNonEmptyString(d.common_mistakes) ? d.common_mistakes : undefined;
  const code_or_template_example = isNonEmptyString(d.code_or_template_example)
    ? d.code_or_template_example
    : undefined;

  // `build` is synthesized (see module docblock) — never model-authored.
  const build = build_steps.map((s, i) => `${i + 1}. ${s}`).join('\n');

  return {
    day,
    estimated_minutes,
    today_goal: core.today_goal as string,
    first_action: core.first_action as string,
    ...(understand ? { understand } : {}),
    learn: core.learn as string,
    build,
    build_steps,
    ...(code_or_template_example ? { code_or_template_example } : {}),
    objective: core.objective as string,
    subtasks,
    expected_artefact: core.expected_artefact as string,
    definition_of_done: core.definition_of_done as string,
    how_to_verify: core.how_to_verify as string,
    ...(if_stuck.length > 0 ? { if_stuck } : {}),
    ...(common_mistakes ? { common_mistakes } : {}),
  };
}

function normalizeDetailedDays(
  rawDays: unknown,
  firstDay: number,
  missing: string[]
): ProjectDayV4[] {
  const arr = Array.isArray(rawDays) ? rawDays : [];
  if (arr.length !== PROJECT_BLOCK_SIZE_V4) {
    missing.push(`days (expected ${PROJECT_BLOCK_SIZE_V4}, got ${arr.length})`);
  }
  const days: ProjectDayV4[] = [];
  arr.slice(0, PROJECT_BLOCK_SIZE_V4).forEach((rd, i) => {
    const normalized = normalizeDetailedDay(rd, i, firstDay + i, missing);
    if (normalized) days.push(normalized);
  });
  return days;
}

function normalizeBlueprint(raw: unknown, missing: string[]): ProjectBlueprintV4 | null {
  if (!raw || typeof raw !== 'object') {
    missing.push('blueprint');
    return null;
  }
  const b = raw as Record<string, unknown>;
  const fields = ['problem_statement', 'target_user', 'what_you_will_build', 'final_outcome'] as const;
  let hasMissing = false;
  for (const f of fields) {
    if (!isNonEmptyString(b[f])) {
      missing.push(`blueprint.${f}`);
      hasMissing = true;
    }
  }
  if (hasMissing) return null;
  return {
    problem_statement: b.problem_statement as string,
    target_user: b.target_user as string,
    what_you_will_build: b.what_you_will_build as string,
    final_outcome: b.final_outcome as string,
  };
}

function normalizeOutline(raw: unknown, missing: string[]): ProjectOutlineDayV4[] {
  const arr = Array.isArray(raw) ? raw : [];
  if (arr.length !== ROADMAP_DAYS_V3) {
    missing.push(`outline (expected ${ROADMAP_DAYS_V3}, got ${arr.length})`);
  }
  const out: ProjectOutlineDayV4[] = [];
  arr.slice(0, ROADMAP_DAYS_V3).forEach((ro, i) => {
    if (!ro || typeof ro !== 'object') {
      missing.push(`outline[${i}] is not an object`);
      return;
    }
    const o = ro as Record<string, unknown>;
    if (!isNonEmptyString(o.title)) {
      missing.push(`outline[${i}].title`);
      return;
    }
    if (!isNonEmptyString(o.outcome)) {
      missing.push(`outline[${i}].outcome`);
      return;
    }
    // Mechanical: outline position decides the day number, never the model.
    out.push({ day: i + 1, title: o.title as string, outcome: o.outcome as string });
  });
  return out;
}

/**
 * Normalizes the INITIAL generation payload into a full blocks-format
 * sprint (blueprint + outline + block_1). Never makes a network/model call.
 * `generatedAt` stamps block_1 (the caller controls the clock so tests stay
 * deterministic).
 */
export function normalizeProjectBlueprintResponse(
  parsed: unknown,
  generatedAt: string
): NormalizeProjectBlueprintResult {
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
  if (stack.length === 0) missing.push('stack');

  const blueprint = normalizeBlueprint(obj.blueprint, missing);
  const outline = normalizeOutline(obj.outline, missing);
  const range = projectBlockRange(1);
  const days = normalizeDetailedDays(obj.days, range.firstDay, missing);
  const dayCount = Array.isArray(obj.days) ? (obj.days as unknown[]).length : null;

  if (missing.length > 0 || !blueprint || outline.length !== ROADMAP_DAYS_V3 || days.length !== PROJECT_BLOCK_SIZE_V4) {
    return { ok: false, diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: missing } };
  }

  return {
    ok: true,
    sprint: {
      format: 'blocks',
      project_title: obj.project_title as string,
      project_summary: obj.project_summary as string,
      stack,
      blueprint,
      outline,
      blocks: {
        [projectBlockKey(1)]: {
          block: 1,
          first_day: range.firstDay,
          last_day: range.lastDay,
          generated_at: generatedAt,
          days,
        },
      },
    },
    diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: [] },
  };
}

/**
 * Normalizes a subsequent 5-day block response ({ days: [...] }) into a
 * ProjectBlockV4 for block number `block`. Never makes a network/model call.
 */
export function normalizeProjectBlockDaysResponse(
  parsed: unknown,
  block: number,
  generatedAt: string
): NormalizeProjectBlockDaysResult {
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
  const range = projectBlockRange(block);
  const days = normalizeDetailedDays(obj.days, range.firstDay, missing);
  const dayCount = Array.isArray(obj.days) ? (obj.days as unknown[]).length : null;

  if (missing.length > 0 || days.length !== PROJECT_BLOCK_SIZE_V4) {
    return { ok: false, diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: missing } };
  }

  return {
    ok: true,
    block: {
      block,
      first_day: range.firstDay,
      last_day: range.lastDay,
      generated_at: generatedAt,
      days,
    },
    diagnostic: { topLevelKeys, wrapperKey, dayCount, missingOrMismatchedFields: [] },
  };
}
