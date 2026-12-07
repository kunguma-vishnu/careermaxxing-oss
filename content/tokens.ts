import { CREDIT_COSTS, TIERS, TOP_UPS } from '@/lib/pricing';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

/**
 * The closed set of `{{token}}` placeholders content strings are allowed to
 * embed. Adding a token is a code change, never something the admin UI can
 * do — this is what lets copy reference live values (credit costs, the
 * support email) without freezing them in JSON and without letting an editor
 * inject arbitrary interpolation.
 *
 * `support.email` always resolves to a string even though SUPPORT_EMAIL is
 * `string | null` by design (lib/site.ts) — content copy can't render "null".
 */
export const CONTENT_TOKENS = {
  'credits.match': () => String(CREDIT_COSTS.match),
  'credits.teach': () => String(CREDIT_COSTS.teach),
  'credits.resume_create': () => String(CREDIT_COSTS.resume_create),
  'credits.portfolio_regen': () => String(CREDIT_COSTS.portfolio_regen),
  'credits.profile_analyze': () => String(CREDIT_COSTS.profile_analyze),
  'support.email': () => SUPPORT_EMAIL ?? 'our support address',
  'site.url': () => SITE_URL,
  'pricing.paidTierNames': () => [TIERS.starter, TIERS.pro, TIERS.max].map((t) => t.name).join(', '),
  'pricing.topupNames': () => TOP_UPS.map((t) => t.name).join(', '),
} as const;

export type ContentTokenName = keyof typeof CONTENT_TOKENS;

const TOKEN_PATTERN = /\{\{([a-zA-Z0-9_.]+)\}\}/g;

/** Every `{{name}}` occurrence in a string, regardless of whether `name` is a known token. */
export function extractTokenNames(value: string): string[] {
  const names: string[] = [];
  const re = new RegExp(TOKEN_PATTERN);
  let match: RegExpExecArray | null;
  while ((match = re.exec(value)) !== null) {
    names.push(match[1]);
  }
  return names;
}

/** True if every `{{token}}` in `value` is a member of CONTENT_TOKENS. */
export function hasOnlyKnownTokens(value: string): boolean {
  return extractTokenNames(value).every((name) => name in CONTENT_TOKENS);
}

/** Resolves every `{{token}}` in `value` to its live value. Unknown tokens are left as-is. */
export function resolveTokens(value: string): string {
  return value.replace(TOKEN_PATTERN, (full, name: string) => {
    const resolver = (CONTENT_TOKENS as Record<string, () => string>)[name];
    return resolver ? resolver() : full;
  });
}
