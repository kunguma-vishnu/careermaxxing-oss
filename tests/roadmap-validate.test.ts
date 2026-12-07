/**
 * Focused, deterministic tests for the role-driven roadmap architecture
 * (lib/roadmap/validate.ts). No network/model calls — every fixture below is
 * a hand-written stand-in for what a model's JSON response could look like,
 * covering the 6 scenarios from the roadmap-fix task:
 *
 *   1. Backend Engineer -> aspiring Product Manager
 *   2. Interaction Designer -> aspiring Interaction Designer
 *   3. Designer -> aspiring ML Engineer
 *   4. Software Engineer -> aspiring Engineering Manager
 *   5. Backend Engineer -> aspiring Backend Engineer
 *   6. Irrelevant / malformed roadmap fixture
 *
 * Run with: npm test  (node --test tests/*.test.ts)
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateRoadmapPlan, CURRENT_ROADMAP_SCHEMA_VERSION, type RoadmapPlanV2 } from '../lib/roadmap/validate.ts';

/** Minimal valid skeleton — each scenario overrides competency_profile/gaps/weeks. */
function basePlan(overrides: Partial<RoadmapPlanV2>): RoadmapPlanV2 {
  return {
    roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION,
    competency_profile: {
      role_title: 'Placeholder Role',
      role_summary: 'placeholder',
      core_competencies: [{ id: 'comp-1', name: 'Placeholder competency', description: 'placeholder', confidence: 'inferred' }],
    },
    gaps: [],
    target_readiness: 'placeholder',
    process_note: 'placeholder',
    weeks: [
      { week: 'Week 1', focus: 'f1', topics: [{ title: 't1', detail: 'd1', reason: 'r1', source: 'candidate_gap', competency_id: 'comp-1' }] },
      { week: 'Week 2', focus: 'f2', topics: [{ title: 't2', detail: 'd2', reason: 'r2', source: 'candidate_gap', competency_id: 'comp-1' }] },
      { week: 'Week 3', focus: 'f3', topics: [{ title: 't3', detail: 'd3', reason: 'r3', source: 'candidate_gap', competency_id: 'comp-1' }] },
      { week: 'Week 4', focus: 'f4', topics: [{ title: 't4', detail: 'd4', reason: 'r4', source: 'candidate_gap', competency_id: 'comp-1' }] },
    ],
    ...overrides,
  };
}

describe('Scenario 1: Backend Engineer -> aspiring Product Manager', () => {
  test('PM-oriented competency/gap structure passes validation', () => {
    const plan = basePlan({
      competency_profile: {
        role_title: 'Product Manager',
        role_summary: 'Owns product strategy, prioritization, and cross-functional execution.',
        role_family: 'product',
        core_competencies: [
          { id: 'comp-1', name: 'Product sense & prioritization', description: 'Deciding what to build and why', confidence: 'inferred' },
          { id: 'comp-2', name: 'Stakeholder & cross-functional management', description: 'Aligning eng/design/business', confidence: 'inferred' },
        ],
      },
      gaps: [
        { id: 'gap-1', competency_id: 'comp-1', competency: 'Product sense & prioritization', current_evidence: 'No product ownership evidence in resume', target_expectation: 'Can articulate a prioritization framework', severity: 'high', reason: 'Core PM skill, currently absent', evidence_source: 'audit weakest_areas', addressable_in_30_days: true },
      ],
      weeks: [
        { week: 'Week 1', focus: 'Product fundamentals', topics: [{ title: 'Learn a prioritization framework (RICE/ICE)', detail: 'Apply it to a real product', reason: 'Directly closes gap-1', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-1' }] },
        { week: 'Week 2', focus: 'Case practice', topics: [{ title: 'Write 2 product case studies', detail: 'Use past engineering work reframed as product decisions', reason: 'Builds evidence for product sense', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-1' }] },
        { week: 'Week 3', focus: 'Cross-functional stories', topics: [{ title: 'Prepare stakeholder-alignment stories', detail: 'STAR-format, cross-team examples', reason: 'Addresses comp-2', source: 'candidate_gap', competency_id: 'comp-2' }] },
        { week: 'Week 4', focus: 'Mocks', topics: [{ title: 'Run 2 PM mock interviews', detail: 'Product sense + execution rounds', reason: 'Rehearsal before real loop', source: 'hiring_process', competency_id: 'comp-1' }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, true, result.reason);
  });

  test('defaulting to generic SWE/DSA content with no provenance is rejected', () => {
    const plan = basePlan({
      competency_profile: {
        role_title: 'Product Manager',
        role_summary: 'placeholder',
        core_competencies: [{ id: 'comp-1', name: 'Product sense', description: 'placeholder', confidence: 'inferred' }],
      },
      weeks: [
        { week: 'Week 1', focus: 'DSA foundations', topics: [{ title: 'Blind 75 arrays', detail: 'Solve 15 problems', reason: 'General interview prep', source: 'prerequisite', module_ids: ['dsa-arrays'] }] },
        { week: 'Week 2', focus: 'DSA continued', topics: [{ title: 'Blind 75 trees', detail: 'Solve 15 problems', reason: 'General interview prep', source: 'prerequisite', module_ids: ['dsa-trees'] }] },
        { week: 'Week 3', focus: 'System design', topics: [{ title: 'HLD practice', detail: 'Design a URL shortener', reason: 'General interview prep', source: 'prerequisite', module_ids: ['hld-fundamentals'] }] },
        { week: 'Week 4', focus: 'Behavioral', topics: [{ title: 'STAR stories', detail: 'Prepare 6 stories', reason: 'General interview prep', source: 'prerequisite' }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /orphan|competency_id|gap_id|provenance|traceable/i);
  });
});

describe('Scenario 2: Interaction Designer -> aspiring Interaction Designer', () => {
  test('design craft / portfolio / research competencies pass validation', () => {
    const plan = basePlan({
      competency_profile: {
        role_title: 'Interaction Designer',
        role_summary: 'Designs interaction patterns and flows, backed by research and a strong portfolio.',
        role_family: 'design',
        core_competencies: [
          { id: 'comp-1', name: 'Interaction & flow design craft', description: 'Prototyping, flows, patterns', confidence: 'inferred' },
          { id: 'comp-2', name: 'User research literacy', description: 'Framing and running lightweight research', confidence: 'inferred' },
        ],
        portfolio_or_project_expectations: 'A case-study-driven portfolio showing process, not just visuals.',
      },
      gaps: [
        { id: 'gap-1', competency_id: 'comp-1', competency: 'Interaction & flow design craft', current_evidence: 'Portfolio lacks process depth', target_expectation: 'Case studies with problem framing + iteration', severity: 'high', reason: 'Portfolio is the primary hiring signal for this role', evidence_source: 'audit weakest_areas', addressable_in_30_days: true },
      ],
      weeks: [
        { week: 'Week 1', focus: 'Portfolio audit', topics: [{ title: 'Rework one case study', detail: 'Add problem framing + iteration', reason: 'Closes gap-1', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-1' }] },
        { week: 'Week 2', focus: 'Research literacy', topics: [{ title: 'Run a lightweight usability test', detail: 'Document findings', reason: 'Addresses comp-2', source: 'candidate_gap', competency_id: 'comp-2' }] },
        { week: 'Week 3', focus: 'Craft practice', topics: [{ title: 'Prototype 2 interaction patterns', detail: 'Figma prototypes with rationale', reason: 'Demonstrates comp-1', source: 'candidate_gap', competency_id: 'comp-1' }] },
        { week: 'Week 4', focus: 'Presentation', topics: [{ title: 'Rehearse a portfolio walkthrough', detail: '15-minute presentation', reason: 'Common hiring-process format', source: 'hiring_process', competency_id: 'comp-1' }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'Interaction Designer');
    assert.equal(result.ok, true, result.reason);
  });
});

describe('Scenario 3: Designer -> aspiring ML Engineer', () => {
  test('python/math/ml/coding topics are valid when justified by the competency profile', () => {
    const plan = basePlan({
      competency_profile: {
        role_title: 'ML Engineer',
        role_summary: 'Builds and ships ML models and the pipelines around them.',
        role_family: 'engineering',
        core_competencies: [
          { id: 'comp-1', name: 'Python & applied ML', description: 'Model building, evaluation, deployment', tools_or_domain_knowledge: ['Python', 'scikit-learn', 'PyTorch'], confidence: 'inferred' },
          { id: 'comp-2', name: 'Data structures & algorithms', description: 'Coding proficiency expected in ML engineering interviews', confidence: 'inferred' },
          { id: 'comp-3', name: 'Applied mathematics', description: 'Linear algebra, probability, statistics for ML', confidence: 'inferred' },
        ],
      },
      gaps: [
        { id: 'gap-1', competency_id: 'comp-1', competency: 'Python & applied ML', current_evidence: 'No ML/Python evidence — design background', target_expectation: 'Can build and evaluate a basic model end to end', severity: 'high', reason: 'Foundational for the target role', evidence_source: 'audit profile.domain', addressable_in_30_days: true },
        { id: 'gap-2', competency_id: 'comp-2', competency: 'Data structures & algorithms', current_evidence: 'No coding-interview evidence', target_expectation: 'Comfortable with standard coding rounds', severity: 'medium', reason: 'ML engineering interviews still include DSA rounds at most companies', evidence_source: 'company hiring process norms', addressable_in_30_days: true },
      ],
      weeks: [
        { week: 'Week 1', focus: 'Python + ML basics', topics: [{ title: 'Build a basic classifier end to end', detail: 'scikit-learn on a public dataset', reason: 'Closes gap-1', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-1' }] },
        { week: 'Week 2', focus: 'Math foundations', topics: [{ title: 'Linear algebra + probability refresher', detail: 'Focus on what ML interviews test', reason: 'Addresses comp-3', source: 'candidate_gap', competency_id: 'comp-3' }] },
        { week: 'Week 3', focus: 'Coding practice', topics: [{ title: 'Array & string coding problems', detail: 'Timed practice', reason: 'Closes gap-2 — ML engineering interviews include DSA', source: 'candidate_gap', competency_id: 'comp-2', gap_id: 'gap-2', module_ids: ['dsa-arrays', 'dsa-strings'] }] },
        { week: 'Week 4', focus: 'Deployment basics', topics: [{ title: 'Deploy a model behind a simple API', detail: 'End-to-end pipeline demo', reason: 'Demonstrates comp-1 in a portfolio-ready way', source: 'candidate_gap', competency_id: 'comp-1' }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'ML Engineer');
    assert.equal(result.ok, true, result.reason);
  });
});

describe('Scenario 4: Software Engineer -> aspiring Engineering Manager', () => {
  test('leadership/execution/hiring competencies pass, not default LeetCode', () => {
    const plan = basePlan({
      competency_profile: {
        role_title: 'Engineering Manager',
        role_summary: 'Leads a team: hiring, execution, technical ownership, stakeholder management.',
        role_family: 'people management',
        core_competencies: [
          { id: 'comp-1', name: 'People leadership', description: '1:1s, growth, performance management', confidence: 'inferred' },
          { id: 'comp-2', name: 'Execution & delivery ownership', description: 'Planning, prioritization, cross-team delivery', confidence: 'inferred' },
          { id: 'comp-3', name: 'Hiring & team building', description: 'Interviewing, hiring bar, ramping new hires', confidence: 'inferred' },
        ],
      },
      gaps: [
        { id: 'gap-1', competency_id: 'comp-1', competency: 'People leadership', current_evidence: 'No direct-report or mentoring evidence', target_expectation: 'Can describe managing/growing at least one engineer', severity: 'high', reason: 'Core EM competency, no current evidence', evidence_source: 'audit weakest_areas', addressable_in_30_days: true },
      ],
      weeks: [
        { week: 'Week 1', focus: 'Leadership narrative', topics: [{ title: 'Draft leadership/mentoring stories', detail: 'From informal mentoring or tech-lead work', reason: 'Closes gap-1', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-1' }] },
        { week: 'Week 2', focus: 'Execution frameworks', topics: [{ title: 'Practice a planning/prioritization case', detail: 'Roadmap a hypothetical quarter', reason: 'Addresses comp-2', source: 'candidate_gap', competency_id: 'comp-2' }] },
        { week: 'Week 3', focus: 'Hiring bar', topics: [{ title: 'Shadow or study a hiring rubric', detail: 'Understand what EM interview loops assess', reason: 'Addresses comp-3', source: 'hiring_process', competency_id: 'comp-3' }] },
        { week: 'Week 4', focus: 'Mocks', topics: [{ title: 'Run 2 EM-style mock interviews', detail: 'Leadership + execution scenarios', reason: 'Rehearsal', source: 'hiring_process', competency_id: 'comp-1' }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'Engineering Manager');
    assert.equal(result.ok, true, result.reason);
  });

  test('defaulting to LeetCode-only prep with no leadership provenance is rejected', () => {
    const plan = basePlan({
      competency_profile: {
        role_title: 'Engineering Manager',
        role_summary: 'placeholder',
        core_competencies: [{ id: 'comp-1', name: 'People leadership', description: 'placeholder', confidence: 'inferred' }],
      },
      weeks: [
        { week: 'Week 1', focus: 'DSA', topics: [{ title: 'Arrays & hashing', detail: '', reason: 'Standard prep', source: 'prerequisite', module_ids: ['dsa-arrays'] }] },
        { week: 'Week 2', focus: 'DSA', topics: [{ title: 'Trees & graphs', detail: '', reason: 'Standard prep', source: 'prerequisite', module_ids: ['dsa-trees', 'dsa-graphs'] }] },
        { week: 'Week 3', focus: 'DSA', topics: [{ title: 'Dynamic programming', detail: '', reason: 'Standard prep', source: 'prerequisite', module_ids: ['dsa-dp'] }] },
        { week: 'Week 4', focus: 'System design', topics: [{ title: 'HLD practice', detail: '', reason: 'Standard prep', source: 'prerequisite', module_ids: ['hld-fundamentals'] }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'Engineering Manager');
    assert.equal(result.ok, false);
  });
});

describe('Scenario 5: Backend Engineer -> aspiring Backend Engineer', () => {
  test('DSA/system design legitimately appear when justified by competency/gap evidence', () => {
    const plan = basePlan({
      competency_profile: {
        role_title: 'Backend Engineer',
        role_summary: 'Builds and scales backend services.',
        role_family: 'engineering',
        core_competencies: [
          { id: 'comp-1', name: 'Data structures & algorithms', description: 'Coding-round proficiency', confidence: 'stated_requirement' },
          { id: 'comp-2', name: 'System design', description: 'Designing scalable backend systems', confidence: 'stated_requirement' },
        ],
      },
      gaps: [
        { id: 'gap-1', competency_id: 'comp-1', competency: 'Data structures & algorithms', current_evidence: 'Strong on the job, untested under interview conditions', target_expectation: 'Solves medium problems within 30 minutes', severity: 'medium', reason: 'Target company runs 2 DSA rounds', evidence_source: 'target company hiring process', addressable_in_30_days: true },
      ],
      weeks: [
        { week: 'Week 1', focus: 'DSA foundations', topics: [{ title: 'Arrays & hashing practice', detail: '15 timed problems', reason: 'Closes gap-1', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-1', module_ids: ['dsa-arrays'] }] },
        { week: 'Week 2', focus: 'DSA depth', topics: [{ title: 'Trees & graphs practice', detail: 'Blind 75 subset', reason: 'Closes gap-1', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-1', module_ids: ['dsa-trees', 'dsa-graphs'] }] },
        { week: 'Week 3', focus: 'System design', topics: [{ title: 'Design a rate limiter', detail: 'Full 45-min structure', reason: 'Addresses comp-2', source: 'job_requirement', competency_id: 'comp-2', module_ids: ['hld-fundamentals'] }] },
        { week: 'Week 4', focus: 'Mocks', topics: [{ title: 'Run 2 mock loops', detail: 'DSA + system design', reason: 'Rehearsal', source: 'hiring_process', competency_id: 'comp-1' }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'Backend Engineer');
    assert.equal(result.ok, true, result.reason);
  });
});

describe('Scenario 6: irrelevant / malformed roadmap fixture', () => {
  test('rejects a plan missing roadmap_schema_version', () => {
    const plan = basePlan({});
    // @ts-expect-error deliberately corrupting the fixture
    delete plan.roadmap_schema_version;
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /schema_version/);
  });

  test('rejects a plan with fewer than 4 weeks', () => {
    const plan = basePlan({});
    plan.weeks = plan.weeks.slice(0, 3);
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /4 weeks/);
  });

  test('rejects a gap that references an undeclared competency_id', () => {
    const plan = basePlan({
      gaps: [{ id: 'gap-1', competency_id: 'comp-does-not-exist', competency: 'X', current_evidence: 'x', target_expectation: 'x', severity: 'low', reason: 'x', evidence_source: 'x', addressable_in_30_days: true }],
    });
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /competency_id/);
  });

  test('rejects a topic that references an undeclared gap_id', () => {
    const plan = basePlan({
      weeks: [
        { week: 'Week 1', focus: 'f1', topics: [{ title: 't1', detail: 'd1', reason: 'r1', source: 'candidate_gap', competency_id: 'comp-1', gap_id: 'gap-does-not-exist' }] },
        { week: 'Week 2', focus: 'f2', topics: [{ title: 't2', detail: 'd2', reason: 'r2', source: 'candidate_gap', competency_id: 'comp-1' }] },
        { week: 'Week 3', focus: 'f3', topics: [{ title: 't3', detail: 'd3', reason: 'r3', source: 'candidate_gap', competency_id: 'comp-1' }] },
        { week: 'Week 4', focus: 'f4', topics: [{ title: 't4', detail: 'd4', reason: 'r4', source: 'candidate_gap', competency_id: 'comp-1' }] },
      ],
    });
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /gap_id/);
  });

  test('rejects a plan whose topics are mostly untraceable even without module references', () => {
    const untraceableWeek = { week: 'Week X', focus: 'f', topics: [{ title: 't', detail: 'd', reason: 'r', source: 'prerequisite' as const }] };
    const plan = basePlan({
      weeks: [
        { week: 'Week 1', focus: 'f1', topics: [{ title: 't1', detail: 'd1', reason: 'r1', source: 'candidate_gap', competency_id: 'comp-1' }] },
        untraceableWeek,
        untraceableWeek,
        untraceableWeek,
      ],
    });
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /trace/i);
  });

  test('rejects a plan with an empty core_competencies list', () => {
    const plan = basePlan({
      competency_profile: { role_title: 'Product Manager', role_summary: 'x', core_competencies: [] },
    });
    const result = validateRoadmapPlan(plan, 'Product Manager');
    assert.equal(result.ok, false);
    assert.match(result.reason ?? '', /core_competencies/);
  });

  test('a fully valid plan is not rejected (control case)', () => {
    const plan = basePlan({});
    const result = validateRoadmapPlan(plan, 'Placeholder Role');
    assert.equal(result.ok, true, result.reason);
  });
});
