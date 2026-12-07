import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  runDualRoadmapV4,
  modelFor,
  type AuditResult,
  type Provider,
  type RoadmapPlanV4,
  type RoadmapEvidencePacket,
  type UsageInfo,
} from '@/lib/ai';
import { isLegacyForV3, isLegacyForV4 } from '@/lib/roadmap/validate';
import { getRoleConfig, isSkillLevel } from '@/lib/roadmap/roles';
import { getPracticeConfig } from '@/lib/roadmap/practiceConfig';
import { nextRoadmapUpdateAt, ROADMAP_MIN_DAYS_BETWEEN_UPDATES } from '@/lib/roadmap/lock';
import { isDemo, mockDualRoadmapV4 } from '@/lib/mockData';
import { withDetail } from '@/lib/debug';
import { isEntitled } from '@/lib/entitlement';
import { trackServerEvent } from '@/lib/analytics/server';
import { logAIUsage } from '@/lib/aiUsage';
import { bindAITelemetryUser } from '@/lib/aiTelemetryContext';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { acquireGenerationLock, releaseGenerationLock, isGenerationInProgress } from '@/lib/generationLock';
import { selectSingleWithRetry } from '@/lib/dbRetry';

export const runtime = 'nodejs';
export const maxDuration = 120;

const LOOKUP_FAILED_MESSAGE =
  "We couldn't load your saved roadmap just now, so nothing was changed. This is a temporary problem on our end. Please try again in a moment.";

/** Per-day completion state, kept in its own DB column separate from
 *  generated content — see supabase/2026-07-18-dual-roadmap-v3.sql.
 *  `interview`/`project` are legacy schema-v3-and-earlier whole-day
 *  booleans, still used unchanged by old rows. Schema v4 Interview Sprint
 *  completion is derived from `roadmap_evidence` instead — see
 *  app/api/roadmap/evidence/route.ts. Schema v4 Build a Project completion
 *  is derived from `project_subtasks`/`project_artefacts`/`project_dod`
 *  instead — see app/api/roadmap/project-progress/route.ts, which mutates
 *  these three keys atomically via the set_roadmap_progress_flag() Postgres
 *  function (never an app-level read-modify-write of this whole column). */
export type RoadmapProgress = {
  interview?: Record<string, boolean>;
  project?: Record<string, boolean>;
  /** Key "<day>:<subtaskId>". */
  project_subtasks?: Record<string, boolean>;
  /** Key "<day>". */
  project_artefacts?: Record<string, boolean>;
  /** Key "<day>". */
  project_dod?: Record<string, boolean>;
};

const nextUpdateAt = nextRoadmapUpdateAt;

/**
 * GET: current roadmap + eligibility. Pure DB read — zero tokens.
 * Paid-tier gating: the roadmap is included with every paid tier at no
 * extra credit cost (unchanged product decision, 2026-07-09).
 */
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const [{ data: profile }, { data: row }, generating] = await Promise.all([
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
    supabase.from('roadmaps').select('content, progress, generated_at').eq('user_id', user.id).maybeSingle(),
    // Navigate-away support (2026-07-25): a fresh generation lock means a
    // POST is still in flight (this tab or another) — the client uses this
    // to attach-and-poll instead of showing a stale/empty workspace, the
    // same recovery pattern Job Match already has. Read-only.
    isGenerationInProgress(supabase, user.id, 'roadmap'),
  ]);

  const paid = isEntitled(profile);
  const next = row ? nextUpdateAt(row.generated_at) : null;
  // `legacy` keeps its ORIGINAL meaning (true only for a true pre-v3/old-v2
  // shape) so the existing client branch that renders those rows with the
  // old RoadmapView component keeps working unchanged. `legacy_for_v4` is
  // NEW and broader (true for v3 rows too) — it drives the one-time free
  // regeneration into v4 and an "upgrade available" prompt for v3 rows,
  // WITHOUT routing them through the old v2 renderer (v3 content still
  // renders with the existing, unchanged DualRoadmapView).
  const legacy = row ? isLegacyForV3(row.content) : false;
  const legacyForV4 = row ? isLegacyForV4(row.content) : false;
  return NextResponse.json({
    paid,
    roadmap: row?.content ?? null,
    progress: (row?.progress as RoadmapProgress | undefined) ?? {},
    generated_at: row?.generated_at ?? null,
    next_update_at: next ? next.toISOString() : null,
    can_update: paid && (!row || legacyForV4 || Date.now() >= next!.getTime()),
    legacy,
    legacy_for_v4: legacyForV4,
    generating,
  });
}

/**
 * POST: generate (or, after the 30-day minimum, regenerate) BOTH 30-day
 * sprints together — Interview-Ready Sprint (schema v4, daily practice) +
 * Upskilling Project Sprint (unchanged). Updates are user-triggered — never
 * automatic — with a 30-day minimum between generations and no upper limit.
 * Still zero credit cost. Regenerating always clears any saved
 * `roadmap_evidence` (symmetric with `progress` resetting to `{}` below) —
 * the new plan's day-to-track assignments may not match the old ones, so
 * stale evidence could otherwise appear to complete a mismatched task. The
 * client is expected to confirm this with the user before calling POST when
 * evidence already exists.
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const userId = user.id;
  bindAITelemetryUser(userId);

  const rl = await checkRateLimit(userId, 'roadmap', RATE_LIMITS.roadmap);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', message: 'You are generating roadmaps too quickly. Wait a bit and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } }
    );
  }

  const body = await req.json().catch(() => null);
  const roleId = String(body?.role_id ?? '').trim();
  const role = getRoleConfig(roleId);
  if (!role) {
    return NextResponse.json({ error: 'Choose a target role.' }, { status: 400 });
  }
  const practiceConfig = getPracticeConfig(roleId);
  if (!practiceConfig) {
    return NextResponse.json({ error: 'This role has no practice configuration yet.' }, { status: 400 });
  }
  const targetCompany = String(body?.target_company ?? '').trim();
  if (!targetCompany) {
    return NextResponse.json({ error: 'Tell us which company you are targeting.' }, { status: 400 });
  }
  // Ratings are capped to exactly this role's 4 pillars server-side,
  // regardless of what the client sends — never a dozens-of-skills form.
  const rawRatings = (body?.skill_ratings ?? {}) as Record<string, unknown>;
  const ratings: Record<string, string> = {};
  for (const pillar of role.pillars) {
    const v = rawRatings[pillar.id];
    ratings[pillar.id] = isSkillLevel(v) ? v : 'Beginner';
  }

  // `existing` decides whether the 30-day update lock applies. A transient
  // failure read as `null` would bypass the lock, run three (expensive) model
  // calls, and overwrite the roadmap — resetting progress and deleting all
  // saved evidence. Retry it; only a persistent failure stops the request,
  // before the lock is acquired or any model call runs.
  const [{ data: profile }, existingRes, { data: lastAudit }, { data: lastResume }, { data: lastMatch }] =
    await Promise.all([
      supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
      selectSingleWithRetry<{ generated_at: string; content: unknown }>(
        () => supabase.from('roadmaps').select('generated_at, content').eq('user_id', user.id).maybeSingle(),
        { label: 'roadmap existing-row lookup' }
      ),
      supabase
        .from('audit_runs')
        .select('content')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('resumes')
        .select('raw_text')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      // Best-effort — a candidate with no completed Job Match run simply
      // enriches the strategy call with less context. Read-only, scoped by
      // the existing "own match runs" RLS policy under the caller's own
      // session client (no service-role bypass needed).
      supabase
        .from('match_runs')
        .select('analysis')
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
  if (existingRes.error) {
    return NextResponse.json({ error: LOOKUP_FAILED_MESSAGE }, { status: 503 });
  }
  const existing = existingRes.data;

  // Demo resumes skip both model calls (the roadmap has no credit cost either way).
  const demo = isDemo(lastResume?.raw_text);

  if (!isEntitled(profile)) {
    return NextResponse.json(
      { error: 'The roadmap is part of the paid plans. Upgrade to get it.' },
      { status: 402 }
    );
  }
  // Any roadmap stored before schema v4 (v3, v2, or true-legacy) gets exactly
  // one free regeneration into v4 that bypasses the 30-day lock — after that
  // this record is v4 and the normal lock below applies again, so this can't
  // be replayed for unlimited free regenerations. No credits are involved
  // either way.
  if (existing && !isLegacyForV4(existing.content)) {
    const next = nextUpdateAt(existing.generated_at);
    if (Date.now() < next.getTime()) {
      return NextResponse.json(
        {
          error: `Your roadmap can be updated once every ${ROADMAP_MIN_DAYS_BETWEEN_UPDATES} days. Next update: ${next.toDateString()}.`,
          next_update_at: next.toISOString(),
        },
        { status: 429 }
      );
    }
  }
  if (!lastAudit?.content) {
    return NextResponse.json(
      { error: 'Analyze your resume on the Profile page first. The roadmap builds on it.' },
      { status: 400 }
    );
  }

  // Experience level is DERIVED from the candidate's latest stored audit —
  // never a user-entered field (product decision: don't re-ask what the
  // resume analysis already established).
  const a = lastAudit.content as AuditResult;
  const currentRole = a.header?.current_role?.trim() || a.profile?.top_roles?.[0] || a.profile?.domain || '—';
  const currentCompany = a.header?.current_company?.trim() || '—';
  const experienceLevel =
    [a.profile?.level, a.profile?.years_experience ? `${a.profile.years_experience} experience` : null]
      .filter(Boolean)
      .join(' · ') || 'Not specified';

  const digest = [
    `Current role & company: ${currentRole} at ${currentCompany}`,
    `Strongest: ${(a.profile?.strongest_skills ?? []).slice(0, 5).join(', ')}`,
    `Weakest: ${(a.profile?.weakest_areas ?? []).slice(0, 5).join(', ')}`,
    `Biggest weakness: ${a.verdict?.biggest_weakness ?? '—'}`,
  ]
    .filter(Boolean)
    .join('\n');

  // "Current projects and achievements": AuditResult has no literal
  // achievements list (suggestions.projects is forward-looking "projects to
  // build", not past work) — the closest available proxy is the candidate's
  // own resume bullets captured during the audit.
  const achievementBullets = (a.improvements?.bullets ?? [])
    .map((b) => b.original?.trim())
    .filter((s): s is string => !!s)
    .slice(0, 8);

  const matchAnalysis = lastMatch?.analysis as
    | { gaps?: { requirement: string; status: string; note: string }[]; keywords_missing?: string[] }
    | null
    | undefined;

  const evidencePacket: RoadmapEvidencePacket = {
    currentRole,
    currentCompany,
    yearsExperience: a.profile?.years_experience || 'Not specified',
    strongestSkills: a.profile?.strongest_skills ?? [],
    weakestAreas: a.profile?.weakest_areas ?? [],
    biggestStrength: a.verdict?.biggest_strength ?? '',
    biggestWeakness: a.verdict?.biggest_weakness ?? '',
    resumeEvidence: lastResume?.raw_text ?? '',
    achievementBullets,
    jobMatchGaps: matchAnalysis?.gaps ?? null,
    keywordsMissing: matchAnalysis?.keywords_missing ?? null,
  };

  // Duplicate-request lock — see lib/generationLock.ts (roadmaps is one row
  // per user with NOT NULL content, so it can't hold a null "pending"
  // placeholder the way audit_runs/resume_rewrites do).
  if (!(await acquireGenerationLock(supabase, user.id, 'roadmap'))) {
    return NextResponse.json(
      { error: 'generation_in_progress', message: 'A roadmap is already being generated. Try again in a moment.' },
      { status: 409 }
    );
  }

  // Per-sub-call usage, captured as each of the 3 model calls inside
  // runDualRoadmapV4 completes — logged to ai_usage below regardless of
  // whether the OVERALL generation ultimately succeeds, since a captured
  // entry means that specific model call itself produced real tokens (a
  // later failure, e.g. a different call's validation, doesn't undo that
  // spend).
  const usageByCall: Partial<Record<'strategy' | 'interview' | 'project', { usage?: UsageInfo; provider?: Provider; attempt: number }>> = {};
  const startedAt = Date.now();
  async function logCapturedUsage() {
    const featureFor = { strategy: 'roadmap_strategy', interview: 'roadmap_interview', project: 'roadmap_project' } as const;
    for (const call of ['strategy', 'interview', 'project'] as const) {
      const entry = usageByCall[call];
      if (!entry) continue;
      const model = entry.provider ? modelFor(entry.provider, 'light') : 'unknown';
      await logAIUsage({
        userId,
        feature: featureFor[call],
        primaryProvider: entry.provider ?? 'unknown',
        primaryModel: model,
        provider: entry.provider ?? 'unknown',
        model,
        attempt: entry.attempt,
        fallbackUsed: false,
        usage: entry.usage,
        success: true,
        durationMs: Date.now() - startedAt,
      });
    }
  }

  await trackServerEvent({
    eventName: 'roadmap_started',
    userId: user.id,
    metadata: { role_id: roleId, demo, regenerated: !!existing },
  });

  try {
    const plan: RoadmapPlanV4 = demo
      ? mockDualRoadmapV4(role, targetCompany, experienceLevel, ratings)
      : await runDualRoadmapV4(
          {
            digest,
            role,
            practiceConfig,
            targetCompany,
            experienceLevel,
            ratings,
            evidence: evidencePacket,
          },
          (call, u, p, a) => {
            usageByCall[call] = { usage: u, provider: p, attempt: a };
          }
        );
    if (!demo) await logCapturedUsage();

    const generatedAt = new Date().toISOString();
    const [{ error: upsertError }, { error: evidenceDeleteError }] = await Promise.all([
      supabase.from('roadmaps').upsert(
        {
          user_id: user.id,
          target_company: targetCompany,
          content: plan,
          progress: {},
          generated_at: generatedAt,
        },
        { onConflict: 'user_id' }
      ),
      supabase.from('roadmap_evidence').delete().eq('user_id', user.id),
    ]);
    if (upsertError) throw upsertError;
    if (evidenceDeleteError) throw evidenceDeleteError;

    await releaseGenerationLock(supabase, user.id, 'roadmap');

    await trackServerEvent({
      eventName: 'roadmap_generated',
      userId: user.id,
      metadata: { role_id: roleId, demo, regenerated: !!existing },
    });

    return NextResponse.json({
      roadmap: plan,
      progress: {},
      generated_at: generatedAt,
      next_update_at: nextUpdateAt(generatedAt).toISOString(),
      can_update: false,
      legacy: false,
      legacy_for_v4: false,
    });
  } catch (err) {
    console.error('roadmap failed:', err);
    if (!demo) await logCapturedUsage();
    await releaseGenerationLock(supabase, user.id, 'roadmap');
    return NextResponse.json(withDetail({ error: 'Roadmap generation failed. Try again.' }, err), { status: 502 });
  }
}

/**
 * PATCH: mark a single day complete/incomplete for the `progress` column
 * only — never touches `content`, never calls the model, never involves
 * credits. Still used for the Upskilling Project Sprint (`track: 'project'`,
 * unchanged) and for legacy schema-v3-and-earlier Interview Sprint rows
 * (`track: 'interview'`). Schema v4 Interview Sprint completion is derived
 * from saved evidence instead — see app/api/roadmap/evidence/route.ts,
 * which never touches this `progress` column. Setting the same value twice
 * is a no-op, so no extra duplicate-click protection is needed beyond the
 * normal auth check.
 */
export async function PATCH(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const track = body?.track;
  const day = Number(body?.day);
  const completed = !!body?.completed;
  if (track !== 'interview' && track !== 'project') {
    return NextResponse.json({ error: 'Invalid track.' }, { status: 400 });
  }
  if (!Number.isInteger(day) || day < 1 || day > 30) {
    return NextResponse.json({ error: 'Invalid day.' }, { status: 400 });
  }

  const { data: row } = await supabase.from('roadmaps').select('progress').eq('user_id', user.id).maybeSingle();
  if (!row) return NextResponse.json({ error: 'No roadmap found.' }, { status: 404 });

  const progress = (row.progress as RoadmapProgress | null) ?? {};
  const trackProgress = { ...(progress[track as 'interview' | 'project'] ?? {}) };
  if (completed) {
    trackProgress[String(day)] = true;
  } else {
    delete trackProgress[String(day)];
  }
  const next: RoadmapProgress = { ...progress, [track as 'interview' | 'project']: trackProgress };

  const { error } = await supabase.from('roadmaps').update({ progress: next }).eq('user_id', user.id);
  if (error) {
    console.error('roadmap progress update failed:', error);
    return NextResponse.json({ error: 'Could not save progress. Try again.' }, { status: 500 });
  }
  return NextResponse.json({ progress: next });
}
