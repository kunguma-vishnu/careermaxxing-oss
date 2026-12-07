import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';
import PageViewTracker from '@/components/PageViewTracker';
import GoogleAnalytics from '@/components/GoogleAnalytics';
import CookieConsentBanner from '@/components/CookieConsentBanner';
import SiteNav from '@/components/SiteNav';
import Footer from '@/components/Footer';
import JsonLd from '@/components/JsonLd';
import { SITE_URL } from '@/lib/site';
import { SITE_NAME, DEFAULT_OG_IMAGE } from '@/lib/seo';

const TITLE = 'Careermaxxing: AI Career, Resume & Job Search Platform for India';
const DESCRIPTION =
  'Careermaxxing is an AI career platform built for India: get a free ATS resume analysis, match your resume to real job postings, create a tailored resume, and prepare for interviews with role-specific practice.';

// Site-wide fallback (used verbatim by the home page, and as the default any
// page without its own metadata export would inherit). Individual pages
// override title/description/openGraph/twitter via lib/seo.ts's
// buildPageMetadata — this object is not duplicated logic, it's the base
// case that helper builds on top of.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    type: 'website',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

// Sitewide identity, rendered once here rather than per-page. Deliberately no
// `offers` block — the product has paid tiers, so a fabricated $0 price
// would be a false structured-data claim.
const ORGANIZATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/logo-mark.png`,
  founder: { '@type': 'Person', name: 'Kunguma Vishnu' },
};

const SOFTWARE_APPLICATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: SITE_NAME,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  url: SITE_URL,
  description: DESCRIPTION,
};

// Set the theme class before first paint so there's no light/dark flash.
const themeScript = `
(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <JsonLd data={ORGANIZATION_JSON_LD} />
        <JsonLd data={SOFTWARE_APPLICATION_JSON_LD} />
      </head>
      <body className="min-h-screen bg-bg font-sans text-ink antialiased">
        <PageViewTracker />
        <GoogleAnalytics />
        <SiteNav />
        {children}
        <Footer />
        <Analytics />
        <SpeedInsights />
        <CookieConsentBanner />
      </body>
    </html>
  );
}
