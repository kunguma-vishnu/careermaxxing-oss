import { getPracticeConfig, type RolePracticeConfig } from './practiceConfig';
import { getResource } from './curriculum';

/**
 * Pure, model-agnostic types + validation for the role-driven 30-day roadmap
 * (schema v2). No imports from lib/ai.ts (which talks to the LLM) so this
 * file can be unit-tested deterministically with plain fixtures — see
 * tests/roadmap-validate.test.ts. (`./practiceConfig` is imported for v4's
 * track-id validation below — it is itself AI-free/pure, so this file stays
 * safe to unit-test with plain fixtures.)
 *
 * Architecture this encodes (see docs/AI_USAGE.md for the product rule):
 *   CURRENT CANDIDATE STATE
 *     -> ASPIRING ROLE COMPETENCY PROFILE   (CompetencyProfile)
 *     -> EVIDENCE-BASED GAP ANALYSIS        (CandidateGap[])
 *     -> PRIORITIZED 30-DAY ROADMAP         (RoadmapWeekV2[] of RoadmapTopic)
 *
 * There is deliberately no hardcoded occupation taxonomy here: the model
 * produces its own competencies/gaps/topics for whatever aspiring role the
 * candidate names. This module only checks STRUCTURAL traceability (every
 * topic must point back to a real competency or gap; every gap must point
 * back to a real competency) — never role-family keyword matching. That is
 * what keeps validation from silently becoming a brittle SWE/DSA blacklist
 * (or an allowlist for any other profession).
 */

export const CURRENT_ROADMAP_SCHEMA_VERSION = 2 as const;

export type GapSeverity = 'low' | 'medium' | 'high';

export type ProvenanceSource =
  | 'candidate_gap'
  | 'job_requirement'
  | 'hiring_process'
  | 'prerequisite'
  | 'company_expectation';

export interface Competency {
  /** Stable within one roadmap, e.g. "comp-1". Referenced by gaps/topics. */
  id: string;
  name: string;
  description: string;
  /** Tools, technologies, or domain knowledge this competency implies, if any. */
  tools_or_domain_knowledge?: string[];
  /** Is this competency an explicit stated requirement (job desc / well-known
   *  hiring bar) or an inference from role norms? Keeps confidence visible
   *  instead of presenting inferred content as fact. */
  confidence: 'stated_requirement' | 'inferred';
}

export interface CompanyContext {
  company: string;
  inferred_expectations?: string[];
  confidence: 'stated' | 'inferred' | 'unknown';
}

export interface CompetencyProfile {
  /** Canonical aspiring role/title — what the ENTIRE roadmap must serve. */
  role_title: string;
  role_summary: string;
  /** Free-text, model-chosen lightweight domain classification (e.g.
   *  "engineering", "product design", "people management"). Guardrail only —
   *  never a fixed enum, never used to hardcode a curriculum. */
  role_family?: string;
  core_competencies: Competency[];
  experience_expectations?: string;
  portfolio_or_project_expectations?: string;
  interview_hiring_dimensions?: string[];
  readiness_signals?: string[];
  company_context?: CompanyContext;
}

export interface CandidateGap {
  /** Stable within one roadmap, e.g. "gap-1". */
  id: string;
  /** Must reference an id in competency_profile.core_competencies. */
  competency_id: string;
  competency: string;
  current_evidence: string;
  target_expectation: string;
  severity: GapSeverity;
  reason: string;
  evidence_source: string;
  addressable_in_30_days: boolean;
}

export interface RoadmapTopic {
  title: string;
  detail: string;
  reason: string;
  source: ProvenanceSource;
  /** At least one of competency_id / gap_id should resolve for a topic to be
   *  considered traceable. */
  competency_id?: string;
  gap_id?: string;
  /** Optional reference into the static prep-module catalog
   *  (lib/roadmap/curriculum.ts) — only for technical/engineering content
   *  that a competency or gap genuinely calls for. Never a default. */
  module_ids?: string[];
}

export interface RoadmapWeekV2 {
  week: string;
  focus: string;
  topics: RoadmapTopic[];
}

export interface RoadmapPlanV2 {
  roadmap_schema_version: typeof CURRENT_ROADMAP_SCHEMA_VERSION;
  competency_profile: CompetencyProfile;
  gaps: CandidateGap[];
  target_readiness: string;
  process_note: string;
  weeks: RoadmapWeekV2[];
}

/** Legacy (pre-v2) shape — kept only so old stored roadmaps can still render. */
export interface RoadmapWeekLegacy {
  week: string;
  focus: string;
  module_ids: string[];
  actions: string[];
}
export interface RoadmapPlanLegacy {
  roadmap_schema_version?: undefined;
  target_readiness: string;
  process_note: string;
  weeks: RoadmapWeekLegacy[];
}

export function isRoadmapPlanV2(plan: unknown): plan is RoadmapPlanV2 {
  return (
    !!plan &&
    typeof plan === 'object' &&
    (plan as { roadmap_schema_version?: unknown }).roadmap_schema_version === CURRENT_ROADMAP_SCHEMA_VERSION
  );
}

export interface ValidationResult {
  ok: boolean;
  reason?: string;
}

const MIN_TRACEABLE_RATIO = 0.8;
const REQUIRED_WEEKS = 4;

function fail(reason: string): ValidationResult {
  return { ok: false, reason };
}

/**
 * Structural relevance validation for a freshly-generated v2 roadmap. Every
 * check here is about the shape of the provenance graph (do ids resolve, is
 * every topic traceable to a stated competency/gap), never about which
 * words appear in the topic text — that is what keeps this from turning
 * into a role-specific blacklist. `targetRole` is accepted for future use
 * (e.g. logging a mismatch) but is intentionally NOT used for a strict
 * string-equality gate: models legitimately paraphrase role titles
 * ("PM" vs "Product Manager"), and a strict match would be brittle.
 */
export function validateRoadmapPlan(plan: unknown, _targetRole: string): ValidationResult {
  if (!plan || typeof plan !== 'object') return fail('Model output is not an object');
  const p = plan as Partial<RoadmapPlanV2>;

  if (p.roadmap_schema_version !== CURRENT_ROADMAP_SCHEMA_VERSION) {
    return fail(`Missing or wrong roadmap_schema_version (expected ${CURRENT_ROADMAP_SCHEMA_VERSION})`);
  }

  const cp = p.competency_profile;
  if (!cp || typeof cp !== 'object') return fail('Missing competency_profile');
  if (!cp.role_title || typeof cp.role_title !== 'string' || !cp.role_title.trim()) {
    return fail('competency_profile.role_title missing');
  }
  if (!Array.isArray(cp.core_competencies) || cp.core_competencies.length === 0) {
    return fail('competency_profile.core_competencies is empty');
  }

  const competencyIds = new Set<string>();
  for (const c of cp.core_competencies) {
    if (!c || typeof c !== 'object' || !c.id || !c.name) {
      return fail('A competency is missing id/name');
    }
    if (competencyIds.has(c.id)) return fail(`Duplicate competency id ${c.id}`);
    competencyIds.add(c.id);
  }

  const gaps = Array.isArray(p.gaps) ? p.gaps : [];
  const gapIds = new Set<string>();
  for (const g of gaps) {
    if (!g || typeof g !== 'object' || !g.id) return fail('A gap is missing an id');
    if (gapIds.has(g.id)) return fail(`Duplicate gap id ${g.id}`);
    gapIds.add(g.id);
    if (!g.competency_id || !competencyIds.has(g.competency_id)) {
      return fail(`Gap ${g.id} does not reference a declared competency_id`);
    }
  }

  if (!Array.isArray(p.weeks) || p.weeks.length !== REQUIRED_WEEKS) {
    return fail(`Roadmap must have exactly ${REQUIRED_WEEKS} weeks`);
  }

  let totalTopics = 0;
  let traceableTopics = 0;
  let orphanModuleTopics = 0;

  for (const w of p.weeks) {
    if (!w || typeof w !== 'object' || !w.week || !w.focus) {
      return fail('A week is missing week/focus');
    }
    if (!Array.isArray(w.topics) || w.topics.length === 0) {
      return fail(`Week "${w.week ?? '?'}" has no topics`);
    }
    for (const t of w.topics) {
      totalTopics++;
      if (!t || typeof t !== 'object' || !t.title || !t.reason || !t.source) {
        return fail('A topic is missing title/reason/source');
      }
      const competencyLinked = !!t.competency_id && competencyIds.has(t.competency_id);
      const gapLinked = !!t.gap_id && gapIds.has(t.gap_id);
      if (t.competency_id && !competencyLinked) {
        return fail(`Topic "${t.title}" references unknown competency_id ${t.competency_id}`);
      }
      if (t.gap_id && !gapLinked) {
        return fail(`Topic "${t.title}" references unknown gap_id ${t.gap_id}`);
      }
      const traceable = competencyLinked || gapLinked;
      if (traceable) traceableTopics++;

      const usesModules = Array.isArray(t.module_ids) && t.module_ids.length > 0;
      if (usesModules && !traceable) orphanModuleTopics++;
    }
  }

  if (totalTopics === 0) return fail('Roadmap has no topics');

  if (orphanModuleTopics > 0) {
    return fail(
      `${orphanModuleTopics} topic(s) reference prep-catalog modules with no competency_id/gap_id — ` +
        'unjustified content is not allowed regardless of subject matter'
    );
  }

  const traceableRatio = traceableTopics / totalTopics;
  if (traceableRatio < MIN_TRACEABLE_RATIO) {
    return fail(
      `Only ${Math.round(traceableRatio * 100)}% of topics trace to a competency/gap ` +
        `(minimum ${Math.round(MIN_TRACEABLE_RATIO * 100)}%)`
    );
  }

  return { ok: true };
}

/**
 * ============================ ROADMAP SCHEMA V3 ============================
 * Dual 30-day roadmap (Interview-Ready Sprint + Upskilling Project Sprint),
 * driven by a FIXED role/pillar catalog (lib/roadmap/roles.ts) instead of a
 * model-invented competency/gap graph. Because roles and their 4 capability
 * pillars are fixed and role-specific up front, this schema does not need
 * v2's traceability-ratio machinery (that existed to stop the model from
 * defaulting every roadmap toward a SWE/DSA template) — validation here is
 * purely structural: exactly 30 sequential days per sprint, correct week
 * grouping, and required fields present.
 *
 * Company-specific interview facts (structure, recent questions, FAQs) are
 * deliberately NOT generated by the model in this schema version — that
 * content is meant to come later from a vetted public source, not live AI
 * inference. `CompanyIntel` is a typed placeholder so storage/UI are ready
 * for that without fabricating facts today. `SourceMeta`/`sanitizeSourceMeta`
 * exist so that whenever such data IS populated (now or later), an
 * unverifiable "verified"/"reported" claim can never render as one.
 */

export const CURRENT_ROADMAP_SCHEMA_VERSION_V3 = 3 as const;

export type SourceCategory = 'verified' | 'reported' | 'common_industry' | 'ai_inferred';

export interface SourceMeta {
  category: SourceCategory;
  source_label?: string;
  source_url?: string;
  /** ISO date string. */
  last_verified?: string;
}

export interface CompanyFact {
  claim: string;
  meta: SourceMeta;
}

export interface CompanyIntel {
  /** Always 'not_available' in this schema version — see module docblock. */
  status: 'not_available';
  note: string;
  facts: CompanyFact[];
}

export interface RoadmapOnboardingV3 {
  role_id: string;
  role_label: string;
  target_company: string;
  /** Derived from the candidate's latest stored audit, not user-entered. */
  experience_level: string;
  /** Fixed product-wide pacing (2 hours/day) — not a user input. */
  time_per_day_minutes: number;
  /** Keyed by the role's pillar id (lib/roadmap/roles.ts). */
  skill_ratings: Record<string, string>;
}

export const ROADMAP_WEEKS_V3 = 4 as const;
export const ROADMAP_DAYS_V3 = 30 as const;

export const WEEK_LABELS_V3: Record<1 | 2 | 3 | 4, string> = {
  1: 'Foundations and diagnosis',
  2: 'Core capability building',
  3: 'Applied practice',
  4: 'Proof, polish and simulation',
};

export function weekForDay(day: number): 1 | 2 | 3 | 4 {
  if (day <= 7) return 1;
  if (day <= 15) return 2;
  if (day <= 23) return 3;
  return 4;
}

interface DayPlanBaseV3 {
  day: number;
  week: 1 | 2 | 3 | 4;
  week_label: string;
  estimated_minutes: number;
  completion_criteria: string;
}

export interface InterviewDay extends DayPlanBaseV3 {
  learn: string;
  practice: string;
  where_to_practice: string;
  exercises: string[];
  expected_output: string;
}

export interface ProjectDay extends DayPlanBaseV3 {
  learn: string;
  build: string;
  why_it_matters: string;
  design_decisions: string;
  tools: string[];
  deliverable: string;
  suggested_commit: string;
  visibility_action?: string;
}

export interface InterviewSprintV3 {
  company_intel: CompanyIntel;
  days: InterviewDay[];
}

export interface ProjectSprintV3 {
  project_title: string;
  project_summary: string;
  stack: string[];
  days: ProjectDay[];
}

export interface RoadmapPlanV3 {
  roadmap_schema_version: typeof CURRENT_ROADMAP_SCHEMA_VERSION_V3;
  onboarding: RoadmapOnboardingV3;
  readiness_summary: string;
  interview_sprint: InterviewSprintV3;
  project_sprint: ProjectSprintV3;
}

export function isRoadmapPlanV3(plan: unknown): plan is RoadmapPlanV3 {
  return (
    !!plan &&
    typeof plan === 'object' &&
    (plan as { roadmap_schema_version?: unknown }).roadmap_schema_version === CURRENT_ROADMAP_SCHEMA_VERSION_V3
  );
}

/**
 * True only for a GENUINE pre-v3 legacy row — one that needs the old
 * RoadmapView (v2-shaped `content.plan...`) renderer specifically. This
 * means neither v3 NOR v4 content counts as legacy here: both have their
 * own modern renderers (DualRoadmapView / DualRoadmapViewV4), and routing
 * either of them into the old v2 RoadmapView crashes it (it reads
 * `roadmap.plan.target_readiness`, which doesn't exist on v3/v4 content).
 *
 * Historically this checked only `roadmap_schema_version !== 3`, which was
 * correct back when v3 was the only current schema — but once v4 shipped,
 * that same check started matching v4 rows too (v4 !== 3), misrouting them
 * into the old renderer. Fixed by excluding every current schema version
 * explicitly rather than checking equality with just one of them.
 *
 * Still correctly catches true-legacy rows (no version anywhere) AND old v2
 * rows (whose version lives nested at `content.plan.roadmap_schema_version`
 * instead), since neither has a top-level `roadmap_schema_version` of 3 or 4.
 */
export function isLegacyForV3(content: unknown): boolean {
  if (!content || typeof content !== 'object') return true;
  const version = (content as { roadmap_schema_version?: unknown }).roadmap_schema_version;
  return version !== CURRENT_ROADMAP_SCHEMA_VERSION_V3 && version !== CURRENT_ROADMAP_SCHEMA_VERSION_V4;
}

/** Downgrades an unverifiable "verified"/"reported" claim to "ai_inferred" —
 *  never let a claim without a real source_label+source_url+last_verified
 *  render as a verified/reported fact. */
export function sanitizeSourceMeta(meta: SourceMeta): SourceMeta {
  const hasFullProvenance = !!meta.source_label && !!meta.source_url && !!meta.last_verified;
  if ((meta.category === 'verified' || meta.category === 'reported') && !hasFullProvenance) {
    return { category: 'ai_inferred' };
  }
  return meta;
}

/** Applies sanitizeSourceMeta across every company fact before persistence. */
export function normalizeRoadmapPlanV3(plan: RoadmapPlanV3): RoadmapPlanV3 {
  return {
    ...plan,
    interview_sprint: {
      ...plan.interview_sprint,
      company_intel: {
        ...plan.interview_sprint.company_intel,
        facts: (plan.interview_sprint.company_intel.facts ?? []).map((f) => ({
          ...f,
          meta: sanitizeSourceMeta(f.meta),
        })),
      },
    },
  };
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isNonEmptyStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.length > 0 && v.every((x) => isNonEmptyString(x));
}

function validateDaysV3(
  days: unknown,
  sprintLabel: string,
  extraFieldCheck: (d: Record<string, unknown>) => string | null
): ValidationResult {
  if (!Array.isArray(days) || days.length !== ROADMAP_DAYS_V3) {
    return fail(`${sprintLabel} must have exactly ${ROADMAP_DAYS_V3} days`);
  }
  for (let i = 0; i < days.length; i++) {
    const d = days[i] as Record<string, unknown>;
    const expectedDay = i + 1;
    if (!d || typeof d !== 'object') return fail(`${sprintLabel} day ${expectedDay} is not an object`);
    if (d.day !== expectedDay) return fail(`${sprintLabel} day ${expectedDay} has wrong/out-of-order "day" (${d.day})`);
    const expectedWeek = weekForDay(expectedDay);
    if (d.week !== expectedWeek) {
      return fail(`${sprintLabel} day ${expectedDay} should be in week ${expectedWeek}, got ${d.week}`);
    }
    if (d.week_label !== WEEK_LABELS_V3[expectedWeek]) {
      return fail(`${sprintLabel} day ${expectedDay} has wrong week_label (expected "${WEEK_LABELS_V3[expectedWeek]}")`);
    }
    if (typeof d.estimated_minutes !== 'number' || d.estimated_minutes <= 0) {
      return fail(`${sprintLabel} day ${expectedDay} is missing a positive estimated_minutes`);
    }
    if (!isNonEmptyString(d.completion_criteria)) {
      return fail(`${sprintLabel} day ${expectedDay} is missing completion_criteria`);
    }
    const extraFail = extraFieldCheck(d);
    if (extraFail) return fail(`${sprintLabel} day ${expectedDay}: ${extraFail}`);
  }
  return { ok: true };
}

/**
 * Structural validation for a freshly-generated v3 dual roadmap. Unlike
 * v2's validateRoadmapPlan, this never checks provenance/traceability to a
 * model-invented competency graph — roles/pillars are fixed ahead of time
 * (lib/roadmap/roles.ts), so the only concern here is shape: exactly 30
 * sequential days per sprint, correct week grouping, and every required
 * field present and non-empty.
 */
export function validateRoadmapPlanV3(plan: unknown): ValidationResult {
  if (!plan || typeof plan !== 'object') return fail('Model output is not an object');
  const p = plan as Partial<RoadmapPlanV3>;

  if (p.roadmap_schema_version !== CURRENT_ROADMAP_SCHEMA_VERSION_V3) {
    return fail(`Missing or wrong roadmap_schema_version (expected ${CURRENT_ROADMAP_SCHEMA_VERSION_V3})`);
  }
  if (!isNonEmptyString(p.readiness_summary)) return fail('Missing readiness_summary');

  const onboarding = p.onboarding;
  if (!onboarding || typeof onboarding !== 'object') return fail('Missing onboarding');
  if (!isNonEmptyString(onboarding.role_id)) return fail('onboarding.role_id missing');
  if (!isNonEmptyString(onboarding.target_company)) return fail('onboarding.target_company missing');

  const interview = p.interview_sprint;
  if (!interview || typeof interview !== 'object') return fail('Missing interview_sprint');
  if (!interview.company_intel || typeof interview.company_intel !== 'object') {
    return fail('Missing interview_sprint.company_intel');
  }
  const interviewDaysResult = validateDaysV3(interview.days, 'Interview-Ready Sprint', (d) => {
    if (!isNonEmptyString(d.learn)) return 'missing learn';
    if (!isNonEmptyString(d.practice)) return 'missing practice';
    if (!isNonEmptyString(d.where_to_practice)) return 'missing where_to_practice';
    if (!isNonEmptyStringArray(d.exercises)) return 'missing exercises';
    if (!isNonEmptyString(d.expected_output)) return 'missing expected_output';
    return null;
  });
  if (!interviewDaysResult.ok) return interviewDaysResult;

  const project = p.project_sprint;
  if (!project || typeof project !== 'object') return fail('Missing project_sprint');
  if (!isNonEmptyString(project.project_title)) return fail('project_sprint.project_title missing');
  if (!isNonEmptyString(project.project_summary)) return fail('project_sprint.project_summary missing');
  if (!Array.isArray(project.stack) || project.stack.length === 0) return fail('project_sprint.stack is empty');
  const projectDaysResult = validateDaysV3(project.days, 'Upskilling Project Sprint', (d) => {
    if (!isNonEmptyString(d.learn)) return 'missing learn';
    if (!isNonEmptyString(d.build)) return 'missing build';
    if (!isNonEmptyString(d.why_it_matters)) return 'missing why_it_matters';
    if (!isNonEmptyString(d.design_decisions)) return 'missing design_decisions';
    if (!Array.isArray(d.tools) || d.tools.length === 0) return 'missing tools';
    if (!isNonEmptyString(d.deliverable)) return 'missing deliverable';
    if (!isNonEmptyString(d.suggested_commit)) return 'missing suggested_commit';
    return null;
  });
  if (!projectDaysResult.ok) return projectDaysResult;

  return { ok: true };
}

/**
 * ============================ ROADMAP SCHEMA V4 ============================
 * Daily-practice upgrade for BOTH sprints. Adds a model-authored `strategy`
 * (schema v1, below) that drives the expansion of the Interview Sprint
 * into role-specific daily tasks tagged with a `track_id` resolved against
 * the central role-practice catalog (lib/roadmap/practiceConfig.ts) instead
 * of one flat day per the whole sprint. The Upskilling Project Sprint is
 * ALSO redesigned in v4 — each day now has a primary objective, 2-5
 * concrete sub-tasks with their own completion state, one expected
 * artefact, and one definition of done (see `ProjectDayV4` below) instead
 * of a single flat deliverable/day — never the same `ProjectSprintV3` type
 * v3 used. This is a deliberate, explicitly-approved supersession of the
 * earlier "Project Sprint stays unchanged" scoping; v3-and-earlier rows
 * still render with the old `ProjectSprintV3`/`ProjectDay` types and old
 * renderer, completely untouched.
 *
 * Milestones (Days 1-5/6-12/13-20/21-26/27-30) are a pure function of the
 * day number (`milestoneForDay`), never stored per day, shared by BOTH v4
 * sprints — this lets the UI map ANY day number (including legacy v3 rows,
 * which use a different 4-week grouping for their own display) into the
 * 5-milestone structure without regenerating content just to relabel groups.
 */

export const CURRENT_ROADMAP_SCHEMA_VERSION_V4 = 4 as const;

export type MilestoneId =
  | 'baseline_diagnosis'
  | 'core_skill_building'
  | 'applied_practice'
  | 'target_role_simulation'
  | 'final_rehearsal';

export const MILESTONES_V4: { id: MilestoneId; label: string; firstDay: number; lastDay: number }[] = [
  { id: 'baseline_diagnosis', label: 'Baseline and diagnosis', firstDay: 1, lastDay: 5 },
  { id: 'core_skill_building', label: 'Core skill building', firstDay: 6, lastDay: 12 },
  { id: 'applied_practice', label: 'Applied practice', firstDay: 13, lastDay: 20 },
  { id: 'target_role_simulation', label: 'Target-role simulation', firstDay: 21, lastDay: 26 },
  { id: 'final_rehearsal', label: 'Final rehearsal', firstDay: 27, lastDay: 30 },
];

/** Pure day -> milestone mapping. Clamped so an out-of-range day (shouldn't
 *  happen given ROADMAP_DAYS_V3 === 30) never throws. */
export function milestoneForDay(day: number): MilestoneId {
  const found = MILESTONES_V4.find((m) => day >= m.firstDay && day <= m.lastDay);
  if (found) return found.id;
  return day < 1 ? MILESTONES_V4[0].id : MILESTONES_V4[MILESTONES_V4.length - 1].id;
}

export function milestoneLabel(id: MilestoneId): string {
  return MILESTONES_V4.find((m) => m.id === id)?.label ?? id;
}

/**
 * --------------------------------- strategy --------------------------------
 * Exactly one strategy call per roadmap generation (lib/ai.ts
 * runRoadmapStrategy) produces this. Kept intentionally compact — this call
 * makes the high-value decisions; a second call expands them into daily tasks.
 */

export const CURRENT_STRATEGY_SCHEMA_VERSION = 1 as const;

export type ExperienceBand = '0-1' | '1-3' | '3-5' | '5+';
export type DifficultyProfileLevel = 'foundational' | 'balanced' | 'applied' | 'advanced';

export interface TrackWeighting {
  track_id: string;
  weight: number;
}

export interface MilestoneStrategyEntry {
  milestone: MilestoneId;
  focus: string;
  expected_proof_outcomes: string[];
}

export interface RoadmapStrategy {
  strategy_schema_version: typeof CURRENT_STRATEGY_SCHEMA_VERSION;
  proven_strengths: string[];
  strongest_capabilities: string[];
  weakest_capabilities: string[];
  /** May be empty — not every candidate has topics to skip. */
  skip_list: string[];
  difficulty_profile: {
    experience_band: ExperienceBand;
    overall_difficulty: DifficultyProfileLevel;
    notes: string;
  };
  track_weighting: TrackWeighting[];
  interview_priorities: string[];
  /** Exactly one entry per milestone in MILESTONES_V4, each milestone exactly once. */
  milestone_strategy: MilestoneStrategyEntry[];
  task_emphasis: string;
  rationale: string;
}

const EXPERIENCE_BANDS: ExperienceBand[] = ['0-1', '1-3', '3-5', '5+'];
const DIFFICULTY_LEVELS: DifficultyProfileLevel[] = ['foundational', 'balanced', 'applied', 'advanced'];

/** Structural validation for a freshly-generated strategy. `roleId`
 *  is required so track_weighting's track ids can be checked against the
 *  role's actual practice-config tracks (never a free-floating string). */
export function validateRoadmapStrategy(strategy: unknown, roleId: string): ValidationResult {
  if (!strategy || typeof strategy !== 'object') return fail('Strategy is not an object');
  const s = strategy as Partial<RoadmapStrategy>;

  if (s.strategy_schema_version !== CURRENT_STRATEGY_SCHEMA_VERSION) {
    return fail(`Missing or wrong strategy_schema_version (expected ${CURRENT_STRATEGY_SCHEMA_VERSION})`);
  }
  if (!isNonEmptyStringArray(s.proven_strengths)) return fail('Strategy missing proven_strengths');
  if (!isNonEmptyStringArray(s.strongest_capabilities)) return fail('Strategy missing strongest_capabilities');
  if (!isNonEmptyStringArray(s.weakest_capabilities)) return fail('Strategy missing weakest_capabilities');
  if (!Array.isArray(s.skip_list) || !s.skip_list.every((x) => typeof x === 'string')) {
    return fail('Strategy skip_list must be a string array (may be empty)');
  }

  const dp = s.difficulty_profile;
  if (!dp || typeof dp !== 'object') return fail('Strategy missing difficulty_profile');
  if (!EXPERIENCE_BANDS.includes(dp.experience_band as ExperienceBand)) {
    return fail(`Strategy difficulty_profile.experience_band invalid ("${dp.experience_band}")`);
  }
  if (!DIFFICULTY_LEVELS.includes(dp.overall_difficulty as DifficultyProfileLevel)) {
    return fail(`Strategy difficulty_profile.overall_difficulty invalid ("${dp.overall_difficulty}")`);
  }
  if (!isNonEmptyString(dp.notes)) return fail('Strategy difficulty_profile.notes missing');

  const practiceConfig = getPracticeConfig(roleId);
  if (!practiceConfig) return fail(`Unknown role_id "${roleId}" for practice config`);
  const validTrackIds = new Set(practiceConfig.tracks.map((t) => t.id));

  if (!Array.isArray(s.track_weighting) || s.track_weighting.length === 0) {
    return fail('Strategy missing track_weighting');
  }
  for (const tw of s.track_weighting) {
    if (!tw || typeof tw !== 'object' || !isNonEmptyString(tw.track_id) || !validTrackIds.has(tw.track_id)) {
      return fail(`Strategy track_weighting references unknown track_id "${tw && (tw as { track_id?: unknown }).track_id}"`);
    }
    if (typeof tw.weight !== 'number' || !(tw.weight > 0)) {
      return fail(`Strategy track_weighting for "${tw.track_id}" missing a positive weight`);
    }
  }

  if (!isNonEmptyStringArray(s.interview_priorities)) return fail('Strategy missing interview_priorities');

  if (!Array.isArray(s.milestone_strategy) || s.milestone_strategy.length !== MILESTONES_V4.length) {
    return fail(`Strategy milestone_strategy must have exactly ${MILESTONES_V4.length} entries`);
  }
  const validMilestoneIds = new Set(MILESTONES_V4.map((m) => m.id));
  const seenMilestones = new Set<string>();
  for (const ms of s.milestone_strategy) {
    if (!ms || typeof ms !== 'object') return fail('Strategy milestone_strategy entry is not an object');
    const milestone = (ms as { milestone?: unknown }).milestone;
    if (typeof milestone !== 'string' || !validMilestoneIds.has(milestone as MilestoneId)) {
      return fail(`Strategy milestone_strategy has unknown milestone "${milestone}"`);
    }
    if (seenMilestones.has(milestone)) return fail(`Strategy milestone_strategy has duplicate milestone "${milestone}"`);
    seenMilestones.add(milestone);
    if (!isNonEmptyString(ms.focus)) return fail(`Strategy milestone_strategy "${milestone}" missing focus`);
    if (!isNonEmptyStringArray(ms.expected_proof_outcomes)) {
      return fail(`Strategy milestone_strategy "${milestone}" missing expected_proof_outcomes`);
    }
  }
  if (seenMilestones.size !== MILESTONES_V4.length) {
    return fail('Strategy milestone_strategy must cover every milestone exactly once');
  }

  if (!isNonEmptyString(s.task_emphasis)) return fail('Strategy missing task_emphasis');
  if (!isNonEmptyString(s.rationale)) return fail('Strategy missing rationale');

  return { ok: true };
}

/**
 * ---------------------------- Interview Sprint v4 ---------------------------
 * Each day now holds 1-3 role-specific tasks (instead of one flat day plan),
 * each tagged with a track_id resolved against the role's practice config.
 * `evidence_requirements` is deliberately NOT part of this schema — required
 * evidence fields come entirely from the practice config (lib/roadmap/
 * practiceConfig.ts), never from AI output, so completion validation is
 * 100% deterministic (see lib/roadmap/evidence.ts).
 *
 * Every task names an EXACT question, not a vague pointer to a topic —
 * `question` must be the literal problem statement / question text the
 * candidate answers (e.g. "Two Sum", "Design a rate limiter for an API
 * handling 10,000 requests per second"), never "practice arrays" or "revise
 * system design". `validateInterviewDaysV4` below rejects vague instructions
 * deterministically (lib/roadmap/validate.ts's isVagueQuestion) — this is
 * enforced structurally, not just requested in the prompt.
 *
 * `resource_id`, when present, MUST resolve against lib/roadmap/
 * curriculum.ts's RESOURCE_CATALOG (a fixed, human-curated set of real
 * problem links) — the model is never allowed to write a raw URL, and an
 * unresolvable id fails validation exactly like a missing field. Most
 * CS/design/behavioral/non-engineering questions have no resource_id at
 * all (self-contained via `question`) — that's expected, not an error.
 */

export interface InterviewTaskV4 {
  track_id: string;
  /** Exact title, e.g. "Two Sum" or "B-tree indexing". */
  title: string;
  /** The exact question/problem statement the candidate solves or answers. */
  question: string;
  /** Primarily for coding/DSA-style tasks — omitted when not applicable. */
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  /** e.g. "Hash Map", "B-tree Indexing", "Rate Limiting". */
  topic: string;
  /** Why this is asked in interviews for this role. */
  why_asked: string;
  expected_time_complexity?: string;
  expected_space_complexity?: string;
  hint?: string;
  /** Must resolve against lib/roadmap/curriculum.ts's RESOURCE_CATALOG. */
  resource_id?: string;
  estimated_minutes: number;
  completion_criteria: string;
}

export interface InterviewDayV4 {
  day: number;
  estimated_minutes: number;
  tasks: InterviewTaskV4[];
}

export interface InterviewSprintV4 {
  company_intel: CompanyIntel;
  days: InterviewDayV4[];
}

/**
 * ----------------------------- Project Sprint v4 ----------------------------
 * Each day now holds a primary objective, 2-5 concrete sub-tasks (each with
 * its own completion state — see lib/roadmap/projectSprintProgress.ts), one
 * expected artefact, and one definition of done. Sub-task `id` only needs
 * to be unique WITHIN its day (progress is keyed "<day>:<subtaskId>"), not
 * globally unique across the whole 30-day plan.
 *
 * The guided-teaching fields (`learn`, `build`, `how_to_verify` — the
 * 2026-07-19 "mentor, not task delegation" correction) are REQUIRED for
 * every freshly-generated plan (validateRoadmapPlanV4 passes
 * `requireGuidance: true`) but typed optional and NOT required by the
 * render-time gate (DualRoadmapViewV4 calls validateProjectDaysV4 without
 * it): a v4 roadmap stored before this correction has none of them and is
 * still under its 30-day lock — it must keep rendering (the UI simply
 * omits the Learn/Build/Verify-how sections), never get bounced to a
 * "regenerate" panel it can't act on.
 */

export interface ProjectSubtask {
  id: string;
  title: string;
}

/** One named blocker the candidate is likely to hit today, with its
 *  concrete fix — the "If you get stuck" entries of the concrete-tutorial
 *  upgrade (2026-07-19). Structured as a pair (not prose) so generic
 *  "common mistakes" advice can't satisfy it. */
export interface ProjectStuckItem {
  blocker: string;
  fix: string;
}

export interface ProjectDayV4 {
  day: number;
  estimated_minutes: number;
  /** One sentence naming the SPECIFIC thing produced today (a file,
   *  endpoint, document, spreadsheet, wireframe…) — never a concept to
   *  "learn about". Concrete-tutorial field: required at generation time
   *  for new plans (requireConcreteTeaching), optional at render time so
   *  every previously saved v4 row keeps rendering. */
  today_goal?: string;
  /** The exact first step — the command to run, file to create, or
   *  template to open. Same required-at-generation/optional-at-render
   *  contract as today_goal. */
  first_action?: string;
  /** The problem being solved today, why it matters, and how today connects
   *  to the final project (the "Understand" teaching section — optional
   *  teaching field, added with the 5-day-block redesign; a plan generated
   *  before it simply omits the section). */
  understand?: string;
  /** What's being built today, why it matters, the concept to understand,
   *  and how it connects to the finished project and target role. */
  learn?: string;
  /** Guided steps: what to do, why, and the recommended approach — never a
   *  bare instruction like "create an API". For concrete-tutorial plans
   *  this is synthesized locally from `build_steps` (numbered, newline-
   *  joined) so every pre-existing render/validation path keeps working. */
  build?: string;
  /** 3-8 ordered steps, each naming a concrete file, command, action, or
   *  artefact. The structured source of truth behind `build` for plans
   *  generated after the concrete-tutorial upgrade. */
  build_steps?: string[];
  /** Short (5-15 line) code/config/template snippet with inline whys —
   *  never the full solution. Genuinely optional even for new plans: the
   *  model uses it only where a snippet helps, and its absence never fails
   *  a day (so it can never trigger an expensive regeneration). */
  code_or_template_example?: string;
  objective: string;
  subtasks: ProjectSubtask[];
  expected_artefact: string;
  definition_of_done: string;
  /** How the candidate can confirm today's work actually works. */
  how_to_verify?: string;
  /** 2-3 NAMED likely blockers with concrete fixes ("If you get stuck").
   *  Required at generation time for new plans; replaces the free-prose
   *  common_mistakes, which old rows still render. */
  if_stuck?: ProjectStuckItem[];
  /** Common mistakes to check before calling the day done (optional
   *  teaching field — never required to render or complete a day). */
  common_mistakes?: string;
}

export const PROJECT_MIN_BUILD_STEPS_V4 = 3;
export const PROJECT_MAX_BUILD_STEPS_V4 = 8;
export const PROJECT_MIN_STUCK_ITEMS_V4 = 2;
export const PROJECT_MAX_STUCK_ITEMS_V4 = 3;

export interface ProjectSprintV4 {
  project_title: string;
  project_summary: string;
  stack: string[];
  days: ProjectDayV4[];
}

export const PROJECT_MIN_SUBTASKS_V4 = 2;
export const PROJECT_MAX_SUBTASKS_V4 = 5;

/**
 * ------------------ Build a Project: 5-day block format ------------------
 * The 2026-07-19 progressive-generation redesign: instead of 30 fully
 * detailed tutorial days in one huge Gemini response, a freshly-generated
 * plan stores (1) a stable `blueprint` (the project overview — never
 * changed after initial generation), (2) a lightweight 30-day `outline`
 * (every day's title + intended outcome, visible from the start), and
 * (3) `blocks` — detailed 5-day tutorial content, generated block by block
 * (Days 1-5 at initial generation, then 6-10, 11-15, … on explicit user
 * request via POST /api/roadmap/project-block). Blocks are keyed
 * "block_<n>" and are append-only: an existing block is never regenerated
 * or overwritten (lib/roadmap/projectBlocks.ts's withGeneratedBlock
 * enforces this in code; the API route also guards the DB write).
 *
 * Same `roadmap_schema_version: 4` — this is a project_sprint VARIANT
 * (discriminated by `format: 'blocks'`), so existing full-30-day v4 rows,
 * v4 Interview Sprints, and all v3-and-earlier handling stay untouched.
 * `project_title`/`project_summary`/`stack` stay at the top level in both
 * variants so shared UI/validation keeps one code path for them.
 */

export const PROJECT_BLOCK_SIZE_V4 = 5;
export const PROJECT_BLOCK_COUNT_V4 = 6;

/** 1-based block number for a day (1-30), e.g. day 7 -> block 2. */
export function projectBlockNumberForDay(day: number): number {
  if (!Number.isFinite(day) || day < 1) return 1;
  return Math.min(PROJECT_BLOCK_COUNT_V4, Math.ceil(day / PROJECT_BLOCK_SIZE_V4));
}

export function projectBlockKey(block: number): string {
  return `block_${block}`;
}

/** Day range covered by a block, e.g. block 2 -> { firstDay: 6, lastDay: 10 }. */
export function projectBlockRange(block: number): { firstDay: number; lastDay: number } {
  return { firstDay: (block - 1) * PROJECT_BLOCK_SIZE_V4 + 1, lastDay: block * PROJECT_BLOCK_SIZE_V4 };
}

export interface ProjectBlueprintV4 {
  problem_statement: string;
  target_user: string;
  what_you_will_build: string;
  /** The Day-30 showcase outcome, e.g. "By Day 30 you will have a deployed
   *  multi-tenant task scheduler, a public repository, README, …". */
  final_outcome: string;
}

export interface ProjectOutlineDayV4 {
  day: number;
  title: string;
  /** The intended outcome of the day — visible even before the day's
   *  detailed tutorial block is generated. */
  outcome: string;
}

export interface ProjectBlockV4 {
  /** 1-6. */
  block: number;
  first_day: number;
  last_day: number;
  /** ISO timestamp of when this block was generated. */
  generated_at: string;
  /** Exactly PROJECT_BLOCK_SIZE_V4 fully detailed days. */
  days: ProjectDayV4[];
}

export interface ProjectSprintBlocksV4 {
  format: 'blocks';
  project_title: string;
  project_summary: string;
  stack: string[];
  blueprint: ProjectBlueprintV4;
  /** Exactly 30 entries, days 1-30 in order. */
  outline: ProjectOutlineDayV4[];
  /** Keyed by projectBlockKey(n). Contiguous from block_1; append-only. */
  blocks: Record<string, ProjectBlockV4>;
}

export function isBlockProjectSprint(sprint: unknown): sprint is ProjectSprintBlocksV4 {
  return (
    !!sprint &&
    typeof sprint === 'object' &&
    (sprint as { format?: unknown }).format === 'blocks' &&
    typeof (sprint as { blocks?: unknown }).blocks === 'object'
  );
}

/** The pre-block full-30-day v4 project shape (still fully supported). */
export function isFullProjectSprintV4(sprint: unknown): sprint is ProjectSprintV4 {
  return (
    !!sprint &&
    typeof sprint === 'object' &&
    !isBlockProjectSprint(sprint) &&
    Array.isArray((sprint as { days?: unknown }).days)
  );
}

export interface RoadmapPlanV4 {
  roadmap_schema_version: typeof CURRENT_ROADMAP_SCHEMA_VERSION_V4;
  onboarding: RoadmapOnboardingV3;
  strategy: RoadmapStrategy;
  readiness_summary: string;
  interview_sprint: InterviewSprintV4;
  /** Full-30-day (pre-block v4 rows) or 5-day-block format (new plans). */
  project_sprint: ProjectSprintV4 | ProjectSprintBlocksV4;
}

export function isRoadmapPlanV4(plan: unknown): plan is RoadmapPlanV4 {
  return (
    !!plan &&
    typeof plan === 'object' &&
    (plan as { roadmap_schema_version?: unknown }).roadmap_schema_version === CURRENT_ROADMAP_SCHEMA_VERSION_V4
  );
}

/** A stored roadmap row is "legacy" relative to v4 whenever its `content`
 *  doesn't carry `roadmap_schema_version === 4` at the top level — this
 *  covers true-legacy, old v2, and already-generated v3 rows uniformly. */
export function isLegacyForV4(content: unknown): boolean {
  if (!content || typeof content !== 'object') return true;
  return (content as { roadmap_schema_version?: unknown }).roadmap_schema_version !== CURRENT_ROADMAP_SCHEMA_VERSION_V4;
}

const DIFFICULTY_LEVELS_V4: ReadonlySet<string> = new Set(['Easy', 'Medium', 'Hard']);

/**
 * Deterministic rejection of vague/generic interview instructions — "practise
 * arrays", "solve a medium DSA problem", "revise system design", "study
 * database concepts" and similar are never acceptable in place of an exact
 * question. A real question is also simply longer than a topic label, so a
 * minimum-length check catches most other vague stand-ins even without a
 * literal pattern match.
 */
const VAGUE_QUESTION_PATTERNS: RegExp[] = [
  /practi[cs]e\s+(arrays|some|a\s+few|problems|questions)\b/i,
  /solve\s+a\s+(medium|easy|hard)?\s*(dsa|coding)?\s*problem\b/i,
  // "revise"/"study" are vague only as the question's LEADING instruction
  // verb ("Study database concepts", "Revise OS basics"). Mid-sentence noun
  // usages are legitimate interview vocabulary for several roles — "propose
  // a mixed-methods study design" (UX Researcher), "case study" (Data
  // Scientist/Management Consultant) — and must not be rejected (a bare
  // \bstudy\b made every UX Researcher generation fail all retries, since
  // its days 1-8 are literally study-design exercises). Start-anchored, with
  // the "study design/plan" noun phrase (which can legitimately open a UX
  // question, e.g. "Study design critique: ...") explicitly excluded.
  /^(?:go\s+)?revise\b/i,
  /^(?:go\s+)?study\b(?!\s+(?:design|plan)s?\b)/i,
  /\bbrush\s+up\b/i,
  /\bwork\s+on\s+(dsa|arrays|system\s+design)\b/i,
];

export function isVagueQuestion(question: string): boolean {
  const q = question.trim();
  if (q.length < 20) return true;
  return VAGUE_QUESTION_PATTERNS.some((p) => p.test(q));
}

/**
 * Exported so runInterviewSprintV4 (lib/ai.ts) can run this INSIDE the
 * Gemini call's bounded retry: a per-day failure (vague question, bad
 * structure, missing track coverage) then re-fires only the interview
 * expansion call — never the already-successful strategy or project
 * blueprint calls. validateRoadmapPlanV4 still calls it as the final
 * pre-persistence gate.
 */
export function validateInterviewDaysV4(days: unknown, roleId: string): ValidationResult {
  if (!Array.isArray(days) || days.length !== ROADMAP_DAYS_V3) {
    return fail(`Interview Sprint must have exactly ${ROADMAP_DAYS_V3} days`);
  }
  const practiceConfig = getPracticeConfig(roleId);
  if (!practiceConfig) return fail(`Unknown role_id "${roleId}" for practice config`);
  const validTrackIds = new Set(practiceConfig.tracks.map((t) => t.id));
  const seenTrackIds = new Set<string>();

  for (let i = 0; i < days.length; i++) {
    const d = days[i] as Record<string, unknown>;
    const expectedDay = i + 1;
    if (!d || typeof d !== 'object') return fail(`Interview Sprint day ${expectedDay} is not an object`);
    if (d.day !== expectedDay) {
      return fail(`Interview Sprint day ${expectedDay} has wrong/out-of-order "day" (${d.day})`);
    }
    if (typeof d.estimated_minutes !== 'number' || d.estimated_minutes <= 0) {
      return fail(`Interview Sprint day ${expectedDay} is missing a positive estimated_minutes`);
    }
    const tasks = d.tasks;
    if (!Array.isArray(tasks) || tasks.length === 0 || tasks.length > 3) {
      return fail(`Interview Sprint day ${expectedDay} must have 1-3 tasks`);
    }
    for (const raw of tasks) {
      if (!raw || typeof raw !== 'object') return fail(`Interview Sprint day ${expectedDay} has an invalid task`);
      const t = raw as Record<string, unknown>;
      if (!isNonEmptyString(t.track_id) || !validTrackIds.has(t.track_id as string)) {
        return fail(`Interview Sprint day ${expectedDay} task has unknown track_id "${t.track_id}"`);
      }
      if (!isNonEmptyString(t.title)) return fail(`Interview Sprint day ${expectedDay} task missing title`);
      if (!isNonEmptyString(t.question)) {
        return fail(`Interview Sprint day ${expectedDay} task missing question`);
      }
      if (isVagueQuestion(t.question as string)) {
        return fail(`Interview Sprint day ${expectedDay} task question is too vague/generic: "${t.question}"`);
      }
      if (!isNonEmptyString(t.topic)) return fail(`Interview Sprint day ${expectedDay} task missing topic`);
      if (!isNonEmptyString(t.why_asked)) return fail(`Interview Sprint day ${expectedDay} task missing why_asked`);
      if (t.difficulty !== undefined && !DIFFICULTY_LEVELS_V4.has(t.difficulty as string)) {
        return fail(`Interview Sprint day ${expectedDay} task has invalid difficulty "${t.difficulty}"`);
      }
      if (t.resource_id !== undefined) {
        if (!isNonEmptyString(t.resource_id) || !getResource(t.resource_id as string)) {
          return fail(`Interview Sprint day ${expectedDay} task cites unresolvable resource_id "${t.resource_id}"`);
        }
      }
      if (typeof t.estimated_minutes !== 'number' || t.estimated_minutes <= 0) {
        return fail(`Interview Sprint day ${expectedDay} task missing a positive estimated_minutes`);
      }
      if (!isNonEmptyString(t.completion_criteria)) {
        return fail(`Interview Sprint day ${expectedDay} task missing completion_criteria`);
      }
      seenTrackIds.add(t.track_id as string);
    }
  }

  const uncoveredTrackId = Array.from(validTrackIds).find((trackId) => !seenTrackIds.has(trackId));
  if (uncoveredTrackId) {
    return fail(`Interview Sprint never schedules the "${uncoveredTrackId}" track across any of the 30 days`);
  }

  return { ok: true };
}

/**
 * Exported (not just used internally at generation time) so the UI can gate
 * rendering on it too: a saved v4 roadmap generated before the sub-task
 * redesign (or any otherwise-corrupt row) has `project_sprint.days` in the
 * OLD flat shape (no `subtasks` at all) — DualRoadmapViewV4 calls this
 * before ever rendering ProjectSprintV4View, so `.subtasks.map(...)` is
 * never reached on data that doesn't have it. See components/roadmap/
 * DualRoadmapViewV4.tsx.
 *
 * `requireGuidance` (generation-time only — see the ProjectDayV4 docblock)
 * additionally requires the guided-teaching fields (learn/build/
 * how_to_verify) on every day; the render-time gate never passes it, so
 * pre-guidance v4 rows keep rendering.
 *
 * `requireConcreteTeaching` (generation-time only, 2026-07-19 concrete-
 * tutorial upgrade) additionally requires the concreteness fields —
 * today_goal, first_action, build_steps (3-8), if_stuck (2-3 blocker/fix
 * pairs). Deliberately structural only (presence, shape, counts): semantic
 * concreteness is driven by the prompt + constrained Gemini response
 * schema, never by brittle keyword heuristics that could burn bounded
 * retries. The render-time gate never passes this flag either, so every
 * previously saved v4 row (with or without guidance fields) keeps
 * rendering. code_or_template_example is NEVER required at any layer.
 */
/** Shared per-day check used by both project-sprint formats (full 30-day
 *  and 5-day blocks). Returns a failure ValidationResult or null when the
 *  day is valid. */
function validateOneProjectDayV4(
  raw: unknown,
  expectedDay: number,
  opts: { requireGuidance?: boolean; requireConcreteTeaching?: boolean }
): ValidationResult | null {
  const d = raw as Record<string, unknown>;
  if (!d || typeof d !== 'object') return fail(`Project Sprint day ${expectedDay} is not an object`);
  if (d.day !== expectedDay) {
    return fail(`Project Sprint day ${expectedDay} has wrong/out-of-order "day" (${d.day})`);
  }
  if (typeof d.estimated_minutes !== 'number' || d.estimated_minutes <= 0) {
    return fail(`Project Sprint day ${expectedDay} is missing a positive estimated_minutes`);
  }
  if (!isNonEmptyString(d.objective)) return fail(`Project Sprint day ${expectedDay} is missing objective`);
  if (!isNonEmptyString(d.expected_artefact)) return fail(`Project Sprint day ${expectedDay} is missing expected_artefact`);
  if (!isNonEmptyString(d.definition_of_done)) return fail(`Project Sprint day ${expectedDay} is missing definition_of_done`);
  if (opts.requireGuidance) {
    if (!isNonEmptyString(d.learn)) return fail(`Project Sprint day ${expectedDay} is missing learn`);
    if (!isNonEmptyString(d.build)) return fail(`Project Sprint day ${expectedDay} is missing build`);
    if (!isNonEmptyString(d.how_to_verify)) return fail(`Project Sprint day ${expectedDay} is missing how_to_verify`);
  }
  if (opts.requireConcreteTeaching) {
    if (!isNonEmptyString(d.today_goal)) return fail(`Project Sprint day ${expectedDay} is missing today_goal`);
    if (!isNonEmptyString(d.first_action)) return fail(`Project Sprint day ${expectedDay} is missing first_action`);
    const steps = d.build_steps;
    if (
      !Array.isArray(steps) ||
      steps.length < PROJECT_MIN_BUILD_STEPS_V4 ||
      steps.length > PROJECT_MAX_BUILD_STEPS_V4 ||
      !steps.every((s) => isNonEmptyString(s))
    ) {
      return fail(
        `Project Sprint day ${expectedDay} must have ${PROJECT_MIN_BUILD_STEPS_V4}-${PROJECT_MAX_BUILD_STEPS_V4} non-empty build_steps`
      );
    }
    const stuck = d.if_stuck;
    if (
      !Array.isArray(stuck) ||
      stuck.length < PROJECT_MIN_STUCK_ITEMS_V4 ||
      stuck.length > PROJECT_MAX_STUCK_ITEMS_V4 ||
      !stuck.every(
        (item) =>
          !!item &&
          typeof item === 'object' &&
          isNonEmptyString((item as Partial<ProjectStuckItem>).blocker) &&
          isNonEmptyString((item as Partial<ProjectStuckItem>).fix)
      )
    ) {
      return fail(
        `Project Sprint day ${expectedDay} must have ${PROJECT_MIN_STUCK_ITEMS_V4}-${PROJECT_MAX_STUCK_ITEMS_V4} if_stuck entries with blocker and fix`
      );
    }
  }

  const subtasks = d.subtasks;
  if (!Array.isArray(subtasks) || subtasks.length < PROJECT_MIN_SUBTASKS_V4 || subtasks.length > PROJECT_MAX_SUBTASKS_V4) {
    return fail(
      `Project Sprint day ${expectedDay} must have ${PROJECT_MIN_SUBTASKS_V4}-${PROJECT_MAX_SUBTASKS_V4} subtasks`
    );
  }
  const seenSubtaskIds = new Set<string>();
  for (const rawSubtask of subtasks) {
    if (!rawSubtask || typeof rawSubtask !== 'object') return fail(`Project Sprint day ${expectedDay} has an invalid subtask`);
    const st = rawSubtask as Record<string, unknown>;
    if (!isNonEmptyString(st.id)) return fail(`Project Sprint day ${expectedDay} subtask missing id`);
    if (seenSubtaskIds.has(st.id)) {
      return fail(`Project Sprint day ${expectedDay} has a duplicate subtask id "${st.id}"`);
    }
    seenSubtaskIds.add(st.id);
    if (!isNonEmptyString(st.title)) return fail(`Project Sprint day ${expectedDay} subtask "${st.id}" missing title`);
  }
  return null;
}

export function validateProjectDaysV4(
  days: unknown,
  opts: { requireGuidance?: boolean; requireConcreteTeaching?: boolean } = {}
): ValidationResult {
  if (!Array.isArray(days) || days.length !== ROADMAP_DAYS_V3) {
    return fail(`Upskilling Project Sprint must have exactly ${ROADMAP_DAYS_V3} days`);
  }
  for (let i = 0; i < days.length; i++) {
    const issue = validateOneProjectDayV4(days[i], i + 1, opts);
    if (issue) return issue;
  }
  return { ok: true };
}

/**
 * Structural validation for the 5-day-block project format. Checks the
 * blueprint, the complete lightweight 30-day outline, and every generated
 * block (contiguous from block_1, exactly 5 detailed days each, day numbers
 * matching the block's range). `requireGuidance` mirrors
 * validateProjectDaysV4's flag (generation-time strictness); the OPTIONAL
 * teaching fields (`understand`/`common_mistakes`) are deliberately never
 * required at any layer — a missing one must not invalidate a block.
 * `requireFirstBlock` is set at initial-generation time (a fresh plan must
 * ship with Days 1-5 detailed); the render-time gate leaves it off so a
 * hypothetical partial row still renders its outline.
 */
export function validateProjectBlocksSprintV4(
  sprint: unknown,
  opts: { requireGuidance?: boolean; requireConcreteTeaching?: boolean; requireFirstBlock?: boolean } = {}
): ValidationResult {
  if (!isBlockProjectSprint(sprint)) return fail('project_sprint is not in the 5-day-block format');
  const s = sprint as ProjectSprintBlocksV4;

  if (!isNonEmptyString(s.project_title)) return fail('project_sprint.project_title missing');
  if (!isNonEmptyString(s.project_summary)) return fail('project_sprint.project_summary missing');
  if (!Array.isArray(s.stack) || s.stack.length === 0) return fail('project_sprint.stack is empty');

  const bp = s.blueprint as Partial<ProjectBlueprintV4> | undefined;
  if (!bp || typeof bp !== 'object') return fail('project_sprint.blueprint missing');
  for (const field of ['problem_statement', 'target_user', 'what_you_will_build', 'final_outcome'] as const) {
    if (!isNonEmptyString(bp[field])) return fail(`project_sprint.blueprint.${field} missing`);
  }

  if (!Array.isArray(s.outline) || s.outline.length !== ROADMAP_DAYS_V3) {
    return fail(`project_sprint.outline must have exactly ${ROADMAP_DAYS_V3} days`);
  }
  for (let i = 0; i < s.outline.length; i++) {
    const o = s.outline[i] as Partial<ProjectOutlineDayV4> | undefined;
    const expectedDay = i + 1;
    if (!o || typeof o !== 'object' || o.day !== expectedDay) {
      return fail(`project_sprint.outline day ${expectedDay} is missing or out of order`);
    }
    if (!isNonEmptyString(o.title)) return fail(`project_sprint.outline day ${expectedDay} missing title`);
    if (!isNonEmptyString(o.outcome)) return fail(`project_sprint.outline day ${expectedDay} missing outcome`);
  }

  const blockNumbers: number[] = [];
  for (const [key, rawBlock] of Object.entries(s.blocks ?? {})) {
    const b = rawBlock as Partial<ProjectBlockV4> | undefined;
    if (!b || typeof b !== 'object') return fail(`project_sprint.blocks.${key} is not an object`);
    const n = b.block;
    if (typeof n !== 'number' || n < 1 || n > PROJECT_BLOCK_COUNT_V4 || projectBlockKey(n) !== key) {
      return fail(`project_sprint.blocks.${key} has a mismatched block number (${n})`);
    }
    const range = projectBlockRange(n);
    if (b.first_day !== range.firstDay || b.last_day !== range.lastDay) {
      return fail(`project_sprint.blocks.${key} has a wrong day range (${b.first_day}-${b.last_day})`);
    }
    if (!isNonEmptyString(b.generated_at)) return fail(`project_sprint.blocks.${key} missing generated_at`);
    if (!Array.isArray(b.days) || b.days.length !== PROJECT_BLOCK_SIZE_V4) {
      return fail(`project_sprint.blocks.${key} must have exactly ${PROJECT_BLOCK_SIZE_V4} days`);
    }
    for (let i = 0; i < b.days.length; i++) {
      const issue = validateOneProjectDayV4(b.days[i], range.firstDay + i, opts);
      if (issue) return issue;
    }
    blockNumbers.push(n);
  }

  blockNumbers.sort((a, b) => a - b);
  for (let i = 0; i < blockNumbers.length; i++) {
    if (blockNumbers[i] !== i + 1) {
      return fail('project_sprint.blocks must be contiguous starting at block_1 (blocks are generated in order)');
    }
  }
  if (opts.requireFirstBlock && blockNumbers[0] !== 1) {
    return fail('project_sprint.blocks must include block_1 (Days 1-5) at generation time');
  }

  return { ok: true };
}

/**
 * Structural validation for a freshly-generated v4 dual roadmap. Validates
 * the strategy, the task-based Interview Sprint (including full
 * track coverage across the 30 days), and the sub-task-based Project
 * Sprint (2-5 subtasks/day with unique ids, an objective, an expected
 * artefact, and a definition of done).
 */
export function validateRoadmapPlanV4(plan: unknown): ValidationResult {
  if (!plan || typeof plan !== 'object') return fail('Model output is not an object');
  const p = plan as Partial<RoadmapPlanV4>;

  if (p.roadmap_schema_version !== CURRENT_ROADMAP_SCHEMA_VERSION_V4) {
    return fail(`Missing or wrong roadmap_schema_version (expected ${CURRENT_ROADMAP_SCHEMA_VERSION_V4})`);
  }
  if (!isNonEmptyString(p.readiness_summary)) return fail('Missing readiness_summary');

  const onboarding = p.onboarding;
  if (!onboarding || typeof onboarding !== 'object') return fail('Missing onboarding');
  if (!isNonEmptyString(onboarding.role_id)) return fail('onboarding.role_id missing');
  if (!isNonEmptyString(onboarding.target_company)) return fail('onboarding.target_company missing');

  const strategyResult = validateRoadmapStrategy(p.strategy, onboarding.role_id);
  if (!strategyResult.ok) return strategyResult;

  const interview = p.interview_sprint;
  if (!interview || typeof interview !== 'object') return fail('Missing interview_sprint');
  if (!interview.company_intel || typeof interview.company_intel !== 'object') {
    return fail('Missing interview_sprint.company_intel');
  }
  const interviewDaysResult = validateInterviewDaysV4(interview.days, onboarding.role_id);
  if (!interviewDaysResult.ok) return interviewDaysResult;

  const project = p.project_sprint;
  if (!project || typeof project !== 'object') return fail('Missing project_sprint');
  if (isBlockProjectSprint(project)) {
    // New 5-day-block format (blueprint + 30-day outline + generated
    // blocks). requireConcreteTeaching applies only here — the full-30-day
    // branch below is the retired rollback generator's shape and keeps its
    // original (guidance-only) generation bar.
    const blocksResult = validateProjectBlocksSprintV4(project, {
      requireGuidance: true,
      requireConcreteTeaching: true,
      requireFirstBlock: true,
    });
    if (!blocksResult.ok) return blocksResult;
    return { ok: true };
  }
  const fullProject = project as ProjectSprintV4;
  if (!isNonEmptyString(fullProject.project_title)) return fail('project_sprint.project_title missing');
  if (!isNonEmptyString(fullProject.project_summary)) return fail('project_sprint.project_summary missing');
  if (!Array.isArray(fullProject.stack) || fullProject.stack.length === 0) return fail('project_sprint.stack is empty');
  const projectDaysResult = validateProjectDaysV4(fullProject.days, { requireGuidance: true });
  if (!projectDaysResult.ok) return projectDaysResult;

  return { ok: true };
}

/**
 * ---------------------- Interview learning-order validation ----------------------
 * Deterministic BROAD phase-order check for a freshly-generated Interview
 * Sprint: each role's practice config declares an ordered learning sequence
 * (lib/roadmap/practiceConfig.ts `phases` — e.g. Backend Engineer: DSA →
 * CS fundamentals → LLD/HLD → Behavioural, with Days 28-30 reserved for
 * mixed mock interviews). A generated plan that completely ignores that
 * order (randomly mixing every track across all 30 days) is rejected;
 * individual stray days are deliberately tolerated:
 *   - only the days BEFORE the final-simulation window are considered (the
 *     mock window intentionally mixes every track);
 *   - each phase's track must appear at least once before that window;
 *   - the MEDIAN scheduled day of each phase's track must be strictly
 *     increasing in phase order — a robust, lenient signal that survives a
 *     few out-of-place tasks but fails for a shuffled plan.
 * Called at GENERATION time only (inside the Gemini call's bounded retry) —
 * never as a render-time gate, so previously stored v4 plans that predate
 * the ordering rule keep rendering untouched.
 */
export function validateInterviewPhaseOrder(
  days: readonly InterviewDayV4[],
  practiceConfig: RolePracticeConfig
): ValidationResult {
  const { phases, finalSimulation } = practiceConfig;
  if (!phases || phases.length === 0) return { ok: true };

  const scheduledDaysByTrack = new Map<string, number[]>();
  for (const d of days) {
    if (d.day >= finalSimulation.firstDay) continue;
    for (const t of d.tasks) {
      const list = scheduledDaysByTrack.get(t.track_id) ?? [];
      list.push(d.day);
      scheduledDaysByTrack.set(t.track_id, list);
    }
  }

  const median = (values: number[]): number => {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };

  let previousMedian = -Infinity;
  let previousTrackId: string | null = null;
  for (const phase of phases) {
    const scheduled = scheduledDaysByTrack.get(phase.trackId) ?? [];
    if (scheduled.length === 0) {
      return fail(
        `Interview Sprint never schedules the "${phase.trackId}" track before the final-simulation window (days ${finalSimulation.firstDay}-${finalSimulation.lastDay})`
      );
    }
    const m = median(scheduled);
    if (m <= previousMedian) {
      return fail(
        `Interview Sprint violates the required learning order: "${phase.trackId}" (median day ${m}) does not come after "${previousTrackId}" (median day ${previousMedian})`
      );
    }
    previousMedian = m;
    previousTrackId = phase.trackId;
  }

  return { ok: true };
}

/** Applies sanitizeSourceMeta across every company fact before persistence —
 *  same defense as normalizeRoadmapPlanV3, extended to the v4 shape. */
export function normalizeRoadmapPlanV4(plan: RoadmapPlanV4): RoadmapPlanV4 {
  return {
    ...plan,
    interview_sprint: {
      ...plan.interview_sprint,
      company_intel: {
        ...plan.interview_sprint.company_intel,
        facts: (plan.interview_sprint.company_intel.facts ?? []).map((f) => ({
          ...f,
          meta: sanitizeSourceMeta(f.meta),
        })),
      },
    },
  };
}
