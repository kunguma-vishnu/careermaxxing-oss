import { trackServerEvent } from '@/lib/analytics/server';

/**
 * Structured, PII-free failure logging for export/rendering paths (PDF,
 * DOCX, diagram rasterization) — the same narrow-schema, console-plus-
 * analytics-mirror pattern as lib/aiTelemetry.ts's logAITelemetry, kept
 * separate because these failures aren't AI-provider calls (no
 * provider/model/attempt data) and can fire outside any AI retry context.
 *
 * `reason` must never carry resume/job/generated-content text — callers pass
 * only an Error's `.message` (a library/rendering error string, e.g. "Invalid
 * SVG" or "unsupported image type"), never raw document content. No external
 * monitoring provider is wired up yet; this is the isolated hook a future
 * Sentry (or similar) integration would replace the body of.
 */
export type ExportFailureKind = 'diagram_render' | 'pdf_export' | 'docx_export';

export async function logExportFailure(
  kind: ExportFailureKind,
  details: { format?: 'pdf' | 'docx'; reason?: string; teachRunId?: string }
): Promise<void> {
  try {
    console.error('[export_failure]', JSON.stringify({ kind, ...details }));
  } catch {
    // Logging must never break the calling export.
  }
  // Awaited (not fire-and-forget): in a Vercel serverless function, an
  // un-awaited insert can be cut off once the response returns and the
  // execution context freezes — see lib/analytics/server.ts's doc comment.
  await trackServerEvent({
    eventName: 'export_failure',
    action: kind,
    status: details.format,
    metadata: { reason: (details.reason ?? '').slice(0, 200) },
  });
}
