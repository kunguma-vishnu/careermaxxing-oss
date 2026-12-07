import type { AuditResult } from '@/lib/ai';
import { classifyTitle, roleFamilyLabel } from '@/lib/hiring/taxonomy';
import { normalizeLocation } from '@/lib/hiring/locations';
import { CITY_BUCKETS } from '@/lib/hiring/types';
import { PUBLIC_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';
import { normalizeSkills } from '@/lib/companies/skills';
import type { CandidateSignals, ExperienceBand } from '@/lib/companies/score';

/**
 * Derive the candidate signals for /companies from data that ALREADY
 * exists — the user's generated roadmap (target role + level) with the
 * latest completed profile analysis (audit_runs.content) as fallback.
 * No second profile store, no new user-entered fields, no AI call: pure,
 * deterministic mapping reusing the same helpers the hiring dataset was
 * classified with, so both sides speak the same taxonomy.
 *
 * Target role and experience band come from ONE of two sources (`basis`):
 *  - roadmap_target: the roadmap's onboarding.role_id / experience_level
 *    (roadmaps.content — see RoadmapOnboardingV3 in lib/roadmap/validate.ts),
 *    when a roadmap exists and its role maps to a published hiring family.
 *    The user chose that role as their target — it outranks whatever their
 *    resume says they do today.
 *  - audit_profile: derived from the latest audit as before.
 *
 * Audit-derived signals (all optional — every one degrades to null/empty):
 *  - target role: header.current_role → profile.top_roles → job_matching.titles,
 *    each fed through classifyTitle() (the /hiring-now role classifier)
 *  - skills:      profile.strongest_skills via the canonical alias table
 *    (always audit-sourced — the roadmap stores no skill list)
 *  - experience:  profile.level, falling back to a number parsed from
 *    profile.years_experience — same fields the roadmap derivation reads
 *  - city:        header.location ("Bengaluru, India") through
 *    normalizeLocation(), kept only when it lands in a real city bucket
 *    (always audit-sourced — the roadmap stores no location)
 */

/** Which stored source produced the target role + experience band. */
export type CandidateBasis = 'roadmap_target' | 'audit_profile';

/** A serializable view of CandidateSignals (Set → array) for client props. */
export interface CandidateProfileView {
  basis: CandidateBasis;
  targetRole: string | null;
  skills: string[];
  experienceBand: ExperienceBand | null;
  cityBucket: CandidateSignals['cityBucket'];
  /** Raw display strings for the header ("what we matched you on"). */
  displayRole: string | null;
  displayLocation: string | null;
}

export function toCandidateSignals(view: {
  targetRole: string | null;
  skills: string[];
  experienceBand: ExperienceBand | null;
  cityBucket: CandidateSignals['cityBucket'];
}): CandidateSignals {
  return {
    targetRole: view.targetRole,
    skills: new Set(view.skills),
    experienceBand: view.experienceBand,
    cityBucket: view.cityBucket,
  };
}

function firstClassifiable(titles: (string | undefined | null)[]): string | null {
  for (const t of titles) {
    if (!t || !t.trim()) continue;
    const family = classifyTitle(t);
    if (family) return family;
  }
  return null;
}

export function experienceBandFromAudit(
  level: string | undefined,
  yearsExperience: string | undefined
): ExperienceBand | null {
  const l = (level ?? '').toLowerCase();
  if (/intern|fresher|entry/.test(l)) return 'entry';
  if (/junior/.test(l)) return 'junior';
  if (/mid/.test(l)) return 'mid';
  if (/senior|lead|manager|principal|staff|head|director/.test(l)) return 'senior';
  // Fall back to the first number in the free-text years ("3-4 years" → 3).
  const m = (yearsExperience ?? '').match(/\d+(\.\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0]);
  if (n < 1) return 'entry';
  if (n < 3) return 'junior';
  if (n <= 5) return 'mid';
  return 'senior';
}

export function cityBucketFromLocation(location: string | undefined): CandidateSignals['cityBucket'] {
  const raw = (location ?? '').trim();
  if (!raw) return null;
  const { bucket } = normalizeLocation(raw, null);
  return (CITY_BUCKETS as readonly string[]).includes(bucket) ? bucket : null;
}

/** The roadmap onboarding fields Apply Now reuses, resolved to the hiring taxonomy. */
export interface RoadmapTarget {
  /** Published role-family slug (backend-engineer, …). */
  roleFamily: string;
  roleLabel: string;
  /** Parsed from onboarding.experience_level; null when it carries no signal. */
  experienceBand: ExperienceBand | null;
}

/**
 * Extract the target role + level from a stored roadmap (roadmaps.content,
 * any schema version whose onboarding block has a role_id). Returns null —
 * meaning "no usable roadmap target, fall back to the audit" — when there is
 * no roadmap, no role_id, or the role has no published hiring family (job
 * rows only ever carry published family slugs, so an unpublished role can't
 * be ranked against).
 */
export function roadmapTargetFromContent(content: unknown): RoadmapTarget | null {
  const onboarding = (
    content as { onboarding?: { role_id?: unknown; role_label?: unknown; experience_level?: unknown } } | null
  )?.onboarding;
  const roleId = typeof onboarding?.role_id === 'string' ? onboarding.role_id.trim() : '';
  if (!roleId) return null;
  // Same role_id → slug derivation PUBLIC_ROLE_LINKS itself uses.
  const roleFamily = roleId.replace(/_/g, '-');
  if (!PUBLIC_ROLE_LINKS.some((r) => r.slug === roleFamily)) return null;
  const roleLabel =
    (typeof onboarding?.role_label === 'string' && onboarding.role_label.trim()) || roleFamilyLabel(roleFamily);
  // onboarding.experience_level is a display string built from the audit's
  // level + years ("Mid-level · 4 years experience") — the same parser reads
  // a band out of it, from either the keyword or the number.
  const level = typeof onboarding?.experience_level === 'string' ? onboarding.experience_level : '';
  return { roleFamily, roleLabel, experienceBand: experienceBandFromAudit(level, level) };
}

/**
 * Null when there is no completed audit to derive from (a roadmap can't
 * exist without one, and skills/location always come from the audit).
 */
export function deriveCandidateProfile(
  audit: AuditResult | null | undefined,
  roadmapContent: unknown = null
): CandidateProfileView | null {
  if (!audit || !audit.profile) return null;

  const skills = Array.from(normalizeSkills(audit.profile.strongest_skills ?? []));
  const auditBand = experienceBandFromAudit(audit.profile.level, audit.profile.years_experience);
  const cityBucket = cityBucketFromLocation(audit.header?.location);
  const displayLocation = audit.header?.location?.trim() || null;

  const target = roadmapTargetFromContent(roadmapContent);
  if (target) {
    return {
      basis: 'roadmap_target',
      targetRole: target.roleFamily,
      skills,
      experienceBand: target.experienceBand ?? auditBand,
      cityBucket,
      displayRole: target.roleLabel,
      displayLocation,
    };
  }

  const roleCandidates = [
    audit.header?.current_role,
    ...(audit.profile.top_roles ?? []),
    ...(audit.job_matching?.titles ?? []),
  ];
  const targetRole = firstClassifiable(roleCandidates);

  const displayRole =
    audit.header?.current_role?.trim() || audit.profile.top_roles?.[0]?.trim() || audit.profile.domain?.trim() || null;

  return {
    basis: 'audit_profile',
    targetRole,
    skills,
    experienceBand: auditBand,
    cityBucket,
    displayRole: displayRole || null,
    displayLocation,
  };
}
