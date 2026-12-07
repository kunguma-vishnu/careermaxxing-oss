/**
 * The Pricing page no longer renders its own header. Since 2026-07-21 the
 * single shared <SiteNav> (app/layout.tsx) provides the nav on every page,
 * /pricing included, for both signed-in and signed-out visitors — so
 * PricingClient dropped BOTH its old signed-in <NavBar> branch and its
 * minimal anonymous "Log in" header. It keeps broadcasting credit changes on
 * the shared bus so SiteNav's balance updates after a purchase.
 *
 * Static source checks only, consistent with this suite's convention (see
 * tests/static-rendering.test.ts). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const pricing = readFileSync(join(repoRoot, 'components', 'PricingClient.tsx'), 'utf8');
const pricingPage = readFileSync(join(repoRoot, 'app', 'pricing', 'page.tsx'), 'utf8');
const layout = readFileSync(join(repoRoot, 'app', 'layout.tsx'), 'utf8');

describe('PricingClient renders no header of its own (the shared SiteNav covers it)', () => {
  test('does not import or render NavBar anymore', () => {
    assert.doesNotMatch(pricing, /NavBar/);
  });

  test('no longer hand-rolls its anonymous "Log in" header', () => {
    assert.doesNotMatch(pricing, /Anonymous visitors aren't signed in/);
    assert.doesNotMatch(pricing, /max-w-5xl items-center justify-between px-6 py-6/);
  });

  test('does not define its own nav-link array', () => {
    assert.doesNotMatch(pricing, /const links: \{/);
  });
});

describe('the shared SiteNav is what /pricing (and every page) now relies on', () => {
  test('the root layout renders <SiteNav />', () => {
    assert.match(layout, /import SiteNav from '@\/components\/SiteNav';/);
    assert.match(layout, /<SiteNav \/>/);
  });
});

describe('a purchase still updates the shared balance via the credits bus', () => {
  test('PricingClient still calls notifyCreditsChanged (SiteNav re-reads /api/credits on it)', () => {
    assert.match(pricing, /notifyCreditsChanged/);
  });

  test('handleConfirmed (fired once payment is confirmed) broadcasts the new balance', () => {
    const handleConfirmedBody = pricing.split('async function handleConfirmed')[1].split('\n  }\n')[0];
    assert.match(handleConfirmedBody, /notifyCreditsChanged\(\)/);
  });
});

describe('app/pricing/page.tsx keeps its server-authoritative plan data', () => {
  test('computes tier + credits server-side (for plan buttons / entitlement)', () => {
    assert.match(pricingPage, /from\('credits'\)\.select\('\*'\)\.eq\('user_id', user\.id\)/);
    assert.match(pricingPage, /effectiveTier\(/);
  });

  test('passes signedIn and the server-derived planButtons to PricingClient', () => {
    assert.match(pricingPage, /signedIn=\{/);
    assert.match(pricingPage, /planButtons=\{/);
  });
});
