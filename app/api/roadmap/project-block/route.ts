import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isEntitled } from '@/lib/entitlement';
import { runProjectSprintBlockV4, modelFor, type Provider, type UsageInfo } from '@/lib/ai';
import {
  isRoadmapPlanV4,
  isBlockProjectSprint,
  projectBlockKey,
  projectBlockRange,
  type RoadmapPlanV4,
} from '@/lib/roadmap/validate';
import {
  canGenerateBlock,
  withGeneratedBlock,
} from '@/lib/roadmap/projectBlocks';
import { isProjectDayFullyComplete, type ProjectProgressState } from '@/lib/roadmap/projectSprintProgress';
import { getRoleConfig } from '@/lib/roadmap/roles';
import { withDetail } from '@/lib/debug';
import { AIError } from '@/lib/aiErrors';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { selectSingleWithRetry } from '@/lib/dbRetry';
import type { RoadmapProgress } from '../route';

export const runtime = 'nodejs';
export const maxDuration = 120;

const LOOKUP_FAILED_MESSAGE =
  "We couldn't load your roadmap just now, so nothing was changed. This is a temporary problem on our end. Please try again in a moment.";

/**
 * POST: generate ONE subsequent 5-day Build a Project block (Days 6-10,
 * 11-15, …) for a blocks-format v4 roadmap. Explicitly user-triggered (the
 * "Generate Days X–Y" button) — never automatic. Paid-only, zero credits,
 * exactly one Gemini call (lib/ai.ts runProjectSprintBlockV4). The locked
 * blueprint/outline are passed back into the model verbatim; completed-day
 * state is summarized from stored progress with zero extra AI calls.
 *
 * Duplicate/overwrite protection, in layers:
 *   1. canGenerateBlock rejects a block that already exists (or whose
 *      previous block is missing/incomplete) BEFORE any model call — a
 *      duplicate click never burns tokens.
 *   2. withGeneratedBlock is append-only in code (refuses an overwrite).
 *   3. The DB write is conditional: it matches only while this block's key
 *      is still null in the stored jsonb AND generated_at is unchanged
 *      since our read — a concurrent duplicate request or full regeneration
 *      makes the write a no-op (0 rows) instead of clobbering, and the
 *      route then returns 409 with the current stored state.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  bindAITelemetryUser(user.id);

  const rl = await checkRateLimit(user.id, 'project_block', RATE_LIMITS.project_block);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You are generating blocks too quickly. Wait a bit and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
    );
  }

  const body = await req.json().catch(() => null);
  const block = Number(body?.block);
  if (!Number.isInteger(block)) {
    return NextResponse.json({ error: 'Invalid block.' }, { status: 400 });
  }

  // `row` drives block eligibility (a generated block is never regenerated). A
  // transient failure read as `null` would wrongly report "no roadmap"; retry
  // so a blip doesn't surface as a misleading 404.
  const [{ data: profile }, rowRes] = await Promise.all([
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
    selectSingleWithRetry<{ content: unknown; progress: unknown; generated_at: string }>(
      () => supabase.from('roadmaps').select('content, progress, generated_at').eq('user_id', user.id).maybeSingle(),
      { label: 'roadmap lookup (project-block)' }
    ),
  ]);
  if (rowRes.error) {
    return NextResponse.json({ error: LOOKUP_FAILED_MESSAGE }, { status: 503 });
  }
  const row = rowRes.data;

  if (!isEntitled(profile)) {
    return NextResponse.json(
      { error: 'The roadmap is part of the paid plans. Upgrade to get it.' },
      { status: 402 }
    );
  }
  if (!row || !isRoadmapPlanV4(row.content)) {
    return NextResponse.json({ error: 'No active daily-practice roadmap found.' }, { status: 404 });
  }
  const content = row.content as RoadmapPlanV4;
  const sprint = content.project_sprint;
  if (!isBlockProjectSprint(sprint)) {
    return NextResponse.json(
      { error: 'This project plan predates guided 5-day blocks. Regenerate your roadmap to use them.' },
      { status: 400 }
    );
  }

  const progress = (row.progress as RoadmapProgress | null) ?? {};
  const progressState: ProjectProgressState = {
    subtasks: progress.project_subtasks ?? {},
    artefacts: progress.project_artefacts ?? {},
    dod: progress.project_dod ?? {},
  };

  const eligibility = canGenerateBlock(sprint, block, progressState);
  if (!eligibility.ok) {
    if (eligibility.reason === 'already_generated') {
      // Duplicate request (double click / second tab): nothing is ever
      // regenerated — return the current stored state so the client can
      // reconcile.
      return NextResponse.json(
        { error: 'This block is already generated.', roadmap: content },
        { status: 409 }
      );
    }
    const message =
      eligibility.reason === 'previous_block_incomplete'
        ? 'Finish every day of the current block first. Then the next five days open up.'
        : 'This block cannot be generated yet.';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const role = getRoleConfig(content.onboarding.role_id);
  if (!role) {
    return NextResponse.json({ error: 'This roadmap has an unsupported role.' }, { status: 400 });
  }

  // Which generated days are fully complete — context for the mentor
  // prompt, computed purely from stored progress (zero AI calls).
  const completedDays = new Set<number>();
  for (const b of Object.values(sprint.blocks)) {
    for (const d of b.days) {
      if (
        isProjectDayFullyComplete(
          d.day,
          d.subtasks.map((t) => t.id),
          progressState
        )
      ) {
        completedDays.add(d.day);
      }
    }
  }

  const startedAt = Date.now();
  let usage: UsageInfo | undefined;
  let servedByProvider: Provider | undefined;
  let attemptCount = 1;

  try {
    const generatedBlock = await runProjectSprintBlockV4(
      {
        role,
        targetCompany: content.onboarding.target_company,
        experienceLevel: content.onboarding.experience_level,
        sprint,
        block,
        completedDays,
      },
      (u, p, a) => {
        usage = u;
        servedByProvider = p;
        attemptCount = a;
      }
    );
    {
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'project_block',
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

    const nextSprint = withGeneratedBlock(sprint, generatedBlock);
    if (!nextSprint) {
      // Should be unreachable (canGenerateBlock already checked) — but the
      // append-only rule is enforced here too rather than trusted.
      return NextResponse.json(
        { error: 'This block is already generated.', roadmap: content },
        { status: 409 }
      );
    }
    const nextContent: RoadmapPlanV4 = { ...content, project_sprint: nextSprint };

    // Conditional write: only lands while this block is still ungenerated
    // in the stored row AND the roadmap hasn't been regenerated since our
    // read. A lost race is a no-op, never an overwrite.
    const range = projectBlockRange(block);
    const { data: updated, error: updateError } = await supabase
      .from('roadmaps')
      .update({ content: nextContent })
      .eq('user_id', user.id)
      .eq('generated_at', row.generated_at)
      .is(`content->project_sprint->blocks->${projectBlockKey(block)}`, null)
      .select('content');
    if (updateError) throw updateError;
    if (!updated || updated.length === 0) {
      const { data: current } = await supabase
        .from('roadmaps')
        .select('content')
        .eq('user_id', user.id)
        .maybeSingle();
      return NextResponse.json(
        {
          error: `Days ${range.firstDay}-${range.lastDay} were already generated in another window.`,
          roadmap: current?.content ?? null,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ roadmap: nextContent });
  } catch (err) {
    console.error('project block generation failed:', err);
    if (!usage) {
      // Only log a failure row when the model call itself never produced
      // usage (i.e. runProjectSprintBlockV4 threw) — a later failure (e.g.
      // the conditional DB write) already logged a 'success' row above and
      // must not also log a spurious failure for the same attempt.
      const model = servedByProvider ? modelFor(servedByProvider, 'light') : 'unknown';
      await logAIUsage({
        userId: user.id,
        feature: 'project_block',
        primaryProvider: servedByProvider ?? 'unknown',
        primaryModel: model,
        provider: servedByProvider ?? 'unknown',
        model,
        attempt: attemptCount,
        fallbackUsed: false,
        usage,
        success: false,
        durationMs: Date.now() - startedAt,
      });
    }
    // A provider rate limit deserves an honest message, not a generic "try
    // again" — the retries (now on the slower rate-limit backoff schedule,
    // lib/aiRetry.ts) already ran, so the service is genuinely busy right
    // now. No time estimate on purpose: we don't know when the quota window
    // resets, and promising one would be a lie.
    if (err instanceof AIError && err.category === 'rate_limited') {
      return NextResponse.json(
        withDetail(
          { error: 'The AI service is temporarily rate-limited due to high demand. Your progress is safe. Wait a little and try again.' },
          err
        ),
        { status: 429 }
      );
    }
    return NextResponse.json(
      withDetail({ error: 'Could not generate the next five days. Try again.' }, err),
      { status: 502 }
    );
  }
}
