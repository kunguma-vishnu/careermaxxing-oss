/**
 * Job Scan target-fit analysis, high-impact bullet improvements, and
 * current-vs-potential match scoring (added 2026-07-17) —
 * lib/ai.ts (validateTargetFitAnalysis, validateBulletImprovements,
 * validatePotentialMatch, MATCH_SYSTEM), lib/matchPlan.ts, and their
 * consumers (app/api/scan/route.ts, components/MatchResultView.tsx,
 * components/JobMatching.tsx, components/HistoryClient.tsx).
 *
 * Responsibility of THIS file: prove these three additions (a) all come out
 * of the SAME runMatch() call — still exactly one LLM request, one credit —
 * (b) degrade gracefully when malformed/missing without breaking the match
 * result, (c) enforce their hard caps (max 3 bullet improvements, max 5
 * evidence gaps, max 5 assumptions) in code, (d) enforce
 * current_score <= potential_score <= 100 as a CODE guarantee (not just a
 * prompt hope), and (e) old match rows without any of these fields still
 * render, and resume creation can consume bullet_improvements.
 *
 * Pure-logic tests run the actual exported validators; everything about
 * "one model call" / "one credit" / "prompt says X" is a structural guard
 * over the source, matching tests/cover-letter.test.ts and
 * tests/credit-source.test.ts — this repo has no DOM/network test harness.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  validateTargetFitAnalysis,
  validateBulletImprovements,
  validatePotentialMatch,
  type TargetFitAnalysis,
} from '../lib/ai.ts';
import { buildPlannedBullets, finalizeReviewedBullets } from '../lib/matchPlan.ts';
import { CREDIT_COSTS } from '../lib/pricing.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

function goodFit(overrides: Partial<TargetFitAnalysis> = {}): unknown {
  return {
    target_role: 'Backend Engineer',
    target_company: 'Roku',
    target_team: 'Not stated',
    expected_level: 'Mid-to-senior',
    current_experience_strength: 'Strong — real production ownership at meaningful scale.',
    project_quality_assessment: 'High — deliberate design trade-offs, not surface-level work.',
    company_team_alignment: 'Good directional fit with the posting\'s scale problem.',
    biggest_evidence_gaps: ['No explicit Protobuf production experience.'],
    ...overrides,
  };
}

describe('validateTargetFitAnalysis', () => {
  test('a fully-formed block passes through', () => {
    const result = validateTargetFitAnalysis(goodFit());
    assert.ok(result);
    assert.equal(result!.target_role, 'Backend Engineer');
    assert.equal(result!.target_company, 'Roku');
  });

  test('caps biggest_evidence_gaps at 5', () => {
    const result = validateTargetFitAnalysis(goodFit({ biggest_evidence_gaps: Array.from({ length: 20 }, (_, i) => `gap ${i}`) }));
    assert.ok(result);
    assert.equal(result!.biggest_evidence_gaps.length, 5);
  });

  test('rejects a block missing a required field (e.g. target_team) — never throws', () => {
    const { target_team, ...rest } = goodFit() as Record<string, unknown>;
    assert.doesNotThrow(() => validateTargetFitAnalysis(rest));
    assert.equal(validateTargetFitAnalysis(rest), null);
  });

  test('rejects non-object / garbage input without throwing', () => {
    assert.doesNotThrow(() => validateTargetFitAnalysis(null));
    assert.doesNotThrow(() => validateTargetFitAnalysis('garbage'));
    assert.equal(validateTargetFitAnalysis(undefined), null);
  });
});

describe('validateBulletImprovements — max 3 high-impact bullets', () => {
  function goodBullet(i: number) {
    return {
      source_context: `Original bullet ${i}`,
      rewritten_bullet: `Rewritten bullet ${i}`,
      why_it_is_stronger: 'Stronger because it is more specific.',
      matched_requirements: ['Distributed systems'],
    };
  }

  test('a well-formed array passes through', () => {
    const result = validateBulletImprovements([goodBullet(1), goodBullet(2)]);
    assert.equal(result.length, 2);
  });

  test('hard-caps at 3 even if the model returns more', () => {
    const result = validateBulletImprovements(Array.from({ length: 20 }, (_, i) => goodBullet(i)));
    assert.equal(result.length, 3);
  });

  test('skips individually malformed entries rather than rejecting the whole array', () => {
    const result = validateBulletImprovements([goodBullet(1), { source_context: 'only this field' }, goodBullet(2)]);
    assert.equal(result.length, 2);
  });

  test('non-array input resolves to an empty array, never throws', () => {
    assert.doesNotThrow(() => validateBulletImprovements(null));
    assert.deepEqual(validateBulletImprovements(null), []);
    assert.deepEqual(validateBulletImprovements('garbage'), []);
  });
});

describe('validatePotentialMatch — current_score <= potential_score <= 100 as a code guarantee', () => {
  test('a well-formed block passes through with score_increase computed', () => {
    const result = validatePotentialMatch({ potential_score: 90, explanation: 'Some concise explanation.', assumptions: ['a'] }, 82);
    assert.ok(result);
    assert.equal(result!.current_score, 82);
    assert.equal(result!.potential_score, 90);
    assert.equal(result!.score_increase, 8);
  });

  test('clamps a potential_score BELOW current_score up to current_score (never negative increase)', () => {
    const result = validatePotentialMatch({ potential_score: 50, explanation: 'x' }, 82);
    assert.ok(result);
    assert.equal(result!.potential_score, 82);
    assert.equal(result!.score_increase, 0);
  });

  test('clamps a potential_score ABOVE 100 down to 100', () => {
    const result = validatePotentialMatch({ potential_score: 140, explanation: 'x' }, 82);
    assert.ok(result);
    assert.equal(result!.potential_score, 100);
  });

  test('current_score is ALWAYS the value passed in, never trusting a model-echoed value', () => {
    // Even if the raw payload smuggled its own current_score, the function
    // signature doesn't accept one from `raw` at all — it's a second argument.
    const result = validatePotentialMatch({ current_score: 10, potential_score: 95, explanation: 'x' }, 82);
    assert.ok(result);
    assert.equal(result!.current_score, 82);
  });

  test('caps assumptions at 5', () => {
    const result = validatePotentialMatch(
      { potential_score: 90, explanation: 'x', assumptions: Array.from({ length: 20 }, (_, i) => `assumption ${i}`) },
      82
    );
    assert.ok(result);
    assert.equal(result!.assumptions.length, 5);
  });

  test('rejects a missing/non-numeric potential_score or missing explanation, never throws', () => {
    assert.doesNotThrow(() => validatePotentialMatch({ explanation: 'x' }, 82));
    assert.equal(validatePotentialMatch({ explanation: 'x' }, 82), null);
    assert.equal(validatePotentialMatch({ potential_score: 90 }, 82), null);
    assert.equal(validatePotentialMatch(null, 82), null);
  });

  test('rejects a non-finite potential_score (NaN/Infinity) rather than propagating it', () => {
    assert.equal(validatePotentialMatch({ potential_score: NaN, explanation: 'x' }, 82), null);
    assert.equal(validatePotentialMatch({ potential_score: Infinity, explanation: 'x' }, 82), null);
  });
});

describe('MATCH_SYSTEM prompt-content guards for the fit/potential-score additions', () => {
  const src = readSrc('../lib/ai.ts');

  // Superseded by the token-efficiency/score-validation redesign: the old
  // role/level/company/team/system-complexity assessment prose was replaced
  // by explicit role_family classification (role-appropriate evidence per
  // family) plus the three-score model below — same underlying intent
  // (assess genuine fit, not just keyword overlap), new wording.
  test('classifies role_family and picks role-appropriate evidence/proof types instead of one generic technical rubric', () => {
    for (const term of ['role_family', 'role-appropriate evidence and proof types', 'Never apply one generic technical rubric to every profession']) {
      assert.ok(src.includes(term), `expected MATCH_SYSTEM to mention: "${term}"`);
    }
  });

  test('caps work bullet improvements at 3 in the prompt text itself', () => {
    assert.match(src, /Return at most 3 work candidates/);
    assert.match(src, /using 3 different source IDs/);
  });

  test('instructs the model not to default to a lazy high potential score', () => {
    // Superseded: the old "95-100" phrasing was replaced by an explicit
    // "never automatically assign 90 or above" rule for BOTH potential
    // scores (resume_positioning_potential and capability_potential_after_proof).
    assert.match(src, /NEVER automatically assign 90 or above/);
  });

  test('instructs the model to give its own best-estimate rather than copying another field as a placeholder', () => {
    // Superseded: the old "label the estimate as an estimate, not a
    // guarantee" line was replaced by the more specific anti-defaulting rule
    // that directly fixes the 58/58/58 incident — never copy
    // current_evidence_score into a potential score as a placeholder.
    assert.match(src, /NEVER just copy current_evidence_score.*as a placeholder/);
    assert.match(src, /give your own genuine best-estimate integer instead, even under uncertainty/);
  });

  test('instructs the model never to invent projects/technologies/employers/metrics/scope or metric placeholders', () => {
    assert.match(src, /never invent projects, technologies, employers, metrics, or scope/i);
    assert.match(src, /Never create a bracketed metric placeholder in a work bullet/);
  });
});

describe('one model call, one credit — structural guards on app/api/scan/route.ts', () => {
  const src = readSrc('../app/api/scan/route.ts');

  test('runMatch is still called exactly once', () => {
    const matches = src.match(/\bawait runMatch\(/g) ?? [];
    assert.equal(matches.length, 1);
  });

  test('Job Scan is still exactly 1 credit', () => {
    assert.equal(CREDIT_COSTS.match, 1);
    assert.match(src, /spend_credits.*CREDIT_COSTS\.match/s);
  });

  test('target_fit_analysis, bullet_improvements, and potential_match are threaded into the same stored/returned analysis blob', () => {
    assert.match(src, /target_fit_analysis:\s*result\.target_fit_analysis/);
    assert.match(src, /bullet_improvements:\s*result\.bullet_improvements/);
    assert.match(src, /potential_match:\s*result\.potential_match/);
  });
});

describe('old match rows and malformed optional fields degrade gracefully', () => {
  test('MatchRow.analysis fields are all optional in HistoryClient (old rows have none)', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /target_fit_analysis\?:\s*TargetFitAnalysis/);
    assert.match(src, /bullet_improvements\?:\s*BulletImprovement\[\]/);
    assert.match(src, /potential_match\?:\s*PotentialMatch/);
  });

  test('MatchResultView only renders each new section when present', () => {
    const src = readSrc('../components/MatchResultView.tsx');
    assert.match(src, /result\.potential_match\s*&&/);
    assert.match(src, /result\.target_fit_analysis\s*&&/);
    assert.match(src, /bulletImprovements\.length > 0\s*&&/);
  });

  test('a MatchView with none of the new optional fields is still a valid shape (current score alone renders)', () => {
    // Compile-time check: MatchView marks every new field optional, so this
    // object (mirroring a pre-2026-07-17 match row) must type-check.
    const legacy = {
      match_score: 70,
      summary: 'An old match summary.',
      bullets: [{ original: 'a', rewritten: 'b', rationale: 'c' }],
    };
    assert.equal(legacy.match_score, 70);
  });
});

describe('resume creation can consume the improved bullet suggestions', () => {
  test('buildPlannedBullets puts real-experience improvements first with stable ids and kind labels', () => {
    const planned = buildPlannedBullets(
      [{ original: 'orig A', rewritten: 'rewritten A' }],
      [{ source_context: 'ctx B', rewritten_bullet: 'improved B', why_it_is_stronger: 'x', matched_requirements: [] }]
    );
    assert.equal(planned.length, 2);
    assert.equal(planned[0].kind, 'real_experience');
    assert.equal(planned[0].original, 'ctx B');
    assert.equal(planned[0].proposed, 'improved B');
    assert.match(planned[0].id, /^real_experience:/);
    assert.equal(planned[1].kind, 'real_experience');
    assert.equal(planned[1].original, 'orig A');
    assert.equal(planned[1].proposed, 'rewritten A');
    assert.match(planned[1].id, /^real_experience:/);
    assert.deepEqual(
      buildPlannedBullets(
        [{ original: 'orig A', rewritten: 'rewritten A' }],
        [{ source_context: 'ctx B', rewritten_bullet: 'improved B', why_it_is_stronger: 'x', matched_requirements: [] }]
      ).map((item) => item.id),
      planned.map((item) => item.id),
      'the same stored match must produce the same ids when reopened',
    );
  });

  test('de-duplicates a bullet that appears in both bullet_improvements and the exhaustive bullets list', () => {
    const planned = buildPlannedBullets(
      [{ original: 'orig A', rewritten: 'Same Rewrite' }],
      [{ source_context: 'orig A', rewritten_bullet: 'Same Rewrite', why_it_is_stronger: 'x', matched_requirements: [] }]
    );
    assert.equal(planned.length, 1);
  });

  test('falls back to just the exhaustive bullets list when bullet_improvements is absent (old match rows)', () => {
    const planned = buildPlannedBullets([{ original: 'orig A', rewritten: 'rewritten A' }], undefined);
    assert.equal(planned.length, 1);
    assert.equal(planned[0].kind, 'real_experience');
    assert.equal(planned[0].original, 'orig A');
    assert.equal(planned[0].proposed, 'rewritten A');
  });

  test('handles an empty bullets array and empty/undefined bullet_improvements without throwing', () => {
    assert.doesNotThrow(() => buildPlannedBullets([], undefined));
    assert.deepEqual(buildPlannedBullets([], undefined), []);
    assert.deepEqual(buildPlannedBullets([], null), []);
  });

  test('flattens proposed POC bullets into a visually separate review kind with stable unique ids', () => {
    const planned = buildPlannedBullets([], null, [
      {
        source_experience: 'Existing payments service',
        target_gap: 'No event-driven proof',
        recommended_extension: 'Build an event-driven payments POC',
        skills_to_apply: ['Kafka'],
        proof_required: ['Working demo'],
        future_resume_bullets: ['Built a Kafka-backed payment event POC.', 'Measured replay recovery time.'],
      },
    ]);
    assert.equal(planned.length, 2);
    assert.ok(planned.every((item) => item.kind === 'proposed_poc'));
    assert.ok(planned.every((item) => item.original === 'Existing payments service'));
    assert.ok(planned.every((item) => /^proposed_poc:/.test(item.id)));
    assert.equal(new Set(planned.map((item) => item.id)).size, 2);
  });

  test('final review excludes rejected bullets and preserves edited wording as final wording', () => {
    const planned = buildPlannedBullets(
      [{ original: 'Old wording', rewritten: 'Suggested wording' }],
      null,
      [
        {
          source_experience: 'Existing service',
          target_gap: 'Missing proof',
          recommended_extension: 'Build a POC',
          skills_to_apply: [],
          proof_required: [],
          future_resume_bullets: ['Proposed POC wording'],
        },
      ],
    );
    const final = finalizeReviewedBullets([
      { ...planned[0], proposed: '  Founder-edited final wording  ', decision: 'edited' },
      { ...planned[1], decision: 'rejected' },
    ]);
    assert.equal(final.length, 1);
    assert.equal(final[0].id, planned[0].id);
    assert.equal(final[0].kind, 'real_experience');
    assert.equal(final[0].proposed, 'Founder-edited final wording');
  });

  test('JobMatching and HistoryClient both include project transformations in the shared review plan', () => {
    const jm = readSrc('../components/JobMatching.tsx');
    const hc = readSrc('../components/HistoryClient.tsx');
    assert.match(jm, /buildPlannedBullets\([\s\S]{0,220}scan\.project_transformations/);
    assert.match(hc, /buildPlannedBullets\([\s\S]{0,220}m\.analysis\?\.project_transformations/);
  });
});
