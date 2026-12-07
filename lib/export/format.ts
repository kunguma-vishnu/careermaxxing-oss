export type ExportFormat = 'docx' | 'pdf';

/** `?format=` is free-text from the client — normalize to a known value, defaulting to docx. */
export function resolveExportFormat(raw: string | null): ExportFormat {
  return raw === 'pdf' ? 'pdf' : 'docx';
}

/**
 * Builds a filesystem-safe download filename like
 * "Roku_Backend_Engineer_Interview_Prep.pdf" from the company/role resolved
 * server-side (never trusts client input for this — see
 * app/api/teach/export/route.ts). Falls back to "Interview_Prep.<ext>" when
 * neither piece is known (an older/orphaned teach run, or a job description
 * whose title/company were never parsed).
 */
export function buildTeachExportFilename(
  company: string | null | undefined,
  role: string | null | undefined,
  format: ExportFormat
): string {
  const sanitize = (s: string) => s.trim().replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
  const parts = [company, role].map((s) => sanitize(s ?? '')).filter(Boolean);
  const base = parts.length ? `${parts.join('_')}_Interview_Prep` : 'Interview_Prep';
  return `${base}.${format}`;
}

/** Builds a filesystem-safe receipt filename like "Careermaxxing_Receipt_Pro_Plan.pdf" from a purchase's display title (see lib/purchases.ts's purchaseTitle). */
export function buildPurchaseExportFilename(title: string): string {
  const sanitize = (s: string) => s.trim().replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
  const base = sanitize(title) || 'Purchase';
  return `Careermaxxing_Receipt_${base}.pdf`;
}
