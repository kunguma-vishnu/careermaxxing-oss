/**
 * Structural guarantees for the Profile Roadmap-tab removal: the Roadmap tab
 * must not exist inside ProfileDashboard's tab bar/rendering branch, while
 * the standalone /myroadmap route, its middleware protection, and Roadmap's
 * reachability from the shared nav must all still exist untouched.
 *
 * (2026-07-20: the personal roadmap route moved from /roadmap to /myroadmap
 * so /roadmap and /roadmap/[role] could become the public, unauthenticated
 * acquisition pages — see app/roadmap/page.tsx.)
 *
 * Earlier version of this file asserted "Roadmap is reachable from Profile
 * only as a navigation link to /myroadmap" by matching `href="/myroadmap"`
 * ANYWHERE in ProfileDashboard.tsx. That passed even while production still
 * rendered a Roadmap-labeled link styled identically to the real tab buttons
 * inside the tab bar itself (right after the `tabs.map()` loop, sharing its
 * border/padding/hover classes) — the assertion was satisfied by the very
 * bug it was meant to catch, because the sidebar "Roadmap" summary card
 * further down the file also links to /myroadmap and made the regex match
 * regardless. This version isolates the actual tab-bar container (the div
 * that wraps `tabs.map(...)`) and asserts specifically that IT contains no
 * Roadmap link/label, independent of the (legitimate, preserved) sidebar
 * card and NavBar links elsewhere in the render tree.
 *
 * Static source checks only (no DOM/React harness in this repo — see
 * tests/payment-status-lifecycle.test.ts for the established pattern of
 * regex-based source assertions). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const readComponent = (p: string) => readFileSync(join(repoRoot, 'components', p), 'utf8');
const readSource = (p: string) => readFileSync(join(repoRoot, p), 'utf8');

describe('ProfileDashboard has no Roadmap tab', () => {
  const dashboard = readComponent('ProfileDashboard.tsx');

  // Isolate the actual tab-bar container: since the kokonutui migration
  // (2026-07-27) the sub-nav shown alongside Overview/Optimize/Best Fit
  // Jobs/Job Portal/Portfolio Site is a single <SmoothTab /> element fed by
  // `tabs.map(...)` — not the old bordered div of mapped buttons. Match
  // that element (not the sidebar summary card or NavBar). (The former
  // separate "Job Portals" tab was merged into "Job Portal" — see
  // components/ProfileExtras.tsx's LinkedInTab.)
  const tabBarMatch = dashboard.match(/<SmoothTab\n([\s\S]*?)\/>/);

  test('the tab-bar container exists and wraps tabs.map', () => {
    assert.ok(tabBarMatch, 'expected to find the SmoothTab tab bar element');
    assert.match(tabBarMatch![1], /tabs\.map\(/);
  });

  const tabBar = tabBarMatch ? tabBarMatch[1] : '';

  test("the tab bar itself contains no Roadmap link or label (the actual production bug)", () => {
    assert.doesNotMatch(tabBar, /href="\/myroadmap"/);
    assert.doesNotMatch(tabBar, />Roadmap</);
    assert.doesNotMatch(tabBar, /title="Roadmap"/);
  });

  test("the Tab union type does not include 'roadmap'", () => {
    const match = dashboard.match(/type Tab = ([^;]+);/);
    assert.ok(match, 'expected to find the Tab type alias');
    assert.doesNotMatch(match![1], /'roadmap'/);
  });

  test("the rendered tabs array has no 'roadmap' entry", () => {
    const match = dashboard.match(/const tabs: [^=]+= \[([\s\S]*?)\];/);
    assert.ok(match, 'expected to find the tabs array literal');
    assert.doesNotMatch(match![1], /id: 'roadmap'/);
  });

  test("there is no tab-content rendering branch for tab === 'roadmap'", () => {
    assert.doesNotMatch(dashboard, /tab === 'roadmap'/);
  });

  test('Overview/Optimize/Best Fit Jobs/Job Portal/Portfolio Site tabs are all still present', () => {
    // Labels moved to content/app/profile.json (site-content system, 2026-07-27).
    for (const key of ['overview', 'optimize', 'matches', 'linkedin', 'portfolio']) {
      assert.match(dashboard, new RegExp(`label: profileContent\\.tabs\\.${key}`));
    }
  });

  test("there is no separate 'portals' tab entry (merged into the 'linkedin'/Job Portal tab)", () => {
    assert.doesNotMatch(dashboard, /id: 'portals'/);
    assert.doesNotMatch(dashboard, /tab === 'portals'/);
  });

  test('RouteIcon (only used by the removed tab-bar link) is no longer imported in this file', () => {
    const importBlock = dashboard.match(/import \{([\s\S]*?)\} from '@\/components\/icons';/);
    assert.ok(importBlock, 'expected to find the icons import block');
    assert.doesNotMatch(importBlock![1], /RouteIcon/);
  });

  test('Roadmap is still reachable from Profile via the sidebar summary card, outside the tab bar', () => {
    assert.match(dashboard, /readout mb-3 text-mist">Roadmap</);
    assert.match(dashboard, /href="\/myroadmap"/);
  });
});

describe('the standalone /myroadmap route remains intact', () => {
  test('app/myroadmap/page.tsx exists', () => {
    assert.ok(existsSync(join(repoRoot, 'app', 'myroadmap', 'page.tsx')));
  });

  test('the roadmap page redirects unauthenticated visitors and computes entitlement server-side', () => {
    const page = readSource(join('app', 'myroadmap', 'page.tsx'));
    assert.match(page, /redirect\('\/login'\)/);
    assert.match(page, /isEntitled\(/);
  });

  test('RoadmapClient no longer renders its own navbar (the shared SiteNav does)', () => {
    const client = readComponent('RoadmapClient.tsx');
    assert.doesNotMatch(client, /import NavBar/);
  });
});

describe('middleware still protects /myroadmap', () => {
  test("middleware.ts matcher includes '/myroadmap/:path*'", () => {
    const middleware = readSource('middleware.ts');
    assert.match(middleware, /'\/myroadmap\/:path\*'/);
  });

  test("the isProtected check includes path.startsWith('/myroadmap')", () => {
    const middleware = readSource('middleware.ts');
    assert.match(middleware, /path\.startsWith\('\/myroadmap'\)/);
  });
});

describe('Roadmap stays reachable from the shared nav (unaffected by the tab removal)', () => {
  // 2026-07-26 nav restructure: signed-in visitors get "My Roadmap" as a
  // top-level SiteNav link pointing straight at their personal /myroadmap
  // (no more bouncing through the public hub); signed-out visitors don't get
  // a top-level Roadmap link at all. Both get a "Roadmap" item inside the
  // "Free" dropdown pointing at the public /roadmap hub — for signed-in
  // visitors this is deliberately a second, distinct destination (browse the
  // public library) alongside their personal top-level link, not a
  // duplicate; the two now also carry distinct labels ("My Roadmap" vs
  // "Roadmap", 2026-07-27) so the destinations read as different at a
  // glance, not just structurally. The Profile sidebar card still links
  // straight to /myroadmap (asserted above).
  test('SiteNav center link (signed-in) points straight at the personal /myroadmap', () => {
    const nav = readComponent('SiteNav.tsx');
    assert.match(nav, /href: '\/myroadmap'/);
    // Label moved to content/shared/nav.json (site-content system, 2026-07-27).
    assert.match(nav, /label: nav\.links\.myRoadmap/);
  });

  test('SiteNav "Free" dropdown links to the public /roadmap hub, unconditionally (same for signed-in and signed-out)', () => {
    const nav = readComponent('SiteNav.tsx');
    const start = nav.indexOf("menu === 'free' &&");
    // 'Company' placeholder label moved to content/shared/nav.json (site-content system, 2026-07-27).
    const end = nav.indexOf('nav.freeMenu.companyLabel', start);
    const dropdownBody = nav.slice(start, end);
    assert.match(dropdownBody, /href="\/roadmap"/);
    assert.doesNotMatch(dropdownBody, /!signedIn/);
  });

  test('paid users reach /myroadmap via the roadmap CTA banner', () => {
    const banner = readComponent(join('roadmap', 'RoadmapCtaBanner.tsx'));
    assert.match(banner, /\/myroadmap/);
  });
});
