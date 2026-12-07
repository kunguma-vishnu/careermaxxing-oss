/**
 * lib/missingContactFields.ts — thin repackaging of the already-deterministic
 * lib/atsKeywordBreakdown.ts + lib/roleDigitalPresence.ts checks into a flat
 * "what's missing and how serious" list for the Optimize tab's pre-generation
 * canvas. No AI call. Pure/dependency-free, same style as tests/resume-flags.test.ts.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { findMissingContactFields } from '../lib/missingContactFields.ts';

const FULL_RESUME = `Priya Raman
priya@example.com | +91 98765 43210 | Bengaluru | linkedin.com/in/priyaraman | github.com/priyaraman | https://priyaraman.dev

Summary
Backend engineer with 5 years building distributed systems.

Experience
Senior Engineer, Voltgrid (2022–Present)
- Cut p99 latency 5x.

Education
B.Tech CS, BITS, 2019

Skills
Java, Go
`;

const NO_CONTACT_RESUME = `Priya Raman

Summary
Backend engineer with 5 years building distributed systems.

Experience
Senior Engineer, Voltgrid (2022–Present)
- Cut p99 latency 5x.

Education
B.Tech CS, BITS, 2019

Skills
Java, Go
`;

describe('findMissingContactFields', () => {
  test('returns empty for a resume with every field present', () => {
    const out = findMissingContactFields(FULL_RESUME, 'engineering', ['Backend Engineer']);
    assert.deepEqual(out, []);
  });

  test('flags missing email/phone/LinkedIn as critical', () => {
    const out = findMissingContactFields(NO_CONTACT_RESUME, 'engineering', ['Backend Engineer']);
    const byField = new Map(out.map((f) => [f.field, f]));
    assert.equal(byField.get('email')?.severity, 'critical');
    assert.equal(byField.get('phone')?.severity, 'critical');
    assert.equal(byField.get('linkedin')?.severity, 'critical');
  });

  test('flags missing GitHub as warning (optional), not critical', () => {
    // Not asserting on `location` here — its own doc comment calls it a
    // "meaningfully less reliable" best-effort heuristic, not a hard check.
    const out = findMissingContactFields(NO_CONTACT_RESUME, 'engineering', ['Backend Engineer']);
    const byField = new Map(out.map((f) => [f.field, f]));
    assert.equal(byField.get('github')?.severity, 'warning');
  });

  test('every field carries a non-empty placeholder for the modal textarea', () => {
    const out = findMissingContactFields(NO_CONTACT_RESUME, 'engineering', ['Backend Engineer']);
    for (const f of out) assert.ok(f.placeholder.trim().length > 0, `${f.field} has no placeholder`);
  });

  test('returns empty for null/undefined/blank raw text rather than throwing', () => {
    assert.deepEqual(findMissingContactFields(null, 'engineering', []), []);
    assert.deepEqual(findMissingContactFields(undefined, 'engineering', []), []);
  });

  test('non-engineering domain does not request GitHub as a missing signal', () => {
    const out = findMissingContactFields(NO_CONTACT_RESUME, 'sales', ['Account Executive']);
    assert.ok(!out.some((f) => f.field === 'github'));
  });
});
