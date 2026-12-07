/**
 * Shared client-side types for the dual 30-day roadmap (schema v3/v4).
 * Deliberately imports only from lib/roadmap/validate and lib/roadmap/
 * evidence (pure, no server/model dependencies) — never from lib/ai
 * directly in client components, to keep the server-side model code out of
 * the client bundle.
 */
import type { RoadmapPlanV3, RoadmapPlanV4 } from '@/lib/roadmap/validate';
import type { EvidenceRow } from '@/lib/roadmap/evidence';

export type { EvidenceRow };

export interface RoadmapProgress {
  /** Legacy schema-v3-and-earlier whole-day booleans — unchanged. */
  interview?: Record<string, boolean>;
  project?: Record<string, boolean>;
  /** Schema v4 Build a Project completion state — key "<day>:<subtaskId>". */
  project_subtasks?: Record<string, boolean>;
  /** Schema v4 — key "<day>". */
  project_artefacts?: Record<string, boolean>;
  /** Schema v4 — key "<day>". */
  project_dod?: Record<string, boolean>;
}

export interface RoadmapApiState {
  paid: boolean;
  /** RoadmapPlanV4/V3 once generated; an old/legacy shape (unknown) or null otherwise. */
  roadmap: RoadmapPlanV4 | RoadmapPlanV3 | Record<string, unknown> | null;
  progress: RoadmapProgress;
  generated_at: string | null;
  next_update_at: string | null;
  can_update: boolean;
  /** True only for a true pre-v3/old-v2 shape — drives the old RoadmapView renderer. */
  legacy: boolean;
  /** True for schema v3-and-earlier — drives the one-time free regeneration
   *  into v4 and an "upgrade available" prompt, WITHOUT routing v3 content
   *  through the old v2 renderer (v3 still renders with DualRoadmapView). */
  legacy_for_v4: boolean;
  /** True while a generation POST is still in flight for this user (fresh
   *  generation lock — see lib/generationLock.ts's isGenerationInProgress).
   *  Lets a client that navigated away and back attach-and-poll instead of
   *  showing a stale/empty workspace. Optional: absent on responses cached
   *  from before 2026-07-25. */
  generating?: boolean;
}

export interface EvidenceApiState {
  evidence: EvidenceRow[];
}
