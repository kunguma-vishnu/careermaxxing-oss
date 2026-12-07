import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/**
 * Static + role-page sitemap. No Supabase/AI calls. The role-page paths are
 * listed explicitly (matching the individually-authored
 * app/roadmap/[role-slug]/page.tsx files that actually exist) rather than
 * derived from generateStaticParams or any shared content map — add a line
 * here whenever a new role page file ships, and DON'T list a slug that has no
 * page yet (it would advertise a 404 to search engines).
 *
 * All 26 role pages: the 12 catalog roles (Batch 1 + Batch 2) plus the
 * early-access roles that aren't in the product catalog yet (AI Engineer,
 * ML Engineer; Batch 3: Data Scientist, DevOps/SRE, Cloud Engineer,
 * Cybersecurity Analyst, Forward Deployed Engineer, Video Editor; Batch 4:
 * AI Product Manager, UX Researcher, Growth Marketer, Technical Writer /
 * Developer Advocate, Customer Success Manager, Management Consultant), plus
 * the standalone practice resources (DSA 75, DSA FAQ 150) in
 * PRACTICE_RESOURCE_SLUGS. Keep both lists in sync with
 * PUBLISHED_CATALOG_SLUGS + PUBLIC_EARLY_ACCESS_ROLE_LINKS +
 * PUBLIC_PRACTICE_RESOURCE_LINKS in lib/roadmap/publicRoleDirectory.ts.
 */
const ROLE_SLUGS = [
  'backend-engineer',
  'frontend-engineer',
  'fullstack-engineer',
  'sdet-qa',
  'data-analyst',
  'data-engineer',
  'product-manager',
  'business-analyst',
  'ui-ux-designer',
  'digital-marketer',
  'b2b-sales',
  'financial-analyst',
  'ai-engineer',
  'ml-engineer',
  'data-scientist',
  'devops-sre',
  'cloud-engineer',
  'cybersecurity-analyst',
  'forward-deployed-engineer',
  'video-editor',
  'ai-product-manager',
  'ux-researcher',
  'growth-marketer',
  'technical-writer-devrel',
  'customer-success-manager',
  'management-consultant',
] as const;

const PRACTICE_RESOURCE_SLUGS = ['dsa-75', 'dsa-faq-150'] as const;

// Public SEO/content pages (app/<path>/page.tsx each) — the Careermaxxing
// topical guides plus the high-intent product landing pages. /job-matching is
// listed because signed-out visitors (and crawlers) get a public marketing
// page there; the signed-in tool at the same URL is never crawled.
const SEO_PATHS = [
  '/what-is-careermaxxing',
  '/careermaxxing-guide',
  '/careermaxxing-india',
  '/careermaxxing-for-software-engineers',
  '/ats-resume-checker',
  '/resume-analyzer',
  '/resume-tailoring',
  '/job-matching',
  '/interview-preparation',
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = ['', '/pricing', '/help', '/privacy', '/terms', '/refund-policy', '/free', '/roadmap', '/hiring-now'];

  return [
    ...staticPaths.map((path) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency: 'weekly' as const,
      priority: path === '' ? 1 : 0.6,
    })),
    ...SEO_PATHS.map((path) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...ROLE_SLUGS.map((slug) => ({
      url: `${SITE_URL}/roadmap/${slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...PRACTICE_RESOURCE_SLUGS.map((slug) => ({
      url: `${SITE_URL}/roadmap/${slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
