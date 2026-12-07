import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rewrittenResumeToPlainText } from '@/lib/resumeSignature';
import { trackServerEvent } from '@/lib/analytics/server';
import type { RewrittenResume } from '@/lib/ai';

export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * "Update profile from optimized resume" (Part 1 of the 2026-07-25
 * repeat-analysis feature): copies an already-generated resume
 * (resume_rewrites.content) into the user's profile resume list as a new
 * `resumes` row — a PURE DATA COPY. No AI call, no credit spend, ever: the
 * content already exists from the generation step.
 *
 * The inserted raw_text is EXACTLY lib/resumeSignature.ts's
 * rewrittenResumeToPlainText() — the same canonical text the rewrite's
 * stored content_hash was computed from — which is what guarantees a
 * subsequent Profile Analysis of this row signature-matches and
 * short-circuits for free (see app/api/audit/route.ts).
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const rewriteId = body?.rewrite_id;
  if (!rewriteId || typeof rewriteId !== 'string') {
    return NextResponse.json({ error: 'Missing rewrite id.' }, { status: 400 });
  }

  // Explicit ownership filter alongside RLS (same belt-and-suspenders
  // pattern as app/api/audit/route.ts's resume lookup).
  const { data: rewrite } = await supabase
    .from('resume_rewrites')
    .select('id, content, status, variant')
    .eq('id', rewriteId)
    .eq('user_id', user.id)
    .eq('status', 'completed')
    .maybeSingle();
  if (!rewrite?.content) {
    return NextResponse.json({ error: 'Generated resume not found.' }, { status: 404 });
  }

  const content = rewrite.content as RewrittenResume;
  const rawText = rewrittenResumeToPlainText(content);
  const datePart = new Date().toISOString().slice(0, 10);
  const label = rewrite.variant === 'target_state' ? 'Tailor-made Resume' : 'Optimized Resume';
  const filename = `${label} (${datePart}).txt`;

  const { data: row, error } = await supabase
    .from('resumes')
    .insert({ user_id: user.id, filename, raw_text: rawText })
    .select('id, filename')
    .single();
  if (error) {
    console.error('profile update from rewrite failed:', error);
    return NextResponse.json({ error: 'Could not update your profile. Try again.' }, { status: 500 });
  }

  await trackServerEvent({ eventName: 'profile_updated_from_rewrite', userId: user.id, metadata: { variant: rewrite.variant } });
  return NextResponse.json({ id: row.id, filename: row.filename });
}
