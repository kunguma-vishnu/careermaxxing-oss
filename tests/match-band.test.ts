/**
 * Job Match shortlist-readiness redesign (added 2026-07-17) — lib/ai.ts
 * (computeMatchBand, applyMatchBandPolicy, validateRoleFamily,
 * validateMajorGaps, validateAIReadiness, validateProofAssignments,
 * validateProjectTransformations, MATCH_SYSTEM), app/api/scan/route.ts,
 * components/MatchResultView.tsx, lib/matchPlan.ts.
 *
 * Responsibility of THIS file: prove (a) the 5 score bands are computed
 * deterministically in CODE from match_score (never a model output),
 * (b) applyMatchBandPolicy enforces exactly what each band may/may not
 * carry — the below-30% hard floor above all (zero bullets, zero cover
 * letter, zero transformations/proof, zero target-state eligibility), and
 * that a tailored cover letter is generated for every match at 50% or
 * above, (c) every cap (3 major gaps, 2 transformations, 2 proof
 * assignments) is enforced regardless of what the model returns,
 * (d) current_evidence_score <= resume_positioning_potential <=
 * capability_potential_after_proof <= 100 is a code guarantee,
 * (e) role_family covers non-technical fields and the prompt lists them,
 * (f) ai_readiness is always present, and (g) rows with no match_band
 * (every row created before this patch) still type-check/render through the
 * legacy path in MatchResultView.tsx untouched. No provider/model-routing
 * code is introduced anywhere in this change.
 *
 * Pure-logic tests run the actual exported functions; everything about
 * "prompt says X" / "route still one runMatch() call" is a structural guard
 * over the source, matching the pattern in tests/cover-letter.test.ts and
 * tests/job-scan-target-fit.test.ts — this repo has no DOM/network test
 * harness. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  computeMatchBand,
  applyMatchBandPolicy,
  validateRoleFamily,
  validateMajorGaps,
  validateAIReadiness,
  validateProofAssignments,
  validateProjectTransformations,
  isTargetStateResumeEligible,
  type MatchBandPolicyInput,
} from '../lib/ai.ts';
import { showsResumeCreation, showsInterviewPrep } from '../lib/matchPlan.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('computeMatchBand — deterministic band boundaries', () => {
  const cases: [number, string][] = [
    [0, 'role_mismatch'],
    [29, 'role_mismatch'],
    [30, 'not_ready'],
    [49, 'not_ready'],
    [50, 'viable'],
    [74, 'viable'],
    [75, 'strong'],
    [84, 'strong'],
    [85, 'apply_now'],
    [100, 'apply_now'],
  ];
  for (const [score, band] of cases) {
    test(`score ${score} -> ${band}`, () => {
      assert.equal(computeMatchBand(score), band);
    });
  }
});

function goodTransformation(i = 1) {
  return {
    source_experience: `Existing project ${i}`,
    target_gap: `Gap ${i}`,
    recommended_extension: `Build extension ${i}`,
    skills_to_apply: ['Tool A'],
    proof_required: ['Deliverable A'],
    future_resume_bullets: [`Shipped extension ${i}`],
  };
}

function goodProofAssignment(i = 1) {
  return { title: `Assignment ${i}`, what_to_build: 'A small demo', evidence_required: 'A repo link' };
}

function basePolicyInput(overrides: Partial<MatchBandPolicyInput> = {}): MatchBandPolicyInput {
  return {
    match_score: 60,
    bullets: [{ original: 'a', rewritten: 'b', rationale: 'c' }],
    bullet_improvements: [
      { source_context: 'x', rewritten_bullet: 'y', why_it_is_stronger: 'z', matched_requirements: [] },
    ],
    cover_letter: { greeting: 'Dear Hiring Manager,', body: 'body', closing: 'closing', full_text: 'full' },
    target_fit_analysis: {
      target_role: 'Backend Engineer',
      target_company: 'Acme',
      target_team: 'Not stated',
      expected_level: 'Mid',
      current_experience_strength: 'x',
      project_quality_assessment: 'x',
      company_team_alignment: 'x',
      biggest_evidence_gaps: [],
    },
    proof_assignments: [goodProofAssignment(1), goodProofAssignment(2)],
    project_transformations: [goodTransformation(1), goodTransformation(2)],
    resume_positioning_potential: 70,
    capability_potential_after_proof: 80,
    ...overrides,
  };
}

describe('applyMatchBandPolicy — below-30% hard floor (role_mismatch)', () => {
  const result = applyMatchBandPolicy(basePolicyInput({ match_score: 22 }), 'role_mismatch');

  test('zero bullets', () => assert.deepEqual(result.bullets, []));
  test('zero bullet_improvements', () => assert.deepEqual(result.bullet_improvements, []));
  test('cover_letter is null — no cover letter for a role mismatch', () => assert.equal(result.cover_letter, null));
  test('target_fit_analysis is null', () => assert.equal(result.target_fit_analysis, null));
  test('zero proof_assignments', () => assert.deepEqual(result.proof_assignments, []));
  test('zero project_transformations', () => assert.deepEqual(result.project_transformations, []));
  test('resume_positioning_potential is null', () => assert.equal(result.resume_positioning_potential, null));
  test('capability_potential_after_proof is null', () => assert.equal(result.capability_potential_after_proof, null));
  test('target_state_resume_eligible is false', () => assert.equal(result.target_state_resume_eligible, false));
});

describe('applyMatchBandPolicy — 30-49% (not_ready): proof-building guidance, still no resume/cover-letter content', () => {
  const result = applyMatchBandPolicy(basePolicyInput({ match_score: 38 }), 'not_ready');

  test('zero bullets, zero bullet_improvements, null cover_letter, null target_fit_analysis', () => {
    assert.deepEqual(result.bullets, []);
    assert.deepEqual(result.bullet_improvements, []);
    assert.equal(result.cover_letter, null);
    assert.equal(result.target_fit_analysis, null);
  });

  test('up to 2 proof_assignments survive', () => {
    assert.equal(result.proof_assignments.length, 2);
  });

  test('zero project_transformations (that schema is 50%+ only)', () => {
    assert.deepEqual(result.project_transformations, []);
  });

  test('resume_positioning_potential stays null (wording alone cannot close this gap)', () => {
    assert.equal(result.resume_positioning_potential, null);
  });

  test('capability_potential_after_proof is present, floored at the current score', () => {
    assert.ok(result.capability_potential_after_proof !== null);
    assert.ok(result.capability_potential_after_proof! >= 38);
  });

  test('target_state_resume_eligible is false below 50%, regardless of transformations', () => {
    assert.equal(result.target_state_resume_eligible, false);
  });
});

describe('applyMatchBandPolicy — 50%+ generates a cover letter for every band (viable/strong/apply_now)', () => {
  for (const [band, score] of [['viable', 60], ['strong', 80], ['apply_now', 90]] as const) {
    test(`${band} (score ${score}) includes cover_letter`, () => {
      const result = applyMatchBandPolicy(basePolicyInput({ match_score: score }), band);
      assert.ok(result.cover_letter, `expected a cover letter at ${band}`);
    });
  }
});

describe('applyMatchBandPolicy — viable (50-74%): transformations and validated bullet improvements', () => {
  const result = applyMatchBandPolicy(basePolicyInput({ match_score: 60 }), 'viable');

  test('bullets kept (feeds standard resume creation)', () => assert.equal(result.bullets.length, 1));
  test('validated bullet_improvements survive at this band', () => assert.equal(result.bullet_improvements.length, 1));
  test('target_fit_analysis present', () => assert.ok(result.target_fit_analysis));
  test('up to 2 project_transformations survive', () => assert.equal(result.project_transformations.length, 2));
  test('resume_positioning_potential present', () => assert.ok(result.resume_positioning_potential !== null));
  test('target_state_resume_eligible true when transformations exist', () => assert.equal(result.target_state_resume_eligible, true));
});

describe('applyMatchBandPolicy — strong/apply_now (75%+): bullet_improvements included', () => {
  for (const [band, score] of [['strong', 80], ['apply_now', 90]] as const) {
    test(`${band} includes bullet_improvements`, () => {
      const result = applyMatchBandPolicy(basePolicyInput({ match_score: score }), band);
      assert.equal(result.bullet_improvements.length, 1);
    });
  }
});

describe('applyMatchBandPolicy — caps enforced regardless of model over-production', () => {
  test('project_transformations hard-capped at 2 even if more are passed in', () => {
    const input = basePolicyInput({
      match_score: 60,
      project_transformations: [goodTransformation(1), goodTransformation(2), goodTransformation(3)] as never,
    });
    const result = applyMatchBandPolicy(input, 'viable');
    assert.equal(result.project_transformations.length, 2);
  });

  test('proof_assignments hard-capped at 2 even if more are passed in', () => {
    const input = basePolicyInput({
      match_score: 38,
      proof_assignments: [goodProofAssignment(1), goodProofAssignment(2), goodProofAssignment(3)] as never,
    });
    const result = applyMatchBandPolicy(input, 'not_ready');
    assert.equal(result.proof_assignments.length, 2);
  });
});

describe('applyMatchBandPolicy — score ordering is a code guarantee', () => {
  test('resume_positioning_potential is clamped up to at least current_evidence_score', () => {
    const result = applyMatchBandPolicy(basePolicyInput({ match_score: 65, resume_positioning_potential: 10 }), 'viable');
    assert.ok(result.resume_positioning_potential! >= 65);
  });

  test('capability_potential_after_proof is clamped up to at least resume_positioning_potential', () => {
    const result = applyMatchBandPolicy(
      basePolicyInput({ match_score: 65, resume_positioning_potential: 90, capability_potential_after_proof: 20 }),
      'viable'
    );
    assert.ok(result.capability_potential_after_proof! >= 90);
  });

  test('both potential scores are capped at 100', () => {
    const result = applyMatchBandPolicy(
      basePolicyInput({ match_score: 95, resume_positioning_potential: 500, capability_potential_after_proof: 999 }),
      'apply_now'
    );
    assert.ok(result.resume_positioning_potential! <= 100);
    assert.ok(result.capability_potential_after_proof! <= 100);
  });
});

describe('validateMajorGaps — capped at 3, always present', () => {
  test('caps at 3 even if more are given', () => {
    assert.equal(validateMajorGaps(['a', 'b', 'c', 'd', 'e']).length, 3);
  });
  test('non-array input resolves to an empty array, never throws', () => {
    assert.doesNotThrow(() => validateMajorGaps(null));
    assert.deepEqual(validateMajorGaps(null), []);
  });
});

describe('validateAIReadiness — always returns a value, never null', () => {
  test('a well-formed block passes through', () => {
    const result = validateAIReadiness({ status: 'basic_missing', note: 'No mention of AI tooling.' });
    assert.equal(result.status, 'basic_missing');
  });
  test('malformed/missing input degrades to a safe default rather than being omitted', () => {
    assert.doesNotThrow(() => validateAIReadiness(null));
    const result = validateAIReadiness(null);
    assert.ok(result.status);
    assert.ok(result.note);
  });
  test('an unrecognized status string is rejected in favor of the safe default', () => {
    const result = validateAIReadiness({ status: 'nonsense', note: 'x' });
    assert.notEqual(result.status, 'nonsense');
  });
});

describe('validateProjectTransformations — shape validation + cap', () => {
  test('a well-formed array passes through', () => {
    assert.equal(validateProjectTransformations([goodTransformation()]).length, 1);
  });
  test('caps at 2 even if more are given', () => {
    assert.equal(validateProjectTransformations([goodTransformation(1), goodTransformation(2), goodTransformation(3)]).length, 2);
  });
  test('skips individually malformed entries rather than rejecting the whole array', () => {
    const result = validateProjectTransformations([goodTransformation(1), { source_experience: 'only this field' }]);
    assert.equal(result.length, 1);
  });
  test('non-array input resolves to an empty array, never throws', () => {
    assert.doesNotThrow(() => validateProjectTransformations(undefined));
    assert.deepEqual(validateProjectTransformations(undefined), []);
  });
});

describe('validateProofAssignments — shape validation + cap', () => {
  test('caps at 2 even if more are given', () => {
    assert.equal(validateProofAssignments([goodProofAssignment(1), goodProofAssignment(2), goodProofAssignment(3)]).length, 2);
  });
  test('non-array input resolves to an empty array, never throws', () => {
    assert.deepEqual(validateProofAssignments('garbage'), []);
  });
});

describe('validateRoleFamily — non-technical role families supported', () => {
  for (const family of [
    'software_engineering', 'testing_sdet', 'data', 'product', 'operations', 'sales',
    'customer_support', 'content_writing', 'marketing', 'finance', 'hr', 'design', 'video_editing',
  ]) {
    test(`accepts "${family}"`, () => {
      assert.equal(validateRoleFamily(family), family);
    });
  }
  test('an unrecognized value falls back to "other" rather than throwing', () => {
    assert.equal(validateRoleFamily('astronaut'), 'other');
    assert.equal(validateRoleFamily(null), 'other');
    assert.equal(validateRoleFamily(42), 'other');
  });
});

describe('isTargetStateResumeEligible — band + transformations, re-derivable server-side without re-running the match', () => {
  test('below 50% is never eligible, even with transformations present', () => {
    assert.equal(isTargetStateResumeEligible(45, [goodTransformation()]), false);
    assert.equal(isTargetStateResumeEligible(20, [goodTransformation()]), false);
  });
  test('50%+ with no transformations is not eligible', () => {
    assert.equal(isTargetStateResumeEligible(60, []), false);
    assert.equal(isTargetStateResumeEligible(60, undefined), false);
  });
  test('50%+ with at least one transformation is eligible', () => {
    assert.equal(isTargetStateResumeEligible(60, [goodTransformation()]), true);
  });
  test('85%+ (apply_now) can still be eligible when meaningful transformation work exists', () => {
    assert.equal(isTargetStateResumeEligible(92, [goodTransformation()]), true);
  });
});

describe('lib/matchPlan.ts — resume creation / Interview Prep visibility gating', () => {
  test('legacy rows (no match_band) always show both', () => {
    assert.equal(showsResumeCreation(undefined), true);
    assert.equal(showsInterviewPrep(undefined), true);
  });
  test('role_mismatch and not_ready hide both entirely', () => {
    for (const band of ['role_mismatch', 'not_ready'] as const) {
      assert.equal(showsResumeCreation(band), false);
      assert.equal(showsInterviewPrep(band), false);
    }
  });
  test('viable/strong/apply_now show both', () => {
    for (const band of ['viable', 'strong', 'apply_now'] as const) {
      assert.equal(showsResumeCreation(band), true);
      assert.equal(showsInterviewPrep(band), true);
    }
  });
});

describe('MATCH_SYSTEM — band + role-family + no-provider-routing prompt guards', () => {
  const src = readSrc('../lib/ai.ts');

  test('states the below-30% hard floor explicitly', () => {
    assert.match(src, /Below 30%.*role mismatch/i);
    assert.match(src, /hard floor/i);
  });

  test('states the tailored cover letter is generated for every match at 50% or above', () => {
    assert.match(src, /generated for every match at 50% or above/i);
  });

  test('lists non-technical role families for classification', () => {
    for (const family of ['testing_sdet', 'data', 'sales', 'customer_support', 'content_writing', 'marketing', 'finance', 'hr', 'design', 'video_editing']) {
      assert.ok(src.includes(family), `expected MATCH_SYSTEM to list role_family: "${family}"`);
    }
  });

  test('lists non-software proof/evidence types', () => {
    for (const proof of ['campaign plan', 'financial model', 'writing portfolio', 'design case study', 'sales playbook']) {
      assert.ok(src.includes(proof), `expected MATCH_SYSTEM to mention proof type: "${proof}"`);
    }
  });

  test('runMatch uses the shared fallback mechanism with explicit Flash/high analysis and no prompt-driven provider selection', () => {
    const start = src.indexOf('export async function runMatch');
    const end = src.indexOf('// ============================== TEACH');
    const region = src.slice(start, end);
    assert.match(region, /withProviderFallbackRetry\(/);
    assert.match(region, /geminiTier: 'fast'/);
    assert.match(region, /thinkingLevel: 'high'/);
    assert.doesNotMatch(region, /cheap.?model|routeToModel|selectProvider/i);
  });
});

describe('one model call, one credit — structural guards on app/api/scan/route.ts', () => {
  const src = readSrc('../app/api/scan/route.ts');

  test('runMatch is still called exactly once', () => {
    const matches = src.match(/\bawait runMatch\(/g) ?? [];
    assert.equal(matches.length, 1);
  });

  test('the new band-gated fields are threaded into the same stored/returned analysis blob', () => {
    for (const field of [
      'role_family', 'match_band', 'major_gaps', 'ai_readiness', 'proof_assignments',
      'project_transformations', 'resume_positioning_potential', 'capability_potential_after_proof',
      'target_state_resume_eligible',
    ]) {
      assert.match(src, new RegExp(`${field}:\\s*result\\.${field}`));
    }
  });
});

describe('old match rows (no match_band) render via the legacy branch, untouched', () => {
  test('MatchResultView dispatches on result.match_band before falling back to LegacyMatchView', () => {
    const src = readSrc('../components/MatchResultView.tsx');
    assert.match(src, /if \(result\.match_band\) return <BandedMatchView/);
    assert.match(src, /return <LegacyMatchView/);
  });

  test('every new field on MatchView is optional (old rows safely lack them)', () => {
    const src = readSrc('../components/MatchResultView.tsx');
    for (const field of ['role_family', 'match_band', 'major_gaps', 'ai_readiness', 'proof_assignments', 'project_transformations', 'resume_positioning_potential', 'capability_potential_after_proof', 'target_state_resume_eligible']) {
      assert.match(src, new RegExp(`${field}\\?:`));
    }
  });
});
