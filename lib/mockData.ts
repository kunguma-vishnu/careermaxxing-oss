/**
 * Demo mode — lets the app be exercised end-to-end without spending any model
 * tokens (useful while the free-tier quota is exhausted, or when the model
 * provider is failing). If a resume contains the sentinel below, EVERY AI
 * feature (scan, teach, audit, resume rewrite, LinkedIn/Naukri optimize,
 * portfolio, roadmap) returns canned data instead of calling the model, and
 * none of them spend a credit. Real rows are still written so History, titles,
 * diagrams, and the whole UI can be tested with zero LLM dependency.
 */
import type {
  MatchResult,
  TeachProject,
  AuditResult,
  RewrittenResume,
  LinkedInContent,
  PortalsContent,
  PortfolioContent,
  RoadmapPlanV2,
  RoadmapPlanV3,
  RoadmapPlanV4,
  RoadmapStrategy,
} from '@/lib/ai';
import {
  CURRENT_ROADMAP_SCHEMA_VERSION,
  CURRENT_ROADMAP_SCHEMA_VERSION_V3,
  CURRENT_ROADMAP_SCHEMA_VERSION_V4,
  WEEK_LABELS_V3,
  weekForDay,
  ROADMAP_DAYS_V3,
  MILESTONES_V4,
  PROJECT_BLOCK_COUNT_V4,
  projectBlockKey,
  projectBlockRange,
  type ProjectBlockV4,
  type ProjectDayV4,
} from '@/lib/roadmap/validate';
import { type RoleConfig, summarizeReadiness } from '@/lib/roadmap/roles';
import { getPracticeConfig } from '@/lib/roadmap/practiceConfig';

export const DEMO_SENTINEL = 'careermaxxing_demo';

export function isDemo(...texts: (string | null | undefined)[]): boolean {
  return texts.some((t) => (t ?? '').toLowerCase().includes(DEMO_SENTINEL));
}

export function mockMatch(): MatchResult {
  return {
    job_title: 'Backend Engineer',
    company: 'Roku',
    match_score: 82,
    summary:
      'Strong alignment on distributed systems, Java microservices, and AWS. Backend depth and scale are clear strengths. The main gaps are limited explicit Protobuf/WebSockets evidence and no stated experience with DynamoDB at the scale the role implies.',
    gaps: [
      { requirement: '8+ years building large-scale distributed systems', status: 'partial', note: 'Resume shows ~4 years; surface total scope and scale to close the gap.' },
      { requirement: 'Protobuf and WebSockets in production', status: 'missing', note: 'Mentioned as skills but not backed by a project. Add a concrete example if you have one.' },
    ],
    keywords_missing: ['Protobuf', 'WebSockets', 'eventual consistency', 'CAP theorem'],
    ats: {
      spelling: [{ found: 'servise', suggestion: 'service' }],
      issues: ['Add a dedicated Skills section header for cleaner ATS parsing.'],
    },
    bullets: [
      {
        original: 'Built a distributed payment reconciliation servise in Java handling 350M+ transactions/day.',
        rewritten: 'Architected a distributed payment reconciliation service in Java (Spring Boot) processing 350M+ transactions/day, reducing backend load by 99%.',
        rationale: 'Fixes the typo and quantifies the impact the JD cares about.',
      },
      {
        original: 'Deployed microservices on Kubernetes with Docker on AWS ECS.',
        rewritten: 'Designed and deployed containerized microservices on Kubernetes/Docker across AWS ECS behind ALB, matching the role’s cloud stack.',
        rationale: 'Mirrors the exact AWS services named in the posting.',
      },
      {
        original: 'Optimized MySQL queries cutting latency.',
        rewritten: 'Tuned Aurora MySQL queries, cutting p99 latency from 800ms to 120ms under production load.',
        rationale: 'Adds the concrete metric and names Aurora, a JD requirement.',
      },
    ],
    // Demo text mirrors the current writing spec (2026-07-16 tightened
    // length): target 120-160 words, hard max 180, <=5 short paragraphs, no
    // paragraph over 2 sentences, one evidence-backed trait (obsesses over
    // correctness under load), one self-directed upskilling mention (AWS
    // cert on their own time), one specific reason for applying (Roku's
    // device-scale streaming infra), no banned generic-AI phrases.
    cover_letter: {
      greeting: 'Dear Hiring Manager,',
      body: "I'm applying for the Backend Engineer role at Roku. I've spent the last few years building distributed systems in Java on AWS, most recently a payment reconciliation service that processes 350M+ transactions a day across multiple regions.\n\nI care a lot about correctness under load. The reconciliation service uses idempotent consumers and an append-only ledger because I couldn't accept a double-processed payment, even under retries or a partial outage.\n\nI recently earned my AWS Solutions Architect certification on my own time, mainly to push my infrastructure knowledge past what my day-to-day work required.\n\nRoku's device-scale streaming infrastructure is exactly the kind of high-throughput, latency-sensitive problem I want to keep working on next.",
      closing: "I'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu",
      full_text:
        "Dear Hiring Manager,\n\nI'm applying for the Backend Engineer role at Roku. I've spent the last few years building distributed systems in Java on AWS, most recently a payment reconciliation service that processes 350M+ transactions a day across multiple regions.\n\nI care a lot about correctness under load. The reconciliation service uses idempotent consumers and an append-only ledger because I couldn't accept a double-processed payment, even under retries or a partial outage.\n\nI recently earned my AWS Solutions Architect certification on my own time, mainly to push my infrastructure knowledge past what my day-to-day work required.\n\nRoku's device-scale streaming infrastructure is exactly the kind of high-throughput, latency-sensitive problem I want to keep working on next.\n\nI'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu",
    },
    // Added 2026-07-17 — same demo persona, exercises target_fit_analysis /
    // bullet_improvements / potential_match with zero model calls.
    target_fit_analysis: {
      target_role: 'Backend Engineer',
      target_company: 'Roku',
      target_team: 'Not stated',
      expected_level: 'Mid-to-senior (4-6 yrs)',
      current_experience_strength:
        'Strong. The reconciliation service and device API both show real production ownership at meaningful scale, matching the seniority this posting implies.',
      project_quality_assessment:
        'High. Both flagship projects show deliberate design trade-offs (idempotency, ledger design, backpressure) rather than surface-level feature work.',
      company_team_alignment:
        'Good directional fit. Roku operates at device/streaming scale, and the candidate\'s WebSocket device API experience maps closely to that problem space, though no Roku-specific team is named in the posting.',
      biggest_evidence_gaps: [
        'No explicit Protobuf or gRPC production experience evidenced, only listed as a skill.',
        'No stated experience operating at Roku\'s specific device fleet scale (100M+ vs the posting\'s implied range).',
      ],
    },
    // The current score is already above the Tailor-Made target, so the
    // deterministic minimum-improvement rule correctly selects zero work
    // bullet rewrites for this demo result.
    bullet_improvements: [],
    potential_match: null,
    // Shortlist-readiness redesign fields (2026-07-17) — demo score of 82
    // lands in the "strong" band (75-84), so this exercises bullet
    // improvements, cover letter, target-fit, AND a project transformation
    // (Tailor-made Resume eligible) with zero model calls.
    role_family: 'software_engineering',
    match_band: 'strong',
    major_gaps: [
      '8+ years building large-scale distributed systems not yet fully evidenced (resume shows ~4).',
      'No production Protobuf/WebSockets example, only listed as a skill.',
      'DynamoDB experience not shown at Roku\'s implied device-fleet scale.',
    ],
    ai_readiness: {
      status: 'basic_missing',
      note: 'No mention of using AI coding/review tooling in production workflows. Worth a line if it\'s true for you.',
    },
    proof_assignments: [],
    project_transformations: [
      {
        source_experience: 'No supporting employment evidence, so this is a proposed standalone POC',
        target_gap: 'No evidenced Protobuf production experience, only listed as a skill.',
        recommended_extension: 'Build a standalone Protobuf message-path POC with a benchmark against equivalent JSON encoding.',
        skills_to_apply: ['Protobuf', 'gRPC', 'WebSockets'],
        proof_required: ['A working Protobuf message schema + encoder/decoder', 'A before/after payload-size and latency benchmark', 'A short design note explaining the migration approach'],
        future_resume_bullets: [
          '[Proposed — not yet completed] Build a standalone Protobuf message-path POC and benchmark it against JSON payload size and encode/decode latency.',
        ],
        target_gap_id: 'gap_protobuf',
        project_status: 'proposed_not_completed',
      },
    ],
    resume_positioning_potential: 88,
    capability_potential_after_proof: 92,
    target_state_resume_eligible: true,
    resume_evidence: [],
    jd_gap_evidence: [
      {
        id: 'gap_protobuf',
        requirement: 'Production Protobuf experience',
        support: 'unsupported',
        source_bullet_ids: [],
        domain_terms: ['Protobuf'],
      },
    ],
    tailor_made_projected_score: 82,
    tailor_made_target_reached: true,
  };
}

const DEMO_DIAGRAMS = {
  class_diagram: [
    'classDiagram',
    'class PaymentService {',
    '  +reconcile(batch)',
    '}',
    'class Ledger {',
    '  +append(entry)',
    '}',
    'class KafkaConsumer',
    'PaymentService --> Ledger',
    'KafkaConsumer --> PaymentService',
  ].join('\n'),
  sequence_diagram: [
    'sequenceDiagram',
    'participant Client',
    'participant API',
    'participant DB',
    'Client->>API: POST /reconcile',
    'API->>DB: append ledger entry',
    'DB-->>API: ok',
    'API-->>Client: 200 OK',
  ].join('\n'),
  state_diagram: [
    'stateDiagram-v2',
    '[*] --> Pending',
    'Pending --> Processing',
    'Processing --> Settled',
    'Processing --> Failed',
    'Settled --> [*]',
  ].join('\n'),
};

export function mockTeach(): TeachProject[] {
  return [
    {
      project: 'Distributed Payment Reconciliation Service',
      hld: 'Ingest transaction events from Kafka, reconcile against an append-only ledger, and expose a REST API for status. Stateless service nodes behind an ALB; Aurora MySQL for the ledger, DynamoDB for idempotency keys.',
      lld: 'Consumer group partitions by account_id for ordering. Each batch is reconciled in a single DB transaction; conflicts resolved by a deterministic last-writer rule keyed on event timestamp + sequence.',
      pseudocode: 'for event in batch:\n  if seen(event.id): continue\n  entry = toLedgerEntry(event)\n  db.append(entry)\n  mark_seen(event.id)\ncommit()',
      db_schema: 'ledger(id PK, account_id, amount, ts, seq)\nidempotency(event_id PK, processed_at)',
      api_contracts: 'POST /reconcile {batch} -> 200 {accepted}\nGET /status/{account_id} -> 200 {balance, lastTs}',
      configs: 'kafka.partitions=64, consumer.maxPoll=500, db.pool=32, retry.max=3, idempotency.ttl=7d',
      tradeoffs: 'Chose append-only ledger over in-place updates for auditability; trades storage for correctness. Partition-by-account gives ordering at the cost of hot-partition risk for whale accounts.',
      goals: 'Optimized for correctness and consistency under high throughput. A lost or double-applied transaction is unacceptable, so idempotency and single-transaction commits come before raw latency.',
      diagrams: DEMO_DIAGRAMS,
    },
    {
      project: 'Real-Time Device API (100M+ devices)',
      hld: 'Edge devices connect over WebSockets to a fleet of gateway nodes; gateways publish to Kafka; backend services consume and fan out via REST/Protobuf. Session state in DynamoDB.',
      lld: 'Gateways maintain a connection registry sharded by device_id hash. Heartbeats every 30s; missed 3 heartbeats → session eviction. Backpressure via bounded per-connection queues.',
      pseudocode: 'on connect(device):\n  registry.put(device.id, node)\non message(m):\n  validate(m)\n  kafka.publish(topic(m.type), m)\non heartbeat_timeout(device):\n  evict(device)',
      db_schema: 'session(device_id PK, node, connected_at, last_seen)\ndevice(device_id PK, model, fw_version)',
      api_contracts: 'WS /connect -> stream frames\nPOST /command {device_id, cmd} -> 202 {queued}',
      configs: 'ws.heartbeat=30s, ws.maxFrame=64kb, queue.perConn=256, dynamodb.rcu=4000',
      tradeoffs: 'WebSockets over long-polling for latency; costs sticky connections and harder rollouts. DynamoDB for session store trades query flexibility for predictable single-digit-ms reads at scale.',
      goals: 'Optimized for availability and low latency at massive fan-out. Devices must stay connected through deploys, so graceful draining and per-connection backpressure matter most.',
      diagrams: DEMO_DIAGRAMS,
    },
  ];
}

/* ===================== profile analysis (audit) ===================== */

export function mockAudit(): AuditResult {
  return {
    header: {
      name: 'Kunguma Vishnu',
      current_role: 'Senior Software Engineer',
      location: 'Bengaluru, India',
      email: 'vishnu@example.com',
      phone: '+91 90000 00000',
      website: 'github.com/example',
      linkedin: 'linkedin.com/in/example',
    },
    profile: {
      domain: 'Backend & Distributed Systems',
      level: 'Senior',
      years_experience: '4-5 years',
      strongest_skills: ['Java', 'Distributed systems', 'AWS', 'Kafka', 'Kubernetes'],
      weakest_areas: ['Quantified impact on older roles', 'System design breadth', 'Frontend exposure'],
      salary_range_inr: '₹28-42 LPA',
      top_roles: ['Backend Engineer', 'Distributed Systems Engineer', 'Platform Engineer', 'SDE II/III', 'Cloud Engineer'],
    },
    scores: [
      { name: 'Overall ATS Resume Score', score: 78, reason: 'Strong technical signal; formatting and metrics can improve.' },
      { name: 'Resume Readability', score: 82, reason: 'Clear structure and concise bullets.' },
      { name: 'Keyword Optimization', score: 74, reason: 'Good coverage; missing a few cloud-native buzzwords recruiters search.' },
      { name: 'Recruiter Appeal', score: 80, reason: 'Impact is visible but uneven across roles.' },
      { name: 'Technical Depth', score: 85, reason: 'Distributed-systems depth is a clear strength.' },
      { name: 'Project Impact', score: 76, reason: 'Some bullets quantify impact; older ones do not.' },
      { name: 'Formatting & Structure', score: 79, reason: 'Consistent, though a dedicated Skills header would help ATS.' },
      { name: 'Achievement Strength', score: 72, reason: 'Add more before/after metrics to strengthen claims.' },
      { name: 'Skills Relevance', score: 84, reason: 'Skills map well to senior backend roles.' },
      { name: 'Interview Shortlist Probability', score: 77, reason: 'Above average for the target band with minor fixes.' },
    ],
    problems: [
      { issue: 'weak metrics', severity: 'high', detail: 'Nimbus Cloud bullets describe duties, not measurable outcomes.' },
      { issue: 'missing keywords', severity: 'medium', detail: 'No explicit mention of "eventual consistency" or "observability" despite relevant work.' },
      { issue: 'ATS parsing risk', severity: 'low', detail: 'Skills are a paragraph; a bulleted Skills section parses more cleanly.' },
    ],
    improvements: {
      headline: 'Senior Backend Engineer | Distributed systems, Java, AWS at 100M+ scale',
      summary:
        'Senior backend engineer with 4+ years designing low-latency, high-throughput distributed systems in Java on AWS. Owns services end to end: design, delivery and on-call.',
      bullets: [
        {
          original: 'Optimized MySQL queries cutting latency.',
          improved: 'Tuned Aurora MySQL queries, cutting p99 latency from 800ms to 120ms under production load.',
        },
        {
          original: 'Migrated a monolith to microservices, improving deploy frequency 5x.',
          improved: 'Led migration of a monolith to 12 microservices, lifting deploy frequency 5x and cutting mean rollback time to under 3 minutes.',
        },
      ],
      skills_section: 'Java · Spring Boot · Kafka · Kubernetes · AWS (ECS, ALB, RDS) · Aurora MySQL · DynamoDB · gRPC/Protobuf',
    },
    suggestions: {
      keywords: ['eventual consistency', 'observability', 'idempotency', 'SLOs', 'backpressure'],
      certifications: ['AWS Certified Solutions Architect – Associate'],
      projects: ['A public write-up of the reconciliation service design'],
      technologies: ['OpenTelemetry', 'gRPC', 'Redis'],
      formatting: ['Add a dedicated bulleted Skills section header for ATS.'],
    },
    job_matching: {
      titles: ['Backend Engineer', 'Distributed Systems Engineer', 'Platform Engineer', 'SDE III'],
      remote_roles: ['Remote Backend Engineer (US/EU hours)'],
      growth_paths: ['Backend Engineer → Staff Engineer', 'Backend → Platform/Infra lead'],
      industries: ['Fintech', 'Streaming/Media', 'B2B SaaS'],
      companies_to_target: [
        { company: 'Google', level: 'L4', pay: '₹45–75 LPA' },
        { company: 'Amazon', level: 'SDE-2', pay: '₹35–58 LPA' },
        { company: 'Stripe', level: 'SWE-2', pay: '₹45–70 LPA' },
        { company: 'Uber', level: 'SWE-2', pay: '₹40–65 LPA' },
        { company: 'CRED', level: 'SDE-2', pay: '₹35–55 LPA' },
        { company: 'Flipkart', level: 'SDE-2', pay: '₹30–50 LPA' },
      ],
    },
    verdict: {
      brutal_feedback:
        'This is a strong senior backend resume held back by uneven quantification. Your recent role sells itself; your earlier role reads like a job description. Fix the metrics and you jump a band.',
      ats_verdict: 'Passes ATS comfortably. Add a bulleted Skills header and a couple of missing keywords to top the ranking.',
      hr_verdict: 'Reads as a credible senior backend candidate; salary expectations align with the band.',
      hiring_manager_verdict:
        'I would interview this candidate. I want to probe the reconciliation service scale claims and the DynamoDB choice, so make those defensible.',
      biggest_weakness: 'Inconsistent quantified impact across roles.',
      biggest_strength: 'Genuine distributed-systems depth at real scale.',
      roadmap_30_day: [
        { week: 'Week 1', actions: ['Quantify every bullet', 'Add a Skills section header'] },
        { week: 'Week 2', actions: ['Write a design doc for the reconciliation service', 'Add missing keywords'] },
        { week: 'Week 3', actions: ['Mock system-design interview', 'Tighten the summary'] },
        { week: 'Week 4', actions: ['Apply to 10 target roles', 'Request referrals'] },
      ],
    },
    // Generated in the SAME call as the rest of the audit (2026-07-16) — reuses
    // the existing LinkedIn/Portals mock content below (function declarations
    // are hoisted, so calling them here ahead of their textual definition is safe).
    profile_optimizations: {
      linkedin: mockLinkedInOptimize(),
      portals: mockPortalsOptimize(),
    },
    // Added 2026-07-28 — deliberately the last two keys, matching
    // AUDIT_RESPONSE_SCHEMA's "sacrifice this first" ordering.
    technical_breakdown: {
      applicable: true,
      not_applicable_reason: null,
      technical_depth_breadth: {
        band: 'above_typical',
        evidence: 'designed and owned the reconciliation service handling 100M+ scale',
        note: 'system-level ownership beyond typical mid-senior scope',
      },
      skills_evidenced: { band: 'strong', evidence: 'Java, Kafka, Kubernetes, AWS all backed by concrete project bullets', note: null },
      certifications_relevance: { band: null, evidence: null, note: null },
      personal_projects_quality: { band: null, evidence: null, note: null },
      recent_role_technical_expertise: {
        band: 'above_typical',
        evidence: 'led migration of a monolith to 12 microservices',
        note: 'architecture-level decisions, not just implementation',
      },
      ai_modern_tooling_fluency: { band: null, evidence: null, note: null },
      technical_currency: { band: 'strong', evidence: 'AWS ECS, DynamoDB, gRPC/Protobuf (current stack)', note: null },
      architecture_system_design_ownership: {
        band: 'strong',
        evidence: 'owns the reconciliation service design end-to-end',
        note: 'clear design authority',
      },
      complexity_of_problems_solved: {
        band: 'above_typical',
        evidence: 'cut p99 latency from 800ms to 120ms under production load',
        note: 'genuine distributed-systems complexity',
      },
      engineering_maturity_practices: { band: null, evidence: null, note: null },
    },
    leadership_breakdown: {
      mentoring: { band: null, evidence: null, note: null },
      people_management_scope: { band: null, evidence: null, note: null, team_size: null },
      longest_tenure: { role: 'Senior Software Engineer', company: 'Nimbus Cloud', duration: '2 years 8 months' },
      shortest_tenure: { role: 'Software Engineer', company: 'Prior Co', duration: '1 year 2 months' },
      most_recent_tenure: { role: 'Senior Software Engineer', company: 'Nimbus Cloud', duration: '2 years 8 months' },
      responsibilities_scope: {
        band: 'above_typical',
        evidence: 'owns the reconciliation service end-to-end from design to on-call',
        note: 'broader scope than typical for stated experience',
      },
      recent_role_achievements: {
        band: 'strong',
        evidence: 'cut p99 latency from 800ms to 120ms, lifted deploy frequency 5x',
        note: 'clearly quantified impact',
      },
      ownership_decision_making: { band: 'strong', evidence: 'led migration of a monolith to 12 microservices', note: 'owns architecture decisions' },
      cross_functional_influence: { band: null, evidence: null, note: null },
      initiative_shown: { band: null, evidence: null, note: null },
      internal_promotion: { detected: false, evidence: null, note: null },
    },
  };
}

/* ===================== created resume (rewrite) ===================== */

export function mockRewrite(): RewrittenResume {
  return {
    name: 'Kunguma Vishnu',
    contact: 'Bengaluru, India · vishnu@example.com · github.com/example',
    headline: 'Senior Backend & Distributed Systems Engineer | Java, AWS, 100M+ scale',
    summary:
      'Senior backend engineer with 4+ years building low-latency, high-throughput distributed systems in Java on AWS. Owns services end to end: design, delivery, and on-call.',
    skills: [
      { category: 'Languages', items: ['Java', 'SQL', 'Bash'] },
      { category: 'Backend', items: ['Spring Boot', 'Kafka', 'gRPC', 'Protobuf', 'WebSockets'] },
      { category: 'Cloud & Infra', items: ['AWS (ECS, ALB, RDS)', 'Kubernetes', 'Docker', 'Terraform'] },
      { category: 'Data', items: ['Aurora MySQL', 'DynamoDB', 'Redis'] },
    ],
    experience: [
      {
        company: 'PayScale Systems',
        role: 'Senior Software Engineer',
        dates: '2022–Present',
        bullets: [
          'Architected a distributed payment reconciliation service in Java (Spring Boot) processing 350M+ transactions/day, reducing backend load by 99%.',
          'Designed and deployed containerized microservices on Kubernetes/Docker across AWS ECS behind ALB.',
          'Built an event-driven Kafka pipeline for real-time processing with idempotent consumers.',
          'Tuned Aurora MySQL queries, cutting p99 latency from 800ms to 120ms.',
        ],
      },
      {
        company: 'Nimbus Cloud',
        role: 'Software Engineer',
        dates: '2020–2022',
        bullets: [
          'Led migration of a monolith to 12 microservices, lifting deploy frequency 5x.',
          'Built CI/CD with GitHub Actions and Terraform; added OpenTelemetry tracing.',
        ],
      },
    ],
    projects: [
      {
        name: 'Real-Time Device API',
        tech: 'Java, WebSockets, Kafka, DynamoDB',
        bullets: ['Served 100M+ client devices over WebSockets with per-connection backpressure and graceful draining.'],
      },
    ],
    education: [{ degree: 'B.Tech, Computer Science', school: 'Example Institute of Technology', year: '2020' }],
    certifications: ['AWS Certified Solutions Architect – Associate'],
    achievements: [],
    other_sections: [],
  };
}

/* ============== LinkedIn / Job Portals optimize (separate) ============== */

export function mockLinkedInOptimize(): LinkedInContent {
  return {
    headline: 'Senior Backend Engineer | Distributed Systems, Java, AWS, Kafka | Building low-latency services at 100M+ scale',
    about:
      "I'm a backend engineer who likes hard scaling problems. Over the last 4+ years I've built payment and device-facing systems in Java on AWS, the kind where correctness, latency and on-call reliability all matter at once.\n\nRecently I architected a reconciliation service handling 350M+ transactions/day and a WebSocket API serving 100M+ devices. I care about idempotency, observability, and designs I can defend in a review.\n\nOpen to senior backend / distributed systems roles. Happy to talk if you're building something at scale.",
    experience: [
      { company: 'PayScale Systems', role: 'Senior Software Engineer', description: 'Own high-throughput payment services end to end: design, delivery and on-call. Built a 350M+ txn/day reconciliation service and Kafka pipelines.' },
      { company: 'Nimbus Cloud', role: 'Software Engineer', description: 'Migrated a monolith to microservices (5x deploy frequency) and built the CI/CD and observability foundations.' },
    ],
    skills: ['Java', 'Distributed Systems', 'AWS', 'Kafka', 'Kubernetes', 'Spring Boot', 'DynamoDB', 'Aurora MySQL', 'gRPC', 'Protobuf', 'WebSockets', 'Microservices', 'Docker', 'Terraform', 'System Design'],
    featured: ['Design write-up: the 350M txn/day reconciliation service', 'Talk/notes on WebSocket backpressure at 100M devices'],
  };
}

export function mockPortalsOptimize(): PortalsContent {
  return {
    naukri: {
      resume_headline: 'Senior Backend Engineer – Java, Distributed Systems, AWS, Kafka, Kubernetes | 4+ yrs building low-latency services at 100M+ scale',
      key_skills: ['Java', 'Spring Boot', 'Distributed Systems', 'AWS', 'Kafka', 'Kubernetes', 'Docker', 'DynamoDB', 'Aurora MySQL', 'gRPC', 'Protobuf', 'Microservices', 'REST APIs', 'System Design'],
      profile_summary:
        'Senior backend engineer with 4+ years designing and operating large-scale distributed systems in Java on AWS. Built a 350M+ transactions/day reconciliation service and WebSocket APIs for 100M+ devices. Strong in event-driven architecture, idempotency, and observability.',
      projects: [
        { name: 'Distributed Payment Reconciliation Service', description: 'Java/Spring Boot service processing 350M+ transactions/day against an append-only ledger, cutting backend load by 99%.' },
        { name: 'Real-Time Device API', description: 'WebSocket + Kafka platform serving 100M+ devices with per-connection backpressure and graceful draining.' },
      ],
    },
    indeed: {
      headline: 'Senior Backend Engineer (Java, AWS, Distributed Systems)',
      summary:
        'Senior backend engineer with 4+ years building large-scale distributed systems in Java on AWS. Designed a 350M+ transactions/day reconciliation service and real-time APIs for 100M+ devices. Looking for senior backend roles with hard scaling problems.',
      skills: ['Java', 'Spring Boot', 'AWS', 'Kafka', 'Kubernetes', 'Distributed Systems', 'DynamoDB', 'Microservices', 'Docker', 'System Design'],
      experience: [
        { company: 'PayScale Systems', role: 'Senior Software Engineer', description: 'Designed and operate high-throughput payment services; built a 350M+ txn/day reconciliation service.' },
        { company: 'Nimbus Cloud', role: 'Software Engineer', description: 'Broke a monolith into microservices and built the CI/CD and observability foundations.' },
      ],
    },
  };
}

/* ===================== portfolio content ===================== */

export function mockPortfolio(): PortfolioContent {
  return {
    name: 'Kunguma Vishnu',
    headline: 'Backend engineer who ships reliable distributed systems at scale',
    about:
      "I build backend systems where correctness and latency both matter: payments, real-time device APIs, and the pipelines that hold them together.\n\nI've spent 4+ years in Java on AWS, owning services end to end from design to on-call. I like problems with a scaling wall in front of them.\n\nRight now I'm looking for senior backend or distributed-systems roles where I can own hard problems.",
    skills: ['Java', 'Spring Boot', 'Distributed Systems', 'AWS', 'Kafka', 'Kubernetes', 'Docker', 'DynamoDB', 'Aurora MySQL', 'gRPC', 'Protobuf', 'System Design'],
    experience: [
      { role: 'Senior Software Engineer', company: 'PayScale Systems', dates: '2022–Present', summary: 'Architected a 350M+ txn/day reconciliation service and Kafka pipelines; cut p99 latency 800ms→120ms.' },
      { role: 'Software Engineer', company: 'Nimbus Cloud', dates: '2020–2022', summary: 'Migrated a monolith to microservices (5x deploy frequency) and built CI/CD + observability.' },
    ],
    projects: [
      { name: 'Distributed Payment Reconciliation Service', tech: 'Java, Spring Boot, Kafka, Aurora MySQL', description: 'Processes 350M+ transactions/day against an append-only ledger with idempotent consumers.' },
      { name: 'Real-Time Device API', tech: 'Java, WebSockets, Kafka, DynamoDB', description: 'Serves 100M+ devices with per-connection backpressure and graceful draining.' },
    ],
    contact: { email: 'vishnu@example.com', phone: '+91 90000 00000', linkedin: 'linkedin.com/in/example', github: 'github.com/example', links: [] },
  };
}

/* ===================== roadmap ===================== */

/**
 * Demo-mode roadmap: zero model calls, but still schema-v2 and driven by
 * whatever aspiring role the demo user typed — not hardcoded per profession.
 * Content is intentionally generic/templated (this is a UI smoke-test path,
 * not a quality bar for real generations) but every topic still carries real
 * provenance so the same rendering/validation code paths as a live
 * generation are exercised.
 */
export function mockRoadmap(targetCompany: string, targetRole: string): RoadmapPlanV2 {
  const company = targetCompany || 'your target company';
  const role = targetRole || 'your target role';
  const comp = (n: number) => `comp-${n}`;
  const gap = (n: number) => `gap-${n}`;

  return {
    roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION,
    competency_profile: {
      role_title: role,
      role_summary: `What a hiring team evaluating a ${role} candidate typically looks for, inferred from the role title and target company context (demo mode, not model-generated).`,
      role_family: 'demo',
      core_competencies: [
        { id: comp(1), name: `Core ${role} craft`, description: `The primary skill set a ${role} is hired to exercise day to day.`, confidence: 'inferred' },
        { id: comp(2), name: 'Communication & stakeholder alignment', description: 'Explaining decisions and trade-offs to the people affected by them.', confidence: 'inferred' },
        { id: comp(3), name: `${company} hiring-process readiness`, description: `Familiarity with how ${company} typically evaluates candidates for this role.`, confidence: 'inferred' },
      ],
      experience_expectations: 'Calibrated to the candidate\'s stated experience level.',
      interview_hiring_dimensions: ['Role-specific craft', 'Communication', 'Culture/values fit'],
      readiness_signals: [`Can speak concretely about ${role}-relevant work from their own history`],
      company_context: { company, inferred_expectations: [`General hiring bar for ${role} roles`], confidence: 'unknown' },
    },
    gaps: [
      {
        id: gap(1),
        competency_id: comp(1),
        competency: `Core ${role} craft`,
        current_evidence: 'Candidate\'s resume shows adjacent but not identical experience.',
        target_expectation: `Demonstrated, evidenced ${role} craft.`,
        severity: 'high',
        reason: `This is the largest gap between the candidate's current profile and the ${role} bar.`,
        evidence_source: 'audit profile.weakest_areas',
        addressable_in_30_days: true,
      },
      {
        id: gap(2),
        competency_id: comp(3),
        competency: `${company} hiring-process readiness`,
        current_evidence: 'No evidence yet of process-specific preparation.',
        target_expectation: `Comfortable with ${company}'s typical interview loop for this role.`,
        severity: 'medium',
        reason: 'Process familiarity meaningfully improves conversion within 30 days.',
        evidence_source: 'target company context',
        addressable_in_30_days: true,
      },
    ],
    target_readiness: `This is demo data: a real generation would honestly assess the gap between the candidate's current profile and "${role}" at ${company}.`,
    process_note: `${company}'s hiring process for this role is not confirmed in demo mode. This is a placeholder, not a researched claim.`,
    weeks: [
      {
        week: 'Week 1',
        focus: `Baseline ${role} fundamentals`,
        topics: [
          { title: `Audit current evidence for ${role}`, detail: 'List every past project/result that could support this transition.', reason: 'Establishes what already exists before building new material.', source: 'candidate_gap', competency_id: comp(1), gap_id: gap(1) },
          { title: 'Draft a positioning summary', detail: `Write a 3-4 line summary framed for ${role}.`, reason: 'Improves recruiter-facing self-framing.', source: 'candidate_gap', competency_id: comp(2) },
        ],
      },
      {
        week: 'Week 2',
        focus: `Close the core ${role} craft gap`,
        topics: [
          { title: 'Targeted skill practice', detail: `Practice the specific skills core to ${role}.`, reason: 'Directly addresses the highest-severity gap.', source: 'candidate_gap', competency_id: comp(1), gap_id: gap(1) },
        ],
      },
      {
        week: 'Week 3',
        focus: `${company} process preparation`,
        topics: [
          { title: `Research ${company}'s hiring process`, detail: 'Gather what is publicly known about interview stages for this role.', reason: 'Reduces surprise and improves pacing on interview day.', source: 'company_expectation', competency_id: comp(3), gap_id: gap(2) },
        ],
      },
      {
        week: 'Week 4',
        focus: 'Mock loops & communication polish',
        topics: [
          { title: 'Run a mock interview loop', detail: 'Simulate the full process end to end and collect feedback.', reason: 'Surfaces remaining gaps before the real thing.', source: 'hiring_process', competency_id: comp(2) },
        ],
      },
    ],
  };
}

/**
 * Demo-mode dual roadmap (schema v3): zero model calls, but exercises the
 * exact same shape/validation/rendering paths as a live generation.
 * Templated content, generated programmatically rather than hand-written
 * per day — this is a UI smoke-test fixture, not a quality bar.
 */
export function mockDualRoadmap(
  role: RoleConfig,
  targetCompany: string,
  experienceLevel: string,
  ratings: Record<string, string>
): RoadmapPlanV3 {
  const company = targetCompany || 'your target company';

  function interviewDay(day: number) {
    const week = weekForDay(day);
    return {
      day,
      week,
      week_label: WEEK_LABELS_V3[week],
      estimated_minutes: 120,
      learn: `Day ${day}: a ${role.label}-relevant concept for "${WEEK_LABELS_V3[week]}" (demo mode, not model-generated).`,
      practice: `Practice exercises appropriate for ${role.label} at this stage.`,
      where_to_practice: 'A relevant practice platform or mock-interview partner (demo placeholder).',
      exercises: [`Demo placeholder exercise for day ${day}.`],
      expected_output: 'Notes or a completed exercise set for today.',
      completion_criteria: "You can explain today's concept out loud without notes.",
    };
  }

  function projectDay(day: number) {
    const week = weekForDay(day);
    return {
      day,
      week,
      week_label: WEEK_LABELS_V3[week],
      estimated_minutes: 120,
      learn: `Day ${day}: a concept needed for today's build step (demo mode).`,
      build: `${role.projectKind} Today's increment.`,
      why_it_matters: "Moves the project one concrete step toward a recruiter-visible deliverable.",
      design_decisions: 'A placeholder design decision and its trade-off (demo mode).',
      tools: ['Demo tool'],
      deliverable: `Day ${day} deliverable.`,
      completion_criteria: 'The deliverable exists and runs/renders.',
      suggested_commit: `day-${day}: demo progress`,
      visibility_action: day % 7 === 0 ? 'Push progress and update the README.' : undefined,
    };
  }

  return {
    roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V3,
    onboarding: {
      role_id: role.id,
      role_label: role.label,
      target_company: company,
      experience_level: experienceLevel || 'Unknown',
      time_per_day_minutes: 120,
      skill_ratings: ratings,
    },
    readiness_summary: summarizeReadiness(role, ratings),
    interview_sprint: {
      company_intel: {
        status: 'not_available',
        note: 'Company-specific interview intel is not available in demo mode (or in production yet). We\'ll add it in a future update.',
        facts: [],
      },
      days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => interviewDay(i + 1)),
    },
    project_sprint: {
      project_title: `Demo ${role.label} portfolio project`,
      project_summary: `A demo-mode placeholder project for ${role.label} at ${company}. Not model-generated.`,
      stack: ['Demo stack'],
      days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => projectDay(i + 1)),
    },
  };
}

/**
 * Demo-mode dual roadmap (schema v4, daily practice): zero model calls
 * at all, but exercises the exact same shape/
 * validation/rendering paths as a live v4 generation — including a
 * placeholder strategy, role-specific tasks tagged with real track ids that
 * FOLLOW the role's fixed learning-order phases (lib/roadmap/
 * practiceConfig.ts `phases` — so demo plans look ordered the way real
 * generations are validated to be), and a blocks-format Build a Project
 * sprint (blueprint + 30-day outline + 5-day blocks). All 6 blocks are
 * pre-generated in demo mode so the whole guided experience is browsable
 * without any block-generation calls. Templated content, generated
 * programmatically rather than hand-written per day — this is a UI
 * smoke-test fixture, not a quality bar.
 */
export function mockDualRoadmapV4(
  role: RoleConfig,
  targetCompany: string,
  experienceLevel: string,
  ratings: Record<string, string>
): RoadmapPlanV4 {
  const company = targetCompany || 'your target company';
  const practiceConfig = getPracticeConfig(role.id);
  const tracks = practiceConfig?.tracks ?? [];

  function trackForDay(day: number) {
    if (!tracks.length) return undefined;
    const phase = practiceConfig?.phases.find((p) => day >= p.firstDay && day <= p.lastDay);
    if (phase) {
      const track = tracks.find((t) => t.id === phase.trackId);
      if (track) return track;
    }
    // Final-simulation window (or a config gap): mixed mock days cycle tracks.
    return tracks[(day - 1) % tracks.length];
  }

  function interviewDay(day: number) {
    const track = trackForDay(day);
    return {
      day,
      estimated_minutes: 120,
      tasks: track
        ? [
            {
              track_id: track.id,
              title: `Day ${day}: ${track.label} practice (demo mode)`,
              question: `Demo placeholder question for ${track.label} (not model-generated). Describe your approach out loud.`,
              topic: track.label,
              why_asked: 'Demo placeholder, not model-generated.',
              estimated_minutes: 60,
              completion_criteria: 'You can walk through your evidence out loud without notes.',
            },
          ]
        : [],
    };
  }

  function projectDay(day: number): ProjectDayV4 {
    return {
      day,
      estimated_minutes: 120,
      understand: `Day ${day}: the problem today's work solves, why it matters, and how it connects to the finished project (demo mode).`,
      learn: `Day ${day}: a demo placeholder teaching section: concept, example, recommended pattern, and trade-offs (not model-generated).`,
      build: `Guided demo placeholder steps for day ${day}: what to do, in what order, and why (not model-generated).`,
      objective: `Day ${day}: ${role.projectKind} Today's increment (demo mode).`,
      subtasks: [
        { id: 'task-1', title: 'Demo placeholder sub-task 1 (not model-generated).' },
        { id: 'task-2', title: 'Demo placeholder sub-task 2 (not model-generated).' },
        { id: 'task-3', title: 'Demo placeholder sub-task 3 (not model-generated).' },
      ],
      expected_artefact: `Day ${day} artefact (demo mode).`,
      definition_of_done: 'The artefact exists and runs/renders (demo placeholder).',
      how_to_verify: 'Open the artefact and confirm it runs/renders as described (demo placeholder).',
      common_mistakes: 'Demo placeholder: skipping verification before checking the box (not model-generated).',
    };
  }

  const projectBlocks: Record<string, ProjectBlockV4> = {};
  for (let n = 1; n <= PROJECT_BLOCK_COUNT_V4; n++) {
    const range = projectBlockRange(n);
    projectBlocks[projectBlockKey(n)] = {
      block: n,
      first_day: range.firstDay,
      last_day: range.lastDay,
      generated_at: new Date().toISOString(),
      days: Array.from({ length: range.lastDay - range.firstDay + 1 }, (_, i) => projectDay(range.firstDay + i)),
    };
  }

  const strategy: RoadmapStrategy = {
    strategy_schema_version: 1,
    proven_strengths: ['Demo-mode placeholder strength (not model-generated).'],
    strongest_capabilities: tracks.slice(0, 1).map((t) => t.label),
    weakest_capabilities: tracks.slice(-1).map((t) => t.label),
    skip_list: [],
    difficulty_profile: {
      experience_band: '1-3',
      overall_difficulty: 'balanced',
      notes: 'Demo mode placeholder difficulty calibration.',
    },
    track_weighting: tracks.map((t) => ({ track_id: t.id, weight: 1 })),
    interview_priorities: ['Demo-mode placeholder priority.'],
    milestone_strategy: MILESTONES_V4.map((m) => ({
      milestone: m.id,
      focus: `${m.label} (demo mode placeholder).`,
      expected_proof_outcomes: ['Demo placeholder proof outcome.'],
    })),
    task_emphasis: 'Demo mode placeholder task emphasis.',
    rationale: 'Demo mode placeholder rationale, not model-generated.',
  };

  return {
    roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V4,
    onboarding: {
      role_id: role.id,
      role_label: role.label,
      target_company: company,
      experience_level: experienceLevel || 'Unknown',
      time_per_day_minutes: 120,
      skill_ratings: ratings,
    },
    strategy,
    readiness_summary: summarizeReadiness(role, ratings),
    interview_sprint: {
      company_intel: {
        status: 'not_available',
        note: 'Company-specific interview intel is not available in demo mode (or in production yet). We\'ll add it in a future update.',
        facts: [],
      },
      days: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => interviewDay(i + 1)),
    },
    project_sprint: {
      format: 'blocks',
      project_title: `Demo ${role.label} portfolio project`,
      project_summary: `A demo-mode placeholder project for ${role.label} at ${company}. Not model-generated.`,
      stack: ['Demo stack'],
      blueprint: {
        problem_statement: 'A demo placeholder problem this project solves (not model-generated).',
        target_user: 'A demo placeholder target user or business use case (not model-generated).',
        what_you_will_build: `A demo placeholder ${role.projectKind} built step by step over 30 days (not model-generated).`,
        final_outcome:
          'By Day 30 you will have a demo placeholder result: a finished project, public artefacts, a demo, and a resume-ready bullet (not model-generated).',
      },
      outline: Array.from({ length: ROADMAP_DAYS_V3 }, (_, i) => ({
        day: i + 1,
        title: `Day ${i + 1} outline title (demo mode)`,
        outcome: `Day ${i + 1} intended outcome (demo placeholder, not model-generated).`,
      })),
      blocks: projectBlocks,
    },
  };
}
