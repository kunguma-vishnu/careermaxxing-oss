import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runStructureResume, modelFor, type Provider, type RewrittenResume, type UsageInfo } from '@/lib/ai';
import { isAIError } from '@/lib/aiErrors';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { isDemo, mockRewrite } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * Credit-free structure-only parse of the resume behind a given Profile
 * Analysis — powers the Optimize tab's PRE-generation canvas (shows the
 * original resume, unmodified, before "Create Optimized Resume" is ever
 * clicked). Never spend_credits-gated: the result is cached on
 * resumes.structured_preview since an uploaded resume's raw_text never
 * changes, so repeat visits are a free read, not a repeat model call.
 *
 * No duplicate-request lock (unlike /api/rewrite's paid generation path) —
 * a race between two rapid requests just means the same deterministic
 * result gets written twice, never a wrong charge or corrupted state, so
 * the extra machinery isn't warranted here.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  bindAITelemetryUser(user.id);

  const body = await req.json().catch(() => null);
  const auditRunId = body?.audit_run_id as string | undefined;
  if (!auditRunId) {
    return NextResponse.json({ error: 'Missing audit run id.' }, { status: 400 });
  }

  const { data: run } = await supabase
    .from('audit_runs')
    .select('resume_id')
    .eq('id', auditRunId)
    .eq('user_id', user.id)
    .single();
  if (!run) return NextResponse.json({ error: 'Profile analysis not found.' }, { status: 404 });

  const { data: resume } = await supabase
    .from('resumes')
    .select('id, raw_text, structured_preview')
    .eq('id', run.resume_id)
    .eq('user_id', user.id)
    .single();
  if (!resume) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 });

  if (resume.structured_preview) {
    return NextResponse.json({ resume: resume.structured_preview as RewrittenResume, cached: true });
  }

  const demo = isDemo(resume.raw_text);
  const startedAt = Date.now();
  let usage: UsageInfo | undefined;
  let servedByProvider: Provider | undefined;
  let attemptCount = 1;

  try {
    const structured = demo
      ? mockRewrite()
      : await runStructureResume(resume.raw_text, (u, p, a) => {
          usage = u;
          servedByProvider = p;
          attemptCount = a;
        });
    const { error } = await supabase
      .from('resumes')
      .update({ structured_preview: structured })
      .eq('id', resume.id)
      .eq('user_id', user.id);
    if (error) console.error('structure preview save failed:', error);
    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'structure',
        runId: resume.id,
        primaryProvider: servedByProvider ?? 'unknown',
        primaryModel: model,
        provider: servedByProvider ?? 'unknown',
        model,
        attempt: attemptCount,
        fallbackUsed: false,
        usage,
        success: true,
        durationMs: Date.now() - startedAt,
      });
    }
    return NextResponse.json({ resume: structured, cached: false });
  } catch (err) {
    console.error('structure resume failed:', err);
    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'structure',
        runId: resume.id,
        primaryProvider: servedByProvider ?? 'unknown',
        primaryModel: model,
        provider: servedByProvider ?? 'unknown',
        model,
        attempt: attemptCount,
        fallbackUsed: false,
        usage,
        success: false,
        errorCategory: isAIError(err) ? err.category : 'unknown',
        durationMs: Date.now() - startedAt,
      });
    }
    return NextResponse.json(withDetail({ error: 'Could not preview this resume. Try again.' }, err), { status: 502 });
  }
}
