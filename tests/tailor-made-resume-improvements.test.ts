import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTailorMadeImprovementPlan,
  sanitizeMatchSummary,
  validateJdGapEvidence,
  validatePersonalProjectProposals,
  validateResumeEvidence,
  type JdGapEvidence,
  type RawWorkBulletCandidate,
  type ResumeBulletEvidence,
} from '../lib/tailorMadeResume.ts';
import {
  buildPlannedBullets,
  finalizeReviewedBullets,
  projectedScoreForReviewedBullets,
  validateReviewedBulletsAgainstPlan,
} from '../lib/matchPlan.ts';
import { enforceTargetStateResumeRouting, type ProjectTransformation, type RewrittenResume } from '../lib/ai.ts';

const resumeText = `
Walmart
- Built Walmart Returns eligibility and refund workflows with Kafka event processing architecture.

Athenahealth
- Designed patient claims APIs with Java microservices.
- Reduced appointment scheduling latency with Redis caching.
- Automated clinical billing reconciliation with PostgreSQL batch processing.
`;

const evidence: ResumeBulletEvidence[] = [
  {
    id: 'walmart_returns_1',
    section: 'experience',
    employer_or_project: 'Walmart',
    original_bullet: 'Built Walmart Returns eligibility and refund workflows with Kafka event processing architecture.',
    business_domain_terms: ['Walmart Returns', 'eligibility', 'refund workflows'],
    system_context_terms: ['event processing'],
    technologies: ['Kafka'],
    architecture_terms: ['architecture'],
  },
  {
    id: 'athena_claims_1',
    section: 'experience',
    employer_or_project: 'Athenahealth',
    original_bullet: 'Designed patient claims APIs with Java microservices.',
    business_domain_terms: ['patient claims'],
    system_context_terms: ['APIs'],
    technologies: ['Java'],
    architecture_terms: ['microservices'],
  },
  {
    id: 'athena_scheduling_1',
    section: 'experience',
    employer_or_project: 'Athenahealth',
    original_bullet: 'Reduced appointment scheduling latency with Redis caching.',
    business_domain_terms: ['appointment scheduling'],
    system_context_terms: ['latency'],
    technologies: ['Redis'],
    architecture_terms: ['caching'],
  },
  {
    id: 'athena_billing_1',
    section: 'experience',
    employer_or_project: 'Athenahealth',
    original_bullet: 'Automated clinical billing reconciliation with PostgreSQL batch processing.',
    business_domain_terms: ['clinical billing'],
    system_context_terms: ['reconciliation'],
    technologies: ['PostgreSQL'],
    architecture_terms: ['batch processing'],
  },
];

const gaps: JdGapEvidence[] = [
  {
    id: 'gap_scale',
    requirement: 'Production workflow ownership at scale',
    support: 'supported',
    source_bullet_ids: evidence.map((item) => item.id),
    domain_terms: [],
  },
  {
    id: 'gap_hr',
    requirement: 'HR onboarding and employee-management workflows',
    support: 'unsupported',
    source_bullet_ids: [],
    domain_terms: ['HR onboarding', 'employee management'],
  },
];

function candidate(
  source: ResumeBulletEvidence,
  scoreGain: number,
  rewritten = source.original_bullet,
): RawWorkBulletCandidate {
  return {
    source_bullet_id: source.id,
    rewritten_bullet: rewritten,
    why_it_is_stronger: `Adds ${scoreGain} points of supported specificity.`,
    matched_gap_ids: ['gap_scale'],
    score_gain: scoreGain,
  };
}

function plan(currentScore: number, candidates: RawWorkBulletCandidate[], positioningCeiling = 100) {
  return buildTailorMadeImprovementPlan({
    currentScore,
    positioningCeiling,
    resumeText,
    resumeEvidence: evidence,
    jdGaps: gaps,
    candidates,
  });
}

describe('Tailor-Made Resume deterministic improvement planning', () => {
  test('Test A — score-68 Walmart Returns uses transferable architecture without copying HRIS context', () => {
    const scenarioGaps: JdGapEvidence[] = [
      {
        id: 'gap_hris',
        requirement: 'Build employee-management workflows for an HRIS team',
        category: 'employer_team_business_domain',
        routing: 'jd_business_domain_context',
        support: 'unsupported',
        source_bullet_ids: [],
        domain_terms: ['HRIS', 'employee management'],
      },
      {
        id: 'gap_state_machine',
        requirement: 'State-machine workflow orchestration',
        category: 'architecture_system_design',
        routing: 'transferable_architecture',
        support: 'supported',
        source_bullet_ids: ['walmart_returns_1'],
        domain_terms: [],
        transferable_terms: ['state-machine', 'workflow orchestration'],
      },
      {
        id: 'gap_immutable_events',
        requirement: 'Immutable event-driven microservices',
        category: 'architecture_system_design',
        routing: 'transferable_architecture',
        support: 'supported',
        source_bullet_ids: ['walmart_returns_1'],
        domain_terms: [],
        transferable_terms: ['immutable events', 'event-driven microservices'],
      },
    ];
    const badEmploymentCandidate = candidate(
      evidence[0],
      20,
      'Built HRIS employee management workflows with Kafka event processing architecture for Walmart Returns eligibility and refund workflows.',
    );
    badEmploymentCandidate.matched_gap_ids = ['gap_state_machine'];
    const goodEmploymentCandidate = candidate(
      evidence[0],
      7,
      'Designed state-machine-driven Walmart Returns eligibility and refund workflows using immutable Kafka events across event-processing microservices architecture.',
    );
    goodEmploymentCandidate.matched_gap_ids = ['gap_state_machine', 'gap_immutable_events'];
    const result = buildTailorMadeImprovementPlan({
      currentScore: 68,
      positioningCeiling: 82,
      resumeText,
      resumeEvidence: evidence,
      jdGaps: scenarioGaps,
      candidates: [badEmploymentCandidate, goodEmploymentCandidate],
    });
    assert.equal(result.work_bullet_improvements.length, 1);
    assert.equal(result.work_bullet_improvements[0].rewritten_bullet, goodEmploymentCandidate.rewritten_bullet);
    assert.doesNotMatch(result.work_bullet_improvements[0].rewritten_bullet, /HRIS|employee management/i);

    const summary = sanitizeMatchSummary(
      'Strong fit for HRIS and employee-management systems. The role emphasizes state-machine orchestration and immutable events.',
      scenarioGaps,
    );
    assert.doesNotMatch(summary, /HRIS|employee.management/i);
    assert.match(summary, /state-machine|immutable events/i);

    const exactResume = `Walmart\n- Designed Walmart Returns eligibility and refunds with Spring Boot microservices and Kafka services.\n- Built Walmart Returns label generation workflow services with Spring Boot retry handling.\n- Scaled Walmart Returns event processing through Kafka consumer services.`;
    const exactEvidence: ResumeBulletEvidence[] = [
      {
        id: 'returns_core',
        section: 'experience',
        employer_or_project: 'Walmart',
        original_bullet: 'Designed Walmart Returns eligibility and refunds with Spring Boot microservices and Kafka services.',
        business_domain_terms: ['Walmart Returns', 'eligibility', 'refunds'],
        system_context_terms: ['services'],
        technologies: ['Spring Boot', 'Kafka'],
        architecture_terms: ['microservices'],
      },
      {
        id: 'returns_labels',
        section: 'experience',
        employer_or_project: 'Walmart',
        original_bullet: 'Built Walmart Returns label generation workflow services with Spring Boot retry handling.',
        business_domain_terms: ['Walmart Returns', 'label generation'],
        system_context_terms: ['retry handling'],
        technologies: ['Spring Boot'],
        architecture_terms: ['workflow services'],
      },
      {
        id: 'returns_events',
        section: 'experience',
        employer_or_project: 'Walmart',
        original_bullet: 'Scaled Walmart Returns event processing through Kafka consumer services.',
        business_domain_terms: ['Walmart Returns'],
        system_context_terms: ['event processing'],
        technologies: ['Kafka'],
        architecture_terms: ['consumer services'],
      },
    ];
    const exactGaps: JdGapEvidence[] = [
      scenarioGaps[0],
      { ...scenarioGaps[1], source_bullet_ids: ['returns_core', 'returns_labels'] },
      { ...scenarioGaps[2], source_bullet_ids: ['returns_core', 'returns_events'] },
    ];
    const exactCandidates: RawWorkBulletCandidate[] = [
      {
        source_bullet_id: 'returns_core',
        rewritten_bullet: 'Designed state-machine-driven Walmart Returns eligibility and refunds across Spring Boot microservices, coordinating services with immutable Kafka events.',
        why_it_is_stronger: 'Makes supported workflow and event architecture explicit.',
        matched_gap_ids: ['gap_state_machine', 'gap_immutable_events'],
        score_gain: 5,
      },
      {
        source_bullet_id: 'returns_labels',
        rewritten_bullet: 'Built state-machine-driven Walmart Returns label generation workflow services with Spring Boot retry handling.',
        why_it_is_stronger: 'Clarifies orchestration and reliability in the real returns workflow.',
        matched_gap_ids: ['gap_state_machine'],
        score_gain: 4,
      },
      {
        source_bullet_id: 'returns_events',
        rewritten_bullet: 'Scaled Walmart Returns event processing through Kafka consumer services using immutable event transitions.',
        why_it_is_stronger: 'Clarifies the supported event-driven design.',
        matched_gap_ids: ['gap_immutable_events'],
        score_gain: 3,
      },
    ];
    const exactPlan = buildTailorMadeImprovementPlan({
      currentScore: 68,
      positioningCeiling: 82,
      resumeText: exactResume,
      resumeEvidence: exactEvidence,
      jdGaps: exactGaps,
      candidates: exactCandidates,
    });
    assert.equal(exactPlan.projected_score, 80);
    assert.equal(exactPlan.work_bullet_improvements.length, 3);
    assert.equal(new Set(exactPlan.work_bullet_improvements.map((item) => item.source_bullet_id)).size, 3);
    const reviewedPlan = buildPlannedBullets([], exactPlan.work_bullet_improvements, []);
    const exported = enforceTargetStateResumeRouting(
      {
        name: 'Candidate',
        contact: '',
        headline: 'Engineer',
        summary: '',
        skills: [],
        experience: [{ company: 'Walmart', role: 'Engineer', dates: '', bullets: exactEvidence.map((item) => item.original_bullet) }],
        projects: [],
        education: [],
        certifications: [],
      },
      { bullets: reviewedPlan },
    );
    assert.equal(exported.experience[0].bullets.length, 3);
    assert.doesNotMatch(exported.experience[0].bullets.join(' '), /HRIS|employee management/i);
    assert.match(exported.experience[0].bullets.join(' '), /state-machine|immutable/i);
    assert.equal(exported.projects.length, 0, 'transferable architecture must not be routed only to POCs');

    const wronglyRoutedDomainPoc: ProjectTransformation = {
      project_name: 'HRIS Onboarding POC',
      source_experience: 'No supporting employment evidence — proposed standalone POC',
      target_gap: scenarioGaps[0].requirement,
      recommended_extension: 'Proposed employee onboarding workflow.',
      skills_to_apply: ['Workflow orchestration'],
      proof_required: ['Working demo'],
      future_resume_bullets: ['[Proposed — not yet completed] Build an HRIS onboarding workflow.'],
      target_gap_id: 'gap_hris',
      target_gap_ids: ['gap_hris'],
      project_status: 'proposed_not_completed',
    };
    assert.deepEqual(
      validatePersonalProjectProposals([wronglyRoutedDomainPoc], scenarioGaps, evidence),
      [],
      'JD business domain must not be converted into a Personal Project',
    );
  });

  test('Test B — absent Cassandra becomes a neutral proposed Personal Project and adds no score', () => {
    const cassandraGap: JdGapEvidence = {
      id: 'gap_cassandra',
      requirement: 'Production Cassandra data modelling',
      category: 'concrete_technology',
      routing: 'unsupported_concrete_technology',
      support: 'unsupported',
      source_bullet_ids: [],
      domain_terms: [],
      concrete_technology_terms: ['Cassandra'],
    };
    const proposal: ProjectTransformation = {
      project_name: 'High-Volume Event Store',
      source_experience: 'No supporting employment evidence — proposed standalone POC',
      target_gap: cassandraGap.requirement,
      recommended_extension: 'Proposed Cassandra-backed event store for high-write order updates.',
      skills_to_apply: ['Cassandra'],
      proof_required: ['Repository and load-test evidence'],
      future_resume_bullets: [
        '[Proposed — not yet completed] Build a Cassandra-backed high-volume event store with partition-key and replication tests.',
      ],
      target_gap_id: cassandraGap.id,
      target_gap_ids: [cassandraGap.id],
      project_status: 'proposed_not_completed',
    };
    const validated = validatePersonalProjectProposals([proposal], [cassandraGap], evidence);
    assert.equal(validated.length, 1);
    const workPlan = buildTailorMadeImprovementPlan({
      currentScore: 68,
      positioningCeiling: 80,
      resumeText,
      resumeEvidence: evidence,
      jdGaps: [cassandraGap],
      candidates: [],
    });
    assert.equal(workPlan.projected_score, 68, 'an uncompleted POC never raises the current projected score');

    const planned = buildPlannedBullets([], [], validated);
    const modelOutput: RewrittenResume = {
      name: 'Candidate',
      contact: '',
      headline: 'Engineer',
      summary: '',
      skills: [],
      experience: [{ company: 'Walmart', role: 'Engineer', dates: '', bullets: [evidence[0].original_bullet] }],
      projects: [],
      education: [],
      certifications: [],
    };
    const routed = enforceTargetStateResumeRouting(modelOutput, { bullets: planned });
    assert.doesNotMatch(routed.experience[0].bullets.join(' '), /Cassandra/i);
    assert.equal(routed.projects.length, 1);
    assert.match(routed.projects[0].name, /Proposed.*High-Volume Event Store/i);
    assert.match(routed.projects[0].bullets.join(' '), /Cassandra/i);
  });

  test('Test C — architecture stays in real work while Cassandra and Go share one coherent POC', () => {
    const mixedGaps: JdGapEvidence[] = [
      {
        id: 'state',
        requirement: 'State-machine architecture',
        category: 'architecture_system_design',
        routing: 'transferable_architecture',
        support: 'supported',
        source_bullet_ids: ['walmart_returns_1'],
        domain_terms: [],
        transferable_terms: ['state-machine'],
      },
      {
        id: 'idempotency',
        requirement: 'Idempotent event processing',
        category: 'reliability_scale_performance',
        routing: 'supported_work_evidence',
        support: 'supported',
        source_bullet_ids: ['walmart_returns_1'],
        domain_terms: [],
        transferable_terms: ['idempotency'],
      },
      ...(['Cassandra', 'Go'] as const).map((technology) => ({
        id: technology.toLowerCase(),
        requirement: `${technology} production experience`,
        category: 'concrete_technology' as const,
        routing: 'unsupported_concrete_technology' as const,
        support: 'unsupported' as const,
        source_bullet_ids: [],
        domain_terms: [],
        concrete_technology_terms: [technology],
      })),
    ];
    const architectureCandidate = candidate(
      evidence[0],
      8,
      'Designed idempotent, state-machine-driven Walmart Returns eligibility and refund workflows with Kafka event processing architecture.',
    );
    architectureCandidate.matched_gap_ids = ['state', 'idempotency'];
    const workPlan = buildTailorMadeImprovementPlan({
      currentScore: 68,
      positioningCeiling: 80,
      resumeText,
      resumeEvidence: evidence,
      jdGaps: mixedGaps,
      candidates: [architectureCandidate],
    });
    assert.equal(workPlan.work_bullet_improvements.length, 1);
    assert.match(workPlan.work_bullet_improvements[0].rewritten_bullet, /state-machine|idempotent/i);
    assert.doesNotMatch(workPlan.work_bullet_improvements[0].rewritten_bullet, /Cassandra|\bGo\b/i);

    const combinedPoc: ProjectTransformation = {
      project_name: 'High-Volume Event Store Service',
      source_experience: 'No supporting employment evidence — proposed standalone POC',
      target_gap: 'Cassandra and Go production evidence',
      recommended_extension: 'Proposed Go service backed by Cassandra for high-write event updates.',
      skills_to_apply: ['Go', 'Cassandra'],
      proof_required: ['Repository', 'Load-test report'],
      future_resume_bullets: [
        '[Proposed — not yet completed] Build one Go service using Cassandra partitioning and replication for high-volume events.',
      ],
      target_gap_id: 'cassandra',
      target_gap_ids: ['cassandra', 'go'],
      project_status: 'proposed_not_completed',
    };
    assert.equal(validatePersonalProjectProposals([combinedPoc], mixedGaps, evidence).length, 1);
  });

  test('Test D — one improvement moves 78 to 81, so exactly one is selected', () => {
    const result = plan(78, [candidate(evidence[0], 3), candidate(evidence[1], 2)]);
    assert.equal(result.projected_score, 81);
    assert.equal(result.target_reached, true);
    assert.equal(result.work_bullet_improvements.length, 1);
  });

  test('Test E — score 68 requires exactly three improvements from three source bullets to reach 80', () => {
    const result = plan(68, [candidate(evidence[0], 5), candidate(evidence[1], 4), candidate(evidence[2], 3)]);
    assert.equal(result.projected_score, 80);
    assert.equal(result.work_bullet_improvements.length, 3);
    assert.equal(new Set(result.work_bullet_improvements.map((item) => item.source_bullet_id)).size, 3);
  });

  test('Test F — three truthful improvements only reach 77, so stop at three and report 77', () => {
    const result = plan(65, [
      candidate(evidence[0], 5),
      candidate(evidence[1], 4),
      candidate(evidence[2], 3),
      candidate(evidence[3], 2),
    ]);
    assert.equal(result.projected_score, 77);
    assert.equal(result.target_reached, false);
    assert.equal(result.work_bullet_improvements.length, 3);
  });

  test('Test G — two candidates for one source choose only the highest-impact rewrite', () => {
    const weak = candidate(evidence[0], 2);
    const strong = candidate(
      evidence[0],
      7,
      'Owned Walmart Returns eligibility and refund workflows using Kafka event processing architecture.',
    );
    const result = plan(70, [weak, strong]);
    assert.equal(result.work_bullet_improvements.length, 1);
    assert.equal(result.work_bullet_improvements[0].score_gain, 7);
    assert.equal(result.work_bullet_improvements[0].rewritten_bullet, strong.rewritten_bullet);
  });

  test('Test H — Accept/Edit/Reject score and export use only reviewed non-rejected changes', () => {
    const improvements = plan(68, [
      candidate(
        evidence[0],
        7,
        'Owned Walmart Returns eligibility and refund workflows with Kafka event processing architecture.',
      ),
      candidate(
        evidence[1],
        5,
        'Owned patient claims APIs across Java microservices.',
      ),
    ]);
    const planned = buildPlannedBullets([], improvements.work_bullet_improvements, []);
    const reviewed = planned.map((item, index) => ({
      ...item,
      decision: index === 0 ? ('edited' as const) : ('rejected' as const),
      proposed: index === 0 ? `${item.proposed} Ensured safe replay behavior.` : item.proposed,
    }));
    assert.equal(projectedScoreForReviewedBullets(68, reviewed), 75);
    const accepted = finalizeReviewedBullets(reviewed);
    assert.equal(accepted.length, 1);
    assert.equal(accepted[0].proposed, reviewed[0].proposed);

    const modelOutput: RewrittenResume = {
      name: 'Candidate',
      contact: '',
      headline: 'Engineer',
      summary: '',
      skills: [],
      experience: [
        { company: 'Walmart', role: 'Engineer', dates: '', bullets: [evidence[0].original_bullet] },
        { company: 'Athenahealth', role: 'Engineer', dates: '', bullets: [evidence[1].original_bullet] },
      ],
      projects: [],
      education: [],
      certifications: [],
    };
    const routed = enforceTargetStateResumeRouting(modelOutput, { bullets: accepted });
    assert.ok(routed.experience[0].bullets.includes(reviewed[0].proposed));
    assert.ok(routed.experience[1].bullets.includes(evidence[1].original_bullet));
    assert.ok(!routed.experience[1].bullets.includes(reviewed[1].proposed));
  });

  test('evidence and gap validators reject untraceable bullets and supported gaps without a verified source', () => {
    const verified = validateResumeEvidence(
      [...evidence, { ...evidence[0], id: 'invented', original_bullet: 'Invented evidence.' }],
      resumeText,
    );
    assert.equal(verified.length, evidence.length);
    const verifiedGaps = validateJdGapEvidence(
      [...gaps, { id: 'bad', requirement: 'Bad', support: 'supported', source_bullet_ids: ['missing'], domain_terms: [] }],
      verified,
    );
    assert.equal(verifiedGaps.length, gaps.length);
  });

  test('work rewrites preserve verified metrics and reject invented numbers', () => {
    const metricResume = 'Walmart\n- Processed 350M returns events per day with Kafka services.';
    const metricEvidence: ResumeBulletEvidence[] = [{
      id: 'metric_source',
      section: 'experience',
      employer_or_project: 'Walmart',
      original_bullet: 'Processed 350M returns events per day with Kafka services.',
      business_domain_terms: ['returns events'],
      system_context_terms: ['per day'],
      technologies: ['Kafka'],
      architecture_terms: ['services'],
      verified_metrics: ['350M'],
    }];
    const metricGap: JdGapEvidence = {
      id: 'scale',
      requirement: 'High-volume event processing',
      category: 'reliability_scale_performance',
      routing: 'supported_work_evidence',
      support: 'supported',
      source_bullet_ids: ['metric_source'],
      domain_terms: [],
      transferable_terms: ['event processing'],
    };
    const valid = buildTailorMadeImprovementPlan({
      currentScore: 75,
      resumeText: metricResume,
      resumeEvidence: metricEvidence,
      jdGaps: [metricGap],
      candidates: [{
        source_bullet_id: 'metric_source',
        rewritten_bullet: 'Scaled Kafka services to process 350M returns events per day.',
        why_it_is_stronger: 'Preserves the verified production metric.',
        matched_gap_ids: ['scale'],
        score_gain: 5,
      }],
    });
    assert.equal(valid.work_bullet_improvements.length, 1);
    const invented = buildTailorMadeImprovementPlan({
      currentScore: 75,
      resumeText: metricResume,
      resumeEvidence: metricEvidence,
      jdGaps: [metricGap],
      candidates: [{
        source_bullet_id: 'metric_source',
        rewritten_bullet: 'Scaled Kafka services to process 500M returns events per day.',
        why_it_is_stronger: 'Invents a larger number.',
        matched_gap_ids: ['scale'],
        score_gain: 8,
      }],
    });
    assert.equal(invented.work_bullet_improvements.length, 0);
  });

  test('review validation rejects missing, duplicate, or multi-value source bullet IDs', () => {
    const improvements = plan(65, [candidate(evidence[0], 6), candidate(evidence[1], 5)]);
    const planned = buildPlannedBullets([], improvements.work_bullet_improvements, []);
    assert.equal(validateReviewedBulletsAgainstPlan(planned, planned)?.length, 2);

    const missingId = planned.map((item, index) =>
      index === 0 ? { ...item, source_bullet_id: undefined } : item,
    );
    assert.equal(validateReviewedBulletsAgainstPlan(missingId, missingId), null);

    const duplicateId = planned.map((item, index) =>
      index === 1 ? { ...item, source_bullet_id: planned[0].source_bullet_id } : item,
    );
    assert.equal(validateReviewedBulletsAgainstPlan(duplicateId, duplicateId), null);

    const multiValueId = planned.map((item, index) =>
      index === 0 ? { ...item, source_bullet_id: 'exp_1,exp_2' } : item,
    );
    assert.equal(validateReviewedBulletsAgainstPlan(multiValueId, multiValueId), null);
  });

  test('historical stored POCs without new routing metadata still export through the legacy Personal Projects container', () => {
    const legacyPlanned = buildPlannedBullets([], [], [{
      source_experience: 'Standalone learning project',
      target_gap: 'Legacy gap',
      recommended_extension: 'Build a legacy POC',
      skills_to_apply: [],
      proof_required: [],
      future_resume_bullets: ['Legacy proposed POC bullet.'],
    }]);
    const routed = enforceTargetStateResumeRouting({
      name: 'Candidate',
      contact: '',
      headline: '',
      summary: '',
      skills: [],
      experience: [],
      projects: [],
      education: [],
      certifications: [],
    }, { bullets: legacyPlanned });
    assert.equal(routed.projects.length, 1);
    assert.match(routed.projects[0].name, /Proposed Personal Project/);
  });
});
