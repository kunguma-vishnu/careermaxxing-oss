import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runMatch, modelFor, type Provider, type ProviderFallbackMeta, type MatchResult } from '@/lib/ai';
import { computeMatchContentHash } from '@/lib/matchCache';
import { CREDIT_COSTS } from '@/lib/pricing';
import { isDemo, mockMatch } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { isAIError } from '@/lib/aiErrors';
import { trackServerEvent } from '@/lib/analytics/server';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { isEmailVerified, EMAIL_UNCONFIRMED_BODY } from '@/lib/emailVerification';
import type { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const maxDuration = 120;

/** Beyond this, a still-'pending' row can only be a crashed/timed-out function (this route's own maxDuration is 120s) — reclaimed as 'failed' rather than blocking every future match for this resume+job forever. */
const STALE_PENDING_MS = 3 * 60 * 1000;
/** Bounded wait for a losing/duplicate request to observe the winner's generation finish, before handing back a "still processing" response the client polls on its own via GET /api/job-session. */
const POLL_ATTEMPTS = 4;
const POLL_INTERVAL_MS = 1500;

interface MatchRunRow {
  id: string;
  status: string;
  created_at: string;
  match_score: number | null;
  summary: string | null;
  rewritten_bullets: unknown;
  analysis: Record<string, unknown> | null;
  error_message: string | null;
}

async function fetchPendingRun(
  supabase: SupabaseClient,
  userId: string,
  resumeId: string,
  jobId: string
): Promise<{ id: string; created_at: string } | null> {
  const { data } = await supabase
    .from('match_runs')
    .select('id, created_at')
    .eq('user_id', userId)
    .eq('resume_id', resumeId)
    .eq('job_description_id', jobId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

async function pollForMatchCompletion(supabase: SupabaseClient, matchRunId: string): Promise<MatchRunRow | null> {
  for (let i = 0; i < POLL_ATTEMPTS; i++) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const { data } = await supabase
      .from('match_runs')
      .select('id, status, created_at, match_score, summary, rewritten_bullets, analysis, error_message')
      .eq('id', matchRunId)
      .maybeSingle();
    if (!data) return null;
    if (data.status === 'completed' || data.status === 'failed') return data as MatchRunRow;
  }
  return null;
}

function matchResponseFromRow(run: MatchRunRow): NextResponse {
  if (run.status === 'failed') {
    return NextResponse.json(
      { error: 'Job Match failed. Your credit was refunded. Run it again.', id: run.id, status: 'failed' },
      { status: 502 }
    );
  }
  return NextResponse.json({
    id: run.id,
    status: 'completed',
    match_score: run.match_score,
    summary: run.summary,
    bullets: run.rewritten_bullets,
    ...(run.analysis ?? {}),
  });
}

/**
 * Job Match ("Run the match").
 *
 * Durable lifecycle (supabase/2026-07-18-job-match-lifecycle.sql, run
 * manually): match_runs now gets a 'pending' row inserted BEFORE the credit
 * spend or the model call — that row is both the lock (a partial unique
 * index on (user_id, resume_id, job_description_id) rejects a second
 * concurrent 'pending' row for the same input) and the durable identity the
 * client can recover via GET /api/job-session even if the browser navigates
 * away before this request's response is ever read (see
 * components/JobMatching.tsx and lib/jobMatchingSession.ts). Previously the
 * row was only inserted once the model call finished, so a completed match
 * behind an abandoned request was invisible until the response happened to
 * still be handled by a mounted component.
 *
 * Flow:
 *   1. A fresh 'pending' row already exists for this exact (user, resume,
 *      job) — poll briefly for it to finish; otherwise hand back
 *      `{ id, status: 'pending' }` (202) so the caller/poller can pick it up
 *      from the database instead of starting a second run.
 *   2. Otherwise, insert a 'pending' row (the lock) — a losing concurrent
 *      insert (23505) is handled the same way as (1).
 *   3. Spend the credit, call the model, then UPDATE the row to 'completed'
 *      with the results (never a second insert).
 *   4. On failure after the credit was spent, refund it and UPDATE the row
 *      to 'failed' with a reason — the row is NEVER deleted, so a completed-
 *      or-failed match is always recoverable later, never a blank workspace.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (!isEmailVerified(user)) return NextResponse.json(EMAIL_UNCONFIRMED_BODY, { status: 403 });
  bindAITelemetryUser(user.id);

  const rl = await checkRateLimit(user.id, 'match', RATE_LIMITS.match);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You are running matches too quickly. Wait a bit and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
    );
  }

  const body = await req.json().catch(() => null);
  const resumeId = body?.resume_id;
  const jobId = body?.job_description_id;
  if (!resumeId || !jobId) {
    return NextResponse.json({ error: 'Missing resume or job description.' }, { status: 400 });
  }

  // Explicit ownership filter alongside RLS (belt-and-suspenders, same
  // pattern as app/api/job-session/route.ts) — never trust client-supplied
  // ids without checking they actually belong to this user.
  const [{ data: resume }, { data: job }] = await Promise.all([
    supabase.from('resumes').select('id, raw_text').eq('id', resumeId).eq('user_id', user.id).maybeSingle(),
    supabase.from('job_descriptions').select('id, raw_text').eq('id', jobId).eq('user_id', user.id).maybeSingle(),
  ]);
  if (!resume) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 });
  if (!job) return NextResponse.json({ error: 'Job description not found.' }, { status: 404 });

  // Demo mode: sample input returns canned data with no model call and no
  // credit spent, so the flow can be tested while the free quota is
  // exhausted. Demo mode also skips the pending-row lock entirely — nothing
  // costly is happening, so there's nothing to dedupe.
  const demo = isDemo(resume.raw_text, job.raw_text);

  // Job Match preprocessing/scoring is always the configured Gemini Flash
  // route. The focused Tailor-Made planner chooses Pro internally and falls
  // back to the same Flash route without changing the persisted base scan
  // model or the existing one-credit lifecycle.
  const primaryProvider: Provider = 'gemini';
  const primaryModel = modelFor('gemini', 'fast');

  if (demo) {
    const result = mockMatch();
    // Persist the parsed role/company so History can title the run, same as
    // the real path below — demo mode still writes real DB rows.
    if (result.job_title || result.company) {
      await supabase
        .from('job_descriptions')
        .update({ title: result.job_title || null, company: result.company || null })
        .eq('id', job.id);
    }
    const { data: run, error } = await supabase
      .from('match_runs')
      .insert({
        user_id: user.id,
        resume_id: resume.id,
        job_description_id: job.id,
        status: 'completed',
        match_score: result.match_score,
        summary: result.summary,
        rewritten_bullets: result.bullets,
        analysis: buildAnalysis(result),
        model: primaryModel,
      })
      .select('id')
      .single();
    if (error) return NextResponse.json({ error: 'Job Match failed. Run it again.' }, { status: 500 });
    return NextResponse.json({ id: run.id, status: 'completed', match_score: result.match_score, summary: result.summary, bullets: result.bullets, ...buildAnalysis(result) });
  }

  // ---- Content-hash cache: this user has already scored this EXACT resume
  // + JD text (see lib/matchCache.ts's cosmetic normalization) — reuse the
  // stored result instead of spending a credit or calling the model again.
  // A fresh 'completed' row is still inserted (for the current resume_id/
  // job_description_id, so History/GET /api/job-session behave normally),
  // it just copies the cached content rather than generating new content.
  // Scoped per-user via the user_id filter (RLS enforces this too).
  const contentHash = computeMatchContentHash(resume.raw_text, job.raw_text);
  const { data: cachedRun } = await supabase
    .from('match_runs')
    .select('match_score, summary, rewritten_bullets, analysis, model')
    .eq('user_id', user.id)
    .eq('content_hash', contentHash)
    .eq('status', 'completed')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (cachedRun) {
    const { data: run, error } = await supabase
      .from('match_runs')
      .insert({
        user_id: user.id,
        resume_id: resume.id,
        job_description_id: job.id,
        status: 'completed',
        match_score: cachedRun.match_score,
        summary: cachedRun.summary,
        rewritten_bullets: cachedRun.rewritten_bullets,
        analysis: cachedRun.analysis,
        model: cachedRun.model,
        content_hash: contentHash,
      })
      .select('id')
      .single();
    if (!error && run) {
      await trackServerEvent({
        eventName: 'job_scan_succeeded',
        userId: user.id,
        metadata: { demo: false, cache_hit: true },
      });
      return NextResponse.json({
        id: run.id,
        status: 'completed',
        match_score: cachedRun.match_score,
        summary: cachedRun.summary,
        bullets: cachedRun.rewritten_bullets,
        ...((cachedRun.analysis as Record<string, unknown>) ?? {}),
      });
    }
    // Insert failed for some reason — fall through to a normal, uncached run
    // rather than failing the request outright.
    console.error('scan: cache-hit insert failed, falling back to a fresh run:', error);
  }

  // ---- Duplicate protection: an in-flight run for this exact input already
  // exists — never start a second one. ----
  const existingPending = await fetchPendingRun(supabase, user.id, resume.id, job.id);
  if (existingPending) {
    const ageMs = Date.now() - new Date(existingPending.created_at).getTime();
    if (ageMs <= STALE_PENDING_MS) {
      await trackServerEvent({
        eventName: 'job_scan_duplicate_rejected',
        userId: user.id,
        metadata: { resume_id: resume.id, job_description_id: job.id },
      });
      const winner = await pollForMatchCompletion(supabase, existingPending.id);
      if (winner) return matchResponseFromRow(winner);
      return NextResponse.json({ id: existingPending.id, status: 'pending' }, { status: 202 });
    }
    // Reclaim an abandoned lock (crashed/timed-out prior attempt) rather than
    // permanently blocking every future match for this resume+job.
    await supabase
      .from('match_runs')
      .update({ status: 'failed', error_message: 'timed_out' })
      .eq('id', existingPending.id);
  }

  // Acquire the lock: insert a 'pending' placeholder BEFORE spending credits
  // or calling the model. The partial unique index on
  // (user_id, resume_id, job_description_id) makes this atomic — a losing
  // concurrent request gets a 23505 conflict here.
  const { data: pendingRow, error: insertError } = await supabase
    .from('match_runs')
    .insert({ user_id: user.id, resume_id: resume.id, job_description_id: job.id, status: 'pending', model: primaryModel })
    .select('id, created_at')
    .single();

  if (insertError) {
    if (insertError.code === '23505') {
      await trackServerEvent({
        eventName: 'job_scan_duplicate_rejected',
        userId: user.id,
        metadata: { resume_id: resume.id, job_description_id: job.id },
      });
      const race = await fetchPendingRun(supabase, user.id, resume.id, job.id);
      if (race) {
        const winner = await pollForMatchCompletion(supabase, race.id);
        if (winner) return matchResponseFromRow(winner);
        return NextResponse.json({ id: race.id, status: 'pending' }, { status: 202 });
      }
      return NextResponse.json(
        { error: 'Job Match is already running for this job. Try again in a moment.' },
        { status: 409 }
      );
    }
    console.error('scan failed: could not create pending run:', insertError);
    return NextResponse.json({ error: 'Job Match failed. Try again.' }, { status: 500 });
  }

  const pendingId = pendingRow.id;

  // Atomic check-and-decrement — one UPDATE inside a DB function, so two
  // simultaneous requests can't both spend the last credit.
  const { data: spent, error: spendError } = await supabase.rpc('spend_credits', {
    p_amount: CREDIT_COSTS.match,
  });
  if (spendError) {
    // Nothing was charged — release the lock entirely (no recoverable state
    // needed; this failed before generation ever started).
    await supabase.from('match_runs').delete().eq('id', pendingId);
    await trackServerEvent({ eventName: 'credit_spend_failed', userId: user.id, action: 'match', status: 'rpc_error' });
    return NextResponse.json({ error: 'Credit check failed.' }, { status: 500 });
  }
  if (!spent) {
    await supabase.from('match_runs').delete().eq('id', pendingId);
    await trackServerEvent({ eventName: 'credit_spend_failed', userId: user.id, action: 'match', status: 'insufficient_credits' });
    return NextResponse.json({ error: 'out_of_credits' }, { status: 402 });
  }
  await trackServerEvent({ eventName: 'credit_spend_succeeded', userId: user.id, action: 'match', metadata: { amount: CREDIT_COSTS.match } });

  await trackServerEvent({ eventName: 'job_scan_started', userId: user.id, metadata: { demo } });

  const startedAt = Date.now();
  let usage: { input_tokens?: number; output_tokens?: number } | undefined;
  let servedByProvider: string = primaryProvider;
  let providerMeta: ProviderFallbackMeta | undefined;

  try {
    const result = await runMatch(
      resume.raw_text,
      job.raw_text,
      (u, p) => {
        usage = {
          input_tokens: (usage?.input_tokens ?? 0) + (u.input_tokens ?? 0),
          output_tokens: (usage?.output_tokens ?? 0) + (u.output_tokens ?? 0),
        };
        servedByProvider = p;
      },
      (meta) => {
        providerMeta = meta;
      }
    );

    // Persist the parsed role/company so History can title the run
    // "Your resume vs {role} @ {company}". Best-effort — never fail the match.
    if (result.job_title || result.company) {
      await supabase
        .from('job_descriptions')
        .update({ title: result.job_title || null, company: result.company || null })
        .eq('id', job.id);
    }

    const analysis = buildAnalysis(result);

    const { error } = await supabase
      .from('match_runs')
      .update({
        status: 'completed',
        match_score: result.match_score,
        summary: result.summary,
        rewritten_bullets: result.bullets,
        analysis,
        model: modelFor(servedByProvider as Provider, 'fast'),
        // Stamped so a future identical (resume, JD) pair for this user can
        // reuse this result — see the content-hash cache lookup above.
        content_hash: contentHash,
      })
      .eq('id', pendingId);
    if (error) throw error;

    await logAIUsage({
      userId: user.id,
      feature: 'match',
      runId: pendingId,
      primaryProvider,
      primaryModel,
      provider: servedByProvider,
      model: modelFor(servedByProvider as Provider, 'fast'),
      attempt: providerMeta?.totalAttempts ?? 1,
      fallbackUsed: providerMeta?.fallbackUsed ?? servedByProvider !== primaryProvider,
      fallbackReason: providerMeta?.fallbackReason,
      usage,
      success: true,
      durationMs: Date.now() - startedAt,
    });

    await trackServerEvent({ eventName: 'job_scan_succeeded', userId: user.id, metadata: { demo } });
    return NextResponse.json({
      id: pendingId,
      status: 'completed',
      match_score: result.match_score,
      summary: result.summary,
      bullets: result.bullets,
      ...analysis,
    });
  } catch (err) {
    console.error('scan failed:', err);
    const scanErrorCategory = isAIError(err) ? err.category : 'unknown';
    await logAIUsage({
      userId: user.id,
      feature: 'match',
      runId: pendingId,
      primaryProvider,
      primaryModel,
      provider: servedByProvider,
      model: modelFor(servedByProvider as Provider, 'fast'),
      attempt: providerMeta?.totalAttempts ?? 1,
      fallbackUsed: providerMeta?.fallbackUsed ?? servedByProvider !== primaryProvider,
      fallbackReason: providerMeta?.fallbackReason,
      usage,
      success: false,
      errorCategory: scanErrorCategory,
      durationMs: Date.now() - startedAt,
    });
    await trackServerEvent({
      eventName: 'job_scan_failed',
      userId: user.id,
      status: scanErrorCategory,
    });
    // The credit was spent but the run failed — refund it automatically.
    const { error: refundError } = await supabase.rpc('refund_credits', { p_amount: CREDIT_COSTS.match });
    await trackServerEvent({
      eventName: refundError ? 'credit_refund_failed' : 'credit_refund_succeeded',
      userId: user.id,
      action: 'match',
      metadata: { amount: CREDIT_COSTS.match },
    });

    // Prefer the normalized error category (lib/aiErrors.ts) when available;
    // fall back to the old text sniff for anything that isn't an AIError
    // (e.g. a DB/insert error thrown after a successful model call).
    const msg = String((err as { message?: string })?.message ?? '');
    const rateLimited = isAIError(err)
      ? err.category === 'rate_limited'
      : /\b429\b|rate limit|quota|tokens per day|\bTPD\b/i.test(msg);
    const errorMessage = rateLimited
      ? 'The free AI quota is used up for now, so your credit was refunded. Please try again later.'
      : 'Job Match failed. Your credit was refunded. Run it again.';

    // Marked 'failed' (never deleted) so a completed-then-navigated-away
    // scenario's failure counterpart is just as recoverable via
    // GET /api/job-session as a success would have been — never an
    // indistinguishable blank workspace.
    await supabase.from('match_runs').update({ status: 'failed', error_message: errorMessage }).eq('id', pendingId);

    return NextResponse.json(withDetail({ error: errorMessage, id: pendingId, status: 'failed' }, err), { status: 502 });
  }
}

function buildAnalysis(result: MatchResult) {
  // cover_letter / target_fit_analysis / bullet_improvements / potential_match
  // all come from the SAME runMatch() orchestration and existing one-credit
  // action. Stored inside the existing analysis jsonb blob so History (which
  // already reads match_runs.analysis) picks them up for free; historical
  // rows without them simply have these fields undefined.
  //
  // role_family / match_band / major_gaps / ai_readiness / proof_assignments /
  // project_transformations / resume_positioning_potential /
  // capability_potential_after_proof / target_state_resume_eligible are the
  // shortlist-readiness redesign additions (2026-07-17) — same pattern, same
  // jsonb blob, no schema migration. match_band is what
  // MatchResultView/JobMatching/HistoryClient key their band-aware rendering
  // off of; its ABSENCE on old rows (demo mode aside) is exactly what makes
  // them fall back to the pre-redesign rendering unchanged.
  return {
    gaps: result.gaps,
    keywords_missing: result.keywords_missing,
    ats: result.ats,
    cover_letter: result.cover_letter ?? null,
    target_fit_analysis: result.target_fit_analysis ?? null,
    bullet_improvements: result.bullet_improvements ?? [],
    potential_match: result.potential_match ?? null,
    role_family: result.role_family,
    match_band: result.match_band,
    major_gaps: result.major_gaps,
    ai_readiness: result.ai_readiness,
    proof_assignments: result.proof_assignments,
    project_transformations: result.project_transformations,
    resume_positioning_potential: result.resume_positioning_potential,
    capability_potential_after_proof: result.capability_potential_after_proof,
    target_state_resume_eligible: result.target_state_resume_eligible,
    resume_evidence: result.resume_evidence ?? [],
    jd_gap_evidence: result.jd_gap_evidence ?? [],
    tailor_made_projected_score: result.tailor_made_projected_score ?? null,
    tailor_made_target_reached: result.tailor_made_target_reached ?? false,
  };
}
