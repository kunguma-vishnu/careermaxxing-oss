/**
 * Unified navbar (2026-07-21). Every page now gets ONE shared client navbar,
 * <SiteNav>, rendered once in app/layout.tsx (like Footer). It replaced the
 * old split of a prop-fed <NavBar> (signed-in) + <PublicHeader> (signed-out)
 * + the per-page headers the legal/help pages used to carry. SiteNav resolves
 * auth/plan/credits on the CLIENT (supabase browser client + GET /api/credits)
 * so it can sit on the statically-prerendered public pages without forcing
 * per-request rendering.
 *
 * This suite guards: (1) SiteNav is the single shared nav, wired into the
 * layout, reading no session on the server; (2) the retired header files are
 * gone; (3) the legal/help pages stay static and render no header of their
 * own. Static source checks only, consistent with this suite's convention
 * (see tests/static-rendering.test.ts). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const readApp = (p: string) => readFileSync(join(repoRoot, 'app', p), 'utf8');
const readComponent = (p: string) => readFileSync(join(repoRoot, 'components', p), 'utf8');

const ROUTES: { file: string; heading: RegExp }[] = [
  { file: join('help', 'page.tsx'), heading: /Help &amp; Support|Help & Support/ },
  { file: join('privacy', 'page.tsx'), heading: /Privacy Policy/ },
  { file: join('terms', 'page.tsx'), heading: /Terms of Service/ },
  { file: join('refund-policy', 'page.tsx'), heading: /Refund Policy/ },
];

describe('components/SiteNav.tsx: the single shared navbar', () => {
  const nav = readComponent('SiteNav.tsx');

  test('exists as one client component', () => {
    assert.match(nav, /^'use client';/);
    assert.match(nav, /export default function SiteNav/);
  });

  test('resolves auth/plan/credits on the client, never on the server', () => {
    // A server-side session read here would force EVERY route (SiteNav lives
    // in the root layout) into per-request dynamic rendering — the whole
    // point of the client-only approach.
    assert.doesNotMatch(nav, /@\/lib\/supabase\/server/);
    assert.doesNotMatch(nav, /next\/headers/);
    assert.match(nav, /@\/lib\/supabase\/client/);
    assert.match(nav, /getSession/);
    assert.match(nav, /\/api\/credits/);
  });

  test('is rendered once in the root layout (so every page gets it)', () => {
    const layout = readApp('layout.tsx');
    assert.match(layout, /import SiteNav from '@\/components\/SiteNav';/);
    assert.match(layout, /<SiteNav \/>/);
  });
});

describe('retired header files are gone (SiteNav replaced them)', () => {
  for (const rel of ['components/NavBar.tsx', 'components/PublicHeader.tsx', 'lib/navProps.ts']) {
    test(`${rel} no longer exists`, () => {
      assert.ok(!existsSync(join(repoRoot, rel)), `${rel} should have been deleted`);
    });
  }
});

for (const { file, heading } of ROUTES) {
  describe(`app/${file}`, () => {
    test('page file exists', () => {
      assert.ok(existsSync(join(repoRoot, 'app', file)));
    });

    const source = readApp(file);

    test('stays fully static: no dynamic APIs, no server-side session read', () => {
      assert.doesNotMatch(source, /force-dynamic/);
      assert.doesNotMatch(source, /getSignedInNavProps/);
      assert.doesNotMatch(source, /@\/lib\/supabase\/server/);
      assert.doesNotMatch(source, /next\/headers/);
      assert.doesNotMatch(source, /export default async function/);
    });

    test('renders no header of its own — the shared SiteNav covers it', () => {
      assert.doesNotMatch(source, /import NavBar/);
      assert.doesNotMatch(source, /PublicHeader/);
      assert.doesNotMatch(source, /const links: \{/);
      // the old hand-rolled "<nav> brand + link </nav>" header is gone too
      assert.doesNotMatch(source, /<nav className="flex items-center justify-between py-6">/);
    });

    test('legal/help content heading is unchanged', () => {
      assert.match(source, heading);
    });
  });
}
