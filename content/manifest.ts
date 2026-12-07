import type { ContentTokenName } from './tokens';

/**
 * Per-key editing metadata for the admin content editor (app/admin/content).
 * This file is code, not admin-editable — it defines WHICH leaves exist and
 * HOW they should be presented, but never their current value (that lives in
 * the JSON files under content/public, content/app, content/shared).
 *
 * `key` is the stable dotted path used everywhere: as the manifest lookup,
 * the admin UI's search/filter target, and the PATCH /api/admin/content
 * request shape. It is always `<file>.<section>.<...path>` where `<file>` is
 * the JSON file's path relative to content/ with slashes replaced by dots
 * and the .json extension dropped, e.g. `shared/footer.json` -> `shared.footer`.
 *
 * Audience (public / app / shared) is DERIVED from `key`'s first segment,
 * never declared a second time here — see audienceForKey() below. That is
 * enforced by tests/content-manifest.test.ts.
 */
export interface ContentEntry {
  /** Stable dotted path, e.g. 'shared.footer.tagline'. Never renamed once shipped. */
  key: string;
  /** Human-facing label shown in the admin list, e.g. 'Footer tagline'. */
  label: string;
  /** Where on the site this text appears, e.g. 'Site-wide footer, under the legal links'. */
  where: string;
  /** Route to link to from the admin UI's "View on site" action. */
  route: string;
  /** Optional in-page anchor for the "View on site" link. */
  anchor?: string;
  /** textarea vs single-line input in the admin editor. */
  multiline: boolean;
  /** Enforced server-side on save AND shown as a live counter in the editor. */
  maxLength: number;
  /** `{{token}}` names this specific key is allowed to contain. Omit if the key takes no tokens. */
  tokens?: readonly ContentTokenName[];
}

export type ContentAudience = 'public' | 'app' | 'shared';

/** First path segment of a content key is always its audience directory. */
export function audienceForKey(key: string): ContentAudience {
  const first = key.split('.')[0];
  if (first === 'public' || first === 'app' || first === 'shared') return first;
  throw new Error(`content key "${key}" does not start with a known audience segment (public/app/shared)`);
}

/**
 * The full manifest, appended to as each migration wave lands. Grouped by
 * file with a comment noting the wave and source component(s), matching
 * docs/plans/SITE_CONTENT_SYSTEM_PLAN.md section 2's taxonomy.
 */
export const CONTENT_MANIFEST: ContentEntry[] = [
  // ---------- Wave 1: content/shared/footer.json — components/Footer.tsx ----------
  { key: 'shared.footer.links.help', label: 'Footer: "Help" link', where: 'Site-wide footer nav row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.links.privacy', label: 'Footer: "Privacy" link', where: 'Site-wide footer nav row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.links.terms', label: 'Footer: "Terms" link', where: 'Site-wide footer nav row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.links.refundPolicy', label: 'Footer: "Refund Policy" link', where: 'Site-wide footer nav row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.tagline', label: 'Footer tagline', where: 'Site-wide footer, below the nav links', route: '/', multiline: false, maxLength: 120 },
  // Explore row: links to the public SEO/content pages (hidden on /login and /signup).
  { key: 'shared.footer.explore.heading', label: 'Footer explore row: aria label', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 30 },
  { key: 'shared.footer.explore.whatIsCareermaxxing', label: 'Footer: "What is Careermaxxing?" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.careermaxxingGuide', label: 'Footer: "Careermaxxing Guide" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.careermaxxingIndia', label: 'Footer: "Careermaxxing in India" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.forSoftwareEngineers', label: 'Footer: "For Software Engineers" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.atsResumeChecker', label: 'Footer: "ATS Resume Checker" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.resumeAnalyzer', label: 'Footer: "Resume Analyzer" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.resumeTailoring', label: 'Footer: "Resume Tailoring" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.jobMatching', label: 'Footer: "Job Matching" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.interviewPreparation', label: 'Footer: "Interview Preparation" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.roadmaps', label: 'Footer: "Career Roadmaps" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.hiringNow', label: 'Footer: "Hiring Now" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.footer.explore.freeResources', label: 'Footer: "Free Resources" link', where: 'Site-wide footer explore row', route: '/', multiline: false, maxLength: 40 },

  // ---------- Wave 1: content/shared/notFound.json — app/not-found.tsx ----------
  { key: 'shared.notFound.heading', label: '404 page heading', where: '404 page', route: '/this-page-does-not-exist', multiline: false, maxLength: 100 },
  { key: 'shared.notFound.body', label: '404 page body', where: '404 page', route: '/this-page-does-not-exist', multiline: true, maxLength: 200 },
  { key: 'shared.notFound.goBack', label: '404 "Go Back" button', where: '404 page', route: '/this-page-does-not-exist', multiline: false, maxLength: 40 },
  { key: 'shared.notFound.goHome', label: '404 "Go Home" button (signed out)', where: '404 page', route: '/this-page-does-not-exist', multiline: false, maxLength: 40 },
  { key: 'shared.notFound.goToProfile', label: '404 "Go to Profile" button (signed in)', where: '404 page', route: '/this-page-does-not-exist', multiline: false, maxLength: 40 },

  // ---------- Wave 1: content/shared/comingSoon.json — Workshop & Counselling pages ----------
  { key: 'shared.comingSoon.interestButton', label: '"I\'m interested" button', where: 'Workshop and Counselling pages, before clicking', route: '/workshop', multiline: false, maxLength: 40 },
  { key: 'shared.comingSoon.interestedButton', label: 'Post-click confirmation button text', where: 'Workshop and Counselling pages, after clicking', route: '/workshop', multiline: false, maxLength: 60 },
  { key: 'shared.comingSoon.workshop.eyebrow', label: 'Workshop page eyebrow', where: '/workshop page', route: '/workshop', multiline: false, maxLength: 40 },
  { key: 'shared.comingSoon.workshop.title', label: 'Workshop page title', where: '/workshop page', route: '/workshop', multiline: false, maxLength: 80 },
  { key: 'shared.comingSoon.workshop.description', label: 'Workshop page description', where: '/workshop page', route: '/workshop', multiline: true, maxLength: 400 },
  { key: 'shared.comingSoon.counselling.eyebrow', label: 'Counselling page eyebrow', where: '/counselling page', route: '/counselling', multiline: false, maxLength: 40 },
  { key: 'shared.comingSoon.counselling.title', label: 'Counselling page title', where: '/counselling page', route: '/counselling', multiline: false, maxLength: 80 },
  { key: 'shared.comingSoon.counselling.description', label: 'Counselling page description', where: '/counselling page', route: '/counselling', multiline: true, maxLength: 400 },

  // ---------- Wave 1: content/shared/nav.json — components/SiteNav.tsx ----------
  { key: 'shared.nav.brand', label: 'Brand wordmark', where: 'Navbar, next to the logo mark', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.nav.links.jobMatching', label: 'Nav: "Job Matching" link', where: 'Navbar, signed-in center links', route: '/job-matching', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.roadmap', label: 'Nav: "Roadmap" label', where: 'Navbar (signed-in center link, Free-menu item, and mobile menu)', route: '/roadmap', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.myRoadmap', label: 'Nav: "My Roadmap" label', where: 'Navbar, signed-in top-level center link: the user\'s own generated 30-day plan, distinct from the "Roadmap" Free-menu/mobile link above', route: '/myroadmap', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.pricing', label: 'Nav: "Pricing" link', where: 'Navbar, signed-out center link', route: '/pricing', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.freeResourcesLine1', label: 'Nav: "Free" (desktop, line 1 of 2)', where: 'Navbar desktop, Free Resources split button', route: '/free', multiline: false, maxLength: 20 },
  { key: 'shared.nav.links.freeResourcesLine2', label: 'Nav: "Resources" (desktop, line 2 of 2)', where: 'Navbar desktop, Free Resources split button', route: '/free', multiline: false, maxLength: 20 },
  { key: 'shared.nav.links.freeResourcesMobile', label: 'Nav: "Free Resources" (mobile, one line)', where: 'Navbar mobile menu', route: '/free', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.myProfile', label: 'Nav: "My Profile" menu item', where: 'Navbar avatar dropdown and mobile menu', route: '/profile', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.history', label: 'Nav: "History" menu item', where: 'Navbar avatar dropdown and mobile menu', route: '/history', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.referrals', label: 'Nav: "Refer & Earn" menu item', where: 'Navbar avatar dropdown and mobile menu', route: '/referrals', multiline: false, maxLength: 30 },
  { key: 'shared.nav.links.help', label: 'Nav: "Help" menu item', where: 'Navbar avatar dropdown and mobile menu', route: '/help', multiline: false, maxLength: 30 },
  { key: 'shared.nav.freeMenu.companyLabel', label: 'Free-menu: "Company" placeholder', where: 'Navbar Free-menu dropdown (not a live link yet)', route: '/', multiline: false, maxLength: 30 },
  { key: 'shared.nav.freeMenu.companySoonBadge', label: 'Free-menu: "soon" badge', where: 'Navbar Free-menu dropdown, next to Company', route: '/', multiline: false, maxLength: 15 },
  { key: 'shared.nav.freeMenu.moreToCome', label: 'Free-menu: "(More to come)" note', where: 'Navbar Free-menu dropdown', route: '/', multiline: false, maxLength: 40 },
  { key: 'shared.nav.credits.label', label: 'Nav: "Credits" label', where: 'Navbar avatar dropdown and mobile menu', route: '/profile', multiline: false, maxLength: 20 },
  { key: 'shared.nav.credits.tip', label: 'Nav: credits tooltip', where: 'Navbar, hovering the Credits row', route: '/pricing', multiline: true, maxLength: 300, tokens: ['credits.match', 'credits.teach', 'credits.resume_create', 'credits.portfolio_regen'] },
  { key: 'shared.nav.currentPlan', label: 'Nav: "Current plan" label', where: 'Navbar avatar dropdown and mobile menu', route: '/pricing', multiline: false, maxLength: 30 },
  { key: 'shared.nav.signOut', label: 'Nav: "Log out" button', where: 'Navbar avatar dropdown and mobile menu', route: '/profile', multiline: false, maxLength: 20 },
  { key: 'shared.nav.login', label: 'Nav: "Login" link', where: 'Navbar, signed-out', route: '/login', multiline: false, maxLength: 20 },
  { key: 'shared.nav.themeLabel', label: 'Nav: "Theme" label', where: 'Navbar mobile menu, theme toggle row', route: '/', multiline: false, maxLength: 20 },

  // ---------- Wave 2: content/public/home.json — app/page.tsx (landing page) ----------
  { key: 'public.home.hero.badge', label: 'Hero badge', where: 'Landing page, pill above the headline', route: '/', multiline: false, maxLength: 40 },
  { key: 'public.home.hero.headline', label: 'Hero headline (plain part)', where: 'Landing page hero, first line', route: '/', multiline: false, maxLength: 60 },
  { key: 'public.home.hero.headlineAccent', label: 'Hero headline (accent-colored part)', where: 'Landing page hero, continues the headline in the accent color', route: '/', multiline: true, maxLength: 100 },
  { key: 'public.home.hero.subhead', label: 'Hero subhead', where: 'Landing page hero, below the headline', route: '/', multiline: true, maxLength: 220 },
  { key: 'public.home.hero.primaryCta', label: 'Hero primary button', where: 'Landing page hero, "Upload your resume" button', route: '/', multiline: false, maxLength: 40 },
  { key: 'public.home.hero.secondaryCta', label: 'Hero secondary link', where: 'Landing page hero, "I already have an account" link', route: '/', multiline: false, maxLength: 40 },
  { key: 'public.home.hero.chipPdf', label: 'Hero trust chip: file types', where: 'Landing page hero, trust chip row', route: '/', multiline: false, maxLength: 40 },
  { key: 'public.home.hero.chipPrivate', label: 'Hero trust chip: privacy', where: 'Landing page hero, trust chip row', route: '/', multiline: false, maxLength: 40 },
  { key: 'public.home.hero.chipFree', label: 'Hero trust chip: free', where: 'Landing page hero, trust chip row', route: '/', multiline: false, maxLength: 40 },

  { key: 'public.home.whatIsIt.heading', label: '"What is Careermaxxing?" heading', where: 'Landing page, #what-is-careermaxxing section', route: '/', anchor: '#what-is-careermaxxing', multiline: false, maxLength: 60 },
  { key: 'public.home.whatIsIt.paragraph1', label: '"What is Careermaxxing?" paragraph 1', where: 'Landing page, #what-is-careermaxxing section', route: '/', anchor: '#what-is-careermaxxing', multiline: true, maxLength: 400 },
  { key: 'public.home.whatIsIt.paragraph2', label: '"What is Careermaxxing?" paragraph 2', where: 'Landing page, #what-is-careermaxxing section', route: '/', anchor: '#what-is-careermaxxing', multiline: true, maxLength: 400 },

  { key: 'public.home.howItWorks.heading', label: '"How it works" heading', where: 'Landing page, #how section', route: '/', anchor: '#how', multiline: false, maxLength: 60 },
  { key: 'public.home.howItWorks.subheading', label: '"How it works" subheading', where: 'Landing page, #how section', route: '/', anchor: '#how', multiline: false, maxLength: 100 },
  { key: 'public.home.howItWorks.steps.upload.title', label: 'Step 1 title', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 40 },
  { key: 'public.home.howItWorks.steps.upload.description', label: 'Step 1 description', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 80 },
  { key: 'public.home.howItWorks.steps.analyze.title', label: 'Step 2 title', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 40 },
  { key: 'public.home.howItWorks.steps.analyze.description', label: 'Step 2 description', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 80 },
  { key: 'public.home.howItWorks.steps.fix.title', label: 'Step 3 title', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 40 },
  { key: 'public.home.howItWorks.steps.fix.description', label: 'Step 3 description', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 80 },
  { key: 'public.home.howItWorks.steps.match.title', label: 'Step 4 title', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 40 },
  { key: 'public.home.howItWorks.steps.match.description', label: 'Step 4 description', where: 'Landing page, How it works cards', route: '/', anchor: '#how', multiline: false, maxLength: 80 },

  { key: 'public.home.indianMarket.heading', label: 'Indian job market section heading', where: 'Landing page, #indian-job-market section', route: '/', anchor: '#indian-job-market', multiline: false, maxLength: 80 },
  { key: 'public.home.indianMarket.body', label: 'Indian job market section body', where: 'Landing page, #indian-job-market section', route: '/', anchor: '#indian-job-market', multiline: true, maxLength: 500 },
  { key: 'public.home.indianMarket.chipFreshers', label: 'Indian job market chip: freshers', where: 'Landing page, #indian-job-market section', route: '/', anchor: '#indian-job-market', multiline: false, maxLength: 40 },
  { key: 'public.home.indianMarket.chipTransitions', label: 'Indian job market chip: service-to-product', where: 'Landing page, #indian-job-market section', route: '/', anchor: '#indian-job-market', multiline: false, maxLength: 40 },
  { key: 'public.home.indianMarket.chipCompanies', label: 'Indian job market chip: Indian companies', where: 'Landing page, #indian-job-market section', route: '/', anchor: '#indian-job-market', multiline: false, maxLength: 40 },
  { key: 'public.home.indianMarket.chipCities', label: 'Indian job market chip: city-based roles', where: 'Landing page, #indian-job-market section', route: '/', anchor: '#indian-job-market', multiline: false, maxLength: 40 },

  { key: 'public.home.rewrite.heading', label: 'Resume rewrite section heading', where: 'Landing page, "One bullet. Before and after." section', route: '/', multiline: false, maxLength: 60 },
  { key: 'public.home.rewrite.subheading', label: 'Resume rewrite section subheading', where: 'Landing page, "One bullet. Before and after." section', route: '/', multiline: false, maxLength: 100 },
  { key: 'public.home.rewrite.beforeLabel', label: '"Before" label', where: 'Landing page, bullet rewrite examples', route: '/', multiline: false, maxLength: 20 },
  { key: 'public.home.rewrite.afterLabel', label: '"After" label', where: 'Landing page, bullet rewrite examples', route: '/', multiline: false, maxLength: 20 },

  { key: 'public.home.jobMatch.heading', label: 'Job Match section heading', where: 'Landing page, #match section', route: '/', anchor: '#match', multiline: false, maxLength: 60 },
  { key: 'public.home.jobMatch.subheading', label: 'Job Match section subheading', where: 'Landing page, #match section', route: '/', anchor: '#match', multiline: false, maxLength: 100 },
  { key: 'public.home.jobMatch.bandReadout', label: 'Job Match: "Shortlist-readiness band" label', where: 'Landing page, #match section', route: '/', anchor: '#match', multiline: false, maxLength: 40 },
  { key: 'public.home.jobMatch.gapLabel', label: 'Job Match: "Gap:" label', where: 'Landing page, #match section', route: '/', anchor: '#match', multiline: false, maxLength: 15 },
  { key: 'public.home.jobMatch.footnote1', label: 'Job Match footnote 1', where: 'Landing page, #match section, below the score card', route: '/', anchor: '#match', multiline: true, maxLength: 260 },
  { key: 'public.home.jobMatch.footnote2', label: 'Job Match footnote 2', where: 'Landing page, #match section, below the score card', route: '/', anchor: '#match', multiline: true, maxLength: 260 },
  { key: 'public.home.jobMatch.bands.roleMismatch', label: 'Match band label: role mismatch', where: 'Landing page, #match section band bar', route: '/', anchor: '#match', multiline: false, maxLength: 40 },
  { key: 'public.home.jobMatch.bands.notReady', label: 'Match band label: not ready', where: 'Landing page, #match section band bar', route: '/', anchor: '#match', multiline: false, maxLength: 40 },
  { key: 'public.home.jobMatch.bands.viable', label: 'Match band label: viable', where: 'Landing page, #match section band bar', route: '/', anchor: '#match', multiline: false, maxLength: 40 },
  { key: 'public.home.jobMatch.bands.strong', label: 'Match band label: strong', where: 'Landing page, #match section band bar', route: '/', anchor: '#match', multiline: false, maxLength: 40 },
  { key: 'public.home.jobMatch.bands.applyNow', label: 'Match band label: apply now', where: 'Landing page, #match section band bar', route: '/', anchor: '#match', multiline: false, maxLength: 40 },

  { key: 'public.home.interviewPrep.heading', label: 'Interview Prep glimpse heading', where: 'Landing page, "Get ready to defend what you built" section', route: '/', multiline: false, maxLength: 60 },
  { key: 'public.home.interviewPrep.hint', label: 'Interview Prep glimpse hint', where: 'Landing page, Interview Prep section', route: '/', multiline: false, maxLength: 100 },
  { key: 'public.home.interviewPrep.projectPickedBadge', label: '"Project picked" badge', where: 'Landing page, Interview Prep section', route: '/', multiline: false, maxLength: 30 },
  { key: 'public.home.interviewPrep.tradeoffLabel', label: '"Tradeoff worth mentioning" label', where: 'Landing page, Interview Prep section', route: '/', multiline: false, maxLength: 40 },
  { key: 'public.home.interviewPrep.promptsLabel', label: '"Sample interview prompts" label', where: 'Landing page, Interview Prep section', route: '/', multiline: false, maxLength: 40 },
  { key: 'public.home.interviewPrep.footnote', label: 'Interview Prep footnote', where: 'Landing page, Interview Prep section', route: '/', multiline: true, maxLength: 200 },
  { key: 'public.home.interviewPrep.diagramBadge', label: 'Architecture diagram badge', where: 'Landing page, Interview Prep section diagram', route: '/', multiline: false, maxLength: 60 },
  { key: 'public.home.interviewPrep.defendLabel', label: '"How you\'d defend this" label', where: 'Landing page, Interview Prep section diagram', route: '/', multiline: false, maxLength: 40 },

  { key: 'public.home.roadmap.heading', label: 'Roadmap section heading (plain part)', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: false, maxLength: 40 },
  { key: 'public.home.roadmap.headingAccent', label: 'Roadmap section heading (accent word)', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: false, maxLength: 20 },
  { key: 'public.home.roadmap.headingSuffix', label: 'Roadmap section heading (suffix)', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: false, maxLength: 20 },
  { key: 'public.home.roadmap.subheading', label: 'Roadmap section subheading', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: true, maxLength: 200 },
  { key: 'public.home.roadmap.interviewReadyTitle', label: '"Interview Ready" panel title', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: false, maxLength: 40 },
  { key: 'public.home.roadmap.interviewReadyDescription', label: '"Interview Ready" panel description', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: true, maxLength: 160 },
  { key: 'public.home.roadmap.buildProjectTitle', label: '"Build a Project" panel title', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: false, maxLength: 40 },
  { key: 'public.home.roadmap.buildProjectDescription', label: '"Build a Project" panel description', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: true, maxLength: 160 },
  { key: 'public.home.roadmap.moreRolesNote', label: '"More roles added regularly" note', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: false, maxLength: 60 },
  { key: 'public.home.roadmap.paidPlansNote', label: 'Paid-plans/regenerate note', where: 'Landing page, #roadmap section', route: '/', anchor: '#roadmap', multiline: false, maxLength: 100 },

  { key: 'public.home.portfolio.heading', label: 'Portfolio section heading', where: 'Landing page, #portfolio section', route: '/', anchor: '#portfolio', multiline: false, maxLength: 60 },
  { key: 'public.home.portfolio.subheading', label: 'Portfolio section subheading', where: 'Landing page, #portfolio section', route: '/', anchor: '#portfolio', multiline: false, maxLength: 100 },

  { key: 'public.home.faq.heading', label: 'FAQ section heading', where: 'Landing page, #faq section', route: '/', anchor: '#faq', multiline: false, maxLength: 60 },
  { key: 'public.home.faq.items.free.q', label: 'FAQ: "What do I get for free?" question', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: false, maxLength: 120 },
  { key: 'public.home.faq.items.free.a', label: 'FAQ: "What do I get for free?" answer', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: true, maxLength: 400 },
  { key: 'public.home.faq.items.jobMatch.q', label: 'FAQ: "How does Job Match work?" question', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: false, maxLength: 120 },
  { key: 'public.home.faq.items.jobMatch.a', label: 'FAQ: "How does Job Match work?" answer', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: true, maxLength: 400, tokens: ['credits.match'] },
  { key: 'public.home.faq.items.interviewPrep.q', label: 'FAQ: "How is Interview Prep generated?" question', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: false, maxLength: 120 },
  { key: 'public.home.faq.items.interviewPrep.a', label: 'FAQ: "How is Interview Prep generated?" answer', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: true, maxLength: 400 },
  { key: 'public.home.faq.items.roadmap.q', label: 'FAQ: "What\'s the 30-day roadmap?" question', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: false, maxLength: 120 },
  { key: 'public.home.faq.items.roadmap.a', label: 'FAQ: "What\'s the 30-day roadmap?" answer', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: true, maxLength: 400 },
  { key: 'public.home.faq.items.credits.q', label: 'FAQ: "How do credits work?" question', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: false, maxLength: 120 },
  { key: 'public.home.faq.items.credits.a', label: 'FAQ: "How do credits work?" answer', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: true, maxLength: 400 },
  { key: 'public.home.faq.items.refund.q', label: 'FAQ: "Can I get a refund?" question', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: false, maxLength: 120 },
  { key: 'public.home.faq.items.refund.a', label: 'FAQ: "Can I get a refund?" answer', where: 'Landing page FAQ', route: '/', anchor: '#faq', multiline: true, maxLength: 400 },

  { key: 'public.home.finalCta.buttonLabel', label: 'Final CTA banner button', where: 'Landing page, bottom banner', route: '/', anchor: '#cta', multiline: false, maxLength: 30 },

  // ---------- Wave 2: content/public/free.json — app/free/page.tsx ----------
  { key: 'public.free.heading', label: 'Free Resources heading', where: '/free page', route: '/free', multiline: false, maxLength: 40 },
  { key: 'public.free.subheading', label: 'Free Resources subheading', where: '/free page', route: '/free', multiline: false, maxLength: 100 },
  { key: 'public.free.roadmapsCard.title', label: 'Career Roadmaps card title', where: '/free page', route: '/free', multiline: false, maxLength: 40 },
  { key: 'public.free.roadmapsCard.descriptionSuffix', label: 'Career Roadmaps card description (after the live count)', where: '/free page', route: '/free', multiline: true, maxLength: 160 },
  { key: 'public.free.dsa75Card.title', label: 'DSA 75 card title', where: '/free page', route: '/free', multiline: false, maxLength: 40 },
  { key: 'public.free.dsa75Card.description', label: 'DSA 75 card description', where: '/free page', route: '/free', multiline: false, maxLength: 100 },
  { key: 'public.free.dsaFaqCard.title', label: 'DSA FAQ 150 card title', where: '/free page', route: '/free', multiline: false, maxLength: 40 },
  { key: 'public.free.dsaFaqCard.description', label: 'DSA FAQ 150 card description', where: '/free page', route: '/free', multiline: false, maxLength: 100 },
  { key: 'public.free.footerPrompt', label: 'Footer prompt (before the sign-up link)', where: '/free page, bottom', route: '/free', multiline: false, maxLength: 100 },
  { key: 'public.free.footerCta', label: 'Footer "Sign up free" link', where: '/free page, bottom', route: '/free', multiline: false, maxLength: 40 },

  // ---------- Wave 3: content/public/pricing.json — components/PricingClient.tsx (chrome only, not lib/pricing.ts) ----------
  { key: 'public.pricing.badge', label: 'Pricing page badge', where: '/pricing page, above the headline', route: '/pricing', multiline: false, maxLength: 40 },
  { key: 'public.pricing.heading', label: 'Pricing page heading (plain part)', where: '/pricing page', route: '/pricing', multiline: false, maxLength: 40 },
  { key: 'public.pricing.headingAccent', label: 'Pricing page heading (accent part)', where: '/pricing page', route: '/pricing', multiline: false, maxLength: 40 },
  { key: 'public.pricing.subhead', label: 'Pricing page subhead', where: '/pricing page', route: '/pricing', multiline: true, maxLength: 260, tokens: ['credits.match', 'credits.teach'] },
  { key: 'public.pricing.catalogErrorNotice', label: 'Plan catalog misconfigured notice', where: '/pricing page (only shown if pricing is broken)', route: '/pricing', multiline: false, maxLength: 150 },
  { key: 'public.pricing.mostPopularBadge', label: '"Most popular" badge', where: '/pricing page, plan cards and comparison table', route: '/pricing', multiline: false, maxLength: 30 },
  { key: 'public.pricing.freeIncludedButton', label: 'Free tier button (signed in)', where: '/pricing page, Free plan card', route: '/pricing', multiline: false, maxLength: 30 },
  { key: 'public.pricing.freeStartButton', label: 'Free tier button (signed out)', where: '/pricing page, Free plan card', route: '/pricing', multiline: false, maxLength: 30 },
  { key: 'public.pricing.workingButton', label: 'Busy-state button label', where: '/pricing page, plan/top-up buttons while checkout is starting', route: '/pricing', multiline: false, maxLength: 20 },
  { key: 'public.pricing.buyButton', label: 'Top-up "Buy" button', where: '/pricing page, Top-ups section', route: '/pricing', anchor: '#topups', multiline: false, maxLength: 20 },
  { key: 'public.pricing.currentPlanLabel', label: '"Current plan" badge', where: '/pricing page, plan cards', route: '/pricing', multiline: false, maxLength: 30 },
  { key: 'public.pricing.freePerks.profileAnalysis', label: 'Free plan perk: profile analysis', where: '/pricing page, Free plan card', route: '/pricing', multiline: false, maxLength: 60 },
  { key: 'public.pricing.freePerks.portfolioWatermark', label: 'Free plan perk: portfolio (watermarked)', where: '/pricing page, Free plan card', route: '/pricing', multiline: false, maxLength: 60 },
  { key: 'public.pricing.freePerks.roadmapLinkedinPortals', label: 'Free plan perk: roadmap/LinkedIn/portals (crossed out)', where: '/pricing page, Free plan card', route: '/pricing', multiline: false, maxLength: 60 },
  { key: 'public.pricing.paidPerks.roadmap', label: 'Paid plan perk: roadmap', where: '/pricing page, paid plan cards', route: '/pricing', multiline: false, maxLength: 60 },
  { key: 'public.pricing.paidPerks.linkedinPortals', label: 'Paid plan perk: LinkedIn/portals', where: '/pricing page, paid plan cards', route: '/pricing', multiline: false, maxLength: 60 },
  { key: 'public.pricing.paidPerks.portfolioNoWatermark', label: 'Paid plan perk: portfolio without watermark', where: '/pricing page, paid plan cards', route: '/pricing', multiline: false, maxLength: 60 },
  { key: 'public.pricing.topups.heading', label: 'Top-ups section heading', where: '/pricing page, Top-ups section', route: '/pricing', anchor: '#topups', multiline: false, maxLength: 40 },
  { key: 'public.pricing.topups.intro', label: 'Top-ups section intro', where: '/pricing page, Top-ups section', route: '/pricing', anchor: '#topups', multiline: false, maxLength: 120 },
  { key: 'public.pricing.topups.disclaimer', label: 'Top-ups disclaimer', where: '/pricing page, Top-ups section', route: '/pricing', anchor: '#topups', multiline: false, maxLength: 80 },
  { key: 'public.pricing.creditUsage.heading', label: 'Credit usage section heading', where: '/pricing page, What uses credits section', route: '/pricing', anchor: '#credits', multiline: false, maxLength: 40 },
  { key: 'public.pricing.creditUsage.intro', label: 'Credit usage section intro', where: '/pricing page, What uses credits section', route: '/pricing', anchor: '#credits', multiline: true, maxLength: 160 },
  { key: 'public.pricing.featureTable.heading', label: 'Feature comparison table heading', where: '/pricing page, comparison table', route: '/pricing', multiline: false, maxLength: 60 },
  { key: 'public.pricing.featureTable.featureColumnLabel', label: '"Feature" column header', where: '/pricing page, comparison table', route: '/pricing', multiline: false, maxLength: 20 },
  { key: 'public.pricing.checkoutErrors.startFailed', label: 'Checkout error: could not start', where: '/pricing page, shown if checkout fails to start', route: '/pricing', multiline: false, maxLength: 100 },
  { key: 'public.pricing.checkoutErrors.scriptLoadFailed', label: 'Checkout error: payment form failed to load', where: '/pricing page, shown if Razorpay script fails to load', route: '/pricing', multiline: false, maxLength: 100 },
  { key: 'public.pricing.checkoutErrors.networkFailed', label: 'Checkout error: network failure', where: '/pricing page, shown on a network error starting checkout', route: '/pricing', multiline: false, maxLength: 100 },
  { key: 'public.pricing.finalCtaButton', label: 'Final CTA banner button', where: '/pricing page, bottom banner', route: '/pricing', multiline: false, maxLength: 30 },

  // ---------- Wave 3: content/public/help.json — app/help/page.tsx ----------
  { key: 'public.help.heading', label: 'Help page heading', where: '/help page', route: '/help', multiline: false, maxLength: 40 },
  { key: 'public.help.intro', label: 'Help page intro', where: '/help page', route: '/help', multiline: true, maxLength: 200 },
  { key: 'public.help.sections.whatIsIt.navLabel', label: '"What Careermaxxing does" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#what-is-it', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.whatIsIt.body', label: '"What Careermaxxing does" body', where: '/help page', route: '/help', anchor: '#what-is-it', multiline: true, maxLength: 500 },
  { key: 'public.help.sections.uploadAnalyze.navLabel', label: '"Uploading & analyzing" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#upload-analyze', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.uploadAnalyze.body1', label: '"Uploading & analyzing" paragraph 1', where: '/help page', route: '/help', anchor: '#upload-analyze', multiline: true, maxLength: 400 },
  { key: 'public.help.sections.uploadAnalyze.body2', label: '"Uploading & analyzing" paragraph 2', where: '/help page', route: '/help', anchor: '#upload-analyze', multiline: true, maxLength: 400 },
  { key: 'public.help.sections.uploadAnalyze.body3', label: '"Uploading & analyzing" paragraph 3', where: '/help page', route: '/help', anchor: '#upload-analyze', multiline: true, maxLength: 500 },
  { key: 'public.help.sections.credits.navLabel', label: '"How credits work" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#credits', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.credits.intro', label: '"How credits work" intro', where: '/help page', route: '/help', anchor: '#credits', multiline: false, maxLength: 120 },
  { key: 'public.help.sections.credits.bulletProfileAnalyze', label: 'Credits bullet: profile analysis', where: '/help page, credits list', route: '/help', anchor: '#credits', multiline: false, maxLength: 150, tokens: ['credits.profile_analyze'] },
  { key: 'public.help.sections.credits.bulletJobScan', label: 'Credits bullet: Job Scan', where: '/help page, credits list', route: '/help', anchor: '#credits', multiline: false, maxLength: 150, tokens: ['credits.match'] },
  { key: 'public.help.sections.credits.bulletCreateResume', label: 'Credits bullet: create resume', where: '/help page, credits list', route: '/help', anchor: '#credits', multiline: false, maxLength: 150, tokens: ['credits.resume_create'] },
  { key: 'public.help.sections.credits.bulletPrepGuide', label: 'Credits bullet: Prep Guide', where: '/help page, credits list', route: '/help', anchor: '#credits', multiline: false, maxLength: 150, tokens: ['credits.teach'] },
  { key: 'public.help.sections.credits.bulletPortfolio', label: 'Credits bullet: portfolio regenerate', where: '/help page, credits list', route: '/help', anchor: '#credits', multiline: false, maxLength: 150, tokens: ['credits.portfolio_regen'] },
  { key: 'public.help.sections.credits.outroPrefix', label: '"How credits work" outro (before Pricing link)', where: '/help page', route: '/help', anchor: '#credits', multiline: true, maxLength: 300 },
  { key: 'public.help.sections.credits.pricingLinkLabel', label: '"Pricing" link text', where: '/help page, How credits work section', route: '/help', anchor: '#credits', multiline: false, maxLength: 20 },
  { key: 'public.help.sections.credits.outroSuffix', label: '"How credits work" outro (after Pricing link)', where: '/help page', route: '/help', anchor: '#credits', multiline: false, maxLength: 20 },
  { key: 'public.help.sections.aiReview.navLabel', label: '"Reviewing AI-generated output" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#ai-review', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.aiReview.body1', label: '"Reviewing AI-generated output" paragraph 1', where: '/help page', route: '/help', anchor: '#ai-review', multiline: true, maxLength: 500 },
  { key: 'public.help.sections.aiReview.body2', label: '"Reviewing AI-generated output" paragraph 2', where: '/help page', route: '/help', anchor: '#ai-review', multiline: true, maxLength: 400 },
  { key: 'public.help.sections.passes.navLabel', label: '"Passes & top-ups" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#passes', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.passes.body1', label: '"Passes & top-ups" paragraph 1', where: '/help page', route: '/help', anchor: '#passes', multiline: true, maxLength: 400, tokens: ['pricing.paidTierNames', 'pricing.topupNames'] },
  { key: 'public.help.sections.passes.body2', label: '"Passes & top-ups" paragraph 2', where: '/help page', route: '/help', anchor: '#passes', multiline: true, maxLength: 400 },
  { key: 'public.help.sections.docx.navLabel', label: '"Downloading your resume" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#docx', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.docx.body', label: '"Downloading your resume" body', where: '/help page', route: '/help', anchor: '#docx', multiline: true, maxLength: 300 },
  { key: 'public.help.sections.roadmap.navLabel', label: '"The 30-day roadmap" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#roadmap', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.roadmap.body1', label: '"The 30-day roadmap" paragraph 1', where: '/help page', route: '/help', anchor: '#roadmap', multiline: true, maxLength: 400 },
  { key: 'public.help.sections.roadmap.body2', label: '"The 30-day roadmap" paragraph 2', where: '/help page', route: '/help', anchor: '#roadmap', multiline: true, maxLength: 400 },
  { key: 'public.help.sections.troubleshooting.navLabel', label: '"Troubleshooting" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#troubleshooting', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.troubleshooting.aiQuotaLabel', label: 'Troubleshooting: AI quota label', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.troubleshooting.aiQuotaBody', label: 'Troubleshooting: AI quota body', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: true, maxLength: 250 },
  { key: 'public.help.sections.troubleshooting.uploadRejectedLabel', label: 'Troubleshooting: upload rejected label', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.troubleshooting.uploadRejectedBody', label: 'Troubleshooting: upload rejected body', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: true, maxLength: 250 },
  { key: 'public.help.sections.troubleshooting.urlWontLoadLabel', label: 'Troubleshooting: URL won\'t load label', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.troubleshooting.urlWontLoadBody', label: 'Troubleshooting: URL won\'t load body', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: true, maxLength: 250 },
  { key: 'public.help.sections.troubleshooting.stuckSpinnerLabel', label: 'Troubleshooting: stuck spinner label', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.troubleshooting.stuckSpinnerBody', label: 'Troubleshooting: stuck spinner body', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: true, maxLength: 250 },
  { key: 'public.help.sections.troubleshooting.planNotActiveLabel', label: 'Troubleshooting: plan not active label', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.troubleshooting.planNotActiveBody', label: 'Troubleshooting: plan not active body', where: '/help page, Troubleshooting section', route: '/help', anchor: '#troubleshooting', multiline: true, maxLength: 250 },
  { key: 'public.help.sections.contact.navLabel', label: '"Contact support" section title', where: '/help page, TOC and section heading', route: '/help', anchor: '#contact', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.contact.configuredPrefix', label: 'Contact intro (before the email link)', where: '/help page, Contact section, when a support email is configured', route: '/help', anchor: '#contact', multiline: false, maxLength: 60 },
  { key: 'public.help.sections.contact.configuredSuffix', label: 'Contact intro (after the email link)', where: '/help page, Contact section, when a support email is configured', route: '/help', anchor: '#contact', multiline: true, maxLength: 200 },
  { key: 'public.help.sections.contact.notConfigured', label: 'Contact section fallback (no support email configured)', where: '/help page, Contact section, when no support email is set', route: '/help', anchor: '#contact', multiline: true, maxLength: 250 },

  // ---------- Wave 4: content/app/profile.json — components/ProfileClient.tsx, ProfileDashboard.tsx ----------
  { key: 'app.profile.tabs.overview', label: 'Profile tab: Overview', where: '/profile page tabs', route: '/profile', multiline: false, maxLength: 30 },
  { key: 'app.profile.tabs.optimize', label: 'Profile tab: Optimize', where: '/profile page tabs', route: '/profile', multiline: false, maxLength: 30 },
  { key: 'app.profile.tabs.matches', label: 'Profile tab: Best Fit Jobs', where: '/profile page tabs', route: '/profile', multiline: false, maxLength: 30 },
  { key: 'app.profile.tabs.linkedin', label: 'Profile tab: Job Portal', where: '/profile page tabs', route: '/profile', multiline: false, maxLength: 30 },
  { key: 'app.profile.tabs.apply', label: 'Profile tab: Apply Now', where: '/profile page tabs', route: '/profile', multiline: false, maxLength: 30 },
  { key: 'app.profile.tabs.portfolio', label: 'Profile tab: Portfolio Site', where: '/profile page tabs', route: '/profile', multiline: false, maxLength: 30 },
  { key: 'app.profile.emptyState.heading', label: 'Profile empty-state heading', where: '/profile page, before any resume is uploaded', route: '/profile', multiline: false, maxLength: 40 },
  { key: 'app.profile.emptyState.intro', label: 'Profile empty-state intro', where: '/profile page, before any resume is uploaded', route: '/profile', multiline: true, maxLength: 200 },
  { key: 'app.profile.emptyState.description', label: 'Profile empty-state description', where: '/profile page, upload panel', route: '/profile', multiline: true, maxLength: 200 },
  { key: 'app.profile.emptyState.uploadButton', label: 'Profile empty-state upload button', where: '/profile page, upload panel', route: '/profile', multiline: false, maxLength: 40 },
  { key: 'app.profile.emptyState.hint', label: 'Profile empty-state file-type hint', where: '/profile page, upload panel', route: '/profile', multiline: false, maxLength: 60 },

  // ---------- Wave 4: content/app/jobMatching.json — components/JobMatching.tsx ----------
  { key: 'app.jobMatching.heading', label: 'Job Matching page heading', where: '/job-matching page', route: '/job-matching', multiline: false, maxLength: 40 },
  { key: 'app.jobMatching.subheading', label: 'Job Matching page subheading', where: '/job-matching page', route: '/job-matching', multiline: false, maxLength: 100 },
  { key: 'app.jobMatching.historyLink', label: '"Matching history" link', where: '/job-matching page header', route: '/job-matching', multiline: false, maxLength: 30 },
  { key: 'app.jobMatching.clearWorkspaceButton', label: '"Clear and Try Next Job" button', where: '/job-matching page header', route: '/job-matching', multiline: false, maxLength: 40 },
  { key: 'app.jobMatching.expandAll', label: '"Expand all" toggle', where: '/job-matching page, jump-nav bar', route: '/job-matching', multiline: false, maxLength: 20 },
  { key: 'app.jobMatching.collapseAll', label: '"Collapse all" toggle', where: '/job-matching page, jump-nav bar', route: '/job-matching', multiline: false, maxLength: 20 },
  { key: 'app.jobMatching.noResumeNotice', label: 'No-resume notice', where: '/job-matching page, shown if no resume is on file', route: '/job-matching', multiline: false, maxLength: 60 },
  { key: 'app.jobMatching.noResumeCta', label: 'No-resume CTA', where: '/job-matching page, shown if no resume is on file', route: '/job-matching', multiline: false, maxLength: 60 },

  // ---------- Wave 4: content/app/history.json — components/HistoryClient.tsx ----------
  { key: 'app.history.heading', label: 'History page heading', where: '/history page', route: '/history', multiline: false, maxLength: 40 },
  { key: 'app.history.subheading', label: 'History page subheading', where: '/history page', route: '/history', multiline: false, maxLength: 100 },
  { key: 'app.history.creditsSpentLabel', label: '"credits spent" label', where: '/history page header', route: '/history', multiline: false, maxLength: 30 },
  { key: 'app.history.searchPlaceholder', label: 'Search placeholder', where: '/history page search bar', route: '/history', multiline: false, maxLength: 40 },
  { key: 'app.history.sortNewest', label: '"Newest first" sort option', where: '/history page sort dropdown', route: '/history', multiline: false, maxLength: 30 },
  { key: 'app.history.sortOldest', label: '"Oldest first" sort option', where: '/history page sort dropdown', route: '/history', multiline: false, maxLength: 30 },
  { key: 'app.history.noSearchMatchPrefix', label: 'No-search-match prefix', where: '/history page, when a search has no matches', route: '/history', multiline: false, maxLength: 40 },
  { key: 'app.history.emptyState.prefix', label: 'Empty state prefix', where: '/history page, when there is no history yet', route: '/history', multiline: false, maxLength: 40 },
  { key: 'app.history.emptyState.analyzeCta', label: 'Empty state: "Analyze your profile" link', where: '/history page, when there is no history yet', route: '/history', multiline: false, maxLength: 40 },
  { key: 'app.history.emptyState.middle', label: 'Empty state: "or" connector', where: '/history page, when there is no history yet', route: '/history', multiline: false, maxLength: 10 },
  { key: 'app.history.emptyState.matchCta', label: 'Empty state: "run a job match" link', where: '/history page, when there is no history yet', route: '/history', multiline: false, maxLength: 40 },
  { key: 'app.history.emptyState.suffix', label: 'Empty state suffix', where: '/history page, when there is no history yet', route: '/history', multiline: false, maxLength: 10 },

  // ---------- Wave 4: content/app/roadmap.json — components/RoadmapClient.tsx, roadmap/DualRoadmapViewV4.tsx ----------
  { key: 'app.roadmap.heading', label: 'Roadmap page heading', where: '/myroadmap page', route: '/myroadmap', multiline: false, maxLength: 30 },
  { key: 'app.roadmap.subheading', label: 'Roadmap page subheading', where: '/myroadmap page', route: '/myroadmap', multiline: true, maxLength: 150 },
  { key: 'app.roadmap.sprintLabels.interviewReady', label: '"Interview Ready" sprint label', where: '/myroadmap page, sprint tabs and locked-preview cards', route: '/myroadmap', multiline: false, maxLength: 30 },
  { key: 'app.roadmap.sprintLabels.buildProject', label: '"Build a Project" sprint label', where: '/myroadmap page, sprint tabs and locked-preview cards', route: '/myroadmap', multiline: false, maxLength: 30 },
  { key: 'app.roadmap.lockedPanel.heading', label: 'Locked-roadmap panel heading', where: '/myroadmap page, shown to free-tier users', route: '/myroadmap', multiline: false, maxLength: 60 },
  { key: 'app.roadmap.lockedPanel.subheading', label: 'Locked-roadmap panel subheading', where: '/myroadmap page, shown to free-tier users', route: '/myroadmap', multiline: true, maxLength: 200 },
  { key: 'app.roadmap.lockedPanel.footnote', label: 'Locked-roadmap panel footnote', where: '/myroadmap page, shown to free-tier users', route: '/myroadmap', multiline: false, maxLength: 100 },
  { key: 'app.roadmap.lockedPanel.unlockCta', label: 'Locked-roadmap panel CTA button', where: '/myroadmap page, shown to free-tier users', route: '/myroadmap', multiline: false, maxLength: 40 },
];

/** Convenience lookup used by the publish route and the drift test. */
export function findManifestEntry(key: string): ContentEntry | undefined {
  return CONTENT_MANIFEST.find((e) => e.key === key);
}

/**
 * A content key is always `<audience>.<file>.<jsonPath...>` — the first two
 * segments identify which content/*.json file the leaf lives in, everything
 * after that is the path INSIDE that file's JSON. E.g.
 * 'shared.footer.links.help' -> file 'content/shared/footer.json', JSON path
 * ['links', 'help'].
 */
export function keyFileSegments(key: string): { audience: ContentAudience; file: string; jsonPath: string[] } {
  const parts = key.split('.');
  if (parts.length < 3) {
    throw new Error(`content key "${key}" must have at least 3 segments (audience.file.field)`);
  }
  return { audience: audienceForKey(key), file: parts[1], jsonPath: parts.slice(2) };
}

/** Repo-relative path to the JSON file a content key lives in, e.g. 'content/shared/footer.json'. */
export function keyToFilePath(key: string): string {
  const { audience, file } = keyFileSegments(key);
  return `content/${audience}/${file}.json`;
}

/** Every distinct content/*.json file path referenced by the manifest, sorted. */
export function distinctContentFilePaths(): string[] {
  const paths = new Set<string>();
  for (const entry of CONTENT_MANIFEST) paths.add(keyToFilePath(entry.key));
  return Array.from(paths).sort();
}
