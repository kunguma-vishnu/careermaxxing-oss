import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isEntitled } from '@/lib/entitlement';
import { isRoadmapPlanV4, type RoadmapPlanV4 } from '@/lib/roadmap/validate';
import { getProjectDayPlan } from '@/lib/roadmap/projectBlocks';

export const runtime = 'nodejs';
export const maxDuration = 30;

type ProgressKind = 'subtask' | 'artefact' | 'dod';

/**
 * PATCH for the Build a Project sprint's (schema v4) completion state — one
 * of: a sub-task, the expected-artefact confirmation, or the
 * definition-of-done confirmation. Kept separate from roadmaps.content
 * (generated plan) but still lives inside the existing roadmaps.progress
 * jsonb column (keys "project_subtasks"/"project_artefacts"/"project_dod")
 * — no new table, no new migration required for persistence itself.
 *
 * Concurrency-safe by construction: the actual mutation happens in ONE
 * atomic Postgres statement inside the set_roadmap_progress_flag() function
 * (see supabase/2026-07-18-roadmap-daily-practice.sql) — this route never
 * reads the whole `progress` column into the app, mutates it in JS, and
 * writes it back (which could silently lose a concurrent quick second
 * toggle). Zero AI calls, zero credits, paid-gated.
 */

async function requirePaidUser(supabase: ReturnType<typeof createClient>, userId: string) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('tier, plan_kind, tier_renews_at')
    .eq('id', userId)
    .single();
  return isEntitled(profile);
}

function resolveKeys(kind: ProgressKind, day: number, subtaskId: string | null): { topKey: string; subKey: string } | null {
  if (kind === 'subtask') {
    if (!subtaskId) return null;
    return { topKey: 'project_subtasks', subKey: `${day}:${subtaskId}` };
  }
  if (kind === 'artefact') return { topKey: 'project_artefacts', subKey: String(day) };
  if (kind === 'dod') return { topKey: 'project_dod', subKey: String(day) };
  return null;
}

export async function PATCH(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const [paid, { data: roadmapRow }] = await Promise.all([
    requirePaidUser(supabase, user.id),
    supabase.from('roadmaps').select('content').eq('user_id', user.id).maybeSingle(),
  ]);
  if (!paid) {
    return NextResponse.json(
      { error: 'The roadmap is part of the paid plans. Upgrade to get it.' },
      { status: 402 }
    );
  }
  if (!roadmapRow || !isRoadmapPlanV4(roadmapRow.content)) {
    return NextResponse.json({ error: 'No active daily-practice roadmap found.' }, { status: 404 });
  }
  const content = roadmapRow.content as RoadmapPlanV4;

  const body = await req.json().catch(() => null);
  const day = Number(body?.day);
  const kind = body?.kind as ProgressKind;
  const subtaskId = typeof body?.subtask_id === 'string' ? body.subtask_id : null;
  const completed = !!body?.completed;

  if (!Number.isInteger(day) || day < 1 || day > 30) {
    return NextResponse.json({ error: 'Invalid day.' }, { status: 400 });
  }
  if (kind !== 'subtask' && kind !== 'artefact' && kind !== 'dod') {
    return NextResponse.json({ error: 'Invalid kind.' }, { status: 400 });
  }

  // Resolves the day for BOTH project formats (full 30-day and 5-day
  // blocks). A blocks-format day whose block hasn't been generated yet has
  // no plan — it's locked, so progress can't be toggled on it.
  const dayPlan = getProjectDayPlan(content.project_sprint, day);
  if (!dayPlan) {
    return NextResponse.json({ error: 'Invalid day for this roadmap.' }, { status: 400 });
  }
  if (kind === 'subtask' && (!subtaskId || !dayPlan.subtasks.some((t) => t.id === subtaskId))) {
    return NextResponse.json({ error: 'Invalid sub-task for this day.' }, { status: 400 });
  }

  const keys = resolveKeys(kind, day, subtaskId);
  if (!keys) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const { data: progress, error } = await supabase.rpc('set_roadmap_progress_flag', {
    p_top_key: keys.topKey,
    p_sub_key: keys.subKey,
    p_value: completed,
  });

  if (error) {
    console.error('project progress update failed:', error);
    return NextResponse.json({ error: 'Could not save progress. Try again.' }, { status: 500 });
  }
  if (!progress) {
    return NextResponse.json({ error: 'No roadmap found.' }, { status: 404 });
  }

  return NextResponse.json({ progress });
}
