import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  runRewrite,
  runTargetStateResume,
  buildReviewedBulletSnapshot,
  isTargetStateResumeEligible,
  enforceTargetStateResumeRouting,
  complexFeatureProviders,
  modelFor,
  type RewrittenResume,
  type AuditResult,
  type ConfirmedChanges,
  type BulletImprovement,
  type ProjectTransformation,
  type Provider,
  type ProviderFallbackMeta,
} from '@/lib/ai';
import { buildPlannedBullets, validateReviewedBulletsAgainstPlan } from '@/lib/matchPlan';
import {
  isSafePersonalProjectText,
  isSafeWorkBulletRewrite,
  type JdGapEvidence,
  type ResumeBulletEvidence,
} from '@/lib/tailorMadeResume';
import { normalizeFlags, type ResumeFlag } from '@/lib/resumeFlags';
import { CREDIT_COSTS } from '@/lib/pricing';
import { isDemo, mockRewrite } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { isAIError } from '@/lib/aiErrors';
import { trackServerEvent } from '@/lib/analytics/server';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { isEmailVerified, EMAIL_UNCONFIRMED_BODY } from '@/lib/emailVerification';
import { computeResumeSignature } from '@/lib/resumeSignature';
import type { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const maxDuration = 120;

/** Beyond this, a still-'pending' row can only be a crashed/timed-out function (this route's own maxDuration is 120s) — safe to reclaim. */
const STALE_PENDING_MS = 3 * 60 * 1000;
const POLL_ATTEMPTS = 5;
const POLL_INTERVAL_MS = 1500;

interface PendingRewriteRow {
  id: string;
  content: RewrittenResume | null;
  flags: ResumeFlag[] | null;
  status: string;
}

async function pollForRewrite(supabase: SupabaseClient, rowId: string): Promise<PendingRewriteRow | null> {
  for (let i = 0; i < POLL_ATTEMPTS; i++) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const { data } = await supabase
      .from('resume_rewrites')
      .select('id, content, flags, status')
      .eq('id', rowId)
      .maybeSingle();
    if (!data) return null; // the winner's attempt failed and cleaned up — caller can retry
    if (data.status === 'completed' && data.content) return data as PendingRewriteRow;
  }
  return null;
}

/**
 * Create the full resume, from either source:
 *  - match_run_id: tailored to that job's findings (Job Matching / History).
 *    Optionally `target_state: true` — the Tailor-made Resume, built from
 *    the match run's already-generated project_transformations rather than
 *    a fresh diagnostic pass (see the target_state branch below).
 *  - audit_run_id: general ATS optimization from the profile analysis
 *    (Profile → Optimize tab). Never eligible for target_state.
 * `changes` carries the user-reviewed bullets from ConfirmChangesModal and is
 * passed to the selected resume variant as binding final wording. Rejected
 * bullets are removed client-side before this request.
 *
 * CREDITS: creating a resume costs CREDIT_COSTS.resume_create. But every
 * created resume is stored keyed to its source run (match_run_id/audit_run_id)
 * AND its `variant` ('standard' | 'target_state' — see
 * supabase/2026-07-17-target-state-resume-variant.sql, not yet run), which
 * together act as its identifier — so re-opening an already-created resume
 * of that variant just returns the stored copy for FREE (no model call, no
 * charge). Only a fresh generation, or an explicit regenerate (`force: true`),
 * spends a credit. Standard and target-state resumes for the SAME match run
 * are two independent rows — creating one never overwrites the other.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (!isEmailVerified(user)) return NextResponse.json(EMAIL_UNCONFIRMED_BODY, { status: 403 });
  bindAITelemetryUser(user.id);

  const rl = await checkRateLimit(user.id, 'rewrite', RATE_LIMITS.rewrite);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You are creating resumes too quickly. Wait a bit and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
    );
  }

  const body = await req.json().catch(() => null);
  const matchRunId = body?.match_run_id as string | undefined;
  const auditRunId = body?.audit_run_id as string | undefined;
  const force = body?.force === true;
  const targetState = body?.target_state === true;
  const submittedChanges = (body?.changes ?? undefined) as ConfirmedChanges | undefined;
  // Enforce the product split at the API boundary as well as in the review
  // screen: Optimized Resume may use only real-experience rewrites. Proposed
  // POCs are accepted only by the Tailor-made Resume path.
  const confirmed =
    targetState || !submittedChanges
      ? submittedChanges
      : {
          ...submittedChanges,
          bullets: submittedChanges.bullets?.filter((bullet) => bullet.kind === 'real_experience'),
        };
  if (!matchRunId && !auditRunId) {
    return NextResponse.json({ error: 'Run a match or a profile analysis first.' }, { status: 400 });
  }
  if (targetState && !matchRunId) {
    return NextResponse.json({ error: 'A Tailor-made Resume requires a Job Match.' }, { status: 400 });
  }
  const variant: 'standard' | 'target_state' = targetState ? 'target_state' : 'standard';

  // Reuse guard: a resume already created for this source+variant is
  // returned as-is, for free, unless the caller explicitly asked to
  // regenerate. Scoped by `variant` so a standard and a target-state resume
  // for the SAME match run never collide into one stored row.
  const existingQuery = supabase
    .from('resume_rewrites')
    .select('id, content, flags')
    .eq('user_id', user.id)
    .eq('variant', variant)
    .eq('status', 'completed')
    .order('created_at', { ascending: false })
    .limit(1);
  const { data: existingRows } = await (matchRunId
    ? existingQuery.eq('match_run_id', matchRunId)
    : existingQuery.eq('audit_run_id', auditRunId!));
  const existing = existingRows?.[0] ?? null;
  if (existing && !force) {
    return NextResponse.json({
      id: existing.id,
      resume: existing.content,
      flags: existing.flags ?? [],
      reused: true,
      variant,
    });
  }

  // Demo detection (before spending): peek at the source resume text so a demo
  // resume skips both the model call and the credit spend.
  const { data: srcRun } = await (matchRunId
    ? supabase.from('match_runs').select('resume_id').eq('id', matchRunId).single()
    : supabase.from('audit_runs').select('resume_id').eq('id', auditRunId!).eq('user_id', user.id).single());
  let demo = false;
  if (srcRun?.resume_id) {
    const { data: demoResume } = await supabase.from('resumes').select('raw_text').eq('id', srcRun.resume_id).single();
    demo = isDemo(demoResume?.raw_text);
  }

  // Duplicate-request lock — ONLY for a genuine first-time create (no
  // `existing` row). A `force` regenerate targets an existing row directly
  // via UPDATE below, which doesn't have the "two concurrent first-time
  // creates" race this guards against. Insert a 'pending' placeholder BEFORE
  // spending credits/calling the model — the partial unique index on
  // (user_id, variant, match_run_id, audit_run_id) where status='pending'
  // (supabase/2026-07-19-protection-batch.sql) makes this atomic, same
  // pattern as teach_runs/audit_runs.
  let pendingId: string | null = null;
  const lockIdentity = {
    user_id: user.id,
    variant,
    match_run_id: matchRunId ?? null,
    audit_run_id: matchRunId ? null : auditRunId ?? null,
  };
  if (!existing && !demo) {
    const { data: pending, error: insertError } = await supabase
      .from('resume_rewrites')
      .insert({ ...lockIdentity, content: null, status: 'pending' })
      .select('id, created_at')
      .single();
    if (insertError) {
      if (insertError.code === '23505') {
        await trackServerEvent({ eventName: 'rewrite_duplicate_rejected', userId: user.id });
        const { data: racedPending } = await supabase
          .from('resume_rewrites')
          .select('id, created_at')
          .match(lockIdentity)
          .eq('status', 'pending')
          .maybeSingle();
        if (racedPending) {
          const ageMs = Date.now() - new Date(racedPending.created_at).getTime();
          if (ageMs > STALE_PENDING_MS) {
            await supabase.from('resume_rewrites').delete().eq('id', racedPending.id);
          } else {
            const winner = await pollForRewrite(supabase, racedPending.id);
            if (winner)
              return NextResponse.json({ id: winner.id, resume: winner.content, flags: winner.flags ?? [], variant });
          }
        }
        return NextResponse.json(
          { error: 'generation_in_progress', message: 'This resume is already being generated. Try again in a moment.' },
          { status: 409 }
        );
      }
      console.error('rewrite failed: could not create pending row:', insertError);
      return NextResponse.json({ error: 'Creating the resume failed. Try again.' }, { status: 500 });
    }
    pendingId = pending.id;
  }

  // A new (or forced) generation costs a credit — spend before the model call
  // (demo resumes are free and skip this).
  const cost = demo ? 0 : CREDIT_COSTS.resume_create;
  if (cost > 0) {
    const { data: spent, error: spendError } = await supabase.rpc('spend_credits', { p_amount: cost });
    if (spendError) {
      console.error('spend_credits failed:', spendError);
      await trackServerEvent({ eventName: 'credit_spend_failed', userId: user.id, action: 'resume_create', status: 'rpc_error' });
      if (pendingId) await supabase.from('resume_rewrites').delete().eq('id', pendingId);
      return NextResponse.json({ error: 'Could not check your credit balance. Try again.' }, { status: 500 });
    }
    if (!spent) {
      await trackServerEvent({ eventName: 'credit_spend_failed', userId: user.id, action: 'resume_create', status: 'insufficient_credits' });
      if (pendingId) await supabase.from('resume_rewrites').delete().eq('id', pendingId);
      return NextResponse.json(
        { error: 'You are out of credits. Top up or upgrade to create a resume.' },
        { status: 402 }
      );
    }
    await trackServerEvent({ eventName: 'credit_spend_succeeded', userId: user.id, action: 'resume_create', metadata: { amount: cost } });
  }

  await trackServerEvent({
    eventName: 'rewrite_started',
    userId: user.id,
    metadata: { demo, source: matchRunId ? 'match' : 'audit', force },
  });

  const startedAt = Date.now();
  // Only meaningful for the target_state branch below (Tailor-made Resume
  // is a "complex" feature — see complexFeatureProviders), but cheap to
  // compute unconditionally.
  const primaryProviders = complexFeatureProviders();
  const primaryProvider: Provider | 'unknown' = primaryProviders.length > 0 ? primaryProviders[0] : 'unknown';
  const primaryModel = primaryProviders.length > 0 ? modelFor(primaryProviders[0], 'complex') : 'unknown';
  let usage: { input_tokens?: number; output_tokens?: number } | undefined;
  let servedByProvider: string = primaryProvider;
  let providerMeta: ProviderFallbackMeta | undefined;
  // Separate tracking for the standard runRewrite path (a LIGHT feature —
  // single provider, no fallback), so its usage rows never inherit the
  // complex chain's tracking above. Same shape as the audit
  // route's servedByProvider/attemptCount tracking.
  let lightUsage: { input_tokens?: number; output_tokens?: number } | undefined;
  let lightServedBy: Provider | null = null;
  let lightAttempts = 1;

  try {
    let rewritten: RewrittenResume;
    // Only the standard "Optimized Resume" path (runRewrite, below) populates
    // this — the Tailor-made Resume (runTargetStateResume) and demo-mode
    // rows leave it empty; the canvas simply shows no highlights for those.
    let flags: ResumeFlag[] = [];
    let insertRow: Record<string, unknown>;
    let reviewedChanges = confirmed;

    if (matchRunId) {
      const { data: run } = await supabase
        .from('match_runs')
        .select('id, summary, analysis, match_score, rewritten_bullets, resume_id, job_description_id')
        .eq('id', matchRunId)
        .single();
      if (!run) return NextResponse.json({ error: 'Scan not found.' }, { status: 404 });

      const [{ data: resume }, { data: job }] = await Promise.all([
        supabase.from('resumes').select('raw_text').eq('id', run.resume_id).single(),
        supabase.from('job_descriptions').select('raw_text').eq('id', run.job_description_id).single(),
      ]);
      if (!resume || !job) {
        return NextResponse.json({ error: 'Underlying documents not found.' }, { status: 404 });
      }

      const analysis = (run.analysis ?? {}) as {
        gaps?: { requirement: string; status: 'missing' | 'partial'; note: string }[];
        keywords_missing?: string[];
        bullet_improvements?: BulletImprovement[];
        project_transformations?: ProjectTransformation[];
        resume_evidence?: ResumeBulletEvidence[];
        jd_gap_evidence?: JdGapEvidence[];
        target_fit_analysis?: { target_role?: string; target_company?: string; target_team?: string } | null;
      };
      const transformations = analysis.project_transformations ?? [];
      const bulletImprovements = analysis.bullet_improvements ?? [];
      const plannedBullets = buildPlannedBullets(
        (run.rewritten_bullets ?? []) as { original: string; rewritten: string }[],
        analysis.bullet_improvements,
        transformations,
      );

      if (targetState) {
        // Server-side eligibility re-check — never trust the client. Mirrors
        // the SAME rule applyMatchBandPolicy used when the match was first
        // generated (band >= 50% AND at least one verified work improvement
        // or proposed Personal Project/POC),
        // re-derived from data already stored on the match run.
        if (!isTargetStateResumeEligible(run.match_score, transformations, bulletImprovements)) {
          return NextResponse.json(
            { error: 'A Tailor-made Resume is not available for this match.' },
            { status: 400 }
          );
        }
        const serverPlan = buildPlannedBullets([], bulletImprovements, transformations);
        const reviewed = validateReviewedBulletsAgainstPlan(confirmed?.bullets, serverPlan);
        if (!reviewed) throw new Error('Invalid Tailor-Made review payload');
        const evidence = analysis.resume_evidence ?? [];
        const gaps = analysis.jd_gap_evidence ?? [];
        const usesStructuredTailorRouting = gaps.some((gap) => !!gap.category || !!gap.routing);
        const legacyEmployerTerms = evidence
          .filter((item) => item.section === 'experience')
          .flatMap((item) => {
            const employer = item.employer_or_project.toLowerCase();
            return [
              employer,
              ...employer
                .split(/[^a-z0-9]+/)
                .filter(
                  (term) =>
                    term.length >= 4 &&
                    !['global', 'technology', 'technologies', 'company', 'limited'].includes(term),
                ),
            ];
          });
        const allowedPocGaps = new Map(
          gaps
            .filter(
              (gap) =>
                gap.support === 'unsupported' &&
                gap.category === 'concrete_technology' &&
                gap.routing === 'unsupported_concrete_technology',
            )
            .map((gap) => [gap.id, gap]),
        );
        for (const bullet of reviewed) {
          if (
            bullet.kind === 'real_experience' &&
            (!bullet.source_bullet_id ||
              !isSafeWorkBulletRewrite(bullet.source_bullet_id, bullet.proposed, evidence, gaps))
          ) {
            throw new Error('Tailor-Made work bullet failed evidence/domain validation');
          }
          if (
            bullet.kind === 'proposed_poc' &&
            (usesStructuredTailorRouting
              ? bullet.project_status !== 'proposed_not_completed' ||
                !bullet.project_name?.trim() ||
                !bullet.target_gap_ids?.length ||
                bullet.target_gap_ids.some((gapId) => !allowedPocGaps.has(gapId)) ||
                !/^\s*\[proposed\s+[—-]\s+not yet completed\]/i.test(bullet.proposed) ||
                !isSafePersonalProjectText(bullet.proposed, gaps, evidence)
              : legacyEmployerTerms.some(
                  (employer) => employer && bullet.proposed.toLowerCase().includes(employer),
                ))
          ) {
            throw new Error('Proposed POC failed technology/domain/status validation');
          }
        }
        const reviewedPocs = reviewed.filter((bullet) => bullet.kind === 'proposed_poc');
        const groupedPocText = new Map<string, string>();
        for (const bullet of reviewedPocs.filter(() => usesStructuredTailorRouting)) {
          const name = bullet.project_name!;
          groupedPocText.set(name, `${groupedPocText.get(name) ?? ''} ${bullet.proposed}`);
        }
        for (const bullet of reviewedPocs.filter(() => usesStructuredTailorRouting)) {
          const projectText = groupedPocText.get(bullet.project_name!) ?? '';
          const requiredTechnologies = bullet.target_gap_ids!.flatMap(
            (gapId) => allowedPocGaps.get(gapId)?.concrete_technology_terms ?? [],
          );
          if (requiredTechnologies.some((technology) => !projectText.toLowerCase().includes(technology.toLowerCase()))) {
            throw new Error('Proposed POC no longer covers its verified unsupported technology gap');
          }
        }
        const validatedConfirmed: ConfirmedChanges = {
          bullets: reviewed,
          keywords: confirmed?.keywords ?? [],
        };
        reviewedChanges = validatedConfirmed;
        rewritten = demo
          ? enforceTargetStateResumeRouting(mockRewrite(), validatedConfirmed)
          : await runTargetStateResume(
              resume.raw_text,
              job.raw_text,
              transformations,
              {
                target_role: analysis.target_fit_analysis?.target_role,
                target_company: analysis.target_fit_analysis?.target_company,
                target_team: analysis.target_fit_analysis?.target_team,
              },
              validatedConfirmed,
              (u, p) => {
                usage = u;
                servedByProvider = p;
              },
              (meta) => {
                providerMeta = meta;
              }
            );
      } else if (demo) {
        rewritten = mockRewrite();
      } else {
        ({ resume: rewritten, flags } = await runRewrite(
          resume.raw_text,
          job.raw_text,
          {
            ...analysis,
            summary: run.summary ?? undefined,
            confirmed,
          },
          (u, p, a) => {
            lightUsage = u;
            lightServedBy = p;
            lightAttempts = a;
          }
        ));
      }
      rewritten.reviewed_bullets = buildReviewedBulletSnapshot(reviewedChanges, plannedBullets);
      insertRow = { user_id: user.id, match_run_id: run.id, variant, content: rewritten, flags };
    } else {
      const { data: run } = await supabase
        .from('audit_runs')
        .select('id, content, resume_id')
        .eq('id', auditRunId!)
        .eq('user_id', user.id)
        .single();
      if (!run) return NextResponse.json({ error: 'Profile analysis not found.' }, { status: 404 });

      const { data: resume } = await supabase
        .from('resumes')
        .select('raw_text')
        .eq('id', run.resume_id)
        .single();
      if (!resume) return NextResponse.json({ error: 'Underlying resume not found.' }, { status: 404 });

      const audit = run.content as AuditResult;
      const roles = (audit.profile?.top_roles ?? []).slice(0, 3).join(', ');
      const pseudoJob = `No specific job posting. General ATS optimization targeting these roles: ${
        roles || audit.profile?.domain || 'the candidate’s current domain'
      }. Optimize structure, keywords, and impact for recruiter and ATS screening in this domain.`;
      if (demo) {
        rewritten = mockRewrite();
      } else {
        ({ resume: rewritten, flags } = await runRewrite(
          resume.raw_text,
          pseudoJob,
          {
            keywords_missing: audit.suggestions?.keywords ?? [],
            summary: audit.verdict?.brutal_feedback ?? undefined,
            confirmed,
          },
          (u, p, a) => {
            lightUsage = u;
            lightServedBy = p;
            lightAttempts = a;
          }
        ));
      }
      insertRow = { user_id: user.id, audit_run_id: run.id, variant: 'standard', content: rewritten, flags };
    }

    // Content signature for the Profile Analysis system-resume short-circuit
    // (supabase/2026-07-25-repeat-analysis-guard.sql) — written on EVERY path
    // that persists generated content (regenerate, first-create, demo), and
    // kept current on manual PATCH edits below, so an edited-then-downloaded
    // resume still signature-matches.
    const contentHash = computeResumeSignature(rewritten);

    // Regenerate updates the stored copy in place (keeps one row per
    // source). A first-time create updates the 'pending' lock row acquired
    // above to 'completed' with the real content (demo skips the lock
    // entirely, so it still inserts fresh).
    let rowId: string;
    if (existing) {
      const { data: row, error } = await supabase
        .from('resume_rewrites')
        .update({ content: rewritten, flags, content_hash: contentHash })
        .eq('id', existing.id)
        .eq('user_id', user.id)
        .select('id')
        .single();
      if (error) throw error;
      rowId = row.id;
    } else if (pendingId) {
      const { data: row, error } = await supabase
        .from('resume_rewrites')
        .update({ content: rewritten, flags, content_hash: contentHash, status: 'completed' })
        .eq('id', pendingId)
        .select('id')
        .single();
      if (error) throw error;
      rowId = row.id;
    } else {
      const { data: row, error } = await supabase
        .from('resume_rewrites')
        .insert({ ...insertRow, content_hash: contentHash })
        .select('id')
        .single();
      if (error) throw error;
      rowId = row.id;
    }

    // Usage/cost/fallback tracking for BOTH variants: the "complex"
    // Target-State Resume path keeps its fallback-aware bookkeeping; the
    // standard runRewrite path is logged like every other light feature
    // (single provider, no fallback — same pattern as the audit route).
    if (!demo) {
      if (targetState) {
        await logAIUsage({
          userId: user.id,
          feature: 'target_state_resume',
          runId: rowId,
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
      } else {
        const model = lightServedBy ? modelFor(lightServedBy, 'light') : 'unknown';
        await logAIUsage({
          userId: user.id,
          feature: 'rewrite',
          runId: rowId,
          primaryProvider: lightServedBy ?? 'unknown',
          primaryModel: model,
          provider: lightServedBy ?? 'unknown',
          model,
          attempt: lightAttempts,
          fallbackUsed: false,
          usage: lightUsage,
          success: true,
          durationMs: Date.now() - startedAt,
        });
      }
    }

    await trackServerEvent({ eventName: 'rewrite_succeeded', userId: user.id, metadata: { demo } });
    return NextResponse.json({ id: rowId, resume: rewritten, flags, variant });
  } catch (err) {
    console.error('rewrite failed:', err);
    if (!demo) {
      if (targetState) {
        await logAIUsage({
          userId: user.id,
          feature: 'target_state_resume',
          primaryProvider,
          primaryModel,
          provider: servedByProvider,
          model: modelFor(servedByProvider as Provider, 'complex'),
          attempt: providerMeta?.totalAttempts ?? 1,
          fallbackUsed: providerMeta?.fallbackUsed ?? servedByProvider !== primaryProvider,
          fallbackReason: providerMeta?.fallbackReason,
          usage,
          success: false,
          errorCategory: isAIError(err) ? err.category : 'unknown',
          durationMs: Date.now() - startedAt,
        });
      } else {
        const model = lightServedBy ? modelFor(lightServedBy, 'light') : 'unknown';
        await logAIUsage({
          userId: user.id,
          feature: 'rewrite',
          primaryProvider: lightServedBy ?? 'unknown',
          primaryModel: model,
          provider: lightServedBy ?? 'unknown',
          model,
          attempt: lightAttempts,
          fallbackUsed: false,
          usage: lightUsage,
          success: false,
          errorCategory: isAIError(err) ? err.category : 'unknown',
          durationMs: Date.now() - startedAt,
        });
      }
    }
    await trackServerEvent({ eventName: 'rewrite_failed', userId: user.id });
    // Release the lock — the row is still 'pending' here since nothing past
    // the successful content write can throw (logAIUsage/trackServerEvent
    // never throw). Never leave this stuck 'pending' forever.
    if (pendingId) await supabase.from('resume_rewrites').delete().eq('id', pendingId);
    if (cost > 0) {
      const { error: refundError } = await supabase.rpc('refund_credits', { p_amount: cost });
      await trackServerEvent({
        eventName: refundError ? 'credit_refund_failed' : 'credit_refund_succeeded',
        userId: user.id,
        action: 'resume_create',
        metadata: { amount: cost },
      });
    }
    return NextResponse.json(
      withDetail({ error: 'Creating the resume failed. Your credit was refunded. Try again.' }, err),
      { status: 502 }
    );
  }
}

/**
 * Save manual edits to a rewrite. The model gets you a first draft; the
 * candidate should always have the final word on their own resume text
 * before exporting. RLS ("own rewrites") already scopes this update to rows
 * owned by the caller, so no extra ownership check is needed here.
 *
 * `flags` is optional and, when present, REPLACES the stored flag list —
 * the resume canvas's accept/edit-then-accept flow sends back the caller's
 * remaining (unresolved) flags after removing the one just fixed. The
 * generic free-text editor (ResumeEditor) doesn't know about flags at all
 * and omits the field entirely, which leaves the stored list untouched — a
 * free edit to a flagged bullet doesn't need to invalidate that flag here;
 * readFlagPath already treats a stale-but-still-resolvable path as a normal,
 * harmless case. Re-validated with the SAME normalizeFlags used at
 * generation time so a malformed client payload can only ever drop flags,
 * never corrupt the column.
 */
export async function PATCH(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = body?.id;
  const content = body?.content as RewrittenResume | undefined;
  if (!id || !content?.name) {
    return NextResponse.json({ error: 'Missing rewrite id or content.' }, { status: 400 });
  }
  const hasFlags = Array.isArray(body?.flags);
  const flags = hasFlags ? normalizeFlags(content, body.flags) : undefined;

  const { data: row, error } = await supabase
    .from('resume_rewrites')
    // Recompute the content signature so a manually edited resume still
    // matches when it's later exported/re-analyzed — see lib/resumeSignature.ts.
    .update({
      content,
      content_hash: computeResumeSignature(content),
      ...(hasFlags ? { flags } : {}),
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id, flags')
    .single();
  if (error || !row) {
    return NextResponse.json({ error: "Save failed: we couldn't find that resume." }, { status: 404 });
  }

  return NextResponse.json({ id: row.id, resume: content, flags: row.flags ?? [] });
}
