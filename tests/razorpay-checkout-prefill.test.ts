/**
 * Razorpay's own payment-confirmation email showed "Customer Details: <nil>"
 * for real transactions — Checkout.js's `prefill` option was never set, even
 * though the signed-in user's email was already flowing down as a prop to
 * PricingClient (just never read; see the removed stale comment). This wires
 * email (always available) and a best-effort OAuth display name into the
 * existing Checkout.js options object — no new data source, no new API call.
 *
 * Static source checks only, consistent with this suite's convention (see
 * tests/pricing-navbar.test.ts). Run with: npm test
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

describe('app/pricing/page.tsx passes real user data down for Checkout prefill', () => {
  test('passes the authenticated email (already existed)', () => {
    assert.match(pricingPage, /email=\{user\?\.email \?\? undefined\}/);
  });

  test('passes a best-effort name from OAuth provider metadata, with a safe fallback to undefined', () => {
    const nameProp = pricingPage.slice(pricingPage.indexOf('name={'), pricingPage.indexOf('credits={'));
    assert.match(nameProp, /user\?\.user_metadata\?\.full_name/);
    assert.match(nameProp, /user\?\.user_metadata\?\.name/);
    assert.match(nameProp, /undefined/);
  });
});

describe('PricingClient actually reads email/name now (previously declared but unused)', () => {
  test('email and name are destructured from props', () => {
    const fnHeader = pricing.slice(
      pricing.indexOf('export default function PricingClient({'),
      pricing.indexOf('}: {')
    );
    assert.match(fnHeader, /\bemail\b/);
    assert.match(fnHeader, /\bname\b/);
  });

  test('the stale "no longer reads email" comment is gone', () => {
    assert.doesNotMatch(pricing, /PricingClient no longer reads email\/credits itself/);
  });
});

describe('RazorpayOptions declares prefill, and Checkout.js is opened with it', () => {
  test('the local RazorpayOptions type has an optional prefill field', () => {
    const optionsType = pricing.slice(
      pricing.indexOf('interface RazorpayOptions'),
      pricing.indexOf('let razorpayScriptPromise')
    );
    assert.match(optionsType, /prefill\?:\s*\{\s*name\?:\s*string;\s*email\?:\s*string\s*\}/);
  });

  test('new window.Razorpay(...) passes prefill built from email/name, both optional', () => {
    const rzpCall = pricing.slice(
      pricing.indexOf('const rzp = new window.Razorpay({'),
      pricing.indexOf('rzp.on(')
    );
    assert.match(rzpCall, /prefill: \{ \.\.\.\(email \? \{ email \} : \{\}\), \.\.\.\(name \? \{ name \} : \{\}\) \}/);
  });

  test('prefill sits alongside the existing order/amount options, not replacing them', () => {
    const rzpCall = pricing.slice(
      pricing.indexOf('const rzp = new window.Razorpay({'),
      pricing.indexOf('rzp.on(')
    );
    assert.match(rzpCall, /order_id: data\.orderId/);
    assert.match(rzpCall, /retry: \{ enabled: false \}/);
  });
});
