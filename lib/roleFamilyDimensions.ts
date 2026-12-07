/**
 * Deterministic role-family classification for the "Where You Stand" panel
 * (lib/dashboard.ts). No AI call — keyword-matches the audit's existing
 * free-text profile.domain/top_roles against a fixed family list so the
 * comparison-dimension LABELS shown to the user stop being hardcoded
 * software-engineering terms (e.g. "System Design") for every resume
 * regardless of role. The underlying VALUES still come from the same 3
 * generic AI-produced scores (technical depth / project impact /
 * achievement) — only the wording changes per family, since the audit
 * model does not emit role-conditioned scores. A 4th "Shortlist
 * Readiness" dimension existed briefly (2026-07-28) and was dropped —
 * it replaced one generic/non-differentiated dimension with a different
 * universal one instead of actually fixing the problem. Exactly 3 bars now.
 */

/** Prefixed "Ats" to avoid colliding with lib/ai.ts's own, unrelated
 *  14-bucket RoleFamily (Job Matching's role_family) — same word, different
 *  taxonomies, previously a real source of confusion. */
export type AtsRoleFamily =
  | 'engineering'
  | 'data'
  | 'product_business'
  | 'design'
  | 'marketing'
  | 'sales'
  | 'finance'
  | 'creative_media'
  | 'general';

export interface StandLabelSet {
  /** Proxies profile score "technical depth". */
  expertise: string;
  /** Proxies profile score "project impact". */
  impact: string;
  /** Proxies profile score "achievement". */
  achievement: string;
}

export const STAND_LABELS: Record<AtsRoleFamily, StandLabelSet> = {
  engineering: {
    expertise: 'Technical Depth',
    impact: 'Project & System Impact',
    achievement: 'Achievement Impact',
  },
  data: {
    expertise: 'Analytical Depth',
    impact: 'Data Project Impact',
    achievement: 'Achievement Impact',
  },
  product_business: {
    expertise: 'Domain/Product Expertise',
    impact: 'Execution & Delivery Impact',
    achievement: 'Achievement Impact',
  },
  design: {
    expertise: 'Design Craft Expertise',
    impact: 'Portfolio & Project Impact',
    achievement: 'Achievement Impact',
  },
  marketing: {
    expertise: 'Marketing Expertise',
    impact: 'Campaign Impact',
    achievement: 'Achievement Impact',
  },
  sales: {
    expertise: 'Sales/Relationship Expertise',
    impact: 'Revenue & Deal Impact',
    achievement: 'Achievement Impact',
  },
  finance: {
    expertise: 'Financial Expertise',
    impact: 'Analysis Impact',
    achievement: 'Achievement Impact',
  },
  creative_media: {
    expertise: 'Editing Software Proficiency',
    impact: 'Storytelling/Pacing',
    achievement: 'Portfolio Quality',
  },
  general: {
    expertise: 'Domain Expertise',
    impact: 'Execution Impact',
    achievement: 'Achievement Impact',
  },
};

/** Ordered so a resume matching multiple families lands on the most specific one first. */
const FAMILY_KEYWORDS: { family: AtsRoleFamily; keywords: string[] }[] = [
  {
    family: 'creative_media',
    keywords: [
      'video editor', 'video editing', 'motion graphics', 'content writer', 'copywriter',
      'technical writer', 'developer advocate', 'devrel', 'videographer', 'film editor',
    ],
  },
  {
    family: 'design',
    keywords: ['ui/ux', 'ui designer', 'ux designer', 'ux researcher', 'product designer', 'graphic designer', 'interaction designer'],
  },
  {
    family: 'data',
    keywords: ['data analyst', 'data scientist', 'data engineer', 'business intelligence', 'analytics engineer', 'bi analyst'],
  },
  {
    family: 'marketing',
    keywords: ['digital marketer', 'digital marketing', 'growth marketer', 'growth marketing', 'seo', 'performance marketing', 'content marketing', 'social media marketing'],
  },
  {
    family: 'sales',
    keywords: ['b2b sales', 'account executive', 'business development', 'customer success', 'sales representative', 'sales manager'],
  },
  {
    family: 'finance',
    keywords: ['financial analyst', 'finance', 'accounting', 'fp&a', 'investment analyst', 'equity research'],
  },
  {
    family: 'product_business',
    keywords: ['product manager', 'product owner', 'business analyst', 'management consultant', 'consultant', 'program manager'],
  },
  {
    family: 'engineering',
    keywords: [
      'engineer', 'developer', 'software', 'backend', 'frontend', 'full stack', 'full-stack',
      'devops', 'sre', 'site reliability', 'cloud', 'machine learning', 'ml engineer', 'ai engineer',
      'qa', 'sdet', 'quality assurance', 'security analyst', 'cybersecurity', 'programmer', 'coding',
    ],
  },
];

export function classifyRoleFamily(domain: string | undefined | null, topRoles: string[] | undefined | null): AtsRoleFamily {
  const haystack = `${domain ?? ''} ${(topRoles ?? []).join(' ')}`.toLowerCase();
  if (!haystack.trim()) return 'general';
  for (const { family, keywords } of FAMILY_KEYWORDS) {
    if (keywords.some((k) => haystack.includes(k))) return family;
  }
  return 'general';
}

export function getStandLabels(domain: string | undefined | null, topRoles: string[] | undefined | null): StandLabelSet {
  return STAND_LABELS[classifyRoleFamily(domain, topRoles)];
}
