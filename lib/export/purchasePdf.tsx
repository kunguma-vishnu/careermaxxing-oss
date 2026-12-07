// Explicit React import: see lib/export/pdf.tsx for why this is needed under
// the esbuild-based test runner even though Next.js/SWC don't require it.
import React from 'react';
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from '@react-pdf/renderer';
import { purchaseTitle, creditsGrantedLabel, amountPaidInr, formatInrAmount, type PurchaseRow } from '@/lib/purchases';
import { fmtDate } from '@/lib/dateFormat';
import { SUPPORT_EMAIL } from '@/lib/site';
import { GSTIN, GST_EFFECTIVE_FROM, GST_RATE_PERCENT, isGstApplicable, splitGstInclusive } from '@/lib/gst';

/**
 * Payment receipt PDF — pure render of an already-saved credit_purchases row
 * (no LLM call, no credit spend), same build-safety rationale (standard
 * fonts only) as lib/export/pdf.tsx and lib/export/teachPdf.tsx. Purchases
 * paid on/after GST registration (lib/gst.ts) show the GSTIN and a
 * GST-inclusive CGST/SGST split of the exact amount paid; earlier ones keep the
 * "No GST/tax has been charged" wording, since none was.
 */

const styles = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 48, paddingHorizontal: 50, fontFamily: 'Helvetica' },
  brand: { fontSize: 14, fontFamily: 'Helvetica-Bold' },
  gstin: { fontSize: 9, fontFamily: 'Helvetica', color: '#444444', marginTop: 3 },
  title: { fontSize: 20, fontFamily: 'Helvetica-Bold', marginTop: 18 },
  subtitle: { fontSize: 10, fontFamily: 'Helvetica-Oblique', color: '#444444', marginTop: 3, marginBottom: 24 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 0.75,
    borderBottomColor: '#dddddd',
  },
  label: { fontSize: 10, fontFamily: 'Helvetica', color: '#444444' },
  value: { fontSize: 10, fontFamily: 'Helvetica-Bold', textAlign: 'right' },
  amountLabel: { fontSize: 12, fontFamily: 'Helvetica-Bold', marginTop: 4 },
  amountValue: { fontSize: 16, fontFamily: 'Helvetica-Bold', textAlign: 'right', marginTop: 4 },
  footer: { fontSize: 8.5, color: '#666666', marginTop: 36, lineHeight: 1.4 },
});

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const inr = (n: number) =>
  `Rs. ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS_LABEL: Record<string, string> = { paid: 'Paid', refunded: 'Refunded' };

export async function renderPurchasePdf(
  purchase: PurchaseRow,
  gstEffectiveFrom: string | null = GST_EFFECTIVE_FROM
): Promise<Buffer> {
  const title = purchaseTitle(purchase);
  const credits = creditsGrantedLabel(purchase);
  const date = fmtDate(purchase.paid_at ?? purchase.created_at);
  const statusLabel = STATUS_LABEL[purchase.status] ?? purchase.status;
  const amountPaid = amountPaidInr(purchase);
  const gst = isGstApplicable(purchase.paid_at ?? purchase.created_at, gstEffectiveFrom)
   
    ? splitGstInclusive(amountPaid)
    : null;
  const halfRate = GST_RATE_PERCENT / 2;

  const doc = (
    <Document title={`Receipt: ${title}`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.brand}>Careermaxxing</Text>
        {gst && <Text style={styles.gstin}>GSTIN: {GSTIN}</Text>}
        <Text style={styles.title}>Payment Receipt</Text>
        <Text style={styles.subtitle}>{title}</Text>

        <Row label="Purchased" value={title} />
        <Row label="Date" value={date} />
        {/* "Rs." not "₹" — the standard 14 PDF fonts used here (no Font.register(), see file header) don't cover the Rupee sign glyph. */}
        <Row label="Amount Paid" value={`Rs. ${formatInrAmount(amountPaid)}`} />
        {gst && <Row label="Taxable Value" value={inr(gst.taxable)} />}
        {gst && <Row label={`CGST @ ${halfRate}%`} value={inr(gst.cgst)} />}
        {gst && <Row label={`SGST @ ${halfRate}%`} value={inr(gst.sgst)} />}
        {credits && <Row label="Credits Granted" value={credits} />}
        <Row label="Order Reference" value={purchase.razorpay_payment_id ?? '—'} />
        <Row label="Status" value={statusLabel} />

        <Text style={styles.footer}>
          This is a computer-generated receipt for a Careermaxxing purchase.
          {gst
            ? ` Amount paid is inclusive of ${GST_RATE_PERCENT}% GST.`
            : ' No GST/tax has been charged on this transaction.'}
          {SUPPORT_EMAIL ? ` Questions? Contact ${SUPPORT_EMAIL}.` : ''}
        </Text>
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
