import type { PortfolioContent } from '@/lib/ai';
import { EMPTY_EXTRAS, type PortfolioExtras } from '@/lib/portfolio/extras';
import { auroraCss, renderAuroraBody } from '@/lib/portfolio/themes/aurora';
import { monoCss, renderMonoBody } from '@/lib/portfolio/themes/mono';
import { slateCss, renderSlateBody } from '@/lib/portfolio/themes/slate';
import { timelineCss, renderTimelineBody } from '@/lib/portfolio/themes/timeline';
import { spotlightCss, renderSpotlightBody } from '@/lib/portfolio/themes/spotlight';
import { splitCss, renderSplitBody } from '@/lib/portfolio/themes/split';

/**
 * Static portfolio templates. The public page (/p/[slug]) renders a theme
 * inline and the paid "Download HTML" exports the same markup as a standalone
 * document. Self-contained CSS — no Tailwind, no external assets except the
 * portrait image.
 *
 * Every theme is layout-driven: it owns its CSS + body renderer under ./themes/
 * and consumes the optional user-authored `PortfolioExtras`, degrading each
 * block cleanly when its data is absent. `PORTFOLIO_THEMES` below is the single
 * registry they all resolve through, so a new theme is one entry plus one file.
 *
 * (aurora / mono / slate were originally a single shared, extras-blind renderer;
 * they were rebuilt into per-theme layouts on 2026-07-22 — no data/schema
 * change, and they now consume extras like the rest.)
 */
export type PortfolioTemplateId = 'aurora' | 'mono' | 'slate' | 'timeline' | 'spotlight' | 'split';

export const PORTFOLIO_TEMPLATES: { id: PortfolioTemplateId; label: string; hint: string }[] = [
  { id: 'aurora', label: 'Aurora', hint: 'Light, gradient hero. Friendly and modern' },
  { id: 'mono', label: 'Mono', hint: 'Minimal serif, quiet and confident' },
  { id: 'slate', label: 'Slate', hint: 'Dark with a sharp accent. Feels technical' },
  { id: 'timeline', label: 'Timeline', hint: 'Dark panels and twin timelines. Detailed, structured' },
  { id: 'spotlight', label: 'Spotlight', hint: 'Big name, framed portrait. Bold and personal' },
  { id: 'split', label: 'Split', hint: 'Three columns with dot ratings. Editorial feel' },
];

/** Ids in a stable order — used to validate the `template` field server-side. */
export const PORTFOLIO_TEMPLATE_IDS: PortfolioTemplateId[] = PORTFOLIO_TEMPLATES.map((t) => t.id);

export function isPortfolioTemplateId(v: unknown): v is PortfolioTemplateId {
  return typeof v === 'string' && (PORTFOLIO_TEMPLATE_IDS as string[]).includes(v);
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ============================ theme registry ============================ */

interface ThemeDefinition {
  css: string;
  render: (
    c: PortfolioContent,
    photoUrl: string | null,
    branded: boolean,
    extras: PortfolioExtras
  ) => string;
}

/**
 * The one place a template id maps to its CSS + body renderer. Every theme owns
 * its own renderer under ./themes/ and consumes `extras`.
 */
const PORTFOLIO_THEMES: Record<PortfolioTemplateId, ThemeDefinition> = {
  aurora: {
    css: auroraCss,
    render: (c, photoUrl, branded, extras) => renderAuroraBody({ c, photoUrl, branded, extras }),
  },
  mono: {
    css: monoCss,
    render: (c, photoUrl, branded, extras) => renderMonoBody({ c, photoUrl, branded, extras }),
  },
  slate: {
    css: slateCss,
    render: (c, photoUrl, branded, extras) => renderSlateBody({ c, photoUrl, branded, extras }),
  },
  timeline: {
    css: timelineCss,
    render: (c, photoUrl, branded, extras) => renderTimelineBody({ c, photoUrl, branded, extras }),
  },
  spotlight: {
    css: spotlightCss,
    render: (c, photoUrl, branded, extras) => renderSpotlightBody({ c, photoUrl, branded, extras }),
  },
  split: {
    css: splitCss,
    render: (c, photoUrl, branded, extras) => renderSplitBody({ c, photoUrl, branded, extras }),
  },
};

/** Unknown/legacy ids fall back to aurora, as before. */
function themeFor(template: PortfolioTemplateId): ThemeDefinition {
  return PORTFOLIO_THEMES[template] ?? PORTFOLIO_THEMES.aurora;
}

/**
 * Baseline appended to every theme. None of the six themes declared a single
 * focus rule, so a keyboard visitor navigating a published portfolio got only
 * the UA default outline — which is close to invisible on the dark themes
 * (aurora, slate, spotlight). Nor did any theme guard its motion.
 *
 * Deliberately palette-free: `currentColor` inherits whatever the surrounding
 * theme already set, so this adapts to all six without imposing a colour or
 * touching any theme's visual identity. Self-contained and asset-free, so it
 * survives the paid "Download HTML" export as a standalone file, per the
 * constraint documented in themes/shared.ts.
 */
const PORTFOLIO_A11Y_CSS = `
a:focus-visible,button:focus-visible,[tabindex]:focus-visible{
outline:2px solid currentColor;outline-offset:3px;border-radius:2px}
@media (prefers-reduced-motion:reduce){
*,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;scroll-behavior:auto !important}}
`;

export function getPortfolioCss(template: PortfolioTemplateId): string {
  return themeFor(template).css + PORTFOLIO_A11Y_CSS;
}

/**
 * Inner-body HTML for any theme. `extras` is optional so existing call sites
 * that have no extras to pass keep compiling and get the empty-extras
 * rendering, which every theme is built to handle.
 */
export function renderPortfolioBody(
  c: PortfolioContent,
  template: PortfolioTemplateId,
  photoUrl: string | null,
  branded: boolean,
  extras: PortfolioExtras = EMPTY_EXTRAS
): string {
  return themeFor(template).render(c, photoUrl, branded, extras);
}

/** Full standalone document for the paid "Download HTML" export. */
export function renderPortfolioDocument(
  c: PortfolioContent,
  template: PortfolioTemplateId,
  photoUrl: string | null,
  branded: boolean,
  extras: PortfolioExtras = EMPTY_EXTRAS
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${c.headline ? `${esc(c.name)} | ${esc(c.headline)}` : esc(c.name)}</title>
<meta name="description" content="${esc(c.headline || c.name)}" />
<style>${getPortfolioCss(template)}</style>
</head>
<body>${renderPortfolioBody(c, template, photoUrl, branded, extras)}</body>
</html>`;
}
