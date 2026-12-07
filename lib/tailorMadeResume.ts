/**
 * Pure, deterministic Tailor-Made Resume planning and validation.
 *
 * The model may extract evidence and suggest a larger candidate pool, but it
 * does not decide which changes reach the review screen. This module verifies
 * provenance/context, keeps one candidate per source bullet, ranks by genuine
 * score gain, and stops at the first plan that reaches the target (or after
 * three work-bullet improvements).
 */

export const TAILOR_TARGET_SCORE = 80;
export const MAX_WORK_BULLET_IMPROVEMENTS = 3;

export type ResumeEvidenceSection = 'experience' | 'project';
export type GapSupport = 'supported' | 'unsupported';
export type JdRequirementCategory =
  | 'employer_team_business_domain'
  | 'architecture_system_design'
  | 'reliability_scale_performance'
  | 'concrete_technology'
  | 'functional_responsibility';
export type ResumeRequirementRoute =
  | 'transferable_architecture'
  | 'supported_work_evidence'
  | 'unsupported_concrete_technology'
  | 'jd_business_domain_context'
  | 'personal_project_poc'
  | 'ignore_for_resume';

const JD_REQUIREMENT_CATEGORIES = new Set<JdRequirementCategory>([
  'employer_team_business_domain',
  'architecture_system_design',
  'reliability_scale_performance',
  'concrete_technology',
  'functional_responsibility',
]);
const RESUME_REQUIREMENT_ROUTES = new Set<ResumeRequirementRoute>([
  'transferable_architecture',
  'supported_work_evidence',
  'unsupported_concrete_technology',
  'jd_business_domain_context',
  'personal_project_poc',
  'ignore_for_resume',
]);

export interface ResumeBulletEvidence {
  id: string;
  section: ResumeEvidenceSection;
  employer_or_project: string;
  original_bullet: string;
  business_domain_terms: string[];
  system_context_terms: string[];
  technologies: string[];
  architecture_terms: string[];
  /** Numeric claims copied verbatim from this source bullet. */
  verified_metrics?: string[];
}

export interface JdGapEvidence {
  id: string;
  requirement: string;
  support: GapSupport;
  source_bullet_ids: string[];
  /** Atomic JD category; optional only for historical stored analysis rows. */
  category?: JdRequirementCategory;
  /** Deterministic resume-routing intent; optional only for historical rows. */
  routing?: ResumeRequirementRoute;
  /** Employer/team business-domain vocabulary, never candidate evidence by itself. */
  domain_terms: string[];
  concrete_technology_terms?: string[];
  transferable_terms?: string[];
}

export interface RawWorkBulletCandidate {
  /** Exactly one ID. Arrays/comma-separated IDs are invalid by shape/content. */
  source_bullet_id: string;
  rewritten_bullet: string;
  why_it_is_stronger: string;
  matched_gap_ids: string[];
  score_gain: number;
}

export interface SelectedWorkBulletImprovement {
  source_bullet_id: string;
  source_company: string;
  source_context: string;
  rewritten_bullet: string;
  why_it_is_stronger: string;
  matched_requirements: string[];
  score_gain: number;
  projected_score_after: number;
}

export interface TailorMadeImprovementPlan {
  current_score: number;
  projected_score: number;
  target_score: number;
  target_reached: boolean;
  work_bullet_improvements: SelectedWorkBulletImprovement[];
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function cleanStrings(value: unknown, max = 12): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (!nonEmpty(item)) continue;
    const cleaned = item.trim();
    const key = normalize(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= max) break;
  }
  return out;
}

function normalize(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .replace(/\.(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsTerm(text: string, term: string): boolean {
  const haystack = ` ${normalize(text)} `;
  const needle = normalize(term);
  return !!needle && haystack.includes(` ${needle} `);
}

function uniqueId(value: unknown): string | null {
  if (!nonEmpty(value)) return null;
  const id = value.trim();
  // A source reference must be one opaque ID, never a list of IDs smuggled
  // into the string field.
  if (/[\s,|]/.test(id)) return null;
  return id;
}

function metricTokens(value: string): Set<string> {
  const matches = value.match(/\b\d[\d,.]*(?:\+)?(?:\s*(?:%|[kmbt]|ms|x|seconds?|minutes?|hours?|days?))?\b/gi) ?? [];
  return new Set(matches.map((metric) => normalize(metric).replace(/\+/g, '')));
}

function preservesVerifiedMetrics(source: ResumeBulletEvidence, rewritten: string): boolean {
  const sourceMetrics = metricTokens(source.original_bullet);
  for (const metric of Array.from(metricTokens(rewritten))) {
    if (!sourceMetrics.has(metric)) return false;
  }
  return true;
}

export function validateResumeEvidence(raw: unknown, resumeText: string): ResumeBulletEvidence[] {
  if (!Array.isArray(raw)) return [];
  const out: ResumeBulletEvidence[] = [];
  const seen = new Set<string>();
  const normalizedResume = normalize(resumeText);

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const evidence = item as Partial<ResumeBulletEvidence>;
    const id = uniqueId(evidence.id);
    if (!id || seen.has(id)) continue;
    if (evidence.section !== 'experience' && evidence.section !== 'project') continue;
    if (!nonEmpty(evidence.employer_or_project) || !nonEmpty(evidence.original_bullet)) continue;

    const original = evidence.original_bullet.trim();
    // Evidence must be traceable to the actual uploaded resume, not merely
    // asserted by the model.
    if (!normalizedResume.includes(normalize(original))) continue;
    if (!normalizedResume.includes(normalize(evidence.employer_or_project))) continue;

    const businessDomainTerms = cleanStrings(evidence.business_domain_terms);
    const systemContextTerms = cleanStrings(evidence.system_context_terms);
    const technologies = cleanStrings(evidence.technologies);
    const architectureTerms = cleanStrings(evidence.architecture_terms);
    const verifiedMetrics = cleanStrings(evidence.verified_metrics);
    const groundedTerms = [
      ...businessDomainTerms,
      ...systemContextTerms,
      ...technologies,
      ...architectureTerms,
      ...verifiedMetrics,
    ];
    if (groundedTerms.length === 0) continue;
    if (groundedTerms.some((term) => !containsTerm(original, term))) continue;

    seen.add(id);
    out.push({
      id,
      section: evidence.section,
      employer_or_project: evidence.employer_or_project.trim(),
      original_bullet: original,
      business_domain_terms: businessDomainTerms,
      system_context_terms: systemContextTerms,
      technologies,
      architecture_terms: architectureTerms,
      verified_metrics: Array.from(metricTokens(original)),
    });
    if (out.length >= 12) break;
  }
  return out;
}

export function validateJdGapEvidence(raw: unknown, evidence: ResumeBulletEvidence[]): JdGapEvidence[] {
  if (!Array.isArray(raw)) return [];
  const evidenceIds = new Set(evidence.map((item) => item.id));
  const out: JdGapEvidence[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const gap = item as Partial<JdGapEvidence>;
    const id = uniqueId(gap.id);
    if (!id || seen.has(id) || !nonEmpty(gap.requirement)) continue;
    if (gap.support !== 'supported' && gap.support !== 'unsupported') continue;
    const sourceIds = cleanStrings(gap.source_bullet_ids).filter((sourceId) => evidenceIds.has(sourceId));
    // Supported means at least one verified source; unsupported means no
    // employer evidence may be attached to the gap.
    if (gap.support === 'supported' && sourceIds.length === 0) continue;
    if (gap.support === 'unsupported' && sourceIds.length > 0) continue;
    const domainTerms = cleanStrings(gap.domain_terms);
    const concreteTechnologyTerms = cleanStrings(gap.concrete_technology_terms);
    const transferableTerms = cleanStrings(gap.transferable_terms);
    const rawCategory = gap.category;
    const category =
      typeof rawCategory === 'string' && JD_REQUIREMENT_CATEGORIES.has(rawCategory)
        ? rawCategory
        : gap.support === 'unsupported' && domainTerms.length > 0
          ? 'employer_team_business_domain'
          : 'functional_responsibility';
    const rawRouting = gap.routing;
    const routing =
      typeof rawRouting === 'string' && RESUME_REQUIREMENT_ROUTES.has(rawRouting)
        ? rawRouting
        : gap.support === 'supported'
          ? 'supported_work_evidence'
          : category === 'employer_team_business_domain'
            ? 'jd_business_domain_context'
            : 'ignore_for_resume';

    if (category === 'employer_team_business_domain') {
      if (gap.support !== 'unsupported' || sourceIds.length > 0 || domainTerms.length === 0) continue;
      if (routing !== 'jd_business_domain_context' && routing !== 'ignore_for_resume') continue;
    }
    if (category === 'concrete_technology' && routing === 'unsupported_concrete_technology') {
      if (gap.support !== 'unsupported' || sourceIds.length > 0 || concreteTechnologyTerms.length === 0) continue;
      const technologyAlreadySupported = concreteTechnologyTerms.some((technology) =>
        evidence.some((source) => containsTerm([source.original_bullet, ...source.technologies].join(' '), technology)),
      );
      if (technologyAlreadySupported) continue;
    }
    if (
      (routing === 'transferable_architecture' || routing === 'supported_work_evidence') &&
      (gap.support !== 'supported' || sourceIds.length === 0)
    ) {
      continue;
    }
    seen.add(id);
    out.push({
      id,
      requirement: gap.requirement.trim(),
      support: gap.support,
      source_bullet_ids: sourceIds,
      category,
      routing,
      domain_terms: domainTerms,
      concrete_technology_terms: concreteTechnologyTerms,
      transferable_terms: transferableTerms,
    });
    if (out.length >= 6) break;
  }
  return out;
}

function preservesSourceContext(source: ResumeBulletEvidence, rewritten: string): boolean {
  const requiredAnchors = [
    ...source.business_domain_terms,
    ...source.system_context_terms,
    ...source.technologies,
    ...source.architecture_terms,
  ];
  return requiredAnchors.every((term) => containsTerm(rewritten, term));
}

function introducesUnsupportedDomain(
  source: ResumeBulletEvidence,
  rewritten: string,
  unsupportedTerms: string[],
): boolean {
  const sourceContext = [
    source.original_bullet,
    ...source.business_domain_terms,
    ...source.system_context_terms,
    ...source.technologies,
    ...source.architecture_terms,
  ].join(' ');
  const generic = new Set(['system', 'platform', 'service', 'application', 'workflow', 'process', 'management']);
  const blockedTerms = unsupportedTerms.flatMap((term) => [
    term,
    ...normalize(term)
      .split(' ')
      .filter((token) => token.length >= 4 && !generic.has(token)),
  ]);
  return blockedTerms.some((term) => containsTerm(rewritten, term) && !containsTerm(sourceContext, term));
}

function introducesUnsupportedTechnology(
  source: ResumeBulletEvidence,
  rewritten: string,
  unsupportedTerms: string[],
): boolean {
  const supportedTechnologyContext = [source.original_bullet, ...source.technologies].join(' ');
  return unsupportedTerms.some(
    (term) => containsTerm(rewritten, term) && !containsTerm(supportedTechnologyContext, term),
  );
}

export function isSafeWorkBulletRewrite(
  sourceBulletId: string,
  rewrittenBullet: string,
  evidence: ResumeBulletEvidence[],
  gaps: JdGapEvidence[],
): boolean {
  const source = evidence.find((item) => item.id === sourceBulletId && item.section === 'experience');
  if (!source || !nonEmpty(rewrittenBullet)) return false;
  const unsupportedTerms = gaps
    .filter((gap) => gap.routing === 'jd_business_domain_context' || gap.category === 'employer_team_business_domain')
    .flatMap((gap) => gap.domain_terms);
  const unsupportedTechnologies = gaps
    .filter((gap) => gap.routing === 'unsupported_concrete_technology')
    .flatMap((gap) => gap.concrete_technology_terms ?? []);
  return (
    preservesSourceContext(source, rewrittenBullet) &&
    preservesVerifiedMetrics(source, rewrittenBullet) &&
    !introducesUnsupportedDomain(source, rewrittenBullet, unsupportedTerms) &&
    !introducesUnsupportedTechnology(source, rewrittenBullet, unsupportedTechnologies)
  );
}

export function sanitizeMatchSummary(summary: string, gaps: JdGapEvidence[]): string {
  const blockedTerms = gaps
    .filter((gap) => gap.routing === 'jd_business_domain_context' || gap.category === 'employer_team_business_domain')
    .flatMap((gap) => gap.domain_terms);
  if (blockedTerms.length === 0) return summary.trim();
  const safeSentences = summary
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !blockedTerms.some((term) => containsTerm(sentence, term)))
    .join(' ')
    .trim();
  if (safeSentences) return safeSentences;
  const transferable = gaps
    .filter((gap) => gap.routing === 'transferable_architecture' || gap.routing === 'supported_work_evidence')
    .flatMap((gap) => gap.transferable_terms?.length ? gap.transferable_terms : [gap.requirement])
    .filter((term) => !blockedTerms.some((blocked) => containsTerm(term, blocked)))
    .slice(0, 4);
  return transferable.length > 0
    ? `The role emphasizes transferable engineering requirements: ${transferable.join(', ')}.`
    : 'Assess the candidate against the role’s transferable engineering requirements without assuming the employer’s business domain.';
}

export interface SafePersonalProjectProposal {
  project_name?: string;
  source_experience: string;
  target_gap: string;
  recommended_extension: string;
  skills_to_apply: string[];
  proof_required: string[];
  future_resume_bullets: string[];
  target_gap_id?: string;
  target_gap_ids?: string[];
  project_status?: 'proposed_not_completed';
}

export function isSafePersonalProjectText(
  text: string,
  gaps: JdGapEvidence[],
  evidence: ResumeBulletEvidence[],
): boolean {
  const blockedDomainTerms = gaps
    .filter((gap) => gap.routing === 'jd_business_domain_context' || gap.category === 'employer_team_business_domain')
    .flatMap((gap) => gap.domain_terms);
  const employerTerms = evidence
    .filter((item) => item.section === 'experience')
    .map((item) => item.employer_or_project);
  return ![...blockedDomainTerms, ...employerTerms].some((term) => containsTerm(text, term));
}

export function validatePersonalProjectProposals<T extends SafePersonalProjectProposal>(
  proposals: T[],
  gaps: JdGapEvidence[],
  evidence: ResumeBulletEvidence[],
): T[] {
  const allowedGapIds = new Set(
    gaps
      .filter(
        (gap) =>
          gap.support === 'unsupported' &&
          gap.category === 'concrete_technology' &&
          gap.routing === 'unsupported_concrete_technology',
      )
      .map((gap) => gap.id),
  );
  const out: T[] = [];
  for (const proposal of proposals) {
    if (out.length >= 2 || proposal.project_status !== 'proposed_not_completed') continue;
    if (!nonEmpty(proposal.project_name) || proposal.future_resume_bullets.length === 0) continue;
    const gapIds = cleanStrings(
      proposal.target_gap_ids?.length ? proposal.target_gap_ids : proposal.target_gap_id ? [proposal.target_gap_id] : [],
      4,
    );
    if (gapIds.length === 0 || gapIds.some((id) => !allowedGapIds.has(id))) continue;
    const text = [
      proposal.project_name ?? '',
      proposal.source_experience,
      proposal.target_gap,
      proposal.recommended_extension,
      ...proposal.future_resume_bullets,
    ].join(' ');
    if (!isSafePersonalProjectText(text, gaps, evidence)) continue;
    const clearlyProposed = /\b(?:proposed|planned|not yet completed|to be built|will build|would build|poc)\b/i.test(text);
    if (!clearlyProposed) continue;
    const requiredTechnologies = gaps
      .filter((gap) => gapIds.includes(gap.id))
      .flatMap((gap) => gap.concrete_technology_terms ?? []);
    if (requiredTechnologies.some((technology) => !containsTerm(text, technology))) continue;
    out.push(proposal);
  }
  return out;
}

export function buildTailorMadeImprovementPlan(input: {
  currentScore: number;
  positioningCeiling?: number | null;
  resumeText: string;
  resumeEvidence: unknown;
  jdGaps: unknown;
  candidates: unknown;
}): TailorMadeImprovementPlan {
  const currentScore = Math.max(0, Math.min(100, Math.round(input.currentScore)));
  const ceilingRaw =
    typeof input.positioningCeiling === 'number' && Number.isFinite(input.positioningCeiling)
      ? Math.round(input.positioningCeiling)
      : 100;
  const positioningCeiling = Math.max(currentScore, Math.min(100, ceilingRaw));
  const evidence = validateResumeEvidence(input.resumeEvidence, input.resumeText);
  const gaps = validateJdGapEvidence(input.jdGaps, evidence);
  const sourceById = new Map(evidence.map((item) => [item.id, item]));
  const gapById = new Map(gaps.map((item) => [item.id, item]));
  const unsupportedTerms = gaps
    .filter((gap) => gap.routing === 'jd_business_domain_context' || gap.category === 'employer_team_business_domain')
    .flatMap((gap) => gap.domain_terms);
  const unsupportedTechnologies = gaps
    .filter((gap) => gap.routing === 'unsupported_concrete_technology')
    .flatMap((gap) => gap.concrete_technology_terms ?? []);
  const bestBySource = new Map<string, Omit<SelectedWorkBulletImprovement, 'projected_score_after'>>();

  if (Array.isArray(input.candidates)) {
    for (const item of input.candidates) {
      if (!item || typeof item !== 'object') continue;
      const candidate = item as Partial<RawWorkBulletCandidate>;
      const sourceId = uniqueId(candidate.source_bullet_id);
      if (!sourceId) continue;
      const source = sourceById.get(sourceId);
      if (!source || source.section !== 'experience') continue;
      if (!nonEmpty(candidate.rewritten_bullet) || !nonEmpty(candidate.why_it_is_stronger)) continue;
      if (typeof candidate.score_gain !== 'number' || !Number.isFinite(candidate.score_gain)) continue;
      const scoreGain = Math.max(0, Math.round(candidate.score_gain));
      if (scoreGain <= 0) continue;
      const matchedGapIds = cleanStrings(candidate.matched_gap_ids);
      if (matchedGapIds.length === 0) continue;
      const matchedGaps = matchedGapIds.map((id) => gapById.get(id));
      if (
        matchedGaps.some(
          (gap) => !gap || gap.support !== 'supported' || !gap.source_bullet_ids.includes(sourceId),
        )
      ) {
        continue;
      }

      const rewritten = candidate.rewritten_bullet.trim();
      if (!preservesSourceContext(source, rewritten)) continue;
      if (!preservesVerifiedMetrics(source, rewritten)) continue;
      if (introducesUnsupportedDomain(source, rewritten, unsupportedTerms)) continue;
      if (introducesUnsupportedTechnology(source, rewritten, unsupportedTechnologies)) continue;

      const selected = {
        source_bullet_id: sourceId,
        source_company: source.employer_or_project,
        source_context: source.original_bullet,
        rewritten_bullet: rewritten,
        why_it_is_stronger: candidate.why_it_is_stronger.trim(),
        matched_requirements: matchedGaps.map((gap) => gap!.requirement),
        score_gain: scoreGain,
      };
      const previous = bestBySource.get(sourceId);
      if (!previous || selected.score_gain > previous.score_gain) bestBySource.set(sourceId, selected);
    }
  }

  const ranked = Array.from(bestBySource.values()).sort(
    (a, b) => b.score_gain - a.score_gain || a.source_bullet_id.localeCompare(b.source_bullet_id),
  );
  const selected: SelectedWorkBulletImprovement[] = [];
  let projectedScore = currentScore;
  for (const candidate of ranked) {
    if (projectedScore >= TAILOR_TARGET_SCORE) break;
    if (selected.length >= MAX_WORK_BULLET_IMPROVEMENTS) break;
    const nextScore = Math.min(positioningCeiling, projectedScore + candidate.score_gain);
    if (nextScore <= projectedScore) continue;
    const effectiveGain = nextScore - projectedScore;
    projectedScore = nextScore;
    selected.push({ ...candidate, score_gain: effectiveGain, projected_score_after: projectedScore });
  }

  return {
    current_score: currentScore,
    projected_score: projectedScore,
    target_score: TAILOR_TARGET_SCORE,
    target_reached: projectedScore >= TAILOR_TARGET_SCORE,
    work_bullet_improvements: selected,
  };
}

export function unsupportedGapIds(rawGaps: unknown, evidence: ResumeBulletEvidence[]): Set<string> {
  return new Set(
    validateJdGapEvidence(rawGaps, evidence)
      .filter((gap) => gap.routing === 'unsupported_concrete_technology')
      .map((gap) => gap.id),
  );
}
