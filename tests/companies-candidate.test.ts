import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  cityBucketFromLocation,
  deriveCandidateProfile,
  experienceBandFromAudit,
  roadmapTargetFromContent,
  toCandidateSignals,
} from '../lib/companies/candidate';
import type { AuditResult } from '../lib/ai';

/**
 * Covers deriving the /companies candidate signals from stored data only —
 * the roadmap's target role when one exists, else the latest profile
 * analysis (audit_runs.content); no second profile store:
 *  - roadmap precedence: onboarding.role_id/experience_level outrank the
 *    audit-derived current role/band (basis: roadmap_target), including
 *    when the two roles disagree; skills/city stay audit-sourced
 *  - audit fallback: target role resolves through classifyTitle over
 *    current_role → top_roles → job_matching.titles (basis: audit_profile)
 *  - experience band from profile.level with a years_experience fallback
 *  - city bucket from header.location via the hiring location normalizer
 *  - missing audit / missing fields degrade to null, never throw
 */

function auditFixture(overrides: {
  currentRole?: string;
  location?: string;
  level?: string;
  years?: string;
  skills?: string[];
  topRoles?: string[];
  titles?: string[];
}): AuditResult {
  return {
    header: {
      name: 'Test Candidate',
      current_role: overrides.currentRole ?? '',
      location: overrides.location ?? '',
    },
    profile: {
      domain: 'Software Engineering',
      level: overrides.level ?? '',
      years_experience: overrides.years ?? '',
      strongest_skills: overrides.skills ?? [],
      weakest_areas: [],
      salary_range_inr: '',
      top_roles: overrides.topRoles ?? [],
    },
    job_matching: {
      titles: overrides.titles ?? [],
      remote_roles: [],
      growth_paths: [],
      industries: [],
    },
  } as unknown as AuditResult;
}

/** roadmaps.content shape as far as candidate derivation reads it. */
function roadmapFixture(overrides: { roleId?: string; roleLabel?: string; level?: string }): unknown {
  return {
    onboarding: {
      role_id: overrides.roleId ?? 'backend_engineer',
      role_label: overrides.roleLabel ?? 'Backend Engineer',
      target_company: 'Acme',
      experience_level: overrides.level ?? 'Mid-level · 4 years experience',
      time_per_day_minutes: 120,
      skill_ratings: {},
    },
  };
}

describe('deriveCandidateProfile', () => {
  test('backend 3-5 YOE Bangalore profile derives fully', () => {
    const view = deriveCandidateProfile(
      auditFixture({
        currentRole: 'Backend Engineer',
        location: 'Bengaluru, India',
        level: 'Mid-level',
        years: '3-4 years',
        skills: ['Java', 'Spring Boot', 'PostgreSQL', 'Made-up Skill'],
      })
    );
    assert.ok(view);
    assert.equal(view.basis, 'audit_profile');
    assert.equal(view.targetRole, 'backend-engineer');
    assert.equal(view.experienceBand, 'mid');
    assert.equal(view.cityBucket, 'bangalore');
    assert.deepEqual(view.skills.sort(), ['java', 'postgresql', 'spring-boot']);
    const signals = toCandidateSignals(view);
    assert.ok(signals.skills.has('spring-boot'));
  });

  test('PM profile classifies to product-manager', () => {
    const view = deriveCandidateProfile(
      auditFixture({
        currentRole: 'Product Manager',
        location: 'Mumbai, India',
        level: 'Senior',
        years: '7 years',
        skills: ['Jira', 'SQL', 'Stakeholder Management'],
      })
    );
    assert.ok(view);
    assert.equal(view.targetRole, 'product-manager');
    assert.equal(view.experienceBand, 'senior');
    assert.equal(view.cityBucket, 'mumbai');
  });

  test('falls through unclassifiable current_role to top_roles then titles', () => {
    const view = deriveCandidateProfile(
      auditFixture({
        currentRole: 'Member of Technical Staff', // uncategorized on purpose
        topRoles: ['Data Analyst'],
      })
    );
    assert.ok(view);
    assert.equal(view.targetRole, 'data-analyst');

    const viaTitles = deriveCandidateProfile(
      auditFixture({ currentRole: '', topRoles: ['Generalist'], titles: ['QA Engineer'] })
    );
    assert.ok(viaTitles);
    assert.equal(viaTitles.targetRole, 'sdet-qa');
  });

  test('missing audit or empty fields degrade to null, never throw', () => {
    assert.equal(deriveCandidateProfile(null), null);
    assert.equal(deriveCandidateProfile(undefined), null);
    // No audit means no derivation even when a roadmap somehow exists —
    // skills and location have no source without one.
    assert.equal(deriveCandidateProfile(null, roadmapFixture({})), null);
    const view = deriveCandidateProfile(auditFixture({}));
    assert.ok(view);
    assert.equal(view.basis, 'audit_profile');
    assert.equal(view.targetRole, null);
    assert.equal(view.experienceBand, null);
    assert.equal(view.cityBucket, null);
    assert.deepEqual(view.skills, []);
  });

  test('roadmap target role outranks a DIFFERENT audit-derived current role', () => {
    // The interesting case: the resume says frontend today, the roadmap
    // targets backend — the user's chosen target wins, while skills and
    // city stay audit-sourced.
    const view = deriveCandidateProfile(
      auditFixture({
        currentRole: 'Frontend Engineer',
        location: 'Bengaluru, India',
        level: 'Mid-level',
        years: '3-4 years',
        skills: ['React', 'TypeScript'],
      }),
      roadmapFixture({
        roleId: 'backend_engineer',
        roleLabel: 'Backend Engineer',
        level: 'Senior · 6 years experience',
      })
    );
    assert.ok(view);
    assert.equal(view.basis, 'roadmap_target');
    assert.equal(view.targetRole, 'backend-engineer');
    assert.equal(view.displayRole, 'Backend Engineer');
    assert.equal(view.experienceBand, 'senior', 'band comes from the roadmap level, not the audit');
    assert.equal(view.cityBucket, 'bangalore', 'city stays audit-sourced');
    assert.deepEqual(view.skills.sort(), ['react', 'typescript'], 'skills stay audit-sourced');
  });

  test('no roadmap falls back to the audit-derived profile', () => {
    const view = deriveCandidateProfile(
      auditFixture({ currentRole: 'Backend Engineer', level: 'Mid-level' }),
      null
    );
    assert.ok(view);
    assert.equal(view.basis, 'audit_profile');
    assert.equal(view.targetRole, 'backend-engineer');
  });

  test('roadmap with unusable role falls back to the audit; unparsable roadmap level falls back to the audit band', () => {
    // A role_id with no published hiring family can't be ranked against.
    const unmapped = deriveCandidateProfile(
      auditFixture({ currentRole: 'Backend Engineer', level: 'Mid-level' }),
      roadmapFixture({ roleId: 'made_up_role' })
    );
    assert.ok(unmapped);
    assert.equal(unmapped.basis, 'audit_profile');
    assert.equal(unmapped.targetRole, 'backend-engineer');

    const noLevel = deriveCandidateProfile(
      auditFixture({ currentRole: 'Frontend Engineer', level: 'Mid-level', years: '4 years' }),
      roadmapFixture({ roleId: 'backend_engineer', level: 'Not specified' })
    );
    assert.ok(noLevel);
    assert.equal(noLevel.basis, 'roadmap_target');
    assert.equal(noLevel.targetRole, 'backend-engineer');
    assert.equal(noLevel.experienceBand, 'mid', 'audit band fills in when the roadmap level parses to nothing');
  });
});

describe('roadmapTargetFromContent', () => {
  test('maps role_id to the published hiring family and parses the level string', () => {
    const target = roadmapTargetFromContent(
      roadmapFixture({ roleId: 'devops_sre', roleLabel: 'DevOps Engineer / SRE', level: 'Senior · 7 years experience' })
    );
    assert.ok(target);
    assert.equal(target.roleFamily, 'devops-sre');
    assert.equal(target.roleLabel, 'DevOps Engineer / SRE');
    assert.equal(target.experienceBand, 'senior');
  });

  test('band parses from the years number when the level has no keyword', () => {
    const target = roadmapTargetFromContent(roadmapFixture({ level: '4 years experience' }));
    assert.ok(target);
    assert.equal(target.experienceBand, 'mid');
  });

  test('malformed or missing content degrades to null, never throws', () => {
    assert.equal(roadmapTargetFromContent(null), null);
    assert.equal(roadmapTargetFromContent(undefined), null);
    assert.equal(roadmapTargetFromContent({}), null);
    assert.equal(roadmapTargetFromContent({ onboarding: {} }), null);
    assert.equal(roadmapTargetFromContent({ onboarding: { role_id: 42 } }), null);
    assert.equal(roadmapTargetFromContent(roadmapFixture({ roleId: 'made_up_role' })), null);
  });
});

describe('experienceBandFromAudit', () => {
  test('level keywords win over years text', () => {
    assert.equal(experienceBandFromAudit('Fresher', '2 years'), 'entry');
    assert.equal(experienceBandFromAudit('Senior', '2 years'), 'senior');
  });

  test('falls back to the first number in years_experience', () => {
    assert.equal(experienceBandFromAudit('', '0-1 years'), 'entry');
    assert.equal(experienceBandFromAudit('', '2 years'), 'junior');
    assert.equal(experienceBandFromAudit('', '3-4 years'), 'mid');
    assert.equal(experienceBandFromAudit('', '8+ years'), 'senior');
    assert.equal(experienceBandFromAudit('', 'unspecified'), null);
  });
});

describe('cityBucketFromLocation', () => {
  test('maps city strings through the hiring normalizer', () => {
    assert.equal(cityBucketFromLocation('Bengaluru, India'), 'bangalore');
    assert.equal(cityBucketFromLocation('Gurgaon'), 'gurgaon_noida');
    assert.equal(cityBucketFromLocation('Kolkata, India'), 'other_india');
    assert.equal(cityBucketFromLocation('San Francisco, USA'), null);
    assert.equal(cityBucketFromLocation(''), null);
    assert.equal(cityBucketFromLocation(undefined), null);
  });
});
