/**
 * Referral program (phase 1) — pure-helper tests for lib/referral.ts plus
 * source-contract guards on the two invariants that live in other files:
 * the DB check-constraint regex staying in sync with the TS alphabet, and
 * the webhook calling the reward hook in BOTH grant branches.
 *
 * Follows the repo convention (node:test via tsx, fixture-based, zero model
 * calls, no DB) — the DB-side exactly-once behavior of apply_referral_reward
 * is covered by the manual webhook-replay checklist in the change report,
 * not simulated here.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  ATTRIBUTION_WINDOW_MS,
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_LENGTH,
  REFERRAL_CODE_REGEX,
  buildReferralLink,
  canAttributeReferral,
  generateReferralCode,
  normalizeReferralCode,
} from '../lib/referral.ts';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('generateReferralCode', () => {
  test('produces codes of the right length that pass the DB regex', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateReferralCode();
      assert.equal(code.length, REFERRAL_CODE_LENGTH);
      assert.match(code, REFERRAL_CODE_REGEX);
    }
  });

  test('is deterministic under an injected rng', () => {
    const rng = (n: number) => new Uint8Array(Array.from({ length: n }, (_, i) => i));
    const expected = Array.from({ length: REFERRAL_CODE_LENGTH }, (_, i) =>
      REFERRAL_CODE_ALPHABET[i % REFERRAL_CODE_ALPHABET.length]
    ).join('');
    assert.equal(generateReferralCode(rng), expected);
    assert.equal(generateReferralCode(rng), expected); // same rng, same code
  });

  test('alphabet has no lookalike characters and matches its own regex', () => {
    for (const banned of ['O', '0', 'I', '1', 'L', 'U']) {
      assert.ok(!REFERRAL_CODE_ALPHABET.includes(banned), `alphabet must not contain ${banned}`);
    }
    // Every alphabet character must be accepted by the regex, and every
    // regex-accepted character must be in the alphabet — one alphabet, no drift.
    for (const ch of REFERRAL_CODE_ALPHABET) {
      assert.match(ch.repeat(REFERRAL_CODE_LENGTH), REFERRAL_CODE_REGEX);
    }
    const allChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    for (const ch of allChars) {
      const accepted = REFERRAL_CODE_REGEX.test(ch.repeat(REFERRAL_CODE_LENGTH));
      assert.equal(
        accepted,
        REFERRAL_CODE_ALPHABET.includes(ch),
        `regex and alphabet disagree on ${ch}`
      );
    }
  });
});

describe('normalizeReferralCode', () => {
  test('uppercases and trims a valid code', () => {
    assert.equal(normalizeReferralCode('  abcd2345 '), 'ABCD2345');
  });
  test('rejects wrong lengths, banned characters, and non-strings', () => {
    assert.equal(normalizeReferralCode('ABCD234'), null); // 7 chars
    assert.equal(normalizeReferralCode('ABCD23456'), null); // 9 chars
    assert.equal(normalizeReferralCode('ABCD234O'), null); // contains O
    assert.equal(normalizeReferralCode('ABCD2341'), null); // contains 1
    assert.equal(normalizeReferralCode(''), null);
    assert.equal(normalizeReferralCode(null), null);
    assert.equal(normalizeReferralCode(undefined), null);
  });
});

describe('buildReferralLink', () => {
  test('lands on the site root with ?ref=', () => {
    const link = buildReferralLink('ABCD2345');
    assert.ok(link.endsWith('/?ref=ABCD2345'), link);
    assert.ok(link.startsWith('https://'), link);
  });
});

describe('canAttributeReferral', () => {
  const NOW = Date.parse('2026-07-28T12:00:00Z');
  const base = {
    codeOwnerId: 'referrer-1',
    userId: 'referred-1',
    userCreatedAt: '2026-07-28T11:00:00Z', // 1h old — inside the window
    hasPaidPurchase: false,
    now: NOW,
  };

  test('allows a fresh, unpaid, non-self signup', () => {
    assert.deepEqual(canAttributeReferral(base), { ok: true });
  });

  test('blocks self-referral (own code)', () => {
    const decision = canAttributeReferral({ ...base, codeOwnerId: 'referred-1' });
    assert.deepEqual(decision, { ok: false, reason: 'self_referral' });
  });

  test('blocks accounts older than the attribution window', () => {
    const created = new Date(NOW - ATTRIBUTION_WINDOW_MS - 1).toISOString();
    const decision = canAttributeReferral({ ...base, userCreatedAt: created });
    assert.deepEqual(decision, { ok: false, reason: 'account_too_old' });
  });

  test('allows an account just inside the window', () => {
    const created = new Date(NOW - ATTRIBUTION_WINDOW_MS + 1000).toISOString();
    assert.deepEqual(canAttributeReferral({ ...base, userCreatedAt: created }), { ok: true });
  });

  test('blocks a user who already has a paid purchase', () => {
    const decision = canAttributeReferral({ ...base, hasPaidPurchase: true });
    assert.deepEqual(decision, { ok: false, reason: 'already_purchased' });
  });

  test('blocks when created_at is missing or unparseable', () => {
    for (const bad of [null, undefined, 'not-a-date']) {
      const decision = canAttributeReferral({ ...base, userCreatedAt: bad });
      assert.deepEqual(decision, { ok: false, reason: 'invalid_created_at' });
    }
  });
});

describe('source contracts', () => {
  test('migration check constraint uses the same alphabet as lib/referral.ts', () => {
    const sql = readFileSync(join(repoRoot, 'supabase', '2026-07-28-referral-program.sql'), 'utf8');
    // The TS regex source (between the slashes) must appear verbatim in the
    // migration's check constraint — one alphabet, defined twice, guarded here.
    const source = REFERRAL_CODE_REGEX.source;
    assert.ok(sql.includes(source), `migration must contain the code regex ${source}`);
  });

  test('webhook calls the referral reward hook in BOTH grant branches', () => {
    const route = readFileSync(
      join(repoRoot, 'app', 'api', 'billing', 'webhook', 'route.ts'),
      'utf8'
    );
    const calls = route.match(/await applyReferralReward\(admin, purchase\);/g) ?? [];
    assert.equal(
      calls.length,
      2,
      'applyReferralReward must be called after both the plan and top-up grants'
    );
    // The reward must run on 'already_processed' replays too (a retry after a
    // crash between grant and reward), so it must NOT be nested inside the
    // `result === 'granted'` blocks. Cheap structural guard: the call sites
    // must sit at the branch level (4-space indent), not inside the if (6+).
    assert.ok(
      route.includes("    await applyReferralReward(admin, purchase);"),
      'reward call must be unconditional within its grant branch'
    );
    assert.ok(
      route.includes('apply_referral_reward'),
      'webhook must call the apply_referral_reward RPC'
    );
  });
});
