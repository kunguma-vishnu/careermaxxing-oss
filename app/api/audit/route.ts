import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runAudit, runAuditBulletTopUp, activeModel, modelFor, type AuditResult, type Provider, type UsageInfo } from '@/lib/ai';
import { CREDIT_COSTS } from '@/lib/pricing';
import { isDemo, mockAudit } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { withTimeout, TimeoutError } from '@/lib/withTimeout';
import { trackServerEvent } from '@/lib/analytics/server';
import { isAIError } from '@/lib/aiErrors';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { isEmailVerified, EMAIL_UNCONFIRMED_BODY } from '@/lib/emailVerification';
import { computeTextSignature } from '@/lib/resumeSignature';
import { selectSingleWithRetry } from '@/lib/dbRetry';
import { isEntitled } from '@/lib/entitlement';
import { mergeAndCapBullets } from '@/lib/resumeBulletCap';
import type { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const maxDuration = 120;
// Comfortably under maxDuration so the catch block below (which refunds the
// credit and returns real JSON) always gets to run instead of the platform
// force-killing the function on a slow/garbled model call — see
// lib/withTimeout.ts for why that distinction matters to the client.
const AUDIT_TIMEOUT_MS = 100_000;
// Short, separate budget for the paid-tier bullet top-up (see
// applyPaidBulletTopUp below) — this call is best-effort and must never risk
// pushing the route past its own maxDuration and losing the audit result
// that already succeeded and was already charged for.
const AUDIT_TOPUP_TIMEOUT_MS = 20_000;

/** Beyond this, a still-'pending' row can only be a crashed/timed-out function (this route's own maxDuration is 120s) — safe to reclaim rather than leave the user locked out forever. */
const STALE_PENDING_MS = 3 * 60 * 1000;
const POLL_ATTEMPTS = 5;
const POLL_INTERVAL_MS = 1500;

interface AuditRunRow {
  id: string;
  content: AuditResult | null;
  status: string;
  created_at: string;
}

async function fetchPendingRun(supabase: SupabaseClient, userId: string): Promise<AuditRunRow | null> {
  const { data } = await supabase
    .from('audit_runs')
    .select('id, content, status, created_at')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .maybeSingle();
  return (data as AuditRunRow | null) ?? null;
}

async function pollForRun(supabase: SupabaseClient, rowId: string): Promise<AuditRunRow | null> {
  for (let i = 0; i < POLL_ATTEMPTS; i++) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const { data } = await supabase.from('audit_runs').select('id, content, status, created_at').eq('id', rowId).maybeSingle();
    if (!data) return null; // the winner's attempt failed and cleaned up — caller can retry
    if (data.status === 'completed' && data.content) return data as AuditRunRow;
  }
  return null;
}

/**
 * Standalone resume audit ("profile analysis").
 *
 * FREE the first time per user, then costs CREDIT_COSTS.profile_analyze. We
 * decide "first time" authoritatively here by counting the user's existing
 * audit_runs — no extra column needed. Credits are spent BEFORE the model call
 * and refunded if anything fails, matching the /api/scan pattern.
 *
 * REPEAT-ANALYSIS RULES (2026-07-25, sanctioned product change — supersedes
 * the earlier "always charge on re-analysis with no warning" rule; an even
 * earlier content-hash REUSE patch was reverted, see git history, because it
 * silently changed charging):
 *
 *  1. System-generated resumes (signature match against
 *     resume_rewrites.content_hash — lib/resumeSignature.ts): the analysis
 *     is short-circuited entirely for FREE (no model call, no credit, no
 *     audit_runs row). Re-auditing a resume this product just generated can
 *     only echo the plan it was generated from — the stored generation-time
 *     plan is returned instead, with a redirect toward real-evidence work
 *     (Roadmap / Build a Project).
 *  2. Any other exact-content repeat (hash match against a prior completed
 *     audit_runs.content_hash) ALWAYS returns 409 `repeat_analysis` with the
 *     prior result — there is no way to override this from the client. No
 *     credit spend, no model call, no new audit_runs row, full stop; the
 *     client shows the stored result. (An earlier version of this route
 *     supported a client-sent `confirm_repeat: true` to proceed anyway —
 *     REMOVED 2026-07-25 by explicit product decision before this shipped;
 *     do not reintroduce it.)
 *  3. Genuinely new content: completely unchanged (first analysis free via
 *     the prior-runs count, then charged).
 *
 * Both hash lookups run BEFORE the pending lock and any credit spend, and
 * use selectSingleWithRetry so a transient DB blip can't silently skip a
 * short-circuit/repeat-block and mischarge (same hazard class as commit
 * 8133fbc).
 *
 * What IS still guarded separately (supabase/2026-07-19-protection-batch.sql)
 * is CONCURRENCY: at most one 'pending' audit_runs row per user at a time
 * (partial unique index), inserted as a lock BEFORE spending credits or
 * calling the model — a double-click/second-tab never spends twice or calls
 * the model twice, it just waits for the winner.
 *
 * The only other thing this route guards against is running with NO
 * explicitly selected resume, or a resume_id that doesn't currently belong
 * to the caller (missing, deleted, stale, or someone else's) — both are
 * rejected with `resume_required` before any credit is touched, the model is
 * called, or an audit_runs row is created. There is deliberately no fallback
 * to the user's latest/previous resume on any of those paths — see
 * components/ProfileClient.tsx's `run()`, which also refuses to even send a
 * request when no resume is selected, and
 * components/ProfileDashboard.tsx's `canAnalyze`, which disables the button
 * for the same reason.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (!isEmailVerified(user)) return NextResponse.json(EMAIL_UNCONFIRMED_BODY, { status: 403 });
  bindAITelemetryUser(user.id);

  const rl = await checkRateLimit(user.id, 'audit', RATE_LIMITS.audit);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You are analyzing too quickly. Wait a bit and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
    );
  }

  const body = await req.json().catch(() => null);
  const resumeId = body?.resume_id;
  if (!resumeId || typeof resumeId !== 'string') {
    return NextResponse.json({ error: 'resume_required' }, { status: 400 });
  }

  // Explicit ownership filter alongside RLS (belt-and-suspenders, same
  // pattern as app/api/job-session/route.ts) — never trust a client-supplied
  // resume id without checking it actually belongs to this user right now. A
  // resume that doesn't exist, was deleted, or belongs to someone else all
  // fail the exact same safe way: `resume_required`, no credit spend, no AI
  // call, no audit_runs row — never a silent fallback to any other resume.
  // Profile is fetched alongside the resume purely to gate the paid-tier
  // bullet top-up below (applyPaidBulletTopUp) — it's never used to change
  // anything about the free path, which stays completely unchanged.
  const [{ data: resume }, { data: profile }] = await Promise.all([
    supabase.from('resumes').select('id, raw_text').eq('id', resumeId).eq('user_id', user.id).maybeSingle(),
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
  ]);
  if (!resume) return NextResponse.json({ error: 'resume_required' }, { status: 400 });

  // Demo resumes skip the model AND the credit spend entirely — no lock
  // needed since nothing costly is happening. They also skip both repeat
  // checks below (nothing costly to guard).
  const demo = isDemo(resume.raw_text);
  const contentHash = demo ? null : computeTextSignature(resume.raw_text);

  if (contentHash) {
    // 1) System-generated signature check (free short-circuit) — see the
    // REPEAT-ANALYSIS RULES in the route comment above. Runs before the
    // pending lock and any credit spend. A transient read failure here must
    // not silently fall through to a charged analysis — retry, and on
    // persistent failure stop before anything costly happens.
    const signedLookup = await selectSingleWithRetry<{
      id: string;
      created_at: string;
      variant: string;
      match_run_id: string | null;
      audit_run_id: string | null;
    }>(
      async () => {
        const { data, error } = await supabase
          .from('resume_rewrites')
          .select('id, created_at, variant, match_run_id, audit_run_id')
          .eq('user_id', user.id)
          .eq('content_hash', contentHash)
          .eq('status', 'completed')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        return { data, error };
      },
      { label: 'audit system-resume signature lookup' }
    );
    if (signedLookup.error) {
      return NextResponse.json(
        { error: 'Could not verify this resume right now. Nothing was charged. Try again in a moment.' },
        { status: 503 }
      );
    }
    const signed = signedLookup.data;
    if (signed) {
      // Best-effort fetch of the generation-time plan via the rewrite's
      // source-run FK. A failure here still short-circuits (the resume IS
      // system-generated; charging for it would be wrong) — the client just
      // shows the exhausted message without the stored plan.
      let source: Record<string, unknown> | null = null;
      if (signed.audit_run_id) {
        const { data: srcAudit } = await supabase
          .from('audit_runs')
          .select('id, content, created_at')
          .eq('id', signed.audit_run_id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (srcAudit?.content) {
          source = { kind: 'audit', audit_run_id: srcAudit.id, audit: srcAudit.content, analyzed_at: srcAudit.created_at };
        }
      } else if (signed.match_run_id) {
        const { data: srcMatch } = await supabase
          .from('match_runs')
          .select('id, match_score, summary, analysis')
          .eq('id', signed.match_run_id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (srcMatch) {
          const analysis = (srcMatch.analysis ?? {}) as { gaps?: unknown[] };
          source = { kind: 'match', match_run_id: srcMatch.id, match_score: srcMatch.match_score, summary: srcMatch.summary, gaps: analysis.gaps ?? [] };
        }
      }
      await trackServerEvent({ eventName: 'analyze_system_resume_short_circuit', userId: user.id, metadata: { variant: signed.variant } });
      return NextResponse.json({
        system_generated: true,
        generated_at: signed.created_at,
        variant: signed.variant,
        source,
        raw_text: resume.raw_text,
      });
    }

    // 2) Generic repeat-analysis block. Always returns 409 with the prior
    // result — never proceeds to the pending lock or credit spend under any
    // input (2026-07-25: the earlier client-confirmable "charge anyway" path
    // was removed by explicit product decision; there is nothing left in this
    // request that can bypass this block). Same retry rationale as above: a
    // swallowed read error would silently skip the block and charge for a
    // repeat.
    const priorLookup = await selectSingleWithRetry<{ id: string; content: AuditResult | null; created_at: string }>(
      async () => {
        const { data, error } = await supabase
          .from('audit_runs')
          .select('id, content, created_at')
          .eq('user_id', user.id)
          .eq('content_hash', contentHash)
          .eq('status', 'completed')
          .not('content', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        return { data, error };
      },
      { label: 'audit repeat-analysis lookup' }
    );
    if (priorLookup.error) {
      return NextResponse.json(
        { error: 'Could not verify this resume right now. Nothing was charged. Try again in a moment.' },
        { status: 503 }
      );
    }
    const prior = priorLookup.data;
    if (prior?.content) {
      await trackServerEvent({ eventName: 'analyze_repeat_blocked', userId: user.id });
      return NextResponse.json(
        {
          error: 'repeat_analysis',
          prior: { id: prior.id, created_at: prior.created_at, audit: prior.content, raw_text: resume.raw_text },
        },
        { status: 409 }
      );
    }
  }

  // First analysis is free; every one after that costs credits. Only content
  // that does NOT match a prior signature/hash (see the REPEAT-ANALYSIS
  // RULES above) ever reaches this point — an exact repeat is always
  // blocked before here, so there is no "confirmed repeat charges" path.
  const { count: priorAudits } = await supabase
    .from('audit_runs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);
  const cost = demo ? 0 : (priorAudits ?? 0) > 0 ? CREDIT_COSTS.profile_analyze : 0;

  let pendingId: string | null = null;
  if (!demo) {
    const existingPending = await fetchPendingRun(supabase, user.id);
    if (existingPending) {
      const ageMs = Date.now() - new Date(existingPending.created_at).getTime();
      if (ageMs > STALE_PENDING_MS) {
        await supabase.from('audit_runs').delete().eq('id', existingPending.id);
      } else {
        await trackServerEvent({ eventName: 'analyze_duplicate_rejected', userId: user.id });
        const winner = await pollForRun(supabase, existingPending.id);
        if (winner) return NextResponse.json({ id: winner.id, audit: winner.content, raw_text: resume.raw_text });
        return NextResponse.json(
          { error: 'generation_in_progress', message: 'An analysis is already running. Try again in a moment.' },
          { status: 409 }
        );
      }
    }

    // Acquire the lock: insert a 'pending' placeholder BEFORE spending
    // credits or calling the model. The partial unique index on user_id
    // (status='pending') makes this atomic — a losing concurrent request
    // gets a 23505 conflict here.
    const { data: pending, error: insertError } = await supabase
      .from('audit_runs')
      .insert({ user_id: user.id, resume_id: resume.id, content: null, model: activeModel(), status: 'pending', content_hash: contentHash })
      .select('id')
      .single();
    if (insertError) {
      if (insertError.code === '23505') {
        await trackServerEvent({ eventName: 'analyze_duplicate_rejected', userId: user.id });
        const raced = await fetchPendingRun(supabase, user.id);
        const winner = raced ? await pollForRun(supabase, raced.id) : null;
        if (winner) return NextResponse.json({ id: winner.id, audit: winner.content, raw_text: resume.raw_text });
        return NextResponse.json(
          { error: 'generation_in_progress', message: 'An analysis is already running. Try again in a moment.' },
          { status: 409 }
        );
      }
      console.error('audit failed: could not create pending run:', insertError);
      return NextResponse.json({ error: 'The audit failed. Try again.' }, { status: 500 });
    }
    pendingId = pending.id;
  }

  if (cost > 0) {
    const { data: spent, error: spendError } = await supabase.rpc('spend_credits', { p_amount: cost });
    if (spendError) {
      console.error('spend_credits failed:', spendError);
      await trackServerEvent({ eventName: 'credit_spend_failed', userId: user.id, action: 'profile_analyze', status: 'rpc_error' });
      if (pendingId) await supabase.from('audit_runs').delete().eq('id', pendingId);
      return NextResponse.json({ error: 'Could not check your credit balance. Try again.' }, { status: 500 });
    }
    if (!spent) {
      await trackServerEvent({ eventName: 'credit_spend_failed', userId: user.id, action: 'profile_analyze', status: 'insufficient_credits' });
      if (pendingId) await supabase.from('audit_runs').delete().eq('id', pendingId);
      return NextResponse.json(
        { error: 'You are out of credits. Top up or upgrade to re-analyze your resume.' },
        { status: 402 }
      );
    }
    await trackServerEvent({ eventName: 'credit_spend_succeeded', userId: user.id, action: 'profile_analyze', metadata: { amount: cost } });
  }

  await trackServerEvent({ eventName: 'analyze_started', userId: user.id, metadata: { demo, first_run: cost === 0 && !demo } });

  const startedAt = Date.now();
  let usage: UsageInfo | undefined;
  let servedByProvider: Provider | undefined;
  let attemptCount = 1;

  try {
    const result = demo
      ? mockAudit()
      : await withTimeout(
          runAudit(resume.raw_text, (u, p, a) => {
            usage = u;
            servedByProvider = p;
            attemptCount = a;
          }),
          AUDIT_TIMEOUT_MS,
          'audit_timeout'
        );

    // PAID TIER ONLY, best-effort — see applyPaidBulletTopUp's doc comment.
    // Runs sequentially (it needs `result.improvements.bullets`, which only
    // exists once the call above resolves) and mutates `result` in place
    // before it's persisted below, so this is still a single audit_runs row.
    if (!demo && isEntitled(profile)) {
      await applyPaidBulletTopUp(supabase, user.id, resume.raw_text, result);
    }

    const { data: run, error } = demo
      ? await supabase
          .from('audit_runs')
          .insert({ user_id: user.id, resume_id: resume.id, content: result, model: activeModel() })
          .select('id')
          .single()
      : await supabase
          .from('audit_runs')
          .update({ content: result, model: activeModel(), status: 'completed' })
          .eq('id', pendingId!)
          .select('id')
          .single();
    if (error) throw error;

    await upsertProfileOptimizations(supabase, user.id, result);

    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'audit',
        runId: run.id,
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

    await trackServerEvent({ eventName: 'analyze_succeeded', userId: user.id, metadata: { demo } });
    return NextResponse.json({ id: run.id, audit: result, raw_text: resume.raw_text });
  } catch (err) {
    console.error('audit failed:', err);
    await trackServerEvent({
      eventName: 'analyze_failed',
      userId: user.id,
      status: err instanceof TimeoutError ? 'timeout' : isAIError(err) ? err.category : 'unknown',
    });
    if (!demo) {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'audit',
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
      // Release the lock — never leave this stuck 'pending' forever.
      if (pendingId) await supabase.from('audit_runs').delete().eq('id', pendingId);
    }
    if (cost > 0) {
      const { error: refundError } = await supabase.rpc('refund_credits', { p_amount: cost });
      await trackServerEvent({
        eventName: refundError ? 'credit_refund_failed' : 'credit_refund_succeeded',
        userId: user.id,
        action: 'profile_analyze',
        metadata: { amount: cost },
      });
    }
    const message =
      err instanceof TimeoutError
        ? 'The analysis took too long, so your credit was refunded. Try again in a moment.'
        : 'The audit failed. Run it again.';
    return NextResponse.json(withDetail({ error: message }, err), { status: 502 });
  }
}

// LinkedIn + Job Portals content generated in the SAME audit call (no
// separate runLinkedInOptimize/runPortalsOptimize call, no extra AI request
// or credit) — replace whatever was previously stored so the tabs always
// reflect the latest analysis. Best-effort: a failure here must not fail the
// audit response itself, since the audit_runs row (the thing the credit
// actually paid for) already succeeded.
async function upsertProfileOptimizations(supabase: SupabaseClient, userId: string, result: AuditResult) {
  if (result.profile_optimizations) {
    const { error } = await supabase.from('profile_optimizations').upsert(
      {
        user_id: userId,
        content: result.profile_optimizations,
        generated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) console.error('profile_optimizations upsert failed (non-fatal):', error);
  }
}

/**
 * PAID TIER ONLY: tops up `result.improvements.bullets` beyond what the
 * single (unchanged) audit call above already produced, via a separate,
 * narrowly-scoped Gemini call (lib/ai.ts's runAuditBulletTopUp) and the
 * deterministic per-company cap in lib/resumeBulletCap.ts. Mutates `result`
 * in place on success.
 *
 * Best-effort by design, same contract as upsertProfileOptimizations above:
 * the audit_runs row (what the credit actually paid for) already succeeded
 * before this runs, so a failure or timeout here must never fail the audit
 * response or trigger a refund — it just leaves `result.improvements.bullets`
 * as the free-tier-equivalent floor the audit call already produced.
 */
async function applyPaidBulletTopUp(
  supabase: SupabaseClient,
  userId: string,
  resumeRawText: string,
  result: AuditResult
): Promise<void> {
  const startedAt = Date.now();
  let usage: UsageInfo | undefined;
  let servedByProvider: Provider | undefined;
  let attemptCount = 1;
  try {
    const topup = await withTimeout(
      runAuditBulletTopUp(resumeRawText, result.improvements.bullets, (u, p, a) => {
        usage = u;
        servedByProvider = p;
        attemptCount = a;
      }),
      AUDIT_TOPUP_TIMEOUT_MS,
      'audit_bullet_topup_timeout'
    );
    result.improvements.bullets = mergeAndCapBullets({
      originalBullets: result.improvements.bullets,
      companies: topup.companies,
      alreadyFlaggedCompanyIndex: topup.alreadyFlaggedCompanyIndex,
      additional: topup.additional,
    });
    const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
    await logAIUsage({
      userId,
      feature: 'audit_bullet_topup',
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
  } catch (err) {
    console.error('audit bullet top-up failed (non-fatal, audit already succeeded):', err);
    const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
    await logAIUsage({
      userId,
      feature: 'audit_bullet_topup',
      primaryProvider: servedByProvider ?? 'unknown',
      primaryModel: model,
      provider: servedByProvider ?? 'unknown',
      model,
      attempt: attemptCount,
      fallbackUsed: false,
      usage,
      success: false,
      errorCategory: isAIError(err) ? err.category : err instanceof TimeoutError ? 'timeout' : 'unknown',
      durationMs: Date.now() - startedAt,
    }).catch(() => {});
  }
}
