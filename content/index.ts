import footerJson from './shared/footer.json';
import notFoundJson from './shared/notFound.json';
import comingSoonJson from './shared/comingSoon.json';
import navJson from './shared/nav.json';
import homeJson from './public/home.json';
import freeJson from './public/free.json';
import pricingJson from './public/pricing.json';
import helpJson from './public/help.json';
import profileJson from './app/profile.json';
import jobMatchingJson from './app/jobMatching.json';
import historyJson from './app/history.json';
import roadmapAppJson from './app/roadmap.json';
import type {
  FooterContent,
  NotFoundContent,
  ComingSoonContent,
  NavContent,
  HomeContent,
  FreeContent,
  PricingContent,
  HelpContent,
  ProfileContent,
  JobMatchingContent,
  HistoryContent,
  RoadmapAppContent,
} from './types';

/**
 * Single import surface for every content file. Plain module imports (not
 * fetch, not a Supabase read) so this stays a build-time value that inlines
 * into the bundle — safe to use from statically-prerendered pages, per
 * docs/plans/SITE_CONTENT_SYSTEM_PLAN.md section 0.1.
 *
 * Each const is a plain annotated assignment, NOT an `as` cast: if a JSON
 * file is missing a key its interface requires, `tsc --noEmit` fails here.
 */
export const footer: FooterContent = footerJson;
export const notFound: NotFoundContent = notFoundJson;
export const comingSoon: ComingSoonContent = comingSoonJson;
export const nav: NavContent = navJson;
export const home: HomeContent = homeJson;
export const free: FreeContent = freeJson;
export const pricing: PricingContent = pricingJson;
export const help: HelpContent = helpJson;
export const profile: ProfileContent = profileJson;
export const jobMatching: JobMatchingContent = jobMatchingJson;
export const history: HistoryContent = historyJson;
export const roadmapApp: RoadmapAppContent = roadmapAppJson;

export { resolveTokens, CONTENT_TOKENS } from './tokens';
export type { ContentTokenName } from './tokens';
