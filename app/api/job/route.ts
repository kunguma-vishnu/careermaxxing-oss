import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { fetchJobPosting } from '@/lib/jobfetch';
import { runJobMeta } from '@/lib/ai';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';

export const runtime = 'nodejs';

/**
 * Two modes:
 *  { url }                          — attempt server-side fetch. A failed
 *                                     fetch is an expected outcome: responds
 *                                     200 with { fetched: false, reason } so
 *                                     the UI can offer manual paste.
 *  { text, title?, company?, url? } — manual paste (always available).
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  bindAITelemetryUser(user.id);

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Bad request.' }, { status: 400 });

  let rawText: string;
  let fetchMethod: 'url' | 'manual';
  let sourceUrl: string | null = null;

  if (typeof body.text === 'string' && body.text.trim().length > 0) {
    rawText = body.text.trim();
    fetchMethod = 'manual';
    sourceUrl = typeof body.url === 'string' && body.url ? body.url : null;
    if (rawText.length < 100) {
      return NextResponse.json(
        { error: 'That job description looks too short. Paste the full posting.' },
        { status: 400 }
      );
    }
  } else if (typeof body.url === 'string' && body.url.trim().length > 0) {
    const result = await fetchJobPosting(body.url.trim());
    if (!result.ok) {
      // Expected outcome, not an error — the UI switches to manual paste.
      return NextResponse.json({ fetched: false, reason: result.reason });
    }
    rawText = result.text!;
    fetchMethod = 'url';
    sourceUrl = body.url.trim();
  } else {
    return NextResponse.json({ error: 'Provide a URL or pasted text.' }, { status: 400 });
  }

  let title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null;
  let company = typeof body.company === 'string' && body.company.trim() ? body.company.trim() : null;

  // If the caller didn't supply a title/company, parse them from the job
  // description text itself. Best-effort — a parse failure shouldn't block
  // saving the job description.
  if (!title || !company) {
    try {
      const meta = await runJobMeta(rawText);
      title = title ?? meta.role;
      company = company ?? meta.company;
    } catch (err) {
      console.error('Job role/company extraction failed:', err);
    }
  }

  const { data, error } = await supabase
    .from('job_descriptions')
    .insert({
      user_id: user.id,
      source_url: sourceUrl,
      title,
      company,
      raw_text: rawText,
      fetch_method: fetchMethod,
    })
    .select('id')
    .single();

  if (error) return NextResponse.json({ error: 'Could not save the job description.' }, { status: 500 });

  return NextResponse.json({
    fetched: true,
    id: data.id,
    chars: rawText.length,
    preview: rawText.slice(0, 400),
  });
}
