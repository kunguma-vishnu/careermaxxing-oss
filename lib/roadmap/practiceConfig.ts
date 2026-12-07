/**
 * Central role-to-practice-track configuration for the Interview Ready daily
 * practice system (roadmap schema v4). This is the single source of truth
 * for what tracks each of the 12 supported roles practices, what evidence
 * counts as proof of a completed task, and what a completed task counts
 * toward on the contribution calendar.
 *
 * Deliberately separate from `lib/roadmap/roles.ts`'s `pillars` (which are
 * used only for the onboarding skill-rating grid and strategy input).
 * Tracks are the day-to-day practice categories a candidate works through;
 * pillars are self-rated proficiency areas — the two lists are related but
 * not identical (e.g. Backend Engineer has 4 pillars but also a distinct
 * "CS fundamentals" track that isn't separately self-rated).
 *
 * Evidence for every track is ONE free-form "Your notes" textarea (the
 * 2026-07-19 UX correction — the earlier multi-field forms per track were
 * deliberately removed). What varies per track is the contextual placeholder
 * that tells the candidate what good notes look like for that task type.
 * Completion still follows the product rule: a checkbox alone, a blank
 * field, or whitespace-only text never completes a task (lib/roadmap/
 * evidence.ts).
 *
 * UI components (Today's Mission, notes form, contribution calendar) render
 * entirely from this file — no role-specific branching in JSX.
 */

export type EvidenceFieldType = 'text' | 'textarea' | 'url';

export interface EvidenceFieldConfig {
  /** Stable key within a track — used as the saved evidence `fields` record key. */
  id: string;
  label: string;
  placeholder?: string;
  type: EvidenceFieldType;
  required: boolean;
  /** Minimum trimmed character length to count as "meaningful" — blank and
   *  whitespace-only values never satisfy this regardless of the threshold. */
  minLength: number;
}

export interface TrackConfig {
  /** Stable key within a role — used as the task/evidence `track_id`. */
  id: string;
  label: string;
  /** Short description of what a task in this track looks like, shown in the UI and given to Gemini. */
  taskFormat: string;
  evidenceFields: EvidenceFieldConfig[];
  /** Plural label for the contribution calendar's per-role totals, e.g. "coding problems completed". */
  contributionCategory: string;
}

/**
 * One ordered learning phase of the Interview Ready sprint: the day range in
 * which ONE track dominates the schedule. Phases encode the product's fixed
 * "fundamentals first → applied skills → advanced scenarios → behavioural →
 * final simulation" learning order per role — the strategy call may change
 * difficulty and emphasis, never this ordering.
 */
export interface InterviewPhaseConfig {
  /** Must be one of the role's track ids. */
  trackId: string;
  firstDay: number;
  lastDay: number;
  /** Optional extra progression guidance injected into the Gemini prompt
   *  (e.g. the DSA topic ladder, or the LLD-before-HLD split). */
  guidance?: string;
}

export interface RolePracticeConfig {
  roleId: string;
  tracks: TrackConfig[];
  /**
   * The fixed learning order for this role's Interview Ready sprint —
   * ordered phases (each dominated by one track), always followed by
   * `finalSimulation` (mixed mock-interview days combining every track).
   * Single source of truth for both the Gemini prompt's REQUIRED LEARNING
   * ORDER section and the deterministic broad phase-order validation
   * (lib/roadmap/validate.ts's validateInterviewPhaseOrder).
   */
  phases: InterviewPhaseConfig[];
  /** Mixed mock-interview / final-rehearsal window — excluded from
   *  phase-order validation because it deliberately mixes every track. */
  finalSimulation: { firstDay: number; lastDay: number };
}

/** Every track's evidence is exactly one "Your notes" textarea — only the
 *  contextual placeholder (what good notes look like for this task type)
 *  varies per track. */
function notesField(placeholder: string): EvidenceFieldConfig {
  return { id: 'notes', label: 'Your notes', type: 'textarea', required: true, minLength: 20, placeholder };
}

const STAR_NOTES = 'Write your STAR answer: situation, task, action, measurable result, and lesson learned.';
const DSA_NOTES =
  'Write your approach, algorithm or pseudocode, expected time and space complexity, important edge cases, and what you learned.';
const FUNDAMENTALS_NOTES =
  'Explain the concept in your own words, include an example, and mention important trade-offs or failure cases.';

const BEHAVIOURAL_TRACK: TrackConfig = {
  id: 'behavioural',
  label: 'Behavioural',
  taskFormat: 'A behavioral/STAR-style interview question to answer from real experience.',
  evidenceFields: [notesField(STAR_NOTES)],
  contributionCategory: 'behavioural responses completed',
};

/** Base role configs (tracks + evidence). Phases are attached below —
 *  see PRACTICE_CONFIGS at the end of this file. */
const BASE_CONFIGS: Omit<RolePracticeConfig, 'phases' | 'finalSimulation'>[] = [
  {
    roleId: 'backend_engineer',
    tracks: [
      {
        id: 'dsa',
        label: 'DSA',
        taskFormat: 'A data structures & algorithms coding problem.',
        evidenceFields: [notesField(DSA_NOTES)],
        contributionCategory: 'coding problems completed',
      },
      {
        id: 'cs_fundamentals',
        label: 'CS fundamentals',
        taskFormat: 'A core computer-science fundamentals question (OS, networking, DBMS, etc.).',
        evidenceFields: [notesField(FUNDAMENTALS_NOTES)],
        contributionCategory: 'CS topics completed',
      },
      {
        id: 'lld_hld',
        label: 'LLD/HLD',
        taskFormat: 'A low-level or high-level system design exercise.',
        evidenceFields: [
          notesField(
            'For LLD: list the classes/components, responsibilities, relationships, design patterns and important methods. For HLD: write the requirements, scale assumptions, services, database/cache/queue choices, data flow, bottlenecks and failure handling. End with the trade-offs.'
          ),
        ],
        contributionCategory: 'design decisions completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'frontend_engineer',
    tracks: [
      {
        id: 'js_ts_problem_solving',
        label: 'JavaScript/TypeScript problem solving',
        taskFormat: 'A JS/TS coding problem (algorithmic or practical).',
        evidenceFields: [
          notesField(
            'Write your approach, key code or pseudocode, expected complexity or trade-offs, important edge cases, and what you learned.'
          ),
        ],
        contributionCategory: 'coding problems completed',
      },
      {
        id: 'browser_dom_perf',
        label: 'Browser, DOM and performance fundamentals',
        taskFormat: 'A browser/DOM/rendering/performance fundamentals question.',
        evidenceFields: [notesField(FUNDAMENTALS_NOTES)],
        contributionCategory: 'fundamentals topics completed',
      },
      {
        id: 'component_state_architecture',
        label: 'Component and state architecture',
        taskFormat: 'A component/state-management design exercise.',
        evidenceFields: [
          notesField(
            'List the components, state design, data flow, the decision you made, alternatives considered, and trade-offs.'
          ),
        ],
        contributionCategory: 'design decisions completed',
      },
      {
        id: 'ui_debugging_accessibility',
        label: 'UI debugging or accessibility',
        taskFormat: 'A UI bug investigation or accessibility audit exercise.',
        evidenceFields: [
          notesField('Describe the issue, the root cause, your fix approach, how you verified it, and what you learned.'),
        ],
        contributionCategory: 'debugging tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'fullstack_engineer',
    tracks: [
      {
        id: 'dsa_problem_solving',
        label: 'DSA/problem solving',
        taskFormat: 'A data structures & algorithms coding problem.',
        evidenceFields: [notesField(DSA_NOTES)],
        contributionCategory: 'coding problems completed',
      },
      {
        id: 'frontend_architecture',
        label: 'Frontend architecture',
        taskFormat: 'A component/state-management design exercise.',
        evidenceFields: [
          notesField(
            'List the components, state design, data flow, the decision you made, alternatives considered, and trade-offs.'
          ),
        ],
        contributionCategory: 'design decisions completed',
      },
      {
        id: 'backend_api_data_modelling',
        label: 'Backend/API/data modelling',
        taskFormat: 'An API or data-modelling design exercise.',
        evidenceFields: [
          notesField(
            'Write the endpoint or schema design, data flow, the decision you made, alternatives considered, failure cases, and trade-offs.'
          ),
        ],
        contributionCategory: 'design decisions completed',
      },
      {
        id: 'e2e_system_tradeoff',
        label: 'End-to-end system trade-off',
        taskFormat: 'A full-stack architecture trade-off scenario.',
        evidenceFields: [
          notesField(
            'Write the trade-off decision, alternatives considered, your rationale, failure cases, and what you learned.'
          ),
        ],
        contributionCategory: 'system trade-offs completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'sdet_qa',
    tracks: [
      {
        id: 'automation_coding',
        label: 'Automation coding',
        taskFormat: 'A test-automation coding exercise.',
        evidenceFields: [
          notesField('Write your approach, code or pseudocode, coverage rationale, important edge cases, and what you learned.'),
        ],
        contributionCategory: 'automation exercises completed',
      },
      {
        id: 'test_design',
        label: 'Test design',
        taskFormat: 'A test-case design exercise for a given feature/scenario.',
        evidenceFields: [
          notesField('Write the test scenario, the test cases you designed, expected results, and important edge cases.'),
        ],
        contributionCategory: 'test design tasks completed',
      },
      {
        id: 'api_db_testing',
        label: 'API/database testing',
        taskFormat: 'An API or database testing exercise.',
        evidenceFields: [
          notesField('Note the endpoint or query under test, your test approach, key assertions, and important edge cases.'),
        ],
        contributionCategory: 'API/DB testing tasks completed',
      },
      {
        id: 'performance_reliability',
        label: 'Performance/reliability',
        taskFormat: 'A performance or reliability testing scenario.',
        evidenceFields: [
          notesField('Describe the scenario, your approach, the metrics you measured, findings, and what you learned.'),
        ],
        contributionCategory: 'performance tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'data_analyst',
    tracks: [
      {
        id: 'sql',
        label: 'SQL',
        taskFormat: 'A SQL query-writing exercise against a realistic dataset.',
        evidenceFields: [notesField('Write your SQL query, the assumptions you made, and the insight it produces.')],
        contributionCategory: 'SQL tasks completed',
      },
      {
        id: 'spreadsheet_statistics',
        label: 'Spreadsheet/statistics',
        taskFormat: 'A spreadsheet or statistical analysis exercise.',
        evidenceFields: [
          notesField('Write your approach, assumptions, key calculations, and the insight or conclusion you reached.'),
        ],
        contributionCategory: 'analysis tasks completed',
      },
      {
        id: 'data_interpretation',
        label: 'Data interpretation',
        taskFormat: 'A data-interpretation exercise from a given dataset/context.',
        evidenceFields: [
          notesField('Note the dataset or context, your assumptions, the key insight, and your recommendation.'),
        ],
        contributionCategory: 'analysis tasks completed',
      },
      {
        id: 'dashboard_storytelling',
        label: 'Dashboard/storytelling',
        taskFormat: 'A dashboard design or data-storytelling exercise.',
        evidenceFields: [
          notesField('Describe the dashboard or chart, the key insight, the narrative, and your recommendation.'),
        ],
        contributionCategory: 'storytelling tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'data_engineer',
    tracks: [
      {
        id: 'sql_data_modelling',
        label: 'SQL/data modelling',
        taskFormat: 'A SQL or schema/data-modelling exercise.',
        evidenceFields: [
          notesField('Write your SQL or schema design, the assumptions you made, and the rationale behind it.'),
        ],
        contributionCategory: 'SQL/modelling tasks completed',
      },
      {
        id: 'pipeline_design',
        label: 'Pipeline design',
        taskFormat: 'A data pipeline design exercise.',
        evidenceFields: [
          notesField('Describe the pipeline design, data flow, the decision you made, alternatives considered, and trade-offs.'),
        ],
        contributionCategory: 'pipeline design tasks completed',
      },
      {
        id: 'distributed_systems_streaming',
        label: 'Distributed systems/streaming',
        taskFormat: 'A distributed-systems or streaming architecture scenario.',
        evidenceFields: [
          notesField(
            'Write the requirements, scale assumptions, the design decision, alternatives considered, failure handling, and trade-offs.'
          ),
        ],
        contributionCategory: 'design decisions completed',
      },
      {
        id: 'reliability_data_quality',
        label: 'Reliability/data quality',
        taskFormat: 'A data-quality or pipeline-reliability scenario.',
        evidenceFields: [
          notesField('Describe the scenario, your approach, the checks or validations you applied, findings, and what you learned.'),
        ],
        contributionCategory: 'reliability tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'product_manager',
    tracks: [
      {
        id: 'product_sense',
        label: 'Product sense',
        taskFormat: 'A product-sense case scenario.',
        evidenceFields: [notesField('Describe the scenario, your proposed solution, your rationale, and the trade-offs.')],
        contributionCategory: 'product cases completed',
      },
      {
        id: 'prioritisation',
        label: 'Prioritisation',
        taskFormat: 'A prioritisation exercise for a given backlog/scenario.',
        evidenceFields: [
          notesField('Note the scenario, the framework you used, your prioritisation rationale, and the trade-offs.'),
        ],
        contributionCategory: 'prioritisation exercises completed',
      },
      {
        id: 'metrics_experimentation',
        label: 'Metrics/experimentation',
        taskFormat: 'A metrics definition or experiment-design exercise.',
        evidenceFields: [
          notesField('Write your hypothesis, the experiment plan, the success metrics, and the expected outcome.'),
        ],
        contributionCategory: 'experiment tasks completed',
      },
      {
        id: 'execution_stakeholder',
        label: 'Execution/stakeholder scenario',
        taskFormat: 'An execution or stakeholder-conflict scenario.',
        evidenceFields: [
          notesField('Describe the scenario, the stakeholder considerations, your decision, and your rationale.'),
        ],
        contributionCategory: 'stakeholder scenarios completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'business_analyst',
    tracks: [
      {
        id: 'requirements_analysis',
        label: 'Requirements analysis',
        taskFormat: 'A requirements-gathering/analysis exercise.',
        evidenceFields: [
          notesField('Describe the scenario, the requirements you captured, your assumptions, and your rationale.'),
        ],
        contributionCategory: 'requirements tasks completed',
      },
      {
        id: 'process_modelling',
        label: 'Process modelling',
        taskFormat: 'A business process-mapping exercise.',
        evidenceFields: [notesField('Describe the process map, the key decision points, and your rationale.')],
        contributionCategory: 'process modelling tasks completed',
      },
      {
        id: 'data_interpretation',
        label: 'Data interpretation',
        taskFormat: 'A data-interpretation exercise from a given dataset/context.',
        evidenceFields: [
          notesField('Note the dataset or context, your assumptions, the key insight, and your recommendation.'),
        ],
        contributionCategory: 'analysis tasks completed',
      },
      {
        id: 'stakeholder_scenario',
        label: 'Stakeholder scenario',
        taskFormat: 'A stakeholder-communication scenario.',
        evidenceFields: [
          notesField('Describe the scenario, the stakeholder considerations, your decision, and your rationale.'),
        ],
        contributionCategory: 'stakeholder scenarios completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'ui_ux_designer',
    tracks: [
      {
        id: 'user_research',
        label: 'User research',
        taskFormat: 'A user-research planning or synthesis exercise.',
        evidenceFields: [notesField('Note the research method or question, the key findings, and the insight you drew.')],
        contributionCategory: 'research tasks completed',
      },
      {
        id: 'information_architecture',
        label: 'Information architecture',
        taskFormat: 'An information-architecture / user-flow exercise.',
        evidenceFields: [
          notesField('Describe the IA or user flow, the decision you made, alternatives considered, and your rationale.'),
        ],
        contributionCategory: 'IA tasks completed',
      },
      {
        id: 'interaction_design',
        label: 'Interaction design',
        taskFormat: 'An interaction-design / wireframing exercise.',
        evidenceFields: [
          notesField('Describe the interaction or wireframe, your rationale, and the alternatives you considered.'),
        ],
        contributionCategory: 'interaction design tasks completed',
      },
      {
        id: 'visual_design_system',
        label: 'Visual/design-system decision',
        taskFormat: 'A visual design or design-system decision exercise.',
        evidenceFields: [
          notesField('Describe the design decision, alternatives considered, your rationale, and design-system considerations.'),
        ],
        contributionCategory: 'design decisions completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'digital_marketer',
    tracks: [
      {
        id: 'funnel_analysis',
        label: 'Funnel analysis',
        taskFormat: 'A marketing-funnel analysis exercise.',
        evidenceFields: [
          notesField('Describe the funnel scenario, your assumptions, the key insight, and your recommendation.'),
        ],
        contributionCategory: 'funnel analysis tasks completed',
      },
      {
        id: 'campaign_strategy',
        label: 'Campaign strategy',
        taskFormat: 'A campaign-strategy planning exercise.',
        evidenceFields: [
          notesField('Write the campaign plan, the target audience, your rationale, and the expected outcome.'),
        ],
        contributionCategory: 'campaign plans completed',
      },
      {
        id: 'creative_offer_testing',
        label: 'Creative/offer testing',
        taskFormat: 'A creative or offer A/B-testing exercise.',
        evidenceFields: [notesField('Write your hypothesis, the test plan, and the expected outcome.')],
        contributionCategory: 'creative testing tasks completed',
      },
      {
        id: 'analytics_optimisation',
        label: 'Analytics/optimisation',
        taskFormat: 'A marketing-analytics or optimisation exercise.',
        evidenceFields: [notesField('Note the dataset or metric context, the key insight, and your recommendation.')],
        contributionCategory: 'analytics tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'b2b_sales',
    tracks: [
      {
        id: 'prospecting',
        label: 'Prospecting',
        taskFormat: 'A prospecting/list-building exercise.',
        evidenceFields: [notesField('Describe the prospect scenario, your approach, and why it fits this account.')],
        contributionCategory: 'prospecting tasks completed',
      },
      {
        id: 'discovery',
        label: 'Discovery',
        taskFormat: 'A discovery-call roleplay/scripting exercise.',
        evidenceFields: [
          notesField('Note the discovery scenario, the questions you asked, your findings, and your rationale.'),
        ],
        contributionCategory: 'discovery exercises completed',
      },
      {
        id: 'objection_handling',
        label: 'Objection handling',
        taskFormat: 'An objection-handling roleplay exercise.',
        evidenceFields: [notesField('Note the objection, your response word-for-word, and why it works.')],
        contributionCategory: 'objection handling exercises completed',
      },
      {
        id: 'negotiation_pipeline',
        label: 'Negotiation/pipeline',
        taskFormat: 'A negotiation or pipeline-management scenario.',
        evidenceFields: [
          notesField('Describe the scenario, your approach, your rationale, and the expected outcome.'),
        ],
        contributionCategory: 'negotiation exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'financial_analyst',
    tracks: [
      {
        id: 'finance_fundamentals',
        label: 'Finance fundamentals',
        taskFormat: 'A finance/accounting fundamentals question.',
        evidenceFields: [notesField(FUNDAMENTALS_NOTES)],
        contributionCategory: 'fundamentals topics completed',
      },
      {
        id: 'financial_modelling',
        label: 'Financial modelling',
        taskFormat: 'A financial-modelling exercise.',
        evidenceFields: [notesField('Write your model assumptions, your approach, and a summary of the output.')],
        contributionCategory: 'financial models completed',
      },
      {
        id: 'forecasting_variance_analysis',
        label: 'Forecasting/variance analysis',
        taskFormat: 'A forecasting or variance-analysis exercise.',
        evidenceFields: [
          notesField('Describe the forecast or variance scenario, your assumptions, your findings, and your recommendation.'),
        ],
        contributionCategory: 'forecasting tasks completed',
      },
      {
        id: 'executive_communication',
        label: 'Executive communication',
        taskFormat: 'An executive-communication / memo-writing exercise.',
        evidenceFields: [
          notesField('Write the recommendation memo: the key message and the supporting rationale.'),
        ],
        contributionCategory: 'executive communication tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  // ---- Phase 1 role expansion (2026-07-28) — see feature/roadmap-role-expansion ----
  {
    roleId: 'forward_deployed_engineer',
    tracks: [
      {
        id: 'coding_problem_solving',
        label: 'Coding and problem solving',
        taskFormat:
          'A practical coding/scripting problem (data manipulation, API integration, or debugging under time pressure) similar to a take-home or live-coding round.',
        evidenceFields: [
          notesField('Write your approach, key code or pseudocode, edge cases considered, and what you learned.'),
        ],
        contributionCategory: 'coding problems completed',
      },
      {
        id: 'rapid_prototyping_integration',
        label: 'Rapid prototyping and integration',
        taskFormat:
          'A rapid-prototyping or system-integration exercise: build or adapt a working solution against an ambiguous or time-boxed brief.',
        evidenceFields: [
          notesField(
            'Describe what you built, the integration points/constraints you handled, trade-offs you made under the time box, and what you would improve with more time.'
          ),
        ],
        contributionCategory: 'prototyping/integration tasks completed',
      },
      {
        id: 'customer_communication',
        label: 'Customer-facing technical communication',
        taskFormat:
          'A customer-facing communication exercise: a discovery conversation, explaining a technical trade-off, or writing a proposal/demo script for a non-technical stakeholder.',
        evidenceFields: [
          notesField(
            'Write what you would say or write, why you framed it that way for this audience, and how you would handle likely pushback.'
          ),
        ],
        contributionCategory: 'customer-communication exercises completed',
      },
      {
        id: 'cross_functional_problem_solving',
        label: 'Cross-functional problem-solving',
        taskFormat: 'A cross-functional problem-solving scenario spanning engineering, support, and sales/customer priorities.',
        evidenceFields: [
          notesField(
            'Describe the conflicting priorities, how you diagnosed the real problem, the decision you made, and how you communicated it to each stakeholder.'
          ),
        ],
        contributionCategory: 'cross-functional scenarios completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'ai_engineer',
    tracks: [
      {
        id: 'llm_fundamentals',
        label: 'LLM and prompt engineering',
        taskFormat: 'An LLM/prompt-engineering fundamentals question or exercise.',
        evidenceFields: [
          notesField('Explain the concept/technique in your own words, include a concrete prompting example, and note failure modes or trade-offs.'),
        ],
        contributionCategory: 'prompting/LLM exercises completed',
      },
      {
        id: 'rag_retrieval',
        label: 'RAG and retrieval systems',
        taskFormat: 'A RAG/retrieval-system design or troubleshooting exercise.',
        evidenceFields: [
          notesField(
            'Describe your embedding/chunking choice, retrieval strategy, what you evaluated, and what you would change.'
          ),
        ],
        contributionCategory: 'RAG/retrieval exercises completed',
      },
      {
        id: 'ai_system_design_eval',
        label: 'AI system design and evaluation',
        taskFormat: 'An end-to-end production LLM-feature design or evaluation-harness exercise.',
        evidenceFields: [
          notesField(
            'Write your design: latency/cost/caching/fallback decisions or your eval approach, the trade-offs, and how you would measure success.'
          ),
        ],
        contributionCategory: 'AI system design exercises completed',
      },
      {
        id: 'mlops_deployment',
        label: 'MLOps and AI deployment',
        taskFormat: 'An MLOps/deployment exercise for an AI/LLM system (serving, versioning, observability, cost monitoring).',
        evidenceFields: [
          notesField('Describe your deployment/versioning/monitoring approach, the trade-offs, and how you would catch a regression.'),
        ],
        contributionCategory: 'MLOps/deployment tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'ml_engineer',
    tracks: [
      {
        id: 'ml_fundamentals',
        label: 'ML fundamentals and classical algorithms',
        taskFormat: 'An ML fundamentals/classical-algorithms question or algorithm-selection case study.',
        evidenceFields: [notesField(FUNDAMENTALS_NOTES)],
        contributionCategory: 'ML fundamentals exercises completed',
      },
      {
        id: 'model_training_feature_eng',
        label: 'Model training and feature engineering',
        taskFormat: 'A feature-engineering, data-quality, or hyperparameter-tuning exercise.',
        evidenceFields: [
          notesField('Describe your feature/data approach, the tuning or diagnosis you did, and what you learned.'),
        ],
        contributionCategory: 'training/feature-engineering exercises completed',
      },
      {
        id: 'mlops_deployment_scale',
        label: 'MLOps and deployment at scale',
        taskFormat: 'An MLOps exercise: model serving/versioning, drift/data-quality monitoring, or CI/CD and A/B testing for ML.',
        evidenceFields: [
          notesField('Describe your serving/monitoring/testing approach, the trade-offs, and how you would catch a regression.'),
        ],
        contributionCategory: 'MLOps/deployment tasks completed',
      },
      {
        id: 'distributed_training_infra',
        label: 'Distributed training and infra',
        taskFormat: 'A distributed-training or ML-infra exercise (data/model parallelism, cluster/GPU resource trade-offs).',
        evidenceFields: [
          notesField('Describe the infra/parallelism decision, the constraints (cost, hardware, time), and the trade-offs.'),
        ],
        contributionCategory: 'distributed-infra exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  // ---- Batch A role expansion (2026-07-29) — see feature/roadmap-roles-4-14 ----
  {
    roleId: 'data_scientist',
    tracks: [
      {
        id: 'stats_experimentation',
        label: 'Statistics and experimentation',
        taskFormat: 'A statistics, probability, or experiment-design question or case study.',
        evidenceFields: [
          notesField(
            'Explain the concept or your experiment design in your own words, include the key numbers or a concrete example, and note the assumptions and pitfalls.'
          ),
        ],
        contributionCategory: 'statistics exercises completed',
      },
      {
        id: 'sql_data_wrangling',
        label: 'SQL and data wrangling',
        taskFormat: 'A SQL query or Python/pandas data-wrangling exercise.',
        evidenceFields: [
          notesField(
            'Write your query or wrangling approach, why it works, and any data-quality issues or edge cases you handled.'
          ),
        ],
        contributionCategory: 'data-wrangling exercises completed',
      },
      {
        id: 'ml_modelling',
        label: 'ML and modelling',
        taskFormat: 'A machine-learning modelling question or model-diagnosis case study.',
        evidenceFields: [
          notesField(
            'Describe the model or approach you chose and why, the evaluation metric and result, and what you would try next.'
          ),
        ],
        contributionCategory: 'modelling exercises completed',
      },
      {
        id: 'product_case_analysis',
        label: 'Product and metrics cases',
        taskFormat:
          'A product-analytics case: define success metrics, diagnose a metric change, design an experiment, or communicate an insight.',
        evidenceFields: [
          notesField(
            'Write your framing, the metrics or experiment design you chose, your reasoning, and your recommendation as you would say it to a stakeholder.'
          ),
        ],
        contributionCategory: 'product cases completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'devops_sre',
    tracks: [
      {
        id: 'linux_networking_scripting',
        label: 'Linux, networking and scripting',
        taskFormat: 'A Linux, networking, or scripting/automation exercise or troubleshooting scenario.',
        evidenceFields: [
          notesField('Write the commands or steps you used, your diagnosis path, the root cause if troubleshooting, and what you learned.'),
        ],
        contributionCategory: 'systems exercises completed',
      },
      {
        id: 'cicd_iac',
        label: 'CI/CD and IaC',
        taskFormat: 'A CI/CD pipeline or infrastructure-as-code design/troubleshooting exercise.',
        evidenceFields: [
          notesField('Describe your pipeline or IaC design, the failure modes you considered, and the trade-offs you made.'),
        ],
        contributionCategory: 'CI/CD and IaC exercises completed',
      },
      {
        id: 'containers_kubernetes',
        label: 'Containers and Kubernetes',
        taskFormat: 'A Docker/Kubernetes exercise: design, configure, scale, or debug a containerized workload.',
        evidenceFields: [
          notesField(
            'Describe the configuration or debugging steps you took, the root cause if debugging, and what you learned.'
          ),
        ],
        contributionCategory: 'container/Kubernetes exercises completed',
      },
      {
        id: 'reliability_incident_response',
        label: 'Reliability and incident response',
        taskFormat:
          'An SRE reliability exercise: SLOs/error budgets, monitoring and alerting design, an incident walkthrough, or a postmortem.',
        evidenceFields: [
          notesField(
            'Describe the scenario, your response or design, the trade-offs, and what you would change to prevent a recurrence.'
          ),
        ],
        contributionCategory: 'reliability exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'cloud_engineer',
    tracks: [
      {
        id: 'cloud_fundamentals',
        label: 'Cloud fundamentals',
        taskFormat:
          'A cloud core-services question (compute, storage, databases, VPC networking) or a service-selection scenario.',
        evidenceFields: [notesField(FUNDAMENTALS_NOTES)],
        contributionCategory: 'cloud fundamentals completed',
      },
      {
        id: 'architecture_design',
        label: 'Architecture design',
        taskFormat: 'A cloud architecture design exercise (high availability, scalability, event-driven, DR, multi-region).',
        evidenceFields: [
          notesField(
            'Write the requirements and scale assumptions, your architecture and service choices, the data flow, failure handling, and the trade-offs.'
          ),
        ],
        contributionCategory: 'architecture designs completed',
      },
      {
        id: 'security_iam_networking',
        label: 'Security, IAM and networking',
        taskFormat:
          'A cloud security exercise: IAM policy design, network security, encryption/key management, or a compliance scenario.',
        evidenceFields: [
          notesField('Describe the security requirement, your design or policy, and the trade-offs or residual risks.'),
        ],
        contributionCategory: 'cloud security exercises completed',
      },
      {
        id: 'cost_migration',
        label: 'Cost and migration',
        taskFormat: 'A cost-optimization review or migration-planning scenario.',
        evidenceFields: [
          notesField('Describe the scenario, your analysis, your recommendation, and how you would present it to stakeholders.'),
        ],
        contributionCategory: 'cost/migration cases completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'cybersecurity_analyst',
    tracks: [
      {
        id: 'security_fundamentals',
        label: 'Security fundamentals',
        taskFormat:
          'A security fundamentals question (networking for security, cryptography, authentication, common attack classes).',
        evidenceFields: [notesField(FUNDAMENTALS_NOTES)],
        contributionCategory: 'security fundamentals completed',
      },
      {
        id: 'threat_detection',
        label: 'Threat detection',
        taskFormat: 'A threat-detection/SOC exercise: log analysis, SIEM queries, alert triage, or threat hunting.',
        evidenceFields: [
          notesField(
            'Describe the logs or alerts you analysed, your triage reasoning, what was signal versus noise, and your conclusion.'
          ),
        ],
        contributionCategory: 'detection exercises completed',
      },
      {
        id: 'incident_response',
        label: 'Incident response',
        taskFormat: 'An incident-response or forensics scenario walkthrough.',
        evidenceFields: [
          notesField(
            'Walk through your response: detection, containment, eradication, recovery, the evidence you examined, and the lessons learned.'
          ),
        ],
        contributionCategory: 'incident scenarios completed',
      },
      {
        id: 'vuln_management_compliance',
        label: 'Vulnerability management and compliance',
        taskFormat: 'A vulnerability-triage, patching-strategy, or compliance-framework scenario.',
        evidenceFields: [
          notesField(
            'Describe the findings, how you prioritized them, your remediation or compliance plan, and how you would communicate the risk.'
          ),
        ],
        contributionCategory: 'vulnerability/compliance tasks completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'ai_product_manager',
    tracks: [
      {
        id: 'ai_fundamentals_for_pms',
        label: 'AI fundamentals for PMs',
        taskFormat:
          'An AI/LLM fundamentals question at product depth (capabilities, limitations, cost/latency/quality, build-vs-buy).',
        evidenceFields: [
          notesField('Explain the concept in product terms, the product decision it informs, and the trade-offs.'),
        ],
        contributionCategory: 'AI fundamentals exercises completed',
      },
      {
        id: 'ai_product_sense',
        label: 'AI product sense',
        taskFormat: 'An AI product-sense case: judge a use case, design AI UX, or draft PRD sections for an AI feature.',
        evidenceFields: [
          notesField('Write your framing, your product decision and rationale, and the risks or open questions.'),
        ],
        contributionCategory: 'AI product cases completed',
      },
      {
        id: 'ai_metrics_evals',
        label: 'AI metrics and evals',
        taskFormat:
          'An AI measurement exercise: success metrics, eval design, A/B testing, or drift monitoring for an AI feature.',
        evidenceFields: [
          notesField('Describe the metrics or eval design you chose, why it measures real quality, and its blind spots.'),
        ],
        contributionCategory: 'metrics/eval exercises completed',
      },
      {
        id: 'ai_execution_risk',
        label: 'AI execution and risk',
        taskFormat:
          'An AI execution/risk scenario: guardrails, responsible-AI or compliance questions, stakeholder alignment, or roadmap trade-offs.',
        evidenceFields: [
          notesField('Describe the scenario, your decision, how you communicated it, and how you mitigated the risks.'),
        ],
        contributionCategory: 'execution/risk scenarios completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  // ---- Batch B role expansion (2026-07-29) — see feature/roadmap-roles-4-14 ----
  {
    roleId: 'video_editor',
    tracks: [
      {
        id: 'editing_craft',
        label: 'Editing craft',
        taskFormat: 'An editing-craft exercise or decision question (cut types, continuity, pacing, sequence construction).',
        evidenceFields: [
          notesField(
            'Describe the editing decision you made or would make, why it serves the story or brief, and what alternative you rejected.'
          ),
        ],
        contributionCategory: 'editing exercises completed',
      },
      {
        id: 'storytelling_structure',
        label: 'Storytelling and structure',
        taskFormat: 'A storytelling/structure exercise: analyse or restructure an edit for hook, tension, emotion, or pacing.',
        evidenceFields: [
          notesField(
            'Write the structure you chose (hook, build, payoff), the emotional beats, and how the pacing or music supports it.'
          ),
        ],
        contributionCategory: 'storytelling exercises completed',
      },
      {
        id: 'technical_workflow',
        label: 'Technical workflow',
        taskFormat:
          'A technical-workflow question or exercise (codecs, proxies, color, audio, titles, export/delivery specs, troubleshooting).',
        evidenceFields: [
          notesField('Explain the technical concept or fix in your own words, the steps you would take, and common mistakes to avoid.'),
        ],
        contributionCategory: 'workflow exercises completed',
      },
      {
        id: 'client_communication_portfolio',
        label: 'Client communication and portfolio',
        taskFormat:
          'A client-facing exercise: interpret a brief, respond to revision feedback, defend an edit decision, or improve a showreel/portfolio.',
        evidenceFields: [
          notesField(
            'Write what you would say or send, why you framed it that way for this client, and how you would handle pushback.'
          ),
        ],
        contributionCategory: 'client-communication exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'ux_researcher',
    tracks: [
      {
        id: 'research_methods',
        label: 'Research methods',
        taskFormat: 'A research-methods question or study-design exercise (method selection, sampling, unbiased research questions).',
        evidenceFields: [
          notesField(
            'Describe the research question, the method you chose and why, the sampling/recruiting approach, and the biases you guarded against.'
          ),
        ],
        contributionCategory: 'methods exercises completed',
      },
      {
        id: 'interviewing_data_collection',
        label: 'Interviewing and data collection',
        taskFormat: 'An interviewing/data-collection exercise: discussion guides, non-leading follow-ups, usability-test moderation.',
        evidenceFields: [
          notesField(
            'Write the questions or guide you drafted, why they are unbiased, and how you would handle a difficult moment in the session.'
          ),
        ],
        contributionCategory: 'interviewing exercises completed',
      },
      {
        id: 'analysis_synthesis',
        label: 'Analysis and synthesis',
        taskFormat: 'An analysis/synthesis exercise: coding qualitative data, affinity mapping, triangulation, prioritizing findings.',
        evidenceFields: [
          notesField('Describe how you organized the data, the themes you found, how you separated signal from anecdote, and the insight.'),
        ],
        contributionCategory: 'synthesis exercises completed',
      },
      {
        id: 'stakeholder_influence',
        label: 'Stakeholder influence',
        taskFormat:
          'A stakeholder-communication exercise: research readouts, presenting findings that challenge a roadmap, handling pushback, showing impact.',
        evidenceFields: [
          notesField('Write your key message, how you structured the readout for this audience, and how you handled the pushback.'),
        ],
        contributionCategory: 'stakeholder exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'growth_marketer',
    tracks: [
      {
        id: 'growth_fundamentals',
        label: 'Growth fundamentals',
        taskFormat: 'A growth-fundamentals question or funnel-diagnosis case (AARRR, unit economics, segmentation, growth loops).',
        evidenceFields: [
          notesField('Explain the concept or diagnosis in your own words, include the key numbers, and state the decision it drives.'),
        ],
        contributionCategory: 'growth fundamentals completed',
      },
      {
        id: 'acquisition_channels',
        label: 'Acquisition channels',
        taskFormat: 'An acquisition exercise: paid campaign design, SEO/content strategy, owned channels, or a channel-mix decision.',
        evidenceFields: [
          notesField('Describe the channel strategy you chose, the targeting/creative or content angle, the budget logic, and expected CAC.'),
        ],
        contributionCategory: 'acquisition exercises completed',
      },
      {
        id: 'experimentation_analytics',
        label: 'Experimentation and analytics',
        taskFormat:
          'An experimentation/analytics exercise: hypothesis writing, A/B test design, attribution, dashboards, metric-drop diagnosis.',
        evidenceFields: [
          notesField(
            'Write the hypothesis, the test design (sample, duration, success metric), the pitfalls you avoided, and your read of the result.'
          ),
        ],
        contributionCategory: 'experiments completed',
      },
      {
        id: 'retention_lifecycle_cro',
        label: 'Retention, lifecycle and CRO',
        taskFormat: 'A retention/CRO exercise: activation analysis, landing-page or onboarding teardown, lifecycle campaigns, churn diagnosis.',
        evidenceFields: [
          notesField('Describe what you audited, the friction or churn driver you found, your proposed fix, and how you would measure it.'),
        ],
        contributionCategory: 'retention/CRO exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'technical_writer_devrel',
    tracks: [
      {
        id: 'writing_craft',
        label: 'Writing craft',
        taskFormat:
          'A writing-craft exercise: audience analysis, doc-type selection (tutorial/how-to/reference/explanation), clarity rewrites, page structure.',
        evidenceFields: [
          notesField('Write or rewrite the passage, then explain who the audience is, the doc type you chose, and why your version is clearer.'),
        ],
        contributionCategory: 'writing exercises completed',
      },
      {
        id: 'technical_depth',
        label: 'Technical depth',
        taskFormat:
          'A technical-depth exercise: explain unfamiliar code, document an API (auth, endpoints, errors, examples), write a runnable quickstart.',
        evidenceFields: [
          notesField('Write the explanation or doc section you produced, the technical details you verified, and what tripped you up.'),
        ],
        contributionCategory: 'technical docs completed',
      },
      {
        id: 'docs_tooling_workflow',
        label: 'Docs tooling and workflow',
        taskFormat: 'A docs-as-code/workflow exercise: Git-based docs, review flows with engineers, versioning, docs metrics, IA redesign.',
        evidenceFields: [
          notesField('Describe the workflow or IA decision you made, the tooling involved, and how you would measure the docs’ success.'),
        ],
        contributionCategory: 'tooling/workflow exercises completed',
      },
      {
        id: 'devrel_content_strategy',
        label: 'DevRel and content strategy',
        taskFormat:
          'A DevRel exercise: a blog-post or talk outline, a demo-app narrative, community engagement, or measuring advocacy impact.',
        evidenceFields: [
          notesField('Write the outline or response you produced, who it serves, the hook, and how you would measure whether it worked.'),
        ],
        contributionCategory: 'DevRel exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'customer_success_manager',
    tracks: [
      {
        id: 'product_domain_fluency',
        label: 'Product and domain fluency',
        taskFormat:
          'A product/SaaS-fluency exercise: mapping features to customer outcomes, segmenting a book of business, CS metrics (NRR, GRR, adoption).',
        evidenceFields: [
          notesField('Explain the concept or mapping in your own words, include the key metrics, and state the action it drives.'),
        ],
        contributionCategory: 'product-fluency exercises completed',
      },
      {
        id: 'lifecycle_management',
        label: 'Lifecycle management',
        taskFormat:
          'A customer-lifecycle exercise: onboarding plans, success plans, QBR/EBR prep, adoption playbooks, managing a large book.',
        evidenceFields: [
          notesField('Describe the plan or playbook you built, the milestones and owners, and how you would know it is working.'),
        ],
        contributionCategory: 'lifecycle exercises completed',
      },
      {
        id: 'commercial_conversations',
        label: 'Commercial conversations',
        taskFormat:
          'A commercial-conversation scenario: renewals, expansion discovery, price increases, churn-risk saves, procurement negotiation.',
        evidenceFields: [
          notesField('Write what you would say, the preparation you did, the customer’s likely objections, and how you would respond.'),
        ],
        contributionCategory: 'commercial scenarios completed',
      },
      {
        id: 'health_data_execution',
        label: 'Health scores and execution',
        taskFormat:
          'A data/execution exercise: health-score design, usage-data prioritization, voice-of-customer loops, cross-functional save plays.',
        evidenceFields: [
          notesField('Describe the signals or process you designed, why they predict the outcome, and how you would operationalize it.'),
        ],
        contributionCategory: 'health/data exercises completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
  {
    roleId: 'management_consultant',
    tracks: [
      {
        id: 'case_math_structuring',
        label: 'Case math and structuring',
        taskFormat: 'A case-math or structuring drill: MECE issue trees, market sizing, fast mental math, chart/exhibit interpretation.',
        evidenceFields: [
          notesField('Write your structure or sizing approach, the key calculations with numbers, and the answer with its so-what.'),
        ],
        contributionCategory: 'case drills completed',
      },
      {
        id: 'case_frameworks_judgment',
        label: 'Case frameworks and judgment',
        taskFormat:
          'A full or partial business case: profitability decline, market entry, pricing, M&A, operations, or growth strategy.',
        evidenceFields: [
          notesField(
            'Write your structure, the analysis path you took, the key insight, and your recommendation as you would state it to the interviewer.'
          ),
        ],
        contributionCategory: 'cases completed',
      },
      {
        id: 'structured_communication',
        label: 'Structured communication',
        taskFormat:
          'A communication drill: answer-first synthesis, a 60-second case wrap-up, storylining a slide deck, an executive summary.',
        evidenceFields: [
          notesField('Write your answer-first synthesis or storyline, and explain why each element earns its place.'),
        ],
        contributionCategory: 'communication drills completed',
      },
      {
        id: 'client_presence_fit',
        label: 'Client presence and fit',
        taskFormat:
          'A consulting fit/presence drill: PEI-style stories, handling skeptical-client pushback, navigating ambiguity with missing data.',
        evidenceFields: [
          notesField('Write your story or response, the structure behind it, and how you would adapt it under pushback.'),
        ],
        contributionCategory: 'fit/presence drills completed',
      },
      BEHAVIOURAL_TRACK,
    ],
  },
];

/** Fixed mixed-mock window shared by every role — Days 28-30 combine every
 *  track into realistic mock-interview days, with Day 30 as the full final
 *  rehearsal. */
const FINAL_SIMULATION = { firstDay: 28, lastDay: 30 } as const;

const BEHAVIOURAL_PHASE: InterviewPhaseConfig = { trackId: 'behavioural', firstDay: 25, lastDay: 27 };

/**
 * Default learning-order phases derived from a role's track order (the
 * PRACTICE_CONFIGS track lists are already written fundamentals-first →
 * applied → advanced): each non-behavioural track dominates one day range,
 * behavioural questions get Days 25-27, and Days 28-30 stay reserved for
 * the mixed final simulation. Ranges front-load the fundamentals track
 * (8 days) the same way the Backend Engineer spec does.
 */
function standardPhases(tracks: TrackConfig[]): InterviewPhaseConfig[] {
  const practiceTrackIds = tracks.filter((t) => t.id !== 'behavioural').map((t) => t.id);
  const RANGES: Record<number, [number, number][]> = {
    3: [
      [1, 8],
      [9, 16],
      [17, 24],
    ],
    4: [
      [1, 8],
      [9, 14],
      [15, 19],
      [20, 24],
    ],
  };
  const ranges = RANGES[practiceTrackIds.length];
  if (!ranges) {
    // Even fallback across days 1-24 — every supported role today has 3 or 4
    // practice tracks, so this only guards a future config mistake.
    const per = Math.floor(24 / Math.max(1, practiceTrackIds.length));
    return [
      ...practiceTrackIds.map((trackId, i) => ({
        trackId,
        firstDay: i * per + 1,
        lastDay: i === practiceTrackIds.length - 1 ? 24 : (i + 1) * per,
      })),
      BEHAVIOURAL_PHASE,
    ];
  }
  return [
    ...practiceTrackIds.map((trackId, i) => ({ trackId, firstDay: ranges[i][0], lastDay: ranges[i][1] })),
    BEHAVIOURAL_PHASE,
  ];
}

/**
 * Role-specific phase overrides. Backend Engineer follows the exact product
 * spec: DSA (easy → medium → harder, topic ladder) Days 1-8, CS
 * fundamentals Days 9-13, LLD Days 14-18 and HLD/distributed systems Days
 * 19-24 (one combined lld_hld track — the split is prompt guidance),
 * Behavioural Days 25-27, mixed mock interviews Days 28-30.
 */
const ROLE_PHASE_OVERRIDES: Record<string, InterviewPhaseConfig[]> = {
  backend_engineer: [
    {
      trackId: 'dsa',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically within DSA: arrays and hash maps first, then strings, two pointers, sliding window, stack and queue, linked lists, and finally trees plus graphs or dynamic programming where appropriate — difficulty moving from easy to medium to harder interview problems as the days advance.',
    },
    { trackId: 'cs_fundamentals', firstDay: 9, lastDay: 13 },
    {
      trackId: 'lld_hld',
      firstDay: 14,
      lastDay: 24,
      guidance:
        'Days 14-18 are low-level design exercises (class design, patterns — e.g. design a parking lot); Days 19-24 move to high-level design and distributed systems (e.g. design a rate limiter, scale assumptions, failure handling).',
    },
    BEHAVIOURAL_PHASE,
  ],
  // ---- Phase 1 role expansion (2026-07-28) — see feature/roadmap-role-expansion ----
  forward_deployed_engineer: [
    {
      trackId: 'coding_problem_solving',
      firstDay: 1,
      lastDay: 6,
      guidance:
        'Days 1-2 are practical data-manipulation/scripting problems framed as real integration tasks; Days 3-4 are API design and integration problems (wrapping third-party APIs, handling errors/retries); Days 5-6 are debugging or optimizing existing code under time pressure, simulating a live-coding round.',
    },
    {
      trackId: 'rapid_prototyping_integration',
      firstDay: 7,
      lastDay: 13,
      guidance:
        'Days 7-8 build a working prototype against an ambiguous one-paragraph spec, time-boxed; Days 9-10 integrate with a mocked third-party/customer system (auth, data mapping, webhooks); Days 11-13 adapt an existing prototype to a new customer\'s constraints, progressing from a clean integration to a messier, more ambiguous one.',
    },
    {
      trackId: 'customer_communication',
      firstDay: 14,
      lastDay: 20,
      guidance:
        'Days 14-15 run a technical discovery call (ask the right scoping questions); Days 16-17 explain a technical trade-off or limitation to a non-technical stakeholder; Days 18-19 write a technical proposal or demo script; Day 20 handles a live objection from a skeptical technical buyer.',
    },
    {
      trackId: 'cross_functional_problem_solving',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 diagnose an ambiguous issue spanning engineering/support/sales and decide how to prioritize it; Days 23-24 balance an urgent customer ask against engineering constraints and communicate the decision.',
    },
    BEHAVIOURAL_PHASE,
  ],
  ai_engineer: [
    {
      trackId: 'llm_fundamentals',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: tokenization, context windows and basic prompting patterns (zero-shot, few-shot, chain-of-thought) first, then structured output and function/tool calling, then prompt evaluation and failure modes (hallucination, prompt injection, jailbreaks), and finally model selection and cost/latency trade-offs across providers.',
    },
    {
      trackId: 'rag_retrieval',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover embeddings and vector-database fundamentals; Days 11-12 move to chunking strategies and retrieval quality; Days 13-14 cover hybrid search, re-ranking, and agentic/multi-step retrieval.',
    },
    {
      trackId: 'ai_system_design_eval',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 are end-to-end production LLM feature design (latency, cost, caching, fallback strategy); Days 17-18 focus on building evaluation harnesses and golden datasets; Days 19-20 cover guardrails, safety constraints, and A/B testing AI features.',
    },
    {
      trackId: 'mlops_deployment',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover serving/deploying LLM pipelines and versioning prompts/models; Days 23-24 cover observability (tracing and logging AI calls) and cost monitoring.',
    },
    BEHAVIOURAL_PHASE,
  ],
  ml_engineer: [
    {
      trackId: 'ml_fundamentals',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Days 1-2 cover the bias-variance trade-off, regression and classification fundamentals; Days 3-4 cover tree-based models and ensembling (random forest, gradient boosting); Days 5-6 cover evaluation metrics and choosing the right one for the problem; Days 7-8 are algorithm-selection case studies, moving from easy to harder scenarios.',
    },
    {
      trackId: 'model_training_feature_eng',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover feature engineering and selection; Days 11-12 cover imbalanced, missing, or noisy data; Days 13-14 cover hyperparameter tuning and diagnosing over/underfitting.',
    },
    {
      trackId: 'mlops_deployment_scale',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover model serving and versioning (registry, rollback); Days 17-18 cover drift and data-quality monitoring in production; Days 19-20 cover CI/CD for ML and A/B testing models.',
    },
    {
      trackId: 'distributed_training_infra',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover data/model parallelism fundamentals; Days 23-24 cover GPU/cluster resource management and cost/performance trade-offs at scale.',
    },
    BEHAVIOURAL_PHASE,
  ],
  // ---- Batch A role expansion (2026-07-29) — see feature/roadmap-roles-4-14 ----
  data_scientist: [
    {
      trackId: 'stats_experimentation',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: descriptive statistics and distributions first, then sampling and the central limit theorem, then hypothesis testing with p-values and confidence intervals, then A/B test design and its pitfalls (peeking, multiple comparisons), then Bayesian reasoning, finishing with harder experiment-design case studies.',
    },
    {
      trackId: 'sql_data_wrangling',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover SQL joins and aggregations; Days 11-12 move to window functions and harder analytics queries; Days 13-14 cover Python/pandas wrangling and data-quality/EDA case studies.',
    },
    {
      trackId: 'ml_modelling',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover regression and classification fundamentals; Days 17-18 cover tree ensembles and choosing the right evaluation metric; Days 19-20 cover unsupervised/clustering and model-diagnosis case studies (overfitting, leakage).',
    },
    {
      trackId: 'product_case_analysis',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 define success metrics for a product and diagnose a metric drop; Days 23-24 design an experiment for a product change and communicate the insight to a non-technical stakeholder.',
    },
    BEHAVIOURAL_PHASE,
  ],
  devops_sre: [
    {
      trackId: 'linux_networking_scripting',
      firstDay: 1,
      lastDay: 6,
      guidance:
        'Days 1-2 cover Linux internals (processes, memory, filesystems); Days 3-4 cover networking (DNS, TCP/IP, HTTP, load balancing); Days 5-6 are shell/Python automation tasks and "the server is slow — diagnose it" troubleshooting scenarios.',
    },
    {
      trackId: 'cicd_iac',
      firstDay: 7,
      lastDay: 12,
      guidance:
        'Days 7-8 cover CI pipeline design; Days 9-10 cover Terraform/IaC concepts (state, modules, drift); Days 11-12 cover config management with secrets handling, deployment strategies (blue-green, canary), and pipeline-failure debugging.',
    },
    {
      trackId: 'containers_kubernetes',
      firstDay: 13,
      lastDay: 18,
      guidance:
        'Days 13-14 cover Docker images, layers and networking; Days 15-16 cover Kubernetes primitives (pods, deployments, services, ingress); Days 17-18 cover scaling, scheduling, resource limits, and debugging failing workloads (CrashLoopBackOff-style scenarios).',
    },
    {
      trackId: 'reliability_incident_response',
      firstDay: 19,
      lastDay: 24,
      guidance:
        'Days 19-20 cover SLIs, SLOs and error budgets; Days 21-22 cover monitoring and alerting design; Days 23-24 are live incident walkthroughs, postmortems, and capacity planning.',
    },
    BEHAVIOURAL_PHASE,
  ],
  cloud_engineer: [
    {
      trackId: 'cloud_fundamentals',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: compute options (VMs, serverless, containers) first, then storage classes and managed databases, then VPC networking (subnets, gateways, peering), then managed-vs-self-hosted trade-offs, finishing with multi-service scenario questions.',
    },
    {
      trackId: 'architecture_design',
      firstDay: 9,
      lastDay: 15,
      guidance:
        'Days 9-10 cover high-availability/multi-AZ design; Days 11-12 cover scalable web application architecture; Days 13-14 cover event-driven and serverless designs; Day 15 covers disaster recovery (RTO/RPO) and multi-region trade-offs.',
    },
    {
      trackId: 'security_iam_networking',
      firstDay: 16,
      lastDay: 20,
      guidance:
        'Days 16-17 cover IAM policies and least privilege; Days 18-19 cover network security (security groups, private endpoints) and encryption/key management; Day 20 is a compliance-driven design scenario.',
    },
    {
      trackId: 'cost_migration',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 are cost-review scenarios (right-sizing, reserved capacity); Days 23-24 cover migration planning (the 6 Rs) and writing a stakeholder-facing architecture proposal.',
    },
    BEHAVIOURAL_PHASE,
  ],
  cybersecurity_analyst: [
    {
      trackId: 'security_fundamentals',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: the CIA triad and security models first, then networking for security (TCP/IP, DNS, TLS), then cryptography basics (hashing, PKI), then authentication (MFA, SSO, OAuth), finishing with common attack classes (phishing, injection, MITM) moving from easy to harder.',
    },
    {
      trackId: 'threat_detection',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 are log-analysis scenarios; Days 11-12 cover SIEM queries, alert triage and MITRE ATT&CK mapping; Days 13-14 cover threat-hunting hypotheses and separating false positives from real signals.',
    },
    {
      trackId: 'incident_response',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover the incident-response lifecycle (NIST); Days 17-18 are containment/eradication walkthroughs; Days 19-20 cover basic forensics (disk, memory, network artefacts) and writing an incident report.',
    },
    {
      trackId: 'vuln_management_compliance',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover scan triage, CVSS prioritization and patching strategy; Days 23-24 cover compliance frameworks (ISO 27001, SOC 2, NIST CSF) and communicating risk to leadership.',
    },
    BEHAVIOURAL_PHASE,
  ],
  ai_product_manager: [
    {
      trackId: 'ai_fundamentals_for_pms',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: how LLMs work at PM depth (tokens, context windows, prompt vs RAG vs fine-tune) first, then capabilities and failure modes (hallucination), then cost/latency/quality trade-offs, finishing with build-vs-buy and model-selection decisions.',
    },
    {
      trackId: 'ai_product_sense',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover judging good vs bad AI use cases; Days 11-12 cover designing AI UX (communicating uncertainty, human-in-the-loop); Days 13-14 cover writing a PRD for an AI feature and prioritization case studies.',
    },
    {
      trackId: 'ai_metrics_evals',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover defining success metrics for AI features; Days 17-18 cover eval design (golden sets, human review, LLM-as-judge); Days 19-20 cover A/B testing AI features and monitoring quality drift after launch.',
    },
    {
      trackId: 'ai_execution_risk',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover shipping AI safely (guardrails, red-teaming basics) and a responsible-AI/compliance scenario; Days 23-24 cover stakeholder alignment cases and communicating roadmap trade-offs.',
    },
    BEHAVIOURAL_PHASE,
  ],
  // ---- Batch B role expansion (2026-07-29) — see feature/roadmap-roles-4-14 ----
  video_editor: [
    {
      trackId: 'editing_craft',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: cut types and when to use them (J/L cuts, match cuts, jump cuts) first, then continuity and coverage, then rhythm and pacing fundamentals, then montage and sequence construction, then timeline organization and keyboard-driven speed, finishing with harder editing-decision exercises against realistic scenario briefs.',
    },
    {
      trackId: 'storytelling_structure',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover story structure for edits (hook, tension, payoff) and editing for emotion vs information; Days 11-12 cover music-driven vs dialogue-driven pacing; Days 13-14 cover short-form vs long-form structure (Reels/Shorts vs YouTube) and restructuring a weak rough cut.',
    },
    {
      trackId: 'technical_workflow',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover codecs, formats and proxies, plus color correction vs grading fundamentals; Days 17-18 cover audio cleanup, levels and mixing basics, plus titles/graphics and safe margins; Days 19-20 cover export/delivery specs per platform and troubleshooting a broken deliverable.',
    },
    {
      trackId: 'client_communication_portfolio',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover interpreting a creative brief (asking the right scoping questions) and handling revision feedback professionally; Days 23-24 cover presenting and defending an edit decision, and structuring a showreel/portfolio that gets replies.',
    },
    BEHAVIOURAL_PHASE,
  ],
  ux_researcher: [
    {
      trackId: 'research_methods',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: qual vs quant and when each applies first, then choosing the right method for a question (interviews, surveys, usability tests, diary studies, card sorts), then sampling and recruiting, then writing unbiased research questions, finishing with study-design critique exercises moving from easy to harder.',
    },
    {
      trackId: 'interviewing_data_collection',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover writing a discussion guide and asking non-leading follow-ups; Days 11-12 cover moderated vs unmoderated usability testing and running a session against mock scenarios; Days 13-14 cover handling difficult participants and messy sessions.',
    },
    {
      trackId: 'analysis_synthesis',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover coding qualitative data and affinity mapping; Days 17-18 cover identifying themes vs anecdotes and triangulating qual + quant signals; Days 19-20 cover severity ratings, prioritizing findings, and turning findings into actionable insights.',
    },
    {
      trackId: 'stakeholder_influence',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover writing research readouts that get read and presenting findings that challenge a roadmap; Days 23-24 cover handling "we already knew that" pushback and measuring/communicating research impact.',
    },
    BEHAVIOURAL_PHASE,
  ],
  growth_marketer: [
    {
      trackId: 'growth_fundamentals',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: AARRR/funnel models and North Star metrics first, then unit economics (CAC, LTV, payback period), then segmentation and ICP definition, then growth loops vs funnels and channel-product fit, finishing with harder funnel-diagnosis cases.',
    },
    {
      trackId: 'acquisition_channels',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover paid fundamentals (auction mechanics, targeting, creative testing) across Meta/Google; Days 11-12 cover SEO and content-led acquisition; Days 13-14 cover email/WhatsApp and owned channels, plus channel-mix cases (where to spend the next ₹1L).',
    },
    {
      trackId: 'experimentation_analytics',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover hypothesis writing and prioritization (ICE) plus A/B test design with sample-size and significance pitfalls; Days 17-18 cover attribution models and their limits; Days 19-20 cover building a growth dashboard and diagnosing a metric drop from data.',
    },
    {
      trackId: 'retention_lifecycle_cro',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover activation/aha-moment analysis and a landing-page or onboarding CRO teardown; Days 23-24 cover lifecycle campaigns (winback, upsell) and churn diagnosis with a retention experiment plan.',
    },
    BEHAVIOURAL_PHASE,
  ],
  technical_writer_devrel: [
    {
      trackId: 'writing_craft',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: audience analysis and doc types (tutorial, how-to, reference, explanation — the Diátaxis split) first, then sentence-level clarity and plain language, then structuring a page (headings, progressive disclosure), then style guides and consistency, finishing with rewriting bad docs from easy to harder.',
    },
    {
      trackId: 'technical_depth',
      firstDay: 9,
      lastDay: 14,
      guidance:
        'Days 9-10 cover reading and explaining code you didn’t write; Days 11-12 cover documenting a REST API (auth, endpoints, errors, examples); Days 13-14 cover writing runnable code samples/quickstarts, explaining architecture with diagrams, and getting-started friction audits.',
    },
    {
      trackId: 'docs_tooling_workflow',
      firstDay: 15,
      lastDay: 20,
      guidance:
        'Days 15-16 cover docs-as-code (Git, Markdown, static-site generators) and review workflows with engineers; Days 17-18 cover versioning and deprecation notices; Days 19-20 cover docs metrics (search terms, feedback, support-ticket deflection) and an information-architecture redesign exercise.',
    },
    {
      trackId: 'devrel_content_strategy',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover blog posts and conference-talk abstracts developers actually want, plus demo apps and live-coding narratives; Days 23-24 cover community engagement (answering questions well, feeding insight back to product) and measuring DevRel impact.',
    },
    BEHAVIOURAL_PHASE,
  ],
  customer_success_manager: [
    {
      trackId: 'product_domain_fluency',
      firstDay: 1,
      lastDay: 6,
      guidance:
        'Days 1-2 cover learning a SaaS product deeply and fast, and mapping features to customer outcomes; Days 3-4 cover tiering/segmentation of a book of business; Days 5-6 cover the SaaS metrics that matter to CS (NRR, GRR, adoption, time-to-value).',
    },
    {
      trackId: 'lifecycle_management',
      firstDay: 7,
      lastDay: 13,
      guidance:
        'Days 7-8 cover onboarding plans and time-to-first-value; Days 9-10 cover success plans and QBR/EBR preparation; Days 11-12 cover adoption playbooks for stalled accounts and multithreading through champion changes; Day 13 covers managing a 30-50 account book with limited time.',
    },
    {
      trackId: 'commercial_conversations',
      firstDay: 14,
      lastDay: 20,
      guidance:
        'Days 14-15 cover renewal conversations and forecasting; Days 16-17 cover expansion/upsell discovery without being salesy; Days 18-19 cover price-increase/packaging-change conversations and churn-risk saves with escalation handling; Day 20 covers negotiating with procurement.',
    },
    {
      trackId: 'health_data_execution',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover designing a health score that predicts churn and using usage data to prioritize outreach; Days 23-24 cover voice-of-customer loops into product and running a cross-functional save play.',
    },
    BEHAVIOURAL_PHASE,
  ],
  management_consultant: [
    {
      trackId: 'case_math_structuring',
      firstDay: 1,
      lastDay: 8,
      guidance:
        'Progress logically: profitability trees and MECE issue trees first, then market sizing/guesstimates (top-down vs bottom-up), then fast case math (percentages, breakevens, CAGR under time pressure), then chart/exhibit interpretation, finishing with full mini-cases combining structure and math from easy to harder.',
    },
    {
      trackId: 'case_frameworks_judgment',
      firstDay: 9,
      lastDay: 15,
      guidance:
        'Days 9-10 cover profitability-decline cases; Days 11-12 cover market entry and pricing; Days 13-14 cover M&A/due diligence and operations/cost-cutting; Day 15 covers growth strategy and knowing when to break away from frameworks (interviewer-led vs candidate-led styles).',
    },
    {
      trackId: 'structured_communication',
      firstDay: 16,
      lastDay: 20,
      guidance:
        'Days 16-17 cover answer-first (Pyramid Principle) communication and synthesizing a case wrap-up in 60 seconds; Days 18-19 cover storylining a slide deck and writing an executive summary; Day 20 drills so-what discipline on every exhibit.',
    },
    {
      trackId: 'client_presence_fit',
      firstDay: 21,
      lastDay: 24,
      guidance:
        'Days 21-22 cover consulting-specific fit questions (why consulting, PEI-style leadership/impact stories tailored to the target firm); Days 23-24 cover handling pushback from a skeptical "client" and navigating ambiguity when data is missing. This is consulting-specific PEI drilling — the generic STAR behavioural days that follow (25-27) stay the standard cross-role track and must not duplicate these firm-specific drills.',
    },
    BEHAVIOURAL_PHASE,
  ],
};

export const PRACTICE_CONFIGS: RolePracticeConfig[] = BASE_CONFIGS.map((c) => ({
  ...c,
  phases: ROLE_PHASE_OVERRIDES[c.roleId] ?? standardPhases(c.tracks),
  finalSimulation: { ...FINAL_SIMULATION },
}));

export const PRACTICE_CONFIG_INDEX: Record<string, RolePracticeConfig> = Object.fromEntries(
  PRACTICE_CONFIGS.map((c) => [c.roleId, c])
);

export function getPracticeConfig(roleId: string): RolePracticeConfig | undefined {
  return PRACTICE_CONFIG_INDEX[roleId];
}

export function getTrackConfig(roleId: string, trackId: string): TrackConfig | undefined {
  return getPracticeConfig(roleId)?.tracks.find((t) => t.id === trackId);
}

/**
 * Known-safe track_id aliases Gemini has been observed to return instead of
 * the canonical id (e.g. Backend Engineer's design track is canonically
 * `lld_hld`, but Gemini repeatedly returns `hld` alone). Normalized
 * deterministically, locally, before validation — see normalizeTrackId
 * below — so one mechanical mismatch never forces a full ~9,000-token
 * regeneration. Deliberately narrow: every entry here maps to an EXISTING
 * track id already in PRACTICE_CONFIGS; this is never used to invent a new
 * track. Add an alias only once it's a genuinely safe, unambiguous rename.
 */
const TRACK_ID_ALIASES: Record<string, Record<string, string>> = {
  backend_engineer: {
    hld: 'lld_hld',
    lld: 'lld_hld',
    'lld/hld': 'lld_hld',
    system_design: 'lld_hld',
  },
};

/** Resolves a possibly-aliased track id to its canonical form for `roleId`.
 *  Returns the input unchanged when there's no known alias — including when
 *  it's already canonical, or when it's genuinely unknown (callers must
 *  still validate the result against the role's real track ids; this never
 *  fabricates a track id that doesn't exist). */
export function normalizeTrackId(roleId: string, trackId: string): string {
  return TRACK_ID_ALIASES[roleId]?.[trackId] ?? trackId;
}
