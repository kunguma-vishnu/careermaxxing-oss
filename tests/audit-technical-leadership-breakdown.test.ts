/**
 * technical_breakdown / leadership_breakdown (added 2026-07-28) —
 * lib/ai.ts (validateTechnicalBreakdown, validateLeadershipBreakdown,
 * AUDIT_RESPONSE_SCHEMA, AUDIT_SYSTEM). Both sections are generated inside
 * the SAME runAudit() call — no new AI request.
 *
 * Responsibility of THIS file: prove the validators (a) pass through
 * well-formed model output unchanged, (b) never throw and always return a
 * safe, fully-shaped default on malformed/missing input — same best-effort
 * contract as validateAuditProfileOptimizations, deliberately NOT
 * retry-triggering, (c) reject an invented/out-of-enum band value rather
 * than passing it through, (d) correctly represent the non-technical
 * degradation path (applicable: false), and (e) never touch any other
 * AuditResult field.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateTechnicalBreakdown, validateLeadershipBreakdown } from '../lib/ai.ts';

const here = dirname(fileURLToPath(import.meta.url));
const aiSrc = readFileSync(join(here, '../lib/ai.ts'), 'utf8');

describe('validateTechnicalBreakdown', () => {
  test('passes through a well-formed strong technical resume', () => {
    const raw = {
      applicable: true,
      not_applicable_reason: null,
      technical_depth_breadth: { band: 'above_typical', evidence: 'owned the payments service at scale', note: 'strong ownership' },
      skills_evidenced: { band: 'strong', evidence: 'Java, Kafka, Kubernetes backed by real bullets', note: null },
      certifications_relevance: { band: null, evidence: null, note: null },
      personal_projects_quality: { band: null, evidence: null, note: null },
      recent_role_technical_expertise: { band: 'above_typical', evidence: 'led the microservices migration', note: null },
      ai_modern_tooling_fluency: { band: null, evidence: null, note: null },
      technical_currency: { band: 'strong', evidence: 'modern AWS/Kafka stack', note: null },
      architecture_system_design_ownership: { band: 'strong', evidence: 'designed the event-driven architecture', note: null },
      complexity_of_problems_solved: { band: 'above_typical', evidence: 'cut p99 latency 800ms to 120ms', note: null },
      engineering_maturity_practices: { band: 'strong', evidence: 'introduced CI/CD and code review', note: null },
    };
    const result = validateTechnicalBreakdown(raw);
    assert.equal(result.applicable, true);
    assert.equal(result.technical_depth_breadth.band, 'above_typical');
    assert.equal(result.technical_depth_breadth.evidence, 'owned the payments service at scale');
    assert.equal(result.engineering_maturity_practices.band, 'strong');
  });

  test('represents the non-technical degradation path correctly', () => {
    const raw = {
      applicable: false,
      not_applicable_reason: 'Resume shows B2B sales work with no technical implementation evidence.',
      technical_depth_breadth: { band: null, evidence: null, note: null },
      skills_evidenced: { band: null, evidence: null, note: null },
      certifications_relevance: { band: null, evidence: null, note: null },
      personal_projects_quality: { band: null, evidence: null, note: null },
      recent_role_technical_expertise: { band: null, evidence: null, note: null },
      ai_modern_tooling_fluency: { band: null, evidence: null, note: null },
      technical_currency: { band: null, evidence: null, note: null },
      architecture_system_design_ownership: { band: null, evidence: null, note: null },
      complexity_of_problems_solved: { band: null, evidence: null, note: null },
      engineering_maturity_practices: { band: null, evidence: null, note: null },
    };
    const result = validateTechnicalBreakdown(raw);
    assert.equal(result.applicable, false);
    assert.ok(result.not_applicable_reason && result.not_applicable_reason.length > 0);
    for (const key of Object.keys(result) as (keyof typeof result)[]) {
      if (key === 'applicable' || key === 'not_applicable_reason') continue;
      const finding = result[key] as { band: unknown; evidence: unknown; note: unknown };
      assert.equal(finding.band, null, `${key}.band should be null`);
      assert.equal(finding.evidence, null, `${key}.evidence should be null`);
    }
  });

  test('never throws on missing/malformed input and returns a safe all-null default', () => {
    assert.doesNotThrow(() => validateTechnicalBreakdown(undefined));
    assert.doesNotThrow(() => validateTechnicalBreakdown(null));
    assert.doesNotThrow(() => validateTechnicalBreakdown('not an object'));
    assert.doesNotThrow(() => validateTechnicalBreakdown(42));
    const result = validateTechnicalBreakdown(undefined);
    assert.equal(result.applicable, false);
    assert.equal(result.technical_depth_breadth.band, null);
    assert.equal(result.technical_depth_breadth.evidence, null);
  });

  test('rejects an invented/out-of-enum band value instead of passing it through', () => {
    const result = validateTechnicalBreakdown({
      applicable: true,
      technical_depth_breadth: { band: 'exceptional', evidence: 'made up', note: null }, // not a real enum value
    });
    assert.equal(result.technical_depth_breadth.band, null);
    // evidence is still dropped-with-band-null-context is a judgment call — the
    // important guarantee is no invented enum value ever survives.
  });

  test('a seniority-relative field never accepts a strong/adequate/weak value (wrong enum for that field)', () => {
    const result = validateTechnicalBreakdown({
      applicable: true,
      technical_depth_breadth: { band: 'strong', evidence: 'x', note: null }, // wrong enum — this field is seniority-relative
    });
    assert.equal(result.technical_depth_breadth.band, null);
  });
});

describe('validateLeadershipBreakdown', () => {
  test('passes through genuine leadership evidence unchanged', () => {
    const raw = {
      mentoring: { band: 'strong', evidence: 'mentored two junior engineers', note: null },
      people_management_scope: { band: 'strong', evidence: 'led a team of 6 engineers', note: null, team_size: '6 engineers' },
      longest_tenure: { role: 'Engineering Manager', company: 'Acme', duration: '3 years 2 months' },
      shortest_tenure: { role: 'Engineer', company: 'PriorCo', duration: '11 months' },
      most_recent_tenure: { role: 'Engineering Manager', company: 'Acme', duration: '3 years 2 months' },
      responsibilities_scope: { band: 'above_typical', evidence: 'owns hiring, roadmap, and delivery', note: null },
      recent_role_achievements: { band: 'strong', evidence: 'shipped the platform migration', note: null },
      ownership_decision_making: { band: 'strong', evidence: 'owns the platform roadmap end-to-end', note: null },
      cross_functional_influence: { band: 'strong', evidence: 'partnered with Product and Design', note: null },
      initiative_shown: { band: 'adequate', evidence: 'proposed the incident-review process', note: null },
      internal_promotion: { detected: true, evidence: 'Engineer -> Engineering Manager, Acme', note: null },
    };
    const result = validateLeadershipBreakdown(raw);
    assert.equal(result.people_management_scope.team_size, '6 engineers');
    assert.equal(result.longest_tenure?.duration, '3 years 2 months');
    assert.equal(result.internal_promotion.detected, true);
  });

  test('never throws on missing/malformed input and returns a safe null-filled default', () => {
    assert.doesNotThrow(() => validateLeadershipBreakdown(undefined));
    assert.doesNotThrow(() => validateLeadershipBreakdown(null));
    assert.doesNotThrow(() => validateLeadershipBreakdown('nope'));
    const result = validateLeadershipBreakdown(undefined);
    assert.equal(result.mentoring.band, null);
    assert.equal(result.longest_tenure, null);
    assert.equal(result.internal_promotion.detected, false);
  });

  test('coerces a malformed tenure entry (missing a required key) to null, not a partial object', () => {
    const result = validateLeadershipBreakdown({ longest_tenure: { role: 'Engineer', company: 'Acme' } }); // missing duration
    assert.equal(result.longest_tenure, null);
  });

  test('internal_promotion is distinct from career progression — detected independently, not derived from tenure', () => {
    const result = validateLeadershipBreakdown({
      longest_tenure: { role: 'Senior Engineer', company: 'Acme', duration: '2 years' },
      internal_promotion: { detected: false, evidence: null, note: null },
    });
    assert.equal(result.internal_promotion.detected, false);
  });

  test('team_size is only kept when the resume actually states a number, never invented', () => {
    const withSize = validateLeadershipBreakdown({ people_management_scope: { band: 'strong', evidence: 'led a team', note: null, team_size: '4 engineers' } });
    assert.equal(withSize.people_management_scope.team_size, '4 engineers');
    const withoutSize = validateLeadershipBreakdown({ people_management_scope: { band: 'strong', evidence: 'led a team', note: null, team_size: null } });
    assert.equal(withoutSize.people_management_scope.team_size, null);
  });
});

describe('isolation from the rest of AuditResult (hard constraint — verified, not assumed)', () => {
  test('validator functions accept a single unknown argument, not the full AuditResult', () => {
    // Structural guarantee: validateTechnicalBreakdown(raw) can only ever see
    // `raw` — there is no way for it to read parsed.scores/verdict/problems
    // even if it wanted to, since they're never passed in.
    assert.equal(validateTechnicalBreakdown.length, 1);
    assert.equal(validateLeadershipBreakdown.length, 1);
  });

  test('runAudit calls the two validators with ONLY their own field, never the whole `parsed` object', () => {
    assert.match(aiSrc, /parsed\.technical_breakdown = validateTechnicalBreakdown\(parsed\.technical_breakdown\)/);
    assert.match(aiSrc, /parsed\.leadership_breakdown = validateLeadershipBreakdown\(parsed\.leadership_breakdown\)/);
  });

  test('lib/dashboard.ts (d.overall/health/stand) never references the new fields', () => {
    const dashboardSrc = readFileSync(join(here, '../lib/dashboard.ts'), 'utf8');
    assert.doesNotMatch(dashboardSrc, /technical_breakdown|leadership_breakdown/);
  });

  test('the existing missingSections/missingFields retry-triggering checks never reference the new fields', () => {
    // The two new sections must be best-effort (never fail/retry the whole
    // audit over a malformed bonus section) — confirmed by their absence from
    // runAudit's blocking validation, not just their presence in the
    // non-blocking validator calls above. Checks for actual .push(...) calls
    // specifically (not any substring match) so an unrelated explanatory
    // comment mentioning these field names in passing can't false-positive.
    const runAuditStart = aiSrc.indexOf('export async function runAudit');
    const missingSectionsBlock = aiSrc.slice(runAuditStart, aiSrc.indexOf('missingFields.length > 0', runAuditStart));
    assert.doesNotMatch(missingSectionsBlock, /missing(Sections|Fields)\.push\(['"](technical_breakdown|leadership_breakdown)/);
  });
});
