/**
 * Pure, deterministic helpers for the Build a Project 5-day-block system
 * (schema v4, blocks format — see lib/roadmap/validate.ts). No AI imports,
 * no I/O: block math, lock/unlock state, block-completion checks, the
 * append-only "never regenerate an existing block" rule, and the project
 * overview-card model — everything the API route and UI need to reason
 * about progressive generation without a model call.
 *
 * Imports only from ./validate (types + block math) and
 * ./projectSprintProgress (Build a Project's own completion logic) — never
 * from lib/roadmap/contribution.ts or lib/roadmap/evidence.ts (Interview
 * Ready's modules), preserving the two sprints' separation.
 */

import {
  PROJECT_BLOCK_COUNT_V4,
  PROJECT_BLOCK_SIZE_V4,
  projectBlockKey,
  projectBlockNumberForDay,
  projectBlockRange,
  isBlockProjectSprint,
  isFullProjectSprintV4,
  type ProjectBlockV4,
  type ProjectDayV4,
  type ProjectSprintBlocksV4,
  type ProjectSprintV4,
} from './validate';
import { isProjectDayFullyComplete, type ProjectProgressState } from './projectSprintProgress';

export {
  PROJECT_BLOCK_COUNT_V4,
  PROJECT_BLOCK_SIZE_V4,
  projectBlockKey,
  projectBlockNumberForDay,
  projectBlockRange,
};

export function getProjectBlock(sprint: ProjectSprintBlocksV4, block: number): ProjectBlockV4 | undefined {
  return sprint.blocks[projectBlockKey(block)];
}

/**
 * The detailed day plan for `day`, from either project format. Returns
 * undefined for a blocks-format day whose block hasn't been generated yet —
 * callers treat that as "locked" (UI) or "invalid day" (progress route).
 */
export function getProjectDayPlan(
  sprint: ProjectSprintV4 | ProjectSprintBlocksV4 | unknown,
  day: number
): ProjectDayV4 | undefined {
  if (isBlockProjectSprint(sprint)) {
    const block = getProjectBlock(sprint, projectBlockNumberForDay(day));
    return block?.days.find((d) => d.day === day);
  }
  if (isFullProjectSprintV4(sprint)) {
    return sprint.days[day - 1];
  }
  return undefined;
}

/** Whether a day's detailed tutorial content exists (full-format days are
 *  always available; blocks-format days unlock block by block). */
export function isDayDetailAvailable(sprint: ProjectSprintV4 | ProjectSprintBlocksV4, day: number): boolean {
  return getProjectDayPlan(sprint, day) !== undefined;
}

/** day -> subtask ids for every GENERATED day; ungenerated (locked) days
 *  map to an empty array so progress math treats them as zero-unit days. */
export function dayToSubtaskIdsForSprint(
  sprint: ProjectSprintV4 | ProjectSprintBlocksV4
): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  const days = isBlockProjectSprint(sprint)
    ? Object.values(sprint.blocks).flatMap((b) => b.days)
    : sprint.days;
  for (const d of days) {
    out[d.day] = d.subtasks.map((t) => t.id);
  }
  return out;
}

/** Every block's 5 days must be fully complete (all sub-tasks + artefact +
 *  DoD confirmations — lib/roadmap/projectSprintProgress.ts's rule). */
export function isBlockFullyComplete(
  sprint: ProjectSprintBlocksV4,
  block: number,
  state: ProjectProgressState
): boolean {
  const b = getProjectBlock(sprint, block);
  if (!b) return false;
  return b.days.every((d) =>
    isProjectDayFullyComplete(
      d.day,
      d.subtasks.map((t) => t.id),
      state
    )
  );
}

export type BlockGenerationBlockedReason =
  | 'not_blocks_format'
  | 'invalid_block'
  | 'already_generated'
  | 'previous_block_missing'
  | 'previous_block_incomplete';

export interface CanGenerateBlockResult {
  ok: boolean;
  reason?: BlockGenerationBlockedReason;
}

/**
 * Single source of truth for whether block `block` may be generated now:
 *   - only blocks 2-6 are ever generated after the fact (block 1 ships with
 *     the initial plan);
 *   - a block that already exists is NEVER generated again (duplicate
 *     requests are rejected, existing content is never overwritten);
 *   - blocks unlock strictly in order, and only after every day of the
 *     previous block is fully complete.
 * Used by both the UI (to decide when to show the "Generate Days X–Y"
 * button) and the API route (server-side enforcement).
 */
export function canGenerateBlock(
  sprint: unknown,
  block: number,
  state: ProjectProgressState
): CanGenerateBlockResult {
  if (!isBlockProjectSprint(sprint)) return { ok: false, reason: 'not_blocks_format' };
  if (!Number.isInteger(block) || block < 2 || block > PROJECT_BLOCK_COUNT_V4) {
    return { ok: false, reason: 'invalid_block' };
  }
  if (getProjectBlock(sprint, block)) return { ok: false, reason: 'already_generated' };
  const previous = getProjectBlock(sprint, block - 1);
  if (!previous) return { ok: false, reason: 'previous_block_missing' };
  if (!isBlockFullyComplete(sprint, block - 1, state)) {
    return { ok: false, reason: 'previous_block_incomplete' };
  }
  return { ok: true };
}

/**
 * The next block the user could generate (the first ungenerated block whose
 * predecessor exists), with whether it's ready (predecessor fully
 * complete). null when every block is already generated.
 */
export function nextGeneratableBlock(
  sprint: ProjectSprintBlocksV4,
  state: ProjectProgressState
): { block: number; firstDay: number; lastDay: number; ready: boolean } | null {
  for (let n = 2; n <= PROJECT_BLOCK_COUNT_V4; n++) {
    if (getProjectBlock(sprint, n)) continue;
    if (!getProjectBlock(sprint, n - 1)) return null; // non-contiguous — shouldn't happen
    const range = projectBlockRange(n);
    return { block: n, ...range, ready: isBlockFullyComplete(sprint, n - 1, state) };
  }
  return null;
}

/**
 * Returns a NEW sprint with `block` appended. Append-only by construction:
 * refuses (returns null) if the block already exists — previously generated
 * blocks are never overwritten, and the blueprint/outline are carried over
 * verbatim (the selected project can never change halfway through).
 */
export function withGeneratedBlock(
  sprint: ProjectSprintBlocksV4,
  block: ProjectBlockV4
): ProjectSprintBlocksV4 | null {
  const key = projectBlockKey(block.block);
  if (sprint.blocks[key]) return null;
  return { ...sprint, blocks: { ...sprint.blocks, [key]: block } };
}

/**
 * Model for the project overview card. Works for BOTH project formats:
 * blocks-format plans have the full blueprint; older full-30-day v4 plans
 * fall back to their title/summary/stack (the card simply omits the fields
 * that don't exist — it never blocks rendering of an old plan).
 */
export interface ProjectOverviewModel {
  title: string;
  description: string;
  problem?: string;
  targetUser?: string;
  whatYouWillBuild?: string;
  stack: string[];
  finalOutcome?: string;
}

export function projectOverviewModel(
  sprint: ProjectSprintV4 | ProjectSprintBlocksV4
): ProjectOverviewModel {
  if (isBlockProjectSprint(sprint)) {
    return {
      title: sprint.project_title,
      description: sprint.project_summary,
      problem: sprint.blueprint.problem_statement,
      targetUser: sprint.blueprint.target_user,
      whatYouWillBuild: sprint.blueprint.what_you_will_build,
      stack: sprint.stack,
      finalOutcome: sprint.blueprint.final_outcome,
    };
  }
  return {
    title: sprint.project_title,
    description: sprint.project_summary,
    stack: sprint.stack,
  };
}
