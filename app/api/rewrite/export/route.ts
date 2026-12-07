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
 * GET /api/rewrite/export?id=<rewrite id>&template=classic|modern|compact&format=docx|pdf
 *
 * Renders directly from the already-saved resume_rewrites row — no LLM call,
 * no credit spend, for either format. RLS ("own rewrites") scopes the row
 * lookup to the caller, so a rewrite id belonging to another user 404s the
 * same way a nonexistent id does (no separate ownership check needed).
 */
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const template = getTemplate(searchParams.get('template'));
  const format = resolveExportFormat(searchParams.get('format'));
  if (!id) return NextResponse.json({ error: 'Missing rewrite id.' }, { status: 400 });

  const { data: row } = await supabase
    .from('resume_rewrites')
    .select('content')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (!row?.content) return NextResponse.json({ error: 'Rewrite not found.' }, { status: 404 });

  const resume = row.content as RewrittenResume;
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
