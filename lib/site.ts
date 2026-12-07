/**
 * Canonical site URL + support contact — single source of truth for both.
 *
 * SITE_URL: used anywhere the app needs an absolute URL to itself (portfolio
 * share links in HistoryClient/ProfileExtras, the branded footer in
 * lib/portfolio/templates.ts). Configure `NEXT_PUBLIC_SITE_URL` in Vercel to
 * the production domain; falls back to the canonical production domain
 * (https://careermaxxing.kungumavishnu.com) so behavior is sane if the env
 * var is ever missing. Must be `NEXT_PUBLIC_*` because it's read from client
 * components.
 *
 * SUPPORT_EMAIL: the one visible support/contact address required on Help
 * and legal pages before public launch (see docs/DECISIONS.md 2026-07-09).
 * Deliberately NOT hardcoded/invented here — every call site must handle the
 * `null` case (no support contact configured yet) and fail gracefully in the
 * UI rather than showing a fabricated address. Configure
 * `NEXT_PUBLIC_SUPPORT_EMAIL` before public launch.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://careermaxxing.kungumavishnu.com').replace(/\/+$/, '');

export const SUPPORT_EMAIL: string | null = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null;
