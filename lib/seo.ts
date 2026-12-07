import type { Metadata } from 'next';
import { SITE_URL } from './site';

/**
 * Shared SEO/social-share metadata helpers. Single place that decides the
 * Open Graph + Twitter Card shape for every page, so individual page files
 * only ever supply title/description/path instead of re-deriving the same
 * openGraph/twitter object 25+ times.
 */
export const SITE_NAME = 'Careermaxxing';

// Served by app/opengraph-image.tsx — a generated 1200x630 branded image,
// not a static asset, so there's nothing to keep in sync when copy changes.
export const DEFAULT_OG_IMAGE = `${SITE_URL}/opengraph-image`;

export function buildPageMetadata({
  title,
  description,
  path,
  image = DEFAULT_OG_IMAGE,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
}): Metadata {
  const url = `${SITE_URL}${path}`;
  // Only the generated default image is a known, fixed 1200x630 — a custom
  // image (e.g. a portfolio candidate's own portrait) has unknown real
  // dimensions, so a wrong width/height hint would make crawlers mis-crop it.
  const ogImage = image === DEFAULT_OG_IMAGE ? { url: image, width: 1200, height: 630 } : { url: image };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      type: 'website',
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

/**
 * Article JSON-LD for the hand-authored public guide pages (what-is-
 * careermaxxing and the other Careermaxxing topical pages). Pass the SAME
 * title/description the page's buildPageMetadata call uses, plus the date the
 * page actually shipped — never a fabricated or auto-updating date.
 */
export function buildArticleJsonLd({
  title,
  description,
  path,
  datePublished,
}: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
}) {
  const url = `${SITE_URL}${path}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    url,
    mainEntityOfPage: url,
    image: DEFAULT_OG_IMAGE,
    datePublished,
    author: { '@type': 'Person', name: 'Kunguma Vishnu' },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo-mark.png` },
    },
  };
}

export interface FaqJsonLdItem {
  q: string;
  a: string;
}

/**
 * Converts the same {q, a} pairs a page already renders via RoadmapFaq /
 * CategoryFaqAccordion into schema.org FAQPage JSON-LD — never hand-author
 * separate FAQ copy for structured data.
 */
export function buildFaqJsonLd(items: FaqJsonLdItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}
