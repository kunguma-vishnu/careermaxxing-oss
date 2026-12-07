export type InterviewPrepRoleId =
  | 'software_engineering'
  | 'testing_sdet'
  | 'data_analyst'
  | 'business_analyst'
  | 'data_engineering'
  | 'product_management'
  | 'forward_deployed_engineer'
  | 'ui_ux_design'
  | 'video_editing'
  | 'content_writing'
  | 'digital_marketing'
  | 'b2b_sales'
  | 'financial_analysis'
  | 'generic_white_collar';

export interface InterviewPrepRoleProfile {
  id: InterviewPrepRoleId;
  label: string;
  sections: readonly string[];
}

export const INTERVIEW_PREP_ROLE_PROFILES: Record<InterviewPrepRoleId, InterviewPrepRoleProfile> = {
  software_engineering: {
    id: 'software_engineering',
    label: 'Software engineering',
    sections: [
      'Architecture and boundaries',
      'Implementation approach',
      'APIs, integrations, and data only when relevant',
      'Reliability and testing',
      'Trade-offs and alternatives',
      'Likely interview questions and strong answers',
    ],
  },
  testing_sdet: {
    id: 'testing_sdet',
    label: 'QA / Testing / SDET',
    sections: [
      'Test strategy and risk coverage',
      'Scenarios, edge cases, and test data',
      'Automation design and maintainability',
      'Defect investigation and triage',
      'CI, reporting, and quality outcomes',
      'Likely interview questions and strong answers',
    ],
  },
  data_analyst: {
    id: 'data_analyst',
    label: 'Data analysis',
    sections: [
      'Business question and success measure',
      'Data sources, SQL, and analytical method',
      'Data quality and assumptions',
      'Insights and recommendations',
      'Stakeholder communication and impact',
      'Likely interview questions and strong answers',
    ],
  },
  business_analyst: {
    id: 'business_analyst',
    label: 'Business analysis',
    sections: [
      'Business problem and requirements',
      'Process and stakeholder discovery',
      'Analysis, options, and recommendations',
      'Acceptance criteria and change decisions',
      'Outcome and stakeholder alignment',
      'Likely interview questions and strong answers',
    ],
  },
  data_engineering: {
    id: 'data_engineering',
    label: 'Data engineering',
    sections: [
      'Pipeline architecture and data flow',
      'Data modelling and transformations',
      'Orchestration, observability, and data quality',
      'Scale, reliability, and recovery',
      'Trade-offs and cost decisions',
      'Likely interview questions and strong answers',
    ],
  },
  product_management: {
    id: 'product_management',
    label: 'Product management',
    sections: [
      'User problem and discovery',
      'Prioritisation and scope decisions',
      'Requirements and success criteria',
      'Metrics, experiments, and outcomes',
      'Stakeholder decisions and trade-offs',
      'Likely interview questions and strong answers',
    ],
  },
  forward_deployed_engineer: {
    id: 'forward_deployed_engineer',
    label: 'Forward Deployed Engineer',
    sections: [
      'Customer discovery and problem framing',
      'Solution and integration approach',
      'Deployment and production readiness',
      'Adoption, enablement, and stakeholder alignment',
      'Incident handling and trade-offs',
      'Likely interview questions and strong answers',
    ],
  },
  ui_ux_design: {
    id: 'ui_ux_design',
    label: 'UI/UX design',
    sections: [
      'User problem and research',
      'Design process and key decisions',
      'Prototype and interaction choices',
      'Usability testing and iteration',
      'Handoff, constraints, and outcomes',
      'Likely interview questions and strong answers',
    ],
  },
  video_editing: {
    id: 'video_editing',
    label: 'Video editing',
    sections: [
      'Creative brief and audience',
      'Storytelling and pacing choices',
      'Editing workflow and tools',
      'Revisions and stakeholder feedback',
      'Delivery, distribution, and performance',
      'Likely interview questions and strong answers',
    ],
  },
  content_writing: {
    id: 'content_writing',
    label: 'Content writing',
    sections: [
      'Audience, brief, and purpose',
      'Research and source evaluation',
      'Structure, writing, and editing choices',
      'SEO and distribution when relevant',
      'Outcomes and lessons',
      'Likely interview questions and strong answers',
    ],
  },
  digital_marketing: {
    id: 'digital_marketing',
    label: 'Digital marketing',
    sections: [
      'Campaign objective and audience',
      'Channel and campaign strategy',
      'Creative, messaging, and experiments',
      'Measurement, attribution, and optimisation',
      'Results and lessons',
      'Likely interview questions and strong answers',
    ],
  },
  b2b_sales: {
    id: 'b2b_sales',
    label: 'B2B sales',
    sections: [
      'Account research and ICP fit',
      'Discovery and qualification',
      'Deal strategy and stakeholder mapping',
      'Objections, negotiation, and risk',
      'Pipeline and commercial outcomes',
      'Likely interview questions and strong answers',
    ],
  },
  financial_analysis: {
    id: 'financial_analysis',
    label: 'Financial analysis',
    sections: [
      'Business question and assumptions',
      'Model structure and data sources',
      'Analysis, scenarios, and sensitivities',
      'Controls, risk, and validation',
      'Recommendations and decision impact',
      'Likely interview questions and strong answers',
    ],
  },
  generic_white_collar: {
    id: 'generic_white_collar',
    label: 'Role-specific professional preparation',
    sections: [
      'Responsibilities and objective',
      'Process and tools',
      'Stakeholders and collaboration',
      'Decisions, challenges, and trade-offs',
      'Outcomes and lessons',
      'Likely interview questions and strong answers',
    ],
  },
};

function normalized(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/**
 * Refines the Job Match role family with the stored job title. This keeps
 * Interview Preparation-specific distinctions (FDE, data engineering vs.
 * analysis, business analysis) out of the wider Job Match taxonomy.
 */
export function resolveInterviewPrepRole(
  roleFamily: string | null | undefined,
  jobTitle: string | null | undefined,
): InterviewPrepRoleProfile {
  const family = normalized(roleFamily);
  const title = normalized(jobTitle);

  if (/\b(forward deployed|fde)\b/.test(title)) return INTERVIEW_PREP_ROLE_PROFILES.forward_deployed_engineer;
  if (/\b(qa|quality assurance|quality engineer|test engineer|testing|sdet)\b/.test(title) || family === 'testing_sdet') {
    return INTERVIEW_PREP_ROLE_PROFILES.testing_sdet;
  }
  if (/\b(data engineer|analytics engineer|etl engineer|data platform)\b/.test(title)) {
    return INTERVIEW_PREP_ROLE_PROFILES.data_engineering;
  }
  if (/\b(business analyst|business systems analyst|functional analyst)\b/.test(title)) {
    return INTERVIEW_PREP_ROLE_PROFILES.business_analyst;
  }
  if (/\b(data analyst|bi analyst|business intelligence analyst|analytics analyst)\b/.test(title)) {
    return INTERVIEW_PREP_ROLE_PROFILES.data_analyst;
  }
  if (family === 'data') {
    return /\b(engineer|pipeline|platform|etl)\b/.test(title)
      ? INTERVIEW_PREP_ROLE_PROFILES.data_engineering
      : INTERVIEW_PREP_ROLE_PROFILES.data_analyst;
  }
  if (/\b(product manager|product owner|product management)\b/.test(title) || family === 'product') {
    return INTERVIEW_PREP_ROLE_PROFILES.product_management;
  }
  if (/\b(ui|ux|user experience|user interface|product designer|interaction designer)\b/.test(title) || family === 'design') {
    return INTERVIEW_PREP_ROLE_PROFILES.ui_ux_design;
  }
  if (/\b(video|film|motion|post-production|post production)\b/.test(title) || family === 'video_editing') {
    return INTERVIEW_PREP_ROLE_PROFILES.video_editing;
  }
  if (/\b(content|copywriter|copy writer|editorial|technical writer)\b/.test(title) || family === 'content_writing') {
    return INTERVIEW_PREP_ROLE_PROFILES.content_writing;
  }
  if (/\b(marketing|growth|seo|performance marketer|paid media)\b/.test(title) || family === 'marketing') {
    return INTERVIEW_PREP_ROLE_PROFILES.digital_marketing;
  }
  if (/\b(sales|account executive|business development|revenue)\b/.test(title) || family === 'sales') {
    return INTERVIEW_PREP_ROLE_PROFILES.b2b_sales;
  }
  if (/\b(financial|finance|fp&a|investment|credit analyst|equity research)\b/.test(title) || family === 'finance') {
    return INTERVIEW_PREP_ROLE_PROFILES.financial_analysis;
  }
  if (family === 'software_engineering' || /\b(software|developer|engineer|engineering)\b/.test(title)) {
    return INTERVIEW_PREP_ROLE_PROFILES.software_engineering;
  }
  return INTERVIEW_PREP_ROLE_PROFILES.generic_white_collar;
}
