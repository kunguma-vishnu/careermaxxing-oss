/**
 * Query-parameter validation for the admin analytics dashboard
 * (lib/adminAnalytics.ts). Pure/dependency-free — the actual Supabase
 * queries built from these validated values live in
 * app/admin/analytics/page.tsx and aren't covered here (no DB harness in
 * this test runner; see docs/ARCHITECTURE.md's testing conventions).
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveRange,
  resolveEventFilter,
  rangeSinceIso,
  sinceIso,
  clampRecentActivityLimit,
  truncateUserId,
  RECENT_ACTIVITY_LIMIT,
  TIME_RANGES,
  KNOWN_EVENT_NAMES,
  FUNNEL_EVENT_STEPS,
} from '../lib/adminAnalytics.ts';

describe('resolveRange: supported time ranges', () => {
  for (const r of TIME_RANGES) {
    test(`accepts '${r.id}'`, () => {
      assert.equal(resolveRange(r.id), r.id);
    });
  }

  test('falls back to the default (7d) for an unrecognized value', () => {
    assert.equal(resolveRange('90d'), '7d');
    assert.equal(resolveRange('DROP TABLE'), '7d');
  });

  test('falls back to the default for missing/undefined/null input', () => {
    assert.equal(resolveRange(undefined), '7d');
    assert.equal(resolveRange(null), '7d');
  });

  test('takes the first value if a duplicated query param arrives as an array', () => {
    assert.equal(resolveRange(['24h', '30d']), '24h');
    assert.equal(resolveRange(['bogus', '30d']), '7d');
  });
});

describe('rangeSinceIso / sinceIso', () => {
  test('24h range is exactly 24 hours before now', () => {
    const now = new Date('2026-07-11T12:00:00.000Z');
    assert.equal(rangeSinceIso('24h', now), '2026-07-10T12:00:00.000Z');
  });

  test('7d range is exactly 168 hours before now', () => {
    const now = new Date('2026-07-11T00:00:00.000Z');
    assert.equal(rangeSinceIso('7d', now), '2026-07-04T00:00:00.000Z');
  });

  test('30d range is exactly 720 hours before now', () => {
    const now = new Date('2026-07-11T00:00:00.000Z');
    assert.equal(rangeSinceIso('30d', now), '2026-06-11T00:00:00.000Z');
  });

  test('sinceIso(24) matches rangeSinceIso(24h) for the same instant', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    assert.equal(sinceIso(24, now), rangeSinceIso('24h', now));
  });
});

describe('resolveEventFilter: event filter validation', () => {
  test("'all' (or missing) means no filter", () => {
    assert.equal(resolveEventFilter('all'), 'all');
    assert.equal(resolveEventFilter(undefined), 'all');
    assert.equal(resolveEventFilter(null), 'all');
  });

  test('every known event name is accepted as-is', () => {
    for (const name of KNOWN_EVENT_NAMES) {
      assert.equal(resolveEventFilter(name), name);
    }
  });

  test('an unrecognized/invented event name falls back to "all", never invents a filter', () => {
    assert.equal(resolveEventFilter('resume_content_leaked'), 'all');
    assert.equal(resolveEventFilter('; drop table analytics_events;'), 'all');
  });

  test('array input takes the first value, same rules apply', () => {
    assert.equal(resolveEventFilter(['page_view', 'bogus']), 'page_view');
    assert.equal(resolveEventFilter(['bogus', 'page_view']), 'all');
  });
});

describe('clampRecentActivityLimit: recent activity stays bounded', () => {
  test('a request under the cap is honored', () => {
    assert.equal(clampRecentActivityLimit(10), 10);
  });

  test('a request over the cap is clamped to RECENT_ACTIVITY_LIMIT', () => {
    assert.equal(clampRecentActivityLimit(999999), RECENT_ACTIVITY_LIMIT);
  });

  test('missing/invalid/negative/zero input falls back to the default limit', () => {
    assert.equal(clampRecentActivityLimit(undefined), RECENT_ACTIVITY_LIMIT);
    assert.equal(clampRecentActivityLimit(null), RECENT_ACTIVITY_LIMIT);
    assert.equal(clampRecentActivityLimit(0), RECENT_ACTIVITY_LIMIT);
    assert.equal(clampRecentActivityLimit(-5), RECENT_ACTIVITY_LIMIT);
    assert.equal(clampRecentActivityLimit(NaN), RECENT_ACTIVITY_LIMIT);
  });

  test('fractional input is floored, not rounded up past the cap', () => {
    assert.equal(clampRecentActivityLimit(10.9), 10);
  });
});

describe('truncateUserId: privacy-safe display identifier', () => {
  test('truncates to the first 8 characters', () => {
    assert.equal(truncateUserId('11111111-1111-4111-8111-111111111111'), '11111111');
  });

  test('null/undefined/empty becomes "anonymous", not a blank string', () => {
    assert.equal(truncateUserId(null), 'anonymous');
    assert.equal(truncateUserId(undefined), 'anonymous');
    assert.equal(truncateUserId(''), 'anonymous');
  });

  test('never returns the full id for a normal uuid', () => {
    const full = '22222222-2222-4222-8222-222222222222';
    assert.notEqual(truncateUserId(full), full);
  });
});

describe('funnel steps are all real, existing events (or explicitly derived)', () => {
  test('every step with an eventName is in KNOWN_EVENT_NAMES', () => {
    for (const step of FUNNEL_EVENT_STEPS) {
      if (step.eventName !== null) {
        assert.ok(
          (KNOWN_EVENT_NAMES as readonly string[]).includes(step.eventName),
          `funnel step "${step.key}" references an event name not in KNOWN_EVENT_NAMES`
        );
      }
    }
  });

  test('the payment-activation step has no dedicated event (billing routes are not instrumented) and must be derived server-side', () => {
    const paymentStep = FUNNEL_EVENT_STEPS.find((s) => s.key === 'payment_activated');
    assert.ok(paymentStep);
    assert.equal(paymentStep!.eventName, null);
  });
});
