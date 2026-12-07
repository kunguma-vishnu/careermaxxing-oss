/**
 * Static-rendering guarantees (2026-07-20 fix). Public acquisition pages —
 * the homepage and every /roadmap page — must stay statically prerendered
 * (○ in `next build` output): no `export const dynamic = 'force-dynamic'`,
 * no server-side cookie/session read (cookies()/headers()/the server
 * Supabase client). The signed-in → /profile redirect the homepage used to
 * do itself now lives in middleware.ts, alongside the existing /login and
 * /signup redirects.
 *
 * Static source checks only, consistent with this suite's convention (see
 * tests/global-404.test.ts, which guards the same property for the shared
 * not-found boundary). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');

function assertStaticPage(source: string, label: string) {
  assert.doesNotMatch(source, /force-dynamic/, `${label}: must not force dynamic rendering`);
  assert.doesNotMatch(source, /next\/headers/, `${label}: must not read request headers/cookies`);
  assert.doesNotMatch(source, /@\/lib\/supabase\/server/, `${label}: must not read the session server-side`);
}

describe('homepage (app/page.tsx) is statically prerendered', () => {
  const source = readFileSync(join(repoRoot, 'app', 'page.tsx'), 'utf8');

  test('no dynamic APIs and no server-side auth read', () => {
    assertStaticPage(source, 'app/page.tsx');
    assert.doesNotMatch(source, /export default async function/);
    assert.doesNotMatch(source, /redirect\(/);
  });
});

describe('middleware owns the signed-in homepage redirect', () => {
  const source = readFileSync(join(repoRoot, 'middleware.ts'), 'utf8');

  test("redirects a signed-in visitor on '/' to /profile (same pattern as /login and /signup)", () => {
    assert.match(source, /user && \(path === '\/' \|\| path === '\/login' \|\| path === '\/signup'\)/);
  });

  test("matcher includes '/' so the redirect actually runs, and keeps /roadmap public (only /myroadmap is protected)", () => {
    assert.match(source, /'\/',/);
    assert.match(source, /'\/myroadmap\/:path\*'/);
    assert.doesNotMatch(source, /'\/roadmap\/:path\*'/);
    assert.doesNotMatch(source, /startsWith\('\/roadmap'\)/);
  });
});

describe('every public /roadmap page is statically prerendered', () => {
  const roadmapDir = join(repoRoot, 'app', 'roadmap');

  test('the hub and all role pages avoid dynamic APIs', () => {
    const pages = ['page.tsx', ...readdirSync(roadmapDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => join(e.name, 'page.tsx'))];
    assert.ok(pages.length > 20, `expected the hub + 26 role pages, found ${pages.length}`);
    for (const page of pages) {
      const path = join(roadmapDir, page);
      assert.ok(existsSync(path), `missing ${page}`);
      assertStaticPage(readFileSync(path, 'utf8'), `app/roadmap/${page}`);
    }
  });
});

describe('the root layout stays static-safe', () => {
  test('app/layout.tsx reads no cookies/headers (theme no-flash is the inline localStorage script)', () => {
    const source = readFileSync(join(repoRoot, 'app', 'layout.tsx'), 'utf8');
    assertStaticPage(source, 'app/layout.tsx');
    assert.match(source, /localStorage\.getItem\('theme'\)/);
  });
});
