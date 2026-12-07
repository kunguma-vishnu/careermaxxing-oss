import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  runIntakeResume,
  modelFor,
  type IntakeAnswers,
  type Provider,
  type RewrittenResume,
  type UsageInfo,
} from '@/lib/ai';
import { isAIError } from '@/lib/aiErrors';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { isDemo, mockRewrite } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { isEmailVerified, EMAIL_UNCONFIRMED_BODY } from '@/lib/emailVerification';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { rewrittenResumeToPlainText } from '@/lib/resumeSignature';
import { trackServerEvent } from '@/lib/analytics/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function normalizeAnswers(body: unknown): IntakeAnswers | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const name = str(b.name);
  const contact = str(b.contact);
  if (!name || !contact) return null;

  const education = Array.isArray(b.education)
    ? b.education
        .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object' && !!(str((e as any).degree) || str((e as any).school)))
        .map((e) => ({ degree: str((e as any).degree), school: str((e as any).school), year: str((e as any).year) }))
    : [];
  const projects = Array.isArray(b.projects)
    ? b.projects
        .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && !!str((p as any).name) && !!str((p as any).description))
        .map((p) => ({
          name: str((p as any).name),
          description: str((p as any).description),
          tech: str((p as any).tech) || undefined,
        }))
    : [];
  const work = Array.isArray(b.work)
    ? b.work
        .filter((w): w is Record<string, unknown> => !!w && typeof w === 'object' && !!str((w as any).company) && !!str((w as any).role))
        .map((w) => ({
          company: str((w as any).company),
          role: str((w as any).role),
          dates: str((w as any).dates),
          description: str((w as any).description),
        }))
    : [];
  const skills = Array.isArray(b.skills) ? b.skills.map((s) => str(s)).filter(Boolean) : [];
  const achievements = Array.isArray(b.achievements) ? b.achievements.map((a) => str(a)).filter(Boolean) : [];

  // At least SOME real signal is required — an empty intake would just
  // produce a hallucination-shaped blank resume.
  if (education.length === 0 && projects.length === 0 && skills.length === 0) return null;

  const targetHeadline = str(b.targetHeadline) || undefined;

  return { name, contact, targetHeadline, education, projects, work, skills, achievements };
}

/**
 * "No Resume" guided-intake base generation — ALWAYS FREE. Never calls
 * spend_credits, and unlike Profile Analysis's one-free-run rule, this has
 * no first-time-only limit: the candidate can edit their answers and
 * regenerate as many times as they want (checkRateLimit below is a pure
 * abuse ceiling, not a usage cap). Optional `resume_id` (a row this same
 * intake session already created) updates that row in place instead of
 * inserting a new one, so repeated regeneration doesn't clutter the resume
 * list. Charging only ever happens later, if this resume is run through the
 * existing paid Optimize flow (app/api/rewrite/route.ts,
 * CREDIT_COSTS.resume_create) — completely unchanged by this route.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (!isEmailVerified(user)) return NextResponse.json(EMAIL_UNCONFIRMED_BODY, { status: 403 });
  bindAITelemetryUser(user.id);

  const rl = await checkRateLimit(user.id, 'resume_intake', RATE_LIMITS.resume_intake);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You are regenerating too quickly. Wait a bit and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
    );
  }

  const body = await req.json().catch(() => null);
  const answers = normalizeAnswers(body);
  if (!answers) {
    return NextResponse.json(
      { error: 'Add your name, a way to reach you, and at least some education, a project, or skills.' },
      { status: 400 }
    );
  }
  const existingResumeId = typeof (body as Record<string, unknown> | null)?.resume_id === 'string'
    ? ((body as Record<string, unknown>).resume_id as string)
    : undefined;

  if (existingResumeId) {
    // Ownership re-checked on the update below too — this is just an early,
    // clear 404 instead of an update that silently matches zero rows.
    const { data: owned } = await supabase
      .from('resumes')
      .select('id')
      .eq('id', existingResumeId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!owned) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 });
  }

  const demo = isDemo(
    answers.name,
    answers.contact,
    answers.targetHeadline,
    ...answers.education.map((e) => `${e.degree} ${e.school}`),
    ...answers.projects.map((p) => p.description),
    ...answers.work.map((w) => w.description),
    ...answers.skills,
    ...answers.achievements
  );

  const startedAt = Date.now();
  let usage: UsageInfo | undefined;
  let servedByProvider: Provider | undefined;
  let attemptCount = 1;

  try {
    const structured: RewrittenResume = demo
      ? mockRewrite()
      : await runIntakeResume(answers, (u, p, a) => {
          usage = u;
          servedByProvider = p;
          attemptCount = a;
        });
    const rawText = rewrittenResumeToPlainText(structured);
    const filename = `${answers.name || 'My Resume'} (Guided Draft).txt`;

    const { data: row, error } = existingResumeId
      ? await supabase
          .from('resumes')
          .update({ raw_text: rawText, structured_preview: structured, filename })
          .eq('id', existingResumeId)
          .eq('user_id', user.id)
          .select('id, filename')
          .single()
      : await supabase
          .from('resumes')
          .insert({ user_id: user.id, filename, raw_text: rawText, structured_preview: structured })
          .select('id, filename')
          .single();

    if (error || !row) {
      console.error('resume intake save failed:', error);
      return NextResponse.json({ error: 'Could not save your resume. Try again.' }, { status: 500 });
    }

    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'resume_intake',
        runId: row.id,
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
    await trackServerEvent({
      eventName: existingResumeId ? 'resume_intake_regenerated' : 'resume_intake_generated',
      userId: user.id,
    });

    return NextResponse.json({ id: row.id, filename: row.filename, resume: structured });
  } catch (err) {
    console.error('resume intake generation failed:', err);
    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'resume_intake',
        runId: existingResumeId,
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
    return NextResponse.json(withDetail({ error: 'Could not generate your resume. Try again.' }, err), { status: 502 });
  }
}
