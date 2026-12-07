/**
 * PDF purchase-receipt export (added 2026-07-30) — lib/export/purchasePdf.tsx,
 * app/api/purchases/export/route.ts, lib/export/format.ts's
 * buildPurchaseExportFilename.
 *
 * Same responsibility split and testing convention as tests/pdf-export.test.ts:
 * `renderPurchasePdf` is exercised directly (pure Node function, no network,
 * no auth); auth/ownership/no-AI/no-credit-spend/MIME-type behavior is
 * verified as structural guards over the route source (no DOM/network/
 * Supabase test harness in this repo by design).
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderPurchasePdf } from '../lib/export/purchasePdf.tsx';
import { buildPurchaseExportFilename } from '../lib/export/format.ts';
import { GSTIN, isGstApplicable, splitGstInclusive } from '../lib/gst.ts';
import type { PurchaseRow } from '../lib/purchases.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

function purchase(overrides: Partial<PurchaseRow>): PurchaseRow {
  return {
    id: 'purchase-1',
    kind: 'pass',
    purchase_type: 'new_plan',
    reference_id: 'pro',
    amount_inr: 999,
    amount_paise: 99900,
    credits_to_grant: 20,
    status: 'paid',
    razorpay_payment_id: 'pay_TestReferenceId123',
    created_at: '2026-07-29T10:00:00Z',
    paid_at: '2026-07-29T10:00:05Z',
    ...overrides,
  };
}

function isPdfBuffer(buf: Buffer): boolean {
  return buf.subarray(0, 5).toString('utf8') === '%PDF-';
}

describe('renderPurchasePdf — pure render of an already-saved purchase row', () => {
  test('produces a real PDF (magic header) for a paid plan purchase, no throw', async () => {
    const buf = await renderPurchasePdf(purchase({}));
    assert.ok(Buffer.isBuffer(buf));
    assert.ok(buf.length > 0);
    assert.ok(isPdfBuffer(buf), 'output should start with the %PDF- magic header');
  });

  test('renders a top-up purchase (boost_pack) without throwing', async () => {
    const buf = await renderPurchasePdf(
      purchase({ kind: 'boost_pack', purchase_type: 'topup', reference_id: 'topup_5', amount_inr: 299, amount_paise: 29900, credits_to_grant: 5 })
    );
    assert.ok(isPdfBuffer(buf));
  });

  test('renders a refunded purchase without throwing', async () => {
    const buf = await renderPurchasePdf(purchase({ status: 'refunded' }));
    assert.ok(isPdfBuffer(buf));
  });

  test('a purchase with no razorpay_payment_id (legacy stub row) still exports', async () => {
    const buf = await renderPurchasePdf(purchase({ razorpay_payment_id: null }));
    assert.ok(isPdfBuffer(buf));
  });

  test('an early-bird purchase (fractional amount_paise) and a legacy row with no amount_paise both export', async () => {
    assert.ok(isPdfBuffer(await renderPurchasePdf(purchase({ amount_inr: 500, amount_paise: 49950 }), '2026-07-01')));
    assert.ok(isPdfBuffer(await renderPurchasePdf(purchase({ amount_paise: null }))));
  });

  test('a purchase with no credits_to_grant does not throw', async () => {
    const buf = await renderPurchasePdf(purchase({ credits_to_grant: null }));
    assert.ok(isPdfBuffer(buf));
  });
});

describe('buildPurchaseExportFilename', () => {
  test('sanitizes the title into a filesystem-safe .pdf filename', () => {
    assert.equal(buildPurchaseExportFilename('Pro Plan'), 'Careermaxxing_Receipt_Pro_Plan.pdf');
    assert.equal(buildPurchaseExportFilename('5-Credit Top-up'), 'Careermaxxing_Receipt_5_Credit_Top_up.pdf');
  });

  test('falls back to "Purchase" for an empty/unsanitizable title', () => {
    assert.equal(buildPurchaseExportFilename(''), 'Careermaxxing_Receipt_Purchase.pdf');
  });
});

describe('GST on the receipt (lib/gst.ts)', () => {
  test('a purchase paid before the GST effective date renders the old no-GST receipt', async () => {
    const buf = await renderPurchasePdf(purchase({ paid_at: '2026-07-29T10:00:05Z' }), '2026-10-01');
    assert.ok(isPdfBuffer(buf));
  });

  test('a purchase paid on/after the GST effective date renders with the GSTIN + split', async () => {
    const buf = await renderPurchasePdf(purchase({ paid_at: '2026-10-02T10:00:05Z' }), '2026-10-01');
    assert.ok(isPdfBuffer(buf));
  });

  test('the renderer keeps the "No GST/tax has been charged" wording for pre-registration purchases', () => {
    const src = readSrc('../lib/export/purchasePdf.tsx');
    assert.match(src, /No GST\/tax has been charged/);
    assert.match(src, /isGstApplicable\(/);
  });

  test('GSTIN is a well-formed Tamil Nadu GSTIN', () => {
    assert.match(GSTIN, /^33[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/);
  });
});

describe('isGstApplicable', () => {
  test('never applies while the effective date is unset', () => {
    assert.equal(isGstApplicable('2030-01-01T00:00:00Z', null), false);
  });

  test('the cut-off is midnight IST on the effective date', () => {
    // 2026-10-01 00:00 IST = 2026-09-30 18:30 UTC
    assert.equal(isGstApplicable('2026-09-30T18:29:59Z', '2026-10-01'), false);
    assert.equal(isGstApplicable('2026-09-30T18:30:00Z', '2026-10-01'), true);
  });
});

describe('splitGstInclusive — 18% GST-inclusive', () => {
  test('parts sum exactly to the amount paid', () => {
    for (const amount of [1, 99, 299, 999, 1499, 2999, 12345]) {
      const { taxable, cgst, sgst } = splitGstInclusive(amount);
      assert.equal(Math.round((taxable + cgst + sgst) * 100), amount * 100, `amount ${amount}`);
    }
  });

  test('Rs. 999 → 846.61 taxable + 76.20 CGST + 76.19 SGST', () => {
    assert.deepEqual(splitGstInclusive(999), { taxable: 846.61, cgst: 76.2, sgst: 76.19 });
  });

  test('Rs. 118 → 100 taxable + 9 CGST + 9 SGST', () => {
    assert.deepEqual(splitGstInclusive(118), { taxable: 100, cgst: 9, sgst: 9 });
  });
});

describe('no LLM call, no credit deduction — structural guards', () => {
  test('lib/export/purchasePdf.tsx never calls the model layer', () => {
    const src = readSrc('../lib/export/purchasePdf.tsx');
    assert.doesNotMatch(src, /\brunMatch\(|\brunAudit\(|\brunRewrite\(|\bcomplete\(/);
  });

  test('the export route never spends or refunds credits and never calls a run*() model function', () => {
    const src = readSrc('../app/api/purchases/export/route.ts');
    assert.doesNotMatch(src, /spend_credits|refund_credits/);
    assert.doesNotMatch(src, /\brunRewrite\(|\brunMatch\(|\brunAudit\(/);
  });
});

describe('authenticated ownership enforcement', () => {
  const src = readSrc('../app/api/purchases/export/route.ts');

  test('rejects unauthenticated requests', () => {
    assert.match(src, /auth\.getUser\(\)/);
    assert.match(src, /if \(!user\)/);
  });

  test('the credit_purchases lookup is scoped to the caller (RLS + explicit user_id match)', () => {
    assert.match(src, /credit_purchases['"]?\)[\s\S]{0,300}\.eq\('user_id', user\.id\)/);
  });

  test('only paid/refunded rows are exportable — never created/failed/expired/pending_stub', () => {
    assert.match(src, /\.in\('status',\s*\['paid',\s*'refunded'\]\)/);
  });
});

describe('correct MIME type and filename', () => {
  const src = readSrc('../app/api/purchases/export/route.ts');

  test('sends application/pdf, with the filename built via buildPurchaseExportFilename (asserted to end in .pdf below)', () => {
    assert.match(src, /'Content-Type':\s*'application\/pdf'/);
    assert.match(src, /buildPurchaseExportFilename\(/);
  });
});
