import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Signed-in-only surfaces (middleware.ts bounces crawlers to /login anyway)
// plus API/auth internals. /job-matching is deliberately NOT here: signed-out
// visitors get a public marketing page there (app/job-matching/page.tsx).
const PRIVATE_PATHS = [
  '/api/',
  '/admin/',
  '/auth/',
  '/profile',
  '/myroadmap',
  '/history',
  '/referrals',
  '/workshop',
  '/counselling',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
      // ChatGPT Search's crawler, allowed explicitly so the site is eligible
      // for citation in ChatGPT Search results (it also reads /llms.txt).
      {
        userAgent: 'OAI-SearchBot',
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
