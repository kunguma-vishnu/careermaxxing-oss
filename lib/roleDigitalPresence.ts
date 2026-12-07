/**
 * Role-aware "5th contact slot" for the Resume ATS Breakdown panel — a NEW
 * file (2026-07-28). A file with this same name existed earlier tonight as
 * part of a larger scoring feature (added f111521, deleted 6a6c0c3 in the
 * same retraction that removed career-gap detection) — that version was
 * keyed on lib/ai.ts's AI-CLASSIFIED 14-bucket RoleFamily (Job Matching's
 * MATCH_SYSTEM output) and fed AUDIT_SYSTEM prompt guidance + a backstop on
 * structured header.github/header.website fields. None of that applies
 * here: this file is purely deterministic (regex over raw_text only, zero
 * AI), and keyed on the UNRELATED 9-bucket AtsRoleFamily from
 * lib/roleFamilyDimensions.ts (deterministic, keyword-matched off
 * profile.domain/top_roles) — the only role classification that exists for
 * Profile Analysis/Overview. Renamed from the ambiguous "RoleFamily" to
 * "AtsRoleFamily" (2026-07-28) specifically to remove the naming collision
 * with lib/ai.ts's own, unrelated RoleFamily. Only this file imports that
 * classifier; the rest of lib/atsKeywordBreakdown.ts stays fully role-blind.
 */
import { classifyRoleFamily, type AtsRoleFamily } from './roleFamilyDimensions';

export type DigitalPresenceLinkType = 'github' | 'dribbble' | 'behance' | 'portfolio';

/** Generic Portfolio/Website is checked for every family (a personal site is
 *  a broadly relevant signal regardless of profession); engineering/data add
 *  GitHub, design adds Dribbble + Behance, on top of it — never instead. */
export const ROLE_DIGITAL_PRESENCE: Record<AtsRoleFamily, DigitalPresenceLinkType[]> = {
  engineering: ['github', 'portfolio'],
  data: ['github', 'portfolio'],
  design: ['dribbble', 'behance', 'portfolio'],
  product_business: ['portfolio'],
  marketing: ['portfolio'],
  sales: ['portfolio'],
  finance: ['portfolio'],
  creative_media: ['portfolio'],
  general: ['portfolio'],
};

export const DIGITAL_PRESENCE_LABELS: Record<DigitalPresenceLinkType, string> = {
  github: 'GitHub',
  dribbble: 'Dribbble',
  behance: 'Behance',
  portfolio: 'Portfolio/Website',
};

const GITHUB_RE = /github\.com\//i;
const DRIBBBLE_RE = /dribbble\.com\//i;
const BEHANCE_RE = /behance\.net\//i;

/** Anything that isn't one of the "known platform" links counts as a
 *  personal portfolio/website — excludes email domains, LinkedIn, GitHub,
 *  Dribbble, Behance so those don't double-count as "portfolio" too. */
const PORTFOLIO_EXCLUDE = ['linkedin.com', 'github.com', 'dribbble.com', 'behance.net'];
const URL_TOKEN_RE = /(?:https?:\/\/[^\s,;]+|www\.[^\s,;]+|\b[a-z0-9-]+\.(?:com|io|dev|me|design|xyz|co|net|org|in|app|site)\/[^\s,;]*)/gi;

function hasPortfolioLink(text: string): boolean {
  const tokens = text.match(URL_TOKEN_RE) ?? [];
  return tokens.some((t) => !PORTFOLIO_EXCLUDE.some((excluded) => t.toLowerCase().includes(excluded)));
}

function isLinkPresent(linkType: DigitalPresenceLinkType, text: string): boolean {
  switch (linkType) {
    case 'github':
      return GITHUB_RE.test(text);
    case 'dribbble':
      return DRIBBBLE_RE.test(text);
    case 'behance':
      return BEHANCE_RE.test(text);
    case 'portfolio':
      return hasPortfolioLink(text);
  }
}

export interface DigitalPresenceCheck {
  linkType: DigitalPresenceLinkType;
  label: string;
  present: boolean;
}

/** Pure: rawText + the audit's free-text profile fields in, a list of
 *  role-appropriate link checks out. No AI call — classifyRoleFamily is the
 *  same deterministic keyword classifier lib/dashboard.ts already uses for
 *  the "Where You Stand" labels, called independently here on the same raw
 *  inputs (read-only reuse, not a dependency on lib/dashboard.ts's output). */
export function computeDigitalPresence(
  rawText: string | null | undefined,
  domain: string | undefined | null,
  topRoles: string[] | undefined | null
): DigitalPresenceCheck[] {
  const text = rawText ?? '';
  const family = classifyRoleFamily(domain, topRoles);
  return ROLE_DIGITAL_PRESENCE[family].map((linkType) => ({
    linkType,
    label: DIGITAL_PRESENCE_LABELS[linkType],
    present: isLinkPresent(linkType, text),
  }));
}
