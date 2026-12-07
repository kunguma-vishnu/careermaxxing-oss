import { PUBLIC_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';

/**
 * Deterministic job-title → role-family classification for /hiring-now.
 * Pure string matching, no AI. Families are the existing published role
 * slugs from lib/roadmap/publicRoleDirectory.ts (backend-engineer,
 * data-analyst, …) so the hiring page and the public role guides speak the
 * same taxonomy.
 *
 * Rules are ordered most-specific-first and the FIRST matching rule wins
 * (e.g. "ux researcher" must be tested before the ui-ux-designer rule).
 * A title matching no rule stays uncategorized (null) — never forced into
 * a family. Generic titles like "Software Engineer II" are deliberately
 * uncategorized: guessing frontend vs backend from nothing would be wrong
 * more often than right.
 */

interface TaxonomyRule {
  family: string;
  /**
   * Lowercase keywords. Multi-word phrases match as substrings; single
   * words/acronyms match on word boundaries (so "sre" never matches
   * inside another word).
   */
  keywords: string[];
}

const RULES: TaxonomyRule[] = [
  { family: 'ux-researcher', keywords: ['ux researcher', 'ux research', 'user researcher', 'user research', 'design researcher'] },
  {
    family: 'ui-ux-designer',
    keywords: ['ux designer', 'ui designer', 'ui/ux', 'ux/ui', 'product designer', 'product design', 'interaction designer', 'visual designer', 'design lead'],
  },
  { family: 'ai-product-manager', keywords: ['ai product manager', 'product manager, ai', 'product manager - ai', 'product manager (ai'] },
  { family: 'product-manager', keywords: ['product manager', 'product management', 'product owner', 'product lead'] },
  { family: 'ml-engineer', keywords: ['machine learning', 'ml engineer', 'mlops', 'deep learning engineer'] },
  {
    family: 'ai-engineer',
    keywords: ['ai engineer', 'genai', 'generative ai', 'llm engineer', 'applied ai', 'prompt engineer', 'agent engineer', 'ai/ml engineer'],
  },
  { family: 'data-scientist', keywords: ['data scientist', 'data science', 'research scientist'] },
  { family: 'data-engineer', keywords: ['data engineer', 'data engineering', 'analytics engineer', 'big data', 'etl developer', 'data platform engineer'] },
  {
    family: 'data-analyst',
    keywords: ['data analyst', 'business intelligence', 'bi analyst', 'bi developer', 'product analyst', 'analytics analyst', 'reporting analyst', 'mis analyst'],
  },
  { family: 'business-analyst', keywords: ['business analyst'] },
  {
    family: 'sdet-qa',
    keywords: ['sdet', 'qa engineer', 'qa analyst', 'quality assurance', 'quality engineer', 'quality analyst', 'test engineer', 'test automation', 'software engineer in test', 'automation tester'],
  },
  {
    family: 'devops-sre',
    keywords: ['devops', 'site reliability', 'sre', 'platform engineer', 'infrastructure engineer', 'release engineer', 'build engineer', 'systems engineer'],
  },
  { family: 'cloud-engineer', keywords: ['cloud engineer', 'cloud architect', 'cloud infrastructure', 'aws engineer', 'azure engineer', 'gcp engineer'] },
  {
    family: 'cybersecurity-analyst',
    keywords: ['security engineer', 'security analyst', 'cybersecurity', 'cyber security', 'infosec', 'information security', 'application security', 'appsec', 'soc analyst', 'penetration tester', 'security researcher'],
  },
  { family: 'forward-deployed-engineer', keywords: ['forward deployed', 'forward-deployed'] },
  { family: 'fullstack-engineer', keywords: ['full stack', 'fullstack', 'full-stack', 'mern'] },
  {
    family: 'frontend-engineer',
    keywords: ['frontend', 'front end', 'front-end', 'react developer', 'react engineer', 'react.js', 'ui engineer', 'ui developer', 'web developer', 'angular developer', 'vue developer', 'javascript developer'],
  },
  {
    family: 'backend-engineer',
    keywords: ['backend', 'back end', 'back-end', 'java developer', 'java engineer', 'java software', 'python developer', 'python engineer', 'golang', 'go developer', 'node.js', 'nodejs', 'api engineer', 'server engineer', 'ruby on rails', '.net developer', 'php developer', 'microservices', 'distributed systems engineer'],
  },
  { family: 'technical-writer-devrel', keywords: ['technical writer', 'technical writing', 'documentation engineer', 'developer advocate', 'developer relations', 'devrel', 'developer evangelist'] },
  { family: 'customer-success-manager', keywords: ['customer success'] },
  { family: 'growth-marketer', keywords: ['growth marketer', 'growth marketing', 'performance marketing', 'performance marketer', 'user acquisition', 'growth hacker'] },
  {
    family: 'digital-marketer',
    keywords: ['digital marketing', 'digital marketer', 'seo', 'search engine optimization', 'sem', 'social media', 'content marketing', 'email marketing', 'marketing analyst', 'marketing executive', 'marketing associate', 'marketing manager'],
  },
  {
    family: 'b2b-sales',
    keywords: ['account executive', 'sales development', 'sdr', 'business development representative', 'bdr', 'enterprise sales', 'inside sales', 'field sales', 'regional sales', 'sales manager', 'sales engineer', 'business development manager', 'key account manager'],
  },
  { family: 'financial-analyst', keywords: ['financial analyst', 'finance analyst', 'fp&a', 'financial planning', 'finance manager', 'treasury analyst'] },
  { family: 'management-consultant', keywords: ['management consultant', 'strategy consultant', 'strategy & operations', 'strategy and operations', 'business strategy'] },
  { family: 'video-editor', keywords: ['video editor', 'video editing', 'motion graphics', 'motion designer'] },
];

const PUBLISHED_FAMILY_SLUGS = new Set(PUBLIC_ROLE_LINKS.map((r) => r.slug));

/** Escaped for use inside a RegExp. */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMPILED: { family: string; patterns: RegExp[] }[] = RULES.map((rule) => ({
  family: rule.family,
  patterns: rule.keywords.map((kw) =>
    kw.includes(' ')
      ? new RegExp(escapeRegExp(kw))
      : new RegExp(`(^|[^a-z0-9])${escapeRegExp(kw)}([^a-z0-9]|$)`)
  ),
}));

/**
 * Classify a job title into a role-family slug, or null when no rule
 * matches. Only ever returns families that have a live public role page.
 */
export function classifyTitle(title: string): string | null {
  const normalized = title.toLowerCase();
  for (const rule of COMPILED) {
    if (rule.patterns.some((p) => p.test(normalized))) {
      return PUBLISHED_FAMILY_SLUGS.has(rule.family) ? rule.family : null;
    }
  }
  return null;
}

/** Display label for a family slug (falls back to the slug itself). */
export function roleFamilyLabel(family: string): string {
  return PUBLIC_ROLE_LINKS.find((r) => r.slug === family)?.label ?? family;
}
