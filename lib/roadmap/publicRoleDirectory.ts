import { SUPPORTED_ROLES } from '@/lib/roadmap/roles';

/**
 * Navigation-only directory (slug + label) for the public roadmap pages —
 * used by the /roadmap hub, each role page's "Other roles" cross-links, and
 * app/sitemap.ts. Deliberately NOT the prep content itself (phases, sample
 * questions, chips, FAQ) — that lives hand-authored directly in each
 * app/roadmap/[role-slug]/page.tsx file.
 *
 * Two things this file tracks that the raw SUPPORTED_ROLES catalog can't:
 *
 * 1. Which catalog roles actually have a live page yet. The catalog has 12
 *    roles but pages ship in batches, so PUBLISHED_CATALOG_SLUGS gates the
 *    hub/cross-links to only roles with a real page (no dead links to
 *    unbuilt roles).
 * 2. Roles that have a public learning page but are NOT in the product
 *    catalog yet (e.g. AI Engineer). These get an early-access CTA on their
 *    page instead of the Interview Ready signup bridge, and they're listed
 *    here separately since they can't be derived from SUPPORTED_ROLES.
 */
export interface PublicRoleLink {
  slug: string;
  label: string;
  /** Card subtitle on the /roadmap hub grid. Defaults to "Full skill roadmap" (role pages) when omitted. */
  subtitle?: string;
}

/**
 * Catalog roles (in lib/roadmap/roles.ts) whose learning page is live.
 * Add a slug here in the same commit that adds its page.tsx file.
 */
const PUBLISHED_CATALOG_SLUGS = new Set<string>([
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
  // Phase 1 roles, flipped to published 2026-07-29 after live-verified
  // product support (see feature/roadmap-role-expansion + the projectKind
  // re-verification on feature/roadmap-roles-4-14).
  'ai-engineer',
  'ml-engineer',
  'forward-deployed-engineer',
  // Batch A/B roles, flipped to published 2026-07-29 after their soak
  // period (see feature/roadmap-roles-4-14 for the original curriculum
  // design/implementation and feature/roadmap-roles-publish-all for the
  // publish flip).
  'data-scientist',
  'devops-sre',
  'cloud-engineer',
  'cybersecurity-analyst',
  'video-editor',
  'ai-product-manager',
  'ux-researcher',
  'growth-marketer',
  'technical-writer-devrel',
  'customer-success-manager',
  'management-consultant',
]);

/**
 * Published catalog roles — these bridge to the real Interview Ready product
 * (their page CTA links to /signup). Labels/slugs are derived from
 * SUPPORTED_ROLES so they never drift from the rest of the app.
 */
export const PUBLIC_ROLE_LINKS: PublicRoleLink[] = SUPPORTED_ROLES.map((r) => ({
  slug: r.id.replace(/_/g, '-'),
  label: r.label,
})).filter((r) => PUBLISHED_CATALOG_SLUGS.has(r.slug));

/**
 * Published roles that have a public learning page but are NOT (yet) in the
 * product catalog. Their page shows an early-access/waitlist CTA rather than
 * the Interview Ready signup, because the paid product can't build a plan for
 * them yet. Move a role into SUPPORTED_ROLES + PUBLISHED_CATALOG_SLUGS (and
 * drop it from here) once the product actually supports it.
 */
export const PUBLIC_EARLY_ACCESS_ROLE_LINKS: PublicRoleLink[] = [];

/**
 * Standalone static practice/reference resources — not tied to any one role,
 * so they don't belong in either role list above. Each still gets its own
 * app/roadmap/[slug]/page.tsx and shows up in the hub grid and every role
 * page's "Other roles" cross-links, same as a role page.
 */
export const PUBLIC_PRACTICE_RESOURCE_LINKS: PublicRoleLink[] = [
  { slug: 'dsa-75', label: 'DSA 75', subtitle: '75 practice problems' },
  { slug: 'dsa-faq-150', label: 'DSA FAQ 150', subtitle: '150 interview questions' },
];

/**
 * Every published public role page — catalog + early-access — plus the
 * standalone practice resources. Used by the hub grid and each page's "Other
 * roles" cross-links so all live pages link to each other regardless of
 * which bucket they're in.
 */
export const PUBLIC_ALL_ROLE_LINKS: PublicRoleLink[] = [
  ...PUBLIC_ROLE_LINKS,
  ...PUBLIC_EARLY_ACCESS_ROLE_LINKS,
  ...PUBLIC_PRACTICE_RESOURCE_LINKS,
];
