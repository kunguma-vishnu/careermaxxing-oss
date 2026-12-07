import { SUPPORTED_ROLES } from '@/lib/roadmap/roles';

/**
 * Which optional extras the modal OFFERS, and what it suggests inside them,
 * per role. This file decides presentation only — it never supplies a value.
 * Every rating, hobby, language and reference is typed by the candidate; the
 * suggestions below are placeholder/quick-add hints, so a designer sees
 * "Visual design"/"Figma" and a marketer sees "Copywriting"/"Google Ads"
 * rather than one generic engineering-shaped list.
 *
 * Deliberately keyed off `SUPPORTED_ROLES` (lib/roadmap/roles.ts) so the role
 * catalog stays single-sourced, but a portfolio does NOT require a roadmap:
 * `GENERIC_FIELDS` is the fallback whenever the role is unknown, and the modal
 * always lets the user pick a different role than the detected one.
 */

export interface ExtrasFieldConfig {
  /** Heading for the skill-rating group, e.g. "Professional skills". */
  skillsLabel: string;
  /** Heading for the tool-rating group, e.g. "Tools & software". */
  toolsLabel: string;
  /** Quick-add suggestions for skill ratings — never pre-filled with a value. */
  skillSuggestions: string[];
  /** Quick-add suggestions for tool ratings — never pre-filled with a value. */
  toolSuggestions: string[];
}

export const GENERIC_FIELDS: ExtrasFieldConfig = {
  skillsLabel: 'Professional skills',
  toolsLabel: 'Tools & software',
  skillSuggestions: ['Communication', 'Problem solving', 'Collaboration', 'Ownership', 'Mentoring'],
  toolSuggestions: ['Excel', 'Slack', 'Notion', 'Jira', 'Google Workspace'],
};

/**
 * Per-role overrides. A role absent from this map falls back to
 * GENERIC_FIELDS, so adding a role to SUPPORTED_ROLES can never break the
 * modal — it just gets the generic suggestions until someone writes its entry.
 */
const BY_ROLE: Record<string, ExtrasFieldConfig> = {
  backend_engineer: {
    skillsLabel: 'Engineering skills',
    toolsLabel: 'Languages & tools',
    skillSuggestions: ['System design', 'Debugging', 'Code review', 'API design', 'Performance tuning'],
    toolSuggestions: ['Java', 'Python', 'PostgreSQL', 'Docker', 'Kubernetes', 'AWS'],
  },
  frontend_engineer: {
    skillsLabel: 'Engineering skills',
    toolsLabel: 'Languages & tools',
    skillSuggestions: ['Component architecture', 'Accessibility', 'Performance', 'Testing', 'Code review'],
    toolSuggestions: ['TypeScript', 'React', 'Next.js', 'Tailwind', 'Figma', 'Playwright'],
  },
  fullstack_engineer: {
    skillsLabel: 'Engineering skills',
    toolsLabel: 'Languages & tools',
    skillSuggestions: ['System design', 'API design', 'Testing', 'Debugging', 'Code review'],
    toolSuggestions: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'AWS'],
  },
  sdet_qa: {
    skillsLabel: 'Quality skills',
    toolsLabel: 'Frameworks & tools',
    skillSuggestions: ['Test strategy', 'Automation design', 'Exploratory testing', 'Bug triage', 'CI pipelines'],
    toolSuggestions: ['Selenium', 'Playwright', 'Cypress', 'JMeter', 'Postman', 'Jenkins'],
  },
  data_analyst: {
    skillsLabel: 'Analytics skills',
    toolsLabel: 'Tools & platforms',
    skillSuggestions: ['SQL modelling', 'Data storytelling', 'Dashboard design', 'Statistics', 'Stakeholder comms'],
    toolSuggestions: ['SQL', 'Excel', 'Tableau', 'Power BI', 'Python', 'dbt'],
  },
  data_engineer: {
    skillsLabel: 'Engineering skills',
    toolsLabel: 'Tools & platforms',
    skillSuggestions: ['Pipeline design', 'Data modelling', 'Orchestration', 'Data quality', 'Cost optimisation'],
    toolSuggestions: ['Python', 'SQL', 'Spark', 'Airflow', 'Snowflake', 'Kafka'],
  },
  product_manager: {
    skillsLabel: 'Product skills',
    toolsLabel: 'Tools',
    skillSuggestions: ['Discovery', 'Roadmapping', 'Prioritisation', 'Stakeholder management', 'Data analysis'],
    toolSuggestions: ['Jira', 'Figma', 'Amplitude', 'Notion', 'SQL', 'Miro'],
  },
  business_analyst: {
    skillsLabel: 'Analysis skills',
    toolsLabel: 'Tools',
    skillSuggestions: ['Requirements gathering', 'Process mapping', 'Stakeholder management', 'Documentation', 'UAT'],
    toolSuggestions: ['Excel', 'SQL', 'Visio', 'Jira', 'Confluence', 'Power BI'],
  },
  ui_ux_designer: {
    skillsLabel: 'Design skills',
    toolsLabel: 'Software',
    skillSuggestions: ['Interaction design', 'User research', 'Design systems', 'Prototyping', 'Visual design'],
    toolSuggestions: ['Figma', 'Framer', 'Adobe XD', 'Illustrator', 'Webflow', 'Maze'],
  },
  digital_marketer: {
    skillsLabel: 'Marketing skills',
    toolsLabel: 'Platforms & tools',
    skillSuggestions: ['Campaign strategy', 'Copywriting', 'SEO', 'Analytics', 'Content planning'],
    toolSuggestions: ['Google Ads', 'Meta Ads', 'Google Analytics', 'HubSpot', 'Mailchimp', 'Semrush'],
  },
  b2b_sales: {
    skillsLabel: 'Sales skills',
    toolsLabel: 'Tools',
    skillSuggestions: ['Prospecting', 'Discovery calls', 'Negotiation', 'Pipeline management', 'Account planning'],
    toolSuggestions: ['Salesforce', 'HubSpot', 'Outreach', 'LinkedIn Sales Navigator', 'Gong'],
  },
  financial_analyst: {
    skillsLabel: 'Finance skills',
    toolsLabel: 'Tools',
    skillSuggestions: ['Financial modelling', 'Valuation', 'Forecasting', 'Variance analysis', 'Reporting'],
    toolSuggestions: ['Excel', 'SQL', 'Power BI', 'Bloomberg', 'SAP', 'Tableau'],
  },
};

/** Role options for the modal's picker, plus a "not listed" generic choice. */
export const EXTRAS_ROLE_OPTIONS: { id: string; label: string }[] = [
  ...SUPPORTED_ROLES.map((r) => ({ id: r.id, label: r.label })),
  { id: 'generic', label: 'Something else' },
];

/** Never throws and never returns undefined — unknown ids get the generic set. */
export function extrasFieldsForRole(roleId: string | null | undefined): ExtrasFieldConfig {
  if (!roleId) return GENERIC_FIELDS;
  return BY_ROLE[roleId] ?? GENERIC_FIELDS;
}
