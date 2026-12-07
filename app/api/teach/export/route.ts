import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { TeachProject } from '@/lib/ai';
import { resolveExportFormat, buildTeachExportFilename } from '@/lib/export/format';
import { renderTeachDocx } from '@/lib/export/teachDocx';
import { renderTeachPdf } from '@/lib/export/teachPdf';
import { logExportFailure } from '@/lib/exportMonitoring';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** A single relation embed can come back as an object or (depending on the query shape) a one-element array — normalize either to the object. */
function firstOrSelf<T>(v: T | T[] | null | undefined): T | null {
  if (Array.isArray(v)) return (v[0] as T) ?? null;
  return (v as T) ?? null;
}

/**
 * GET /api/teach/export?id=<teach_run id>&format=docx|pdf
 *
 * Renders directly from the already-saved teach_runs row — no LLM call, no
 * credit spend, for either format, exactly like /api/rewrite/export. Company
 * and role for the filename/document title are resolved SERVER-SIDE via the
 * teach_runs -> match_runs -> job_descriptions join (never trusted from the
 * client) so the filename is correct regardless of where the download link
 * was clicked (current results or History). RLS ("own teach runs") plus the
 * explicit `.eq('user_id', user.id)` scope the row lookup to the caller.
 */
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const format = resolveExportFormat(searchParams.get('format'));
  if (!id) return NextResponse.json({ error: 'Missing teach run id.' }, { status: 400 });

  const { data: row } = await supabase
    .from('teach_runs')
    .select('content, match_runs(job_descriptions(title, company))')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (!row?.content) return NextResponse.json({ error: 'Interview Prep not found.' }, { status: 404 });

  const projects = row.content as TeachProject[];
  const matchRun = firstOrSelf(row.match_runs as unknown);
  const jobDescription = firstOrSelf((matchRun as { job_descriptions?: unknown } | null)?.job_descriptions) as
    | { title: string | null; company: string | null }
    | null;
  const role = jobDescription?.title?.trim() || '';
  const company = jobDescription?.company?.trim() || '';
  const filename = buildTeachExportFilename(company, role, format);

  try {
    if (format === 'pdf') {
      const buffer = await renderTeachPdf(projects, { role, company });
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      });
    }
    const buffer = await renderTeachDocx(projects, { role, company });
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error('teach export failed:', err);
    await logExportFailure(format === 'pdf' ? 'pdf_export' : 'docx_export', {
      format,
      reason: err instanceof Error ? err.message : String(err),
      teachRunId: id,
    });
    return NextResponse.json({ error: 'Export failed. Try again.' }, { status: 500 });
  }
}
