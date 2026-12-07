import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  runLinkedInOptimize,
  runPortalsOptimize,
  modelFor,
  type AuditResult,
  type ProfileOptimizeResult,
  type Provider,
  type UsageInfo,
} from '@/lib/ai';
import { isAIError } from '@/lib/aiErrors';
import { logAIUsage } from '@/lib/aiUsage';
import { logCreditEvent } from '@/lib/credits';
import { isDemo, mockLinkedInOptimize, mockPortalsOptimize } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { isEntitled } from '@/lib/entitlement';
import { selectSingleWithRetry } from '@/lib/dbRetry';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';

export const runtime = 'nodejs';
export const maxDuration = 120;

const LOOKUP_FAILED_MESSAGE =
  "We couldn't load your saved content just now, so nothing was changed. This is a temporary problem on our end. Please try again in a moment.";

/**
 * Rows written before the LinkedIn/Portals split stored { linkedin, naukri }.
 * Normalize them so old Naukri content still shows up under portals.
 */
function normalize(content: Record<string, unknown> | null): ProfileOptimizeResult | null {
  if (!content) return null;
  const c = content as ProfileOptimizeResult & { naukri?: unknown };
  if (!c.portals && c.naukri) {
    return { linkedin: c.linkedin, portals: { naukri: c.naukri, indeed: undefined } as never };
  }
  return { linkedin: c.linkedin, portals: c.portals };
}

/** GET: cached LinkedIn + Job Portals content. Pure DB read — zero tokens. */
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const [{ data: profile }, { data: row }] = await Promise.all([
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
    supabase.from('profile_optimizations').select('content, generated_at').eq('user_id', user.id).maybeSingle(),
  ]);

  return NextResponse.json({
    paid: isEntitled(profile),
    content: normalize((row?.content as Record<string, unknown> | undefined) ?? null),
    generated_at: row?.generated_at ?? null,
  });
}

/**
 * POST { platform: 'linkedin' | 'portals' }: generate (or regenerate) that
 * platform's content INDEPENDENTLY. Paid tiers only. Each platform has its
 * own credit cost; the other platform's cached content is left untouched.
 * Portals = Naukri + Indeed in one call.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  bindAITelemetryUser(user.id);

  const body = await req.json().catch(() => null);
  const platform = body?.platform === 'portals' ? 'portals' : 'linkedin';

  // existingRow is merged into on write so the OTHER platform's cached content
  // survives; a transient failure read as `null` would silently drop it on the
  // upsert. Retry, and fail before generation rather than lose saved content.
  const [{ data: profile }, { data: lastAudit }, existingRowRes] = await Promise.all([
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
    supabase
      .from('audit_runs')
      .select('content, resume_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    selectSingleWithRetry<{ content: unknown }>(
      () => supabase.from('profile_optimizations').select('content').eq('user_id', user.id).maybeSingle(),
      { label: 'profile_optimizations existing-row lookup' }
    ),
  ]);
  if (existingRowRes.error) {
    return NextResponse.json({ error: LOOKUP_FAILED_MESSAGE }, { status: 503 });
  }
  const existingRow = existingRowRes.data;

  if (!isEntitled(profile)) {
    return NextResponse.json(
      { error: 'LinkedIn & Job Portal optimization is part of the paid plans.' },
      { status: 403 }
    );
  }
  if (!lastAudit?.content) {
    return NextResponse.json(
      { error: 'Analyze your resume on the Profile page first.' },
      { status: 400 }
    );
  }

  const { data: resume } = await supabase
    .from('resumes')
    .select('raw_text')
    .eq('id', lastAudit.resume_id)
    .single();
  if (!resume) return NextResponse.json({ error: 'Underlying resume not found.' }, { status: 404 });

  // FREE for paid tiers (product decision 2026-07-09): content auto-generates
  // whenever the profile updates, so charging per refresh would double-bill.
  const demo = isDemo(resume.raw_text);
  const cost = 0;

  const startedAt = Date.now();
  const feature = platform === 'portals' ? 'portals_optimize' : 'linkedin_optimize';
  let usage: UsageInfo | undefined;
  let servedByProvider: Provider | undefined;
  let attemptCount = 1;
  const onUsage = (u: UsageInfo, p: Provider, a: number) => {
    usage = u;
    servedByProvider = p;
    attemptCount = a;
  };

  try {
    const a = lastAudit.content as AuditResult;
    const digest = [
      `Role: ${a.profile?.top_roles?.[0] ?? a.profile?.domain ?? ''} (${a.profile?.level ?? ''}, ${a.profile?.years_experience ?? ''})`,
      `Strongest: ${(a.profile?.strongest_skills ?? []).slice(0, 6).join(', ')}`,
      `Keywords to cover: ${(a.suggestions?.keywords ?? []).slice(0, 12).join(', ')}`,
    ].join('\n');

    // Merge into the existing row so the OTHER platform's content survives.
    const merged: ProfileOptimizeResult =
      normalize((existingRow?.content as Record<string, unknown> | undefined) ?? null) ?? {};
    if (platform === 'linkedin') {
      merged.linkedin = demo
        ? mockLinkedInOptimize()
        : await runLinkedInOptimize(resume.raw_text, digest, onUsage);
    } else {
      merged.portals = demo
        ? mockPortalsOptimize()
        : await runPortalsOptimize(resume.raw_text, digest, onUsage);
    }

    const { error } = await supabase
      .from('profile_optimizations')
      .upsert(
        { user_id: user.id, content: merged, generated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      );
    if (error) throw error;

    await logCreditEvent(supabase, user.id, {
      action: platform === 'portals' ? 'portals_optimize' : 'linkedin_optimize',
      label: platform === 'portals' ? 'Job Portals content (Naukri + Indeed)' : 'LinkedIn content',
      amount: cost,
    });

    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature,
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

    return NextResponse.json({ content: merged, generated_at: new Date().toISOString() });
  } catch (err) {
    console.error('profile-optimize failed:', err);
    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature,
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
    return NextResponse.json(
      withDetail({ error: 'Generation failed. Try again.' }, err),
      { status: 502 }
    );
  }
}
