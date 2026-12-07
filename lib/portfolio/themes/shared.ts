import type { PortfolioContent } from '@/lib/ai';
import { sanitizeContactField, sanitizeContactLinks } from '@/lib/portfolio/contactSanitize';
import type { PortfolioExtras } from '@/lib/portfolio/extras';
import { RATING_MAX } from '@/lib/portfolio/extras';

/**
 * Helpers shared by the three layout-driven themes (timeline / spotlight /
 * split). The original three themes (aurora / mono / slate) do NOT use these —
 * they keep their own single shared renderer in ../templates.ts, untouched.
 *
 * Everything here emits self-contained HTML with class names only; no Tailwind,
 * no external assets, no inline SVG sprites — the markup has to survive being
 * saved as a standalone file by the paid "Download HTML" export.
 */

export const esc = (s: string) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Args every theme body renderer receives. */
export interface ThemeRenderArgs {
  c: PortfolioContent;
  photoUrl: string | null;
  branded: boolean;
  extras: PortfolioExtras;
}

/** Split the AI-written `about` blob into paragraphs. */
export function aboutParagraphs(about: string): string {
  return String(about ?? '')
    .split(/\n{2,}|\n/)
    .filter((p) => p.trim())
    .map((p) => `<p>${esc(p.trim())}</p>`)
    .join('');
}

/** Normalize a bare domain into an href without mangling a full URL. */
export function href(link: string): string {
  return /^https?:\/\//i.test(link) ? link : `https://${link}`;
}

/**
 * Contact entries as {label, href|null}, in a stable order. Re-sanitized here
 * (not just at generation time in runPortfolioContent) so a portfolio row
 * saved before that fix — with a model reasoning-leak already baked into
 * contact.email/phone — still renders clean instead of dumping that text on
 * the public page.
 */
export function contactEntries(c: PortfolioContent): { label: string; url: string | null }[] {
  const out: { label: string; url: string | null }[] = [];
  const email = sanitizeContactField(c.contact?.email);
  const phone = sanitizeContactField(c.contact?.phone);
  const linkedin = sanitizeContactField(c.contact?.linkedin);
  const github = sanitizeContactField(c.contact?.github);
  if (email) out.push({ label: email, url: `mailto:${email}` });
  if (phone) out.push({ label: phone, url: null });
  if (linkedin) out.push({ label: linkedin, url: href(linkedin) });
  if (github) out.push({ label: github, url: href(github) });
  for (const l of sanitizeContactLinks(c.contact?.links)) out.push({ label: l, url: href(l) });
  return out;
}

export function contactLinksHtml(c: PortfolioContent, className = 'contact'): string {
  const items = contactEntries(c);
  if (!items.length) return '';
  return `<div class="${className}">${items
    .map((i) =>
      i.url
        ? `<a href="${esc(i.url)}"${i.url.startsWith('mailto:') ? '' : ' target="_blank" rel="noreferrer"'}>${esc(i.label)}</a>`
        : `<span>${esc(i.label)}</span>`
    )
    .join('')}</div>`;
}

/**
 * A 1-5 rating drawn as a proportional bar. `--pct` carries the fill so the
 * theme's CSS owns all colour and sizing.
 */
export function ratingBar(name: string, rating: number): string {
  const pct = Math.round((rating / RATING_MAX) * 100);
  return `<div class="rate"><span class="rate-name">${esc(name)}</span><span class="rate-track"><span class="rate-fill" style="width:${pct}%"></span></span></div>`;
}

/** A 1-5 rating drawn as filled/unfilled dots (no numerals). */
export function ratingDots(name: string, rating: number): string {
  const dots = Array.from({ length: RATING_MAX }, (_, i) =>
    i < rating ? '<i class="dot on"></i>' : '<i class="dot"></i>'
  ).join('');
  return `<div class="rate"><span class="rate-name">${esc(name)}</span><span class="dots" role="img" aria-label="${rating} out of ${RATING_MAX}">${dots}</span></div>`;
}

/** A 1-5 rating drawn as segmented pips, sized entirely by the theme's CSS. */
export function ratingPips(name: string, rating: number): string {
  const pips = Array.from({ length: RATING_MAX }, (_, i) =>
    i < rating ? '<i class="pip on"></i>' : '<i class="pip"></i>'
  ).join('');
  return `<div class="rate"><span class="rate-name">${esc(name)}</span><span class="pips" role="img" aria-label="${rating} out of ${RATING_MAX}">${pips}</span></div>`;
}

/**
 * Wrap content in a section only when there is content — the degradation
 * convention every portfolio theme in this repo follows (see the guarded
 * sections in ../templates.ts). Returns '' so the caller can concatenate
 * freely and an absent section leaves no trace in the DOM.
 */
export function section(title: string, inner: string, className = ''): string {
  if (!inner) return '';
  return `<section class="${className}"><h2>${esc(title)}</h2>${inner}</section>`;
}

export function brandedFooter(branded: boolean, siteUrl: string): string {
  return branded
    ? `<footer>Made with <a href="${siteUrl}" target="_blank" rel="noreferrer">Careermaxxing</a></footer>`
    : '<footer></footer>';
}

/** Hobbies as plain text pills — deliberately no icon set. */
export function hobbyPills(extras: PortfolioExtras): string {
  const items = extras.hobbies ?? [];
  if (!items.length) return '';
  return `<div class="pills">${items.map((h) => `<span class="pill">${esc(h)}</span>`).join('')}</div>`;
}

export function referenceList(extras: PortfolioExtras): string {
  const items = extras.references ?? [];
  if (!items.length) return '';
  return `<div class="refs">${items
    .map(
      (r) =>
        `<div class="ref"><strong>${esc(r.name)}</strong>${
          r.title ? `<span>${esc(r.title)}</span>` : ''
        }${r.contact ? `<span class="ref-contact">${esc(r.contact)}</span>` : ''}</div>`
    )
    .join('')}</div>`;
}
