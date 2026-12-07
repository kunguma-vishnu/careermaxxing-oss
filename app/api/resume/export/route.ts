import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { RewrittenResume } from '@/lib/ai';
import { getTemplate } from '@/lib/export/templates';
import { renderDocx } from '@/lib/export/docx';
import { renderPdf } from '@/lib/export/pdf';
import { resolveExportFormat } from '@/lib/export/format';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * GET /api/resume/export?resume_id=<resumes id>&template=classic|modern|compact&format=docx|pdf
 *
 * Renders directly from resumes.structured_preview — no LLM call, no credit
 * spend. Sibling to /api/rewrite/export (which renders a paid Optimize
 * result from resume_rewrites.content, unmodified by this route): this one
 * exists so the FREE "No Resume" guided-intake base draft
 * (app/api/resume/from-intake/route.ts) is downloadable before the
 * candidate ever runs it through Optimize. Same renderDocx/renderPdf, same
 * RewrittenResume input shape — only the source table differs.
 */
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const resumeId = searchParams.get('resume_id');
  const template = getTemplate(searchParams.get('template'));
  const format = resolveExportFormat(searchParams.get('format'));
  if (!resumeId) return NextResponse.json({ error: 'Missing resume id.' }, { status: 400 });

  const { data: row } = await supabase
    .from('resumes')
    .select('structured_preview')
    .eq('id', resumeId)
    .eq('user_id', user.id)
    .single();
  if (!row?.structured_preview) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 });

  const resume = row.structured_preview as RewrittenResume;
  const safeName = (resume.name || 'resume').replace(/[^a-z0-9]+/gi, '_');

  try {
    if (format === 'pdf') {
      const buffer = await renderPdf(resume, template);
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${safeName}_${template.id}.pdf"`,
        },
      });
    }
    const buffer = await renderDocx(resume, template);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${safeName}_${template.id}.docx"`,
      },
    });
  } catch (err) {
    console.error('export failed:', err);
    return NextResponse.json({ error: 'Export failed. Try again.' }, { status: 500 });
  }
}
