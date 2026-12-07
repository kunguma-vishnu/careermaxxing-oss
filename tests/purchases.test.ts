/**
 * Focused tests for lib/purchases.ts — pure display helpers for the
 * /purchases (purchase history / receipt) page. No DB/network calls.
 *
 * Run with: npm test  (tsx --test tests/*.test.ts)
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { purchaseTitle, creditsGrantedLabel, amountPaidInr, formatInrAmount, type PurchaseRow } from '../lib/purchases.ts';

function row(overrides: Partial<PurchaseRow>): Pick<PurchaseRow, 'kind' | 'purchase_type' | 'reference_id'> &
  Pick<PurchaseRow, 'credits_to_grant'> {
  return {
    kind: 'pass',
    purchase_type: 'new_plan',
    reference_id: 'pro',
    credits_to_grant: 20,
    ...overrides,
  };
}

describe('purchaseTitle', () => {
  test('a new plan purchase reads "<Tier> Plan"', () => {
    assert.equal(purchaseTitle(row({ purchase_type: 'new_plan', reference_id: 'pro' })), 'Pro Plan');
  });

  test('a same-tier extension is labeled "Extended"', () => {
    assert.equal(
      purchaseTitle(row({ purchase_type: 'same_plan_extension', reference_id: 'max' })),
      'Max Plan (Extended)'
    );
  });

  test('an upgrade is labeled "Upgrade to <Tier> Plan"', () => {
    assert.equal(purchaseTitle(row({ purchase_type: 'upgrade', reference_id: 'max' })), 'Upgrade to Max Plan');
  });

  test('a top-up reads the top-up catalog name, not the plan wording', () => {
    assert.equal(
      purchaseTitle(row({ kind: 'boost_pack', purchase_type: 'topup', reference_id: 'topup_5' })),
      '5-Credit Top-up'
    );
  });

  test('an unknown tier/topup id falls back to the raw id instead of crashing', () => {
    assert.equal(purchaseTitle(row({ reference_id: 'mystery_tier' })), 'mystery_tier Plan');
    assert.equal(
      purchaseTitle(row({ kind: 'boost_pack', reference_id: 'mystery_topup' })),
      'Credit top-up'
    );
  });

  test('a null purchase_type (legacy stub row) falls back to the plain plan name', () => {
    assert.equal(purchaseTitle(row({ purchase_type: null, reference_id: 'starter' })), 'Starter Plan');
  });
});

describe('creditsGrantedLabel', () => {
  test('pluralizes correctly', () => {
    assert.equal(creditsGrantedLabel(row({ credits_to_grant: 1 })), '+1 credit');
    assert.equal(creditsGrantedLabel(row({ credits_to_grant: 20 })), '+20 credits');
  });

  test('returns null for zero/null/undefined credits instead of "+0 credits"', () => {
    assert.equal(creditsGrantedLabel(row({ credits_to_grant: 0 })), null);
    assert.equal(creditsGrantedLabel(row({ credits_to_grant: null })), null);
  });
});

describe('amountPaidInr', () => {
  test('uses the exact amount_paise, not the rounded amount_inr (early-bird ₹499.50 stored as amount_inr 500)', () => {
    assert.equal(amountPaidInr({ amount_inr: 500, amount_paise: 49950 }), 499.5);
  });

  test('falls back to amount_inr when amount_paise is missing (legacy stub rows)', () => {
    assert.equal(amountPaidInr({ amount_inr: 999, amount_paise: null }), 999);
  });
});

describe('formatInrAmount', () => {
  test('whole rupees have no decimals, fractional amounts show paise', () => {
    assert.equal(formatInrAmount(999), '999');
    assert.equal(formatInrAmount(499.5), '499.50');
    assert.equal(formatInrAmount(2499), '2,499');
  });
});
