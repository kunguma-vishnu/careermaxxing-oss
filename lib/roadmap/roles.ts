/**
 * Central role-to-skill-pillar configuration for the dual 30-day roadmap
 * (schema v3). This is the single source of truth for the 12 supported
 * roles and their 4 core capability pillars — UI components (onboarding
 * form, dropdowns) and the AI prompts in lib/ai.ts both import from here
 * rather than hardcoding role/pillar lists themselves.
 *
 * Internal-only for now: only these 12 roles are selectable. More roles
 * will be added to this catalog later — adding one is a data-only change
 * (no UI/prompt code changes needed) as long as the new entry has exactly
 * 4 pillars.
 */

export const SKILL_LEVELS = [
  'Never learned',
  'Beginner',
  'Can solve basic tasks',
  'Intermediate',
  'Interview-ready',
  'Advanced',
] as const;

export type SkillLevel = (typeof SKILL_LEVELS)[number];

export function isSkillLevel(value: unknown): value is SkillLevel {
  return typeof value === 'string' && (SKILL_LEVELS as readonly string[]).includes(value);
}

export interface Pillar {
  /** Stable key within a role — used as the skill_ratings record key. */
  id: string;
  label: string;
}

export interface RoleConfig {
  id: string;
  label: string;
  pillars: [Pillar, Pillar, Pillar, Pillar];
  /** How "the project" (Upskilling Sprint) should be framed for this role —
   *  a build for engineering roles, a case study/pack/model for others. */
  projectKind: string;
}

function pillar(id: string, label: string): Pillar {
  return { id, label };
}

export const SUPPORTED_ROLES: RoleConfig[] = [
  {
    id: 'backend_engineer',
    label: 'Backend Engineer',
    pillars: [
      pillar('dsa_problem_solving', 'DSA and problem solving'),
      pillar('lld_design_patterns', 'LLD and design patterns'),
      pillar('hld_scalable_systems', 'HLD and scalable systems'),
      pillar('sql_nosql_caching', 'SQL, NoSQL and caching'),
    ],
    projectKind: 'A deployed backend service/API with a real data model, tests, and documented design decisions.',
  },
  {
    id: 'frontend_engineer',
    label: 'Frontend Engineer',
    pillars: [
      pillar('dsa_js_problem_solving', 'DSA and JavaScript problem solving'),
      pillar('js_ts_fundamentals', 'JavaScript and TypeScript fundamentals'),
      pillar('ui_architecture_state', 'UI architecture and state management'),
      pillar('browser_dom_perf_a11y', 'Browser, DOM, performance and accessibility'),
    ],
    projectKind: 'A deployed frontend application with clean component architecture, state management, and accessibility care.',
  },
  {
    id: 'fullstack_engineer',
    label: 'Full-Stack Engineer',
    pillars: [
      pillar('frontend_architecture', 'Frontend architecture'),
      pillar('backend_api_development', 'Backend and API development'),
      pillar('databases_data_modelling', 'Databases and data modelling'),
      pillar('deployment_testing_system_design', 'Deployment, testing and system design'),
    ],
    projectKind: 'A deployed full-stack application covering frontend, backend, a real database, and basic system design.',
  },
  {
    id: 'sdet_qa',
    label: 'SDET / QA Engineer',
    pillars: [
      pillar('testing_fundamentals_design', 'Testing fundamentals and test design'),
      pillar('automation_programming', 'Automation programming'),
      pillar('api_database_testing', 'API and database testing'),
      pillar('cicd_performance_quality_strategy', 'CI/CD, performance and quality strategy'),
    ],
    projectKind: 'An automation framework/test suite for a real application, wired into CI, with a documented quality strategy.',
  },
  {
    id: 'data_analyst',
    label: 'Data Analyst',
    pillars: [
      pillar('sql_data_extraction', 'SQL and data extraction'),
      pillar('excel_spreadsheets', 'Excel and spreadsheets'),
      pillar('statistics_analytical_reasoning', 'Statistics and analytical reasoning'),
      pillar('visualisation_business_storytelling', 'Visualisation and business storytelling'),
    ],
    projectKind: 'An end-to-end analysis: a real dataset, SQL/spreadsheet work, a dashboard, and a written business narrative.',
  },
  {
    id: 'data_engineer',
    label: 'Data Engineer',
    pillars: [
      pillar('sql_data_modelling', 'SQL and data modelling'),
      pillar('etl_data_pipelines', 'ETL and data pipelines'),
      pillar('distributed_systems_streaming', 'Distributed systems and streaming'),
      pillar('cloud_data_platforms_reliability', 'Cloud data platforms and reliability'),
    ],
    projectKind: 'A deployed data pipeline (ETL/streaming) with a documented schema, orchestration, and reliability notes.',
  },
  {
    id: 'product_manager',
    label: 'Product Manager',
    pillars: [
      pillar('product_sense_user_problems', 'Product sense and user problems'),
      pillar('prioritisation_strategy', 'Prioritisation and strategy'),
      pillar('metrics_experimentation', 'Metrics and experimentation'),
      pillar('execution_stakeholder_communication', 'Execution and stakeholder communication'),
    ],
    projectKind: 'A product case study: a PRD, prioritization rationale, and a metrics/experiment plan for a real product problem.',
  },
  {
    id: 'business_analyst',
    label: 'Business Analyst',
    pillars: [
      pillar('requirements_gathering', 'Requirements gathering'),
      pillar('process_data_analysis', 'Process and data analysis'),
      pillar('documentation_modelling', 'Documentation and modelling'),
      pillar('stakeholder_communication', 'Stakeholder communication'),
    ],
    projectKind: 'A requirements pack, a process map, and a dashboard for a realistic business problem.',
  },
  {
    id: 'ui_ux_designer',
    label: 'UI/UX Designer',
    pillars: [
      pillar('user_research', 'User research'),
      pillar('interaction_information_design', 'Interaction and information design'),
      pillar('visual_design_systems', 'Visual design and design systems'),
      pillar('prototyping_testing_case_studies', 'Prototyping, testing and case studies'),
    ],
    projectKind: 'A researched, prototyped, and usability-tested case study with a polished write-up.',
  },
  {
    id: 'digital_marketer',
    label: 'Digital Marketer',
    pillars: [
      pillar('marketing_fundamentals_funnels', 'Marketing fundamentals and funnels'),
      pillar('paid_acquisition', 'Paid acquisition'),
      pillar('content_organic_growth', 'Content and organic growth'),
      pillar('analytics_optimisation', 'Analytics and optimisation'),
    ],
    projectKind: 'A campaign strategy with funnel design, sample creatives, and an analytics/optimisation plan.',
  },
  {
    id: 'b2b_sales',
    label: 'B2B Sales',
    pillars: [
      pillar('prospecting_qualification', 'Prospecting and qualification'),
      pillar('discovery_consultative_selling', 'Discovery and consultative selling'),
      pillar('objection_handling_negotiation', 'Objection handling and negotiation'),
      pillar('pipeline_closing', 'Pipeline and closing'),
    ],
    projectKind: 'An account plan, an outreach system, discovery scripts, and demonstrable pipeline-building proof.',
  },
  {
    id: 'financial_analyst',
    label: 'Financial Analyst',
    pillars: [
      pillar('accounting_finance_fundamentals', 'Accounting and finance fundamentals'),
      pillar('excel_financial_modelling', 'Excel and financial modelling'),
      pillar('forecasting_variance_analysis', 'Forecasting and variance analysis'),
      pillar('business_communication', 'Business communication'),
    ],
    projectKind: 'A financial model, a forecast, and an executive memo for a realistic business scenario.',
  },
  // ---- Phase 1 role expansion (2026-07-28) — see feature/roadmap-role-expansion ----
  {
    id: 'forward_deployed_engineer',
    label: 'Forward Deployed Engineer',
    pillars: [
      pillar('coding_problem_solving', 'Coding and problem solving'),
      pillar('rapid_prototyping_integration', 'Rapid prototyping and integration'),
      pillar('customer_technical_communication', 'Customer-facing technical communication'),
      pillar('cross_functional_problem_solving', 'Cross-functional problem-solving'),
    ],
    projectKind:
      'A working prototype/integration built against a realistic ambiguous customer brief, with a recorded demo, a written technical proposal, and documented trade-off decisions.',
  },
  {
    id: 'ai_engineer',
    label: 'AI Engineer',
    pillars: [
      pillar('llm_prompt_engineering', 'LLM and prompt engineering'),
      pillar('rag_retrieval_systems', 'RAG and retrieval systems'),
      pillar('ai_system_design_evaluation', 'AI system design and evaluation'),
      pillar('mlops_ai_deployment', 'MLOps and AI deployment'),
    ],
    projectKind:
      'A deployed LLM-powered application (e.g. a RAG assistant or agentic tool) with a documented eval harness, cost/latency notes, and guardrails.',
  },
  {
    id: 'ml_engineer',
    label: 'ML Engineer',
    pillars: [
      pillar('ml_fundamentals_classical_algorithms', 'ML fundamentals and classical algorithms'),
      pillar('model_training_feature_engineering', 'Model training and feature engineering'),
      pillar('mlops_deployment_at_scale', 'MLOps and deployment at scale'),
      pillar('distributed_training_infra', 'Distributed training and infra'),
    ],
    projectKind:
      'A trained and deployed ML model with a documented feature pipeline, evaluation report, and a monitored serving endpoint.',
  },
  // ---- Batch A role expansion (2026-07-29) — see feature/roadmap-roles-4-14 ----
  {
    id: 'data_scientist',
    label: 'Data Scientist',
    pillars: [
      pillar('statistics_experimentation', 'Statistics and experimentation'),
      pillar('ml_modelling', 'Machine learning and modelling'),
      pillar('sql_python_data_wrangling', 'SQL, Python and data wrangling'),
      pillar('business_framing_storytelling', 'Business framing and storytelling'),
    ],
    projectKind:
      'An end-to-end data science project: a real dataset, EDA, a trained and evaluated model, and a business-facing write-up with a recommendation.',
  },
  {
    id: 'devops_sre',
    label: 'DevOps Engineer / SRE',
    pillars: [
      pillar('linux_networking_scripting', 'Linux, networking and scripting'),
      pillar('cicd_iac_automation', 'CI/CD, IaC and automation'),
      pillar('containers_kubernetes_cloud', 'Containers, Kubernetes and cloud'),
      pillar('observability_reliability_incidents', 'Observability, reliability and incident response'),
    ],
    projectKind:
      'A deployed, containerized service with a full CI/CD pipeline, infrastructure as code, monitoring/alerting, and a documented runbook.',
  },
  {
    id: 'cloud_engineer',
    label: 'Cloud Engineer / Solutions Architect',
    pillars: [
      pillar('cloud_core_services', 'Cloud core services'),
      pillar('architecture_design_tradeoffs', 'Architecture design and trade-offs'),
      pillar('cloud_security_iam_networking', 'Cloud security, IAM and networking'),
      pillar('cost_optimization_migrations', 'Cost optimization and migrations'),
    ],
    projectKind:
      'A documented cloud architecture: a deployed reference workload with an architecture diagram, IaC, a security/IAM design, and a cost analysis.',
  },
  {
    id: 'cybersecurity_analyst',
    label: 'Cybersecurity Analyst',
    pillars: [
      pillar('security_networking_fundamentals', 'Security and networking fundamentals'),
      pillar('threat_detection_soc', 'Threat detection and SOC operations'),
      pillar('incident_response_forensics', 'Incident response and forensics'),
      pillar('vuln_management_compliance', 'Vulnerability management and compliance'),
    ],
    projectKind:
      'A hands-on security portfolio piece: a home-lab detection/monitoring setup or a full incident-response case study, with documented findings, a written report, and remediation recommendations.',
  },
  {
    id: 'ai_product_manager',
    label: 'AI Product Manager',
    pillars: [
      pillar('ai_use_case_judgment', 'Product sense and AI use-case judgment'),
      pillar('ai_llm_fundamentals_pm', 'AI/LLM fundamentals for product decisions'),
      pillar('ai_metrics_evals_experimentation', 'AI metrics, evals and experimentation'),
      pillar('execution_stakeholders_ai_risk', 'Execution, stakeholders and AI risk'),
    ],
    projectKind:
      'An AI product case study: a PRD for an AI feature with model/approach selection rationale, an eval and metrics plan, a cost/latency analysis, and a launch/risk plan.',
  },
  // ---- Batch B role expansion (2026-07-29) — see feature/roadmap-roles-4-14 ----
  {
    id: 'video_editor',
    label: 'Video Editor',
    pillars: [
      pillar('editing_craft_software', 'Editing craft and software proficiency'),
      pillar('storytelling_pacing_structure', 'Storytelling, pacing and structure'),
      pillar('technical_workflow_delivery', 'Technical workflow (color, sound, delivery)'),
      pillar('client_communication_portfolio', 'Client communication and portfolio'),
    ],
    projectKind:
      'A finished, published edit: a complete short-form piece or showreel segment cut from real footage, with a documented before/after breakdown of the editing decisions and a client-style brief it was cut against.',
  },
  {
    id: 'ux_researcher',
    label: 'UX Researcher',
    pillars: [
      pillar('research_methods_study_design', 'Research methods and study design'),
      pillar('interviewing_data_collection', 'Interviewing and data collection'),
      pillar('analysis_synthesis', 'Analysis and synthesis'),
      pillar('communication_stakeholder_influence', 'Communication and stakeholder influence'),
    ],
    projectKind:
      'A complete research case study: a real or realistic study end-to-end: research plan, discussion guide, conducted sessions (even with 3-5 participants), synthesis artefacts, and a stakeholder-ready readout with recommendations.',
  },
  {
    id: 'growth_marketer',
    label: 'Growth Marketer',
    pillars: [
      pillar('growth_fundamentals_funnels', 'Growth fundamentals and funnels'),
      pillar('acquisition_channels', 'Acquisition channels (paid and organic)'),
      pillar('experimentation_analytics', 'Experimentation and analytics'),
      pillar('retention_lifecycle_cro', 'Retention, lifecycle and CRO'),
    ],
    projectKind:
      'A full growth case: a real or realistic product’s funnel audit, a prioritized experiment backlog, one executed or fully-specced experiment with projected/actual results, and a channel strategy memo.',
  },
  {
    id: 'technical_writer_devrel',
    label: 'Technical Writer / Developer Advocate',
    pillars: [
      pillar('writing_craft_information_architecture', 'Writing craft and information architecture'),
      pillar('technical_depth_code_apis', 'Technical depth (code, APIs, tooling)'),
      pillar('docs_as_code_tooling', 'Docs-as-code and content tooling'),
      pillar('community_content_strategy', 'Community, content strategy and advocacy'),
    ],
    projectKind:
      'A public writing portfolio piece: complete documentation for a real API or open-source tool (quickstart, how-to, reference) published where it can be linked, plus one developer-facing article or talk outline.',
  },
  {
    id: 'customer_success_manager',
    label: 'Customer Success Manager',
    pillars: [
      pillar('product_domain_fluency', 'Product and domain fluency'),
      pillar('customer_lifecycle_management', 'Customer lifecycle management (onboarding to renewal)'),
      pillar('commercial_conversations', 'Commercial conversations (renewal, expansion, churn saves)'),
      pillar('health_data_cross_functional', 'Data, health scores and cross-functional execution'),
    ],
    projectKind:
      'A customer-success operating pack: a segmented book-of-business plan, an onboarding-to-renewal playbook for one realistic account, a QBR deck, and a health-score design with the data behind it.',
  },
  {
    id: 'management_consultant',
    label: 'Management Consultant',
    pillars: [
      pillar('structured_problem_solving_case_math', 'Structured problem solving and case math'),
      pillar('business_frameworks_judgment', 'Business frameworks and judgment'),
      pillar('structured_communication_slides', 'Structured communication and slide craft'),
      pillar('client_presence_fit_interviews', 'Client presence and fit interviews'),
    ],
    projectKind:
      'A consulting-style engagement pack: a realistic business problem taken end-to-end: structured problem definition, analysis with real/estimated data, a storylined slide deck with an executive summary, and a recorded case walkthrough.',
  },
];

export const ROLE_INDEX: Record<string, RoleConfig> = Object.fromEntries(
  SUPPORTED_ROLES.map((r) => [r.id, r])
);

export function getRoleConfig(id: string): RoleConfig | undefined {
  return ROLE_INDEX[id];
}

function skillIndex(level: string | undefined): number {
  const i = level ? (SKILL_LEVELS as readonly string[]).indexOf(level) : -1;
  return i < 0 ? 1 /* default to Beginner */ : i;
}

/** 0 (all "Never learned") .. 5 (all "Advanced") average across a role's 4 pillars. */
export function averageSkillIndex(role: RoleConfig, ratings: Record<string, string>): number {
  const vals = role.pillars.map((p) => skillIndex(ratings[p.id]));
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/** The `count` lowest-rated pillars for a role, lowest first — used to bias
 *  the Upskilling Project Sprint toward the candidate's actual weak spots
 *  instead of asking a model to reinvent a gap-analysis graph. */
export function weakestPillars(role: RoleConfig, ratings: Record<string, string>, count = 2): Pillar[] {
  return [...role.pillars]
    .sort((a, b) => skillIndex(ratings[a.id]) - skillIndex(ratings[b.id]))
    .slice(0, count);
}

/** Short, deterministic (zero-token) overall readiness blurb from the
 *  candidate's self-ratings — no AI call needed for this. */
export function summarizeReadiness(role: RoleConfig, ratings: Record<string, string>): string {
  const avg = averageSkillIndex(role, ratings);
  if (avg <= 1) {
    return `You're early-stage for ${role.label} across most core pillars. This plan starts from fundamentals and builds up over the 4 weeks.`;
  }
  if (avg <= 3) {
    return `You have a working foundation for ${role.label}. This plan closes the gaps in your weaker pillars and adds applied practice.`;
  }
  return `You're close to interview-ready for ${role.label}. This plan is about polish, calibrated practice and mock interviews.`;
}
