import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  runTeach,
  complexFeatureProviders,
  modelFor,
  selectInterviewPrepPocs,
  validateProjectTransformations,
  type InterviewPrepPoc,
  type ReviewedResumeBullet,
  type TeachProject,
  type Provider,
  type ProviderFallbackMeta,
} from '@/lib/ai';
import { buildPlannedBullets } from '@/lib/matchPlan';
import {
  resolveInterviewPrepRole,
  type InterviewPrepRoleProfile,
} from '@/lib/interviewPrepRoles';
import { CREDIT_COSTS } from '@/lib/pricing';
import { isDemo } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { isAIError } from '@/lib/aiErrors';
import { trackServerEvent } from '@/lib/analytics/server';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { checkPayloadSize } from '@/lib/inputLimits';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { isEmailVerified, EMAIL_UNCONFIRMED_BODY } from '@/lib/emailVerification';
import type { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const maxDuration = 180;

/**
 * ======================== INTERVIEW PREP: SINGLE-SHOT + IDEMPOTENT ========================
 * The complete Interview Prep guide (every project, every section, every
 * diagram) is generated in ONE model call (see lib/ai.ts runTeach) and
 * persisted in full — there is no follow-up "expand"/"explain" call, and no
 * lazy per-project diagram generation on the new path (the old
 * app/api/teach/diagrams/route.ts stays only for backfilling a genuinely
 * legacy row that predates any diagrams).
 *
 * Idempotency (supabase/2026-07-17-teach-idempotency.sql, run manually):
 * teach_runs has a partial unique index on match_run_id, and a
 * status ('pending'|'completed') column. Flow:
 *   1. An existing 'completed' row for this match_run_id is returned as-is —
 *      no regeneration, no charge.
 *   2. Otherwise, insert a 'pending' placeholder row FIRST — that INSERT is
 *      the lock, taken BEFORE spending credits or calling the model. A
 *      second concurrent request (double-click, second tab, retry) hits the
 *      unique index and never spends credits or calls the model; it instead
 *      waits briefly for the winner, then either returns the same completed
 *      result or a safe "already in progress" response.
 *   3. On failure, the pending row is deleted (never left stuck) and the
 *      credit spend is refunded — the standard spend-before/refund-in-catch
 *      pattern used by every other AI route.
 * ============================================================================================
 */

/** Beyond this, a still-'pending' row can only be a crashed/timed-out function (this route's own maxDuration is 180s) — safe to reclaim rather than leave the user locked out forever. */
const STALE_PENDING_MS = 4 * 60 * 1000;
/** Bounded wait for a losing/duplicate request to observe the winner's generation finish, before giving up with a safe "in progress" response. */
const POLL_ATTEMPTS = 5;
const POLL_INTERVAL_MS = 1500;

interface TeachRunRow {
  id: string;
  content: TeachProject[] | null;
  status: string;
  created_at: string;
}

function reviewedBulletSnapshot(content: unknown): ReviewedResumeBullet[] | null {
  const candidate = content as { reviewed_bullets?: unknown } | null;
  if (!candidate || !Array.isArray(candidate.reviewed_bullets)) return null;

  const seen = new Set<string>();
  const reviewed: ReviewedResumeBullet[] = [];
  for (const raw of candidate.reviewed_bullets) {
    const bullet = raw as Partial<ReviewedResumeBullet> | null;
    if (
      !bullet ||
      typeof bullet.id !== 'string' ||
      !bullet.id ||
      typeof bullet.final_wording !== 'string' ||
      !bullet.final_wording ||
      (bullet.kind !== 'real_experience' && bullet.kind !== 'proposed_poc') ||
      (bullet.status !== 'accepted' && bullet.status !== 'edited') ||
      seen.has(bullet.id)
    ) {
      continue;
    }
    seen.add(bullet.id);
    reviewed.push({
      id: bullet.id,
      final_wording: bullet.final_wording,
      kind: bullet.kind,
      status: bullet.status,
    });
  }
  return reviewed;
}

function demoPocProjects(
  pocs: InterviewPrepPoc[],
  roleProfile: InterviewPrepRoleProfile,
): TeachProject[] {
  return pocs.map((poc) => ({
    project: `Independent POC: ${poc.final_wording.slice(0, 80)}`,
    source_bullet_id: poc.id,
    source_bullet_kind: poc.kind,
    review_status: poc.status,
    final_wording: poc.final_wording,
    sections: roleProfile.sections.map((title) => ({
      title,
      body: `Prepare to build and explain this independent POC for the target role: ${poc.final_wording}`,
    })),
  }));
}

async function fetchExistingRun(
  supabase: SupabaseClient,
  matchRunId: string,
  userId: string
): Promise<TeachRunRow | null> {
  const { data } = await supabase
    .from('teach_runs')
    .select('id, content, status, created_at')
    .eq('match_run_id', matchRunId)
    .eq('user_id', userId)
    .maybeSingle();
  return (data as TeachRunRow | null) ?? null;
}

async function pollForCompletion(
  supabase: SupabaseClient,
  matchRunId: string,
  userId: string
): Promise<TeachRunRow | null> {
  for (let i = 0; i < POLL_ATTEMPTS; i++) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const row = await fetchExistingRun(supabase, matchRunId, userId);
    if (row?.status === 'completed' && row.content) return row;
    if (!row) return null; // the winner's attempt failed and cleaned up — caller can try again
  }
  return null;
}

export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (!isEmailVerified(user)) return NextResponse.json(EMAIL_UNCONFIRMED_BODY, { status: 403 });
  bindAITelemetryUser(user.id);

  const rl = await checkRateLimit(user.id, 'teach', RATE_LIMITS.teach);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You are generating prep guides too quickly. Wait a bit and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
    );
  }

  const body = await req.json().catch(() => null);
  const matchRunId = body?.match_run_id;
  if (!matchRunId) return NextResponse.json({ error: 'Missing match run.' }, { status: 400 });

  const { data: run } = await supabase
    .from('match_runs')
    .select('id, summary, analysis, resume_id, job_description_id')
    .eq('id', matchRunId)
    .single();
  if (!run) return NextResponse.json({ error: 'Run a scan first.' }, { status: 404 });

  const [{ data: resume }, { data: job }, { data: rewriteReviews }] = await Promise.all([
    supabase.from('resumes').select('raw_text').eq('id', run.resume_id).single(),
    supabase.from('job_descriptions').select('raw_text, title').eq('id', run.job_description_id).single(),
    supabase
      .from('resume_rewrites')
      .select('content, created_at')
      .eq('user_id', user.id)
      .eq('match_run_id', run.id)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
  ]);
  if (!resume || !job) {
    return NextResponse.json({ error: 'Underlying documents not found.' }, { status: 404 });
  }
  const analysis = run.analysis as {
    role_family?: string;
    project_transformations?: unknown;
  } | null;
  const plannedPocs = buildPlannedBullets(
    [],
    [],
    validateProjectTransformations(analysis?.project_transformations),
  );
  const reviewedSnapshots = (rewriteReviews ?? []).flatMap(
    (rewrite) => reviewedBulletSnapshot(rewrite.content) ?? [],
  );
  const proposedPocs = selectInterviewPrepPocs(plannedPocs, reviewedSnapshots);
  const roleFamily = analysis?.role_family;
  const roleProfile = resolveInterviewPrepRole(roleFamily, job.title);

  const payloadCheck = checkPayloadSize(resume.raw_text, job.raw_text);
  if (!payloadCheck.ok) {
    return NextResponse.json({ error: payloadCheck.reason }, { status: 400 });
  }
  if (proposedPocs.length === 0) {
    return NextResponse.json(
      { error: 'No proposed POCs are available for Interview Preparation in this Job Match.' },
      { status: 400 },
    );
  }

  // Demo mode: sample input returns canned data (already includes diagrams)
  // — no model call, no credit spend, no idempotency lock needed since
  // nothing costly is happening. Still respects an existing completed row.
  const demo = isDemo(resume.raw_text, job.raw_text);

  // Job Match/Tailor-made Resume/Interview Prep are the "complex" features
  // (see lib/ai.ts's complexFeatureProviders). Computed up-front (before any model call) so both the
  // optimistic 'pending'/demo row inserts below and the later usage-log
  // calls can record the actual primary model consistently.
  const primaryProviders = complexFeatureProviders();
  const primaryProvider: Provider | 'unknown' = primaryProviders.length > 0 ? primaryProviders[0] : 'unknown';
  const primaryModel = primaryProviders.length > 0 ? modelFor(primaryProviders[0], 'complex') : 'unknown';

  const existing = await fetchExistingRun(supabase, run.id, user.id);
  if (existing) {
    if (existing.status === 'completed' && existing.content) {
      return NextResponse.json({ id: existing.id, projects: existing.content });
    }
    if (existing.status === 'pending') {
      const ageMs = Date.now() - new Date(existing.created_at).getTime();
      if (ageMs > STALE_PENDING_MS) {
        // Reclaim an abandoned lock (crashed/timed-out prior attempt) rather
        // than leaving the user permanently locked out.
        await supabase.from('teach_runs').delete().eq('id', existing.id);
      } else {
        await trackServerEvent({
          eventName: 'interview_prep_duplicate_rejected',
          userId: user.id,
          action: 'teach',
          metadata: { match_run_id: matchRunId },
        });
        const winner = await pollForCompletion(supabase, run.id, user.id);
        if (winner) return NextResponse.json({ id: winner.id, projects: winner.content });
        return NextResponse.json(
          { error: 'generation_in_progress', message: 'Interview Prep is already being generated for this match. Try again in a moment.' },
          { status: 409 }
        );
      }
    }
  }

  if (demo) {
    const projects = demoPocProjects(proposedPocs, roleProfile);
    const { data: teach, error } = await supabase
      .from('teach_runs')
      .insert({ user_id: user.id, match_run_id: run.id, content: projects, status: 'completed', model: primaryModel })
      .select('id')
      .single();
    if (error) return NextResponse.json({ error: 'Interview Prep failed. Run it again.' }, { status: 500 });
    return NextResponse.json({ id: teach.id, projects });
  }

  // Acquire the lock: insert a 'pending' placeholder BEFORE spending credits
  // or calling the model. The partial unique index on match_run_id makes
  // this atomic — a losing concurrent request gets a 23505 conflict here.
  // Interview Prep always uses the 'complex' Gemini tier when Gemini is
  // active (see lib/ai.ts's GeminiTier/runTeach).
  const { data: pending, error: insertError } = await supabase
    .from('teach_runs')
    .insert({ user_id: user.id, match_run_id: run.id, content: null, status: 'pending', model: primaryModel })
    .select('id, created_at')
    .single();

  if (insertError) {
    if (insertError.code === '23505') {
      // Lost the race to a concurrent request that inserted between our
      // SELECT and this INSERT — handle exactly like the "existing" branch
      // above: wait briefly for the winner, then return its result.
      await trackServerEvent({
        eventName: 'interview_prep_duplicate_rejected',
        userId: user.id,
        action: 'teach',
        metadata: { match_run_id: matchRunId },
      });
      const winner = await pollForCompletion(supabase, run.id, user.id);
      if (winner) return NextResponse.json({ id: winner.id, projects: winner.content });
      return NextResponse.json(
        { error: 'generation_in_progress', message: 'Interview Prep is already being generated for this match. Try again in a moment.' },
        { status: 409 }
      );
    }
    console.error('teach failed: could not create pending run:', insertError);
    return NextResponse.json({ error: 'Interview Prep failed. Try again.' }, { status: 500 });
  }

  const pendingId = pending.id;

  // Atomic check-and-decrement (see /api/scan). Prep Guides cost 2 credits.
  const { data: spent, error: spendError } = await supabase.rpc('spend_credits', {
    p_amount: CREDIT_COSTS.teach,
  });
  if (spendError || !spent) {
    // Release the lock — otherwise this match stays stuck 'pending' forever
    // with nothing charged.
    await supabase.from('teach_runs').delete().eq('id', pendingId);
    await trackServerEvent({
      eventName: 'credit_spend_failed',
      userId: user.id,
      action: 'teach',
      status: spendError ? 'rpc_error' : 'insufficient_credits',
    });
    if (spendError) return NextResponse.json({ error: 'Credit check failed.' }, { status: 500 });
    return NextResponse.json({ error: 'out_of_credits' }, { status: 402 });
  }
  await trackServerEvent({ eventName: 'credit_spend_succeeded', userId: user.id, action: 'teach', metadata: { amount: CREDIT_COSTS.teach } });
  await trackServerEvent({ eventName: 'interview_prep_started', userId: user.id, metadata: { match_run_id: matchRunId } });

  const startedAt = Date.now();
  let usage: { input_tokens?: number; output_tokens?: number } | undefined;
  let servedByProvider: string = primaryProvider;
  let providerMeta: ProviderFallbackMeta | undefined;

  try {
    const projects = await runTeach(
      resume.raw_text,
      job.raw_text,
      run.summary ?? '',
      (u, p) => {
        usage = u;
        servedByProvider = p;
      },
      (meta) => {
        providerMeta = meta;
      },
      {
        roleProfile,
        proposedPocs,
      },
    );

    const { error: updateError } = await supabase
      .from('teach_runs')
      .update({ content: projects, status: 'completed' })
      .eq('id', pendingId);
    if (updateError) throw updateError;

    await logAIUsage({
      userId: user.id,
      feature: 'interview_prep',
      runId: pendingId,
      primaryProvider,
      primaryModel,
      provider: servedByProvider,
      model: modelFor(servedByProvider as Provider, 'complex'),
      attempt: providerMeta?.totalAttempts ?? 1,
      fallbackUsed: providerMeta?.fallbackUsed ?? servedByProvider !== primaryProvider,
      fallbackReason: providerMeta?.fallbackReason,
      usage,
      success: true,
      durationMs: Date.now() - startedAt,
    });
    await trackServerEvent({ eventName: 'interview_prep_succeeded', userId: user.id, metadata: { match_run_id: matchRunId } });

    return NextResponse.json({ id: pendingId, projects });
  } catch (err) {
    console.error('teach failed:', err);

    const { error: refundError } = await supabase.rpc('refund_credits', { p_amount: CREDIT_COSTS.teach });
    await trackServerEvent({
      eventName: refundError ? 'credit_refund_failed' : 'credit_refund_succeeded',
      userId: user.id,
      action: 'teach',
      metadata: { amount: CREDIT_COSTS.teach },
    });

    // Release the lock so a retry can create a fresh pending row instead of
    // being stuck behind this failed attempt forever.
    await supabase.from('teach_runs').delete().eq('id', pendingId);

    const errorCategory = isAIError(err) ? err.category : 'unknown';
    await logAIUsage({
      userId: user.id,
      feature: 'interview_prep',
      runId: pendingId,
      primaryProvider,
      primaryModel,
      provider: servedByProvider,
      model: modelFor(servedByProvider as Provider, 'complex'),
      attempt: providerMeta?.totalAttempts ?? 1,
      fallbackUsed: providerMeta?.fallbackUsed ?? servedByProvider !== primaryProvider,
      fallbackReason: providerMeta?.fallbackReason,
      usage,
      success: false,
      errorCategory,
      durationMs: Date.now() - startedAt,
    });
    await trackServerEvent({ eventName: 'interview_prep_failed', userId: user.id, status: errorCategory });

    const msg = String((err as { message?: string })?.message ?? '');
    const rateLimited = isAIError(err)
      ? err.category === 'rate_limited'
      : /\b429\b|rate limit|quota|tokens per day|\bTPD\b/i.test(msg);
    return NextResponse.json(
      withDetail(
        {
          error: rateLimited
            ? 'The free AI quota is used up for now, so your credit was refunded. Please try again later.'
            : 'Interview Prep failed. Your credit was refunded. Run it again.',
        },
        err
      ),
      { status: 502 }
    );
  }
}
