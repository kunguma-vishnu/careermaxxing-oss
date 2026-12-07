/**
 * Global App Router 404 (app/not-found.tsx) — used both for genuinely
 * unmatched routes and for any explicit notFound() call, including
 * app/admin/analytics/page.tsx's non-admin gate. Must never leak that an
 * admin route exists, and must stay FULLY STATIC: the root not-found
 * boundary is composed into every route's tree, so any dynamic API here
 * (cookies()/headers()/force-dynamic) forces the entire app — including the
 * public /roadmap/* acquisition pages — into per-request dynamic rendering
 * (the 2026-07-20 static-rendering fix). The signed-in "Go to Profile"
 * nicety lives in the NotFoundPrimaryAction client island instead.
 *
 * Static source checks only, consistent with this suite's convention (see
 * tests/payment-status-lifecycle.test.ts). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const notFoundPath = join(repoRoot, 'app', 'not-found.tsx');

describe('app/not-found.tsx exists and is branded', () => {
  test('the file exists', () => {
    assert.ok(existsSync(notFoundPath));
  });

  const source = readFileSync(notFoundPath, 'utf8');

  test('shows the Careermaxxing brand mark', () => {
    assert.match(source, /Careermaxxing/);
  });

  test('shows a prominent 404 and concise copy', () => {
    // Heading/body text moved to content/shared/notFound.json (site-content
    // system, 2026-07-27) — the page renders it via {notFound.heading}, so
    // check both: the page references the content key, and the content
    // itself still reads as a 404.
    assert.match(source, />404</);
    assert.match(source, /\{notFound\.heading\}/);
    const notFoundContent = JSON.parse(readFileSync(join(repoRoot, 'content', 'shared', 'notFound.json'), 'utf8'));
    assert.match(notFoundContent.heading, /couldn(&apos;|')?t be found/i);
  });

  test('stays fully static: no force-dynamic, no server-side cookie/session read', () => {
    // Any of these would drag EVERY route in the app into dynamic rendering
    // via the shared not-found boundary — the exact bug the 2026-07-20
    // static-rendering fix removed. Never reintroduce them here. Comments
    // are stripped first: the file's doc comment legitimately names the
    // banned APIs while explaining why they're banned.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /force-dynamic/);
    assert.doesNotMatch(code, /next\/headers/);
    assert.doesNotMatch(code, /@\/lib\/supabase\/server/);
    assert.doesNotMatch(code, /export default async function/);
  });

  test('renders the client-side auth-aware primary action island', () => {
    assert.match(source, /<NotFoundPrimaryAction \/>/);
  });

  test('renders the secondary Go Back action (GoBackButton)', () => {
    assert.match(source, /<GoBackButton \/>/);
  });

  test('uses the existing design tokens, not raw hex colors or a new styling system', () => {
    assert.match(source, /text-primary/);
    assert.match(source, /text-navy/);
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,6}/);
  });

  test('the rendered JSX does not disclose that an admin route exists or that authorization failed', () => {
    // Check only what's actually rendered (the return(...) JSX), not code
    // comments — the doc comment above legitimately explains *why* this page
    // must stay generic, and mentions "admin" doing so; that's not a leak.
    const jsx = source.slice(source.indexOf('return ('), source.lastIndexOf(');'));
    assert.doesNotMatch(jsx, /admin/i);
    assert.doesNotMatch(jsx, /not authorized|access denied|permission/i);
  });

  test('requires no new package — only next/link, local components, and content', () => {
    const importLines = source.match(/^import .+$/gm) ?? [];
    for (const line of importLines) {
      assert.match(
        line,
        /from '(next\/link|@\/components\/GoBackButton|@\/components\/NotFoundPrimaryAction|@\/content)'/,
        `unexpected import: ${line}`
      );
    }
  });
});

describe('NotFoundPrimaryAction is a minimal client island', () => {
  const source = readFileSync(join(repoRoot, 'components', 'NotFoundPrimaryAction.tsx'), 'utf8');

  test("is a 'use client' component", () => {
    assert.match(source, /^'use client';/);
  });

  test('checks the session client-side (browser client, after mount) — never on the server', () => {
    assert.match(source, /@\/lib\/supabase\/client/);
    assert.match(source, /getSession\(\)/);
    assert.doesNotMatch(source, /@\/lib\/supabase\/server/);
  });

  test('defaults to Go Home and swaps to Go to Profile for a signed-in session', () => {
    // Labels moved to content/shared/notFound.json (site-content system,
    // 2026-07-27) — check the component references the right content keys.
    assert.match(source, /signedIn \? '\/profile' : '\/'/);
    assert.match(source, /signedIn \? notFound\.goToProfile : notFound\.goHome/);
  });

  test('keeps the primary-action design token (bg-primary) that moved here from the page', () => {
    assert.match(source, /bg-primary/);
  });
});

describe('GoBackButton is a minimal client island', () => {
  const source = readFileSync(join(repoRoot, 'components', 'GoBackButton.tsx'), 'utf8');

  test("is a 'use client' component", () => {
    assert.match(source, /^'use client';/);
  });

  test('calls history.back(), no new package', () => {
    assert.match(source, /window\.history\.back\(\)/);
  });

  test('labeled "Go Back"', () => {
    // Label moved to content/shared/notFound.json (site-content system, 2026-07-27).
    assert.match(source, />\s*\{notFound\.goBack\}\s*</);
  });
});

describe('admin authorization still routes through the global 404, not a custom access-denied page', () => {
  test('app/admin/analytics/page.tsx calls notFound() for non-admins (renders app/not-found.tsx)', () => {
    const page = readFileSync(join(repoRoot, 'app', 'admin', 'analytics', 'page.tsx'), 'utf8');
    assert.match(page, /if \(!isAdminUser\(user\.id\)\) notFound\(\);/);
  });
});
