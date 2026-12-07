import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isEntitled } from '@/lib/entitlement';
import { getPracticeConfig, getTrackConfig } from '@/lib/roadmap/practiceConfig';
import { sanitizeEvidenceFields, computeEvidenceStatus, type EvidenceRow } from '@/lib/roadmap/evidence';
import { isRoadmapPlanV4, type RoadmapPlanV4 } from '@/lib/roadmap/validate';

export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * GET/POST for structured per-day, per-track practice evidence for the
 * Interview Sprint daily-practice system — kept separate from
 * roadmaps.content (generated plan) and roadmaps.progress (legacy toggles,
 * still used by schema v3-and-earlier and by the unchanged Project Sprint).
 * See supabase/2026-07-18-roadmap-daily-practice.sql.
 *
 * Zero AI calls anywhere in this file — no import from lib/ai.ts. Saving
 * evidence never calls a model; completion status is computed entirely,
 * deterministically, from lib/roadmap/practiceConfig.ts +
 * lib/roadmap/evidence.ts. Never trusts a client-supplied `status`.
 */

async function requirePaidUser(supabase: ReturnType<typeof createClient>, userId: string) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('tier, plan_kind, tier_renews_at')
    .eq('id', userId)
    .single();
  return isEntitled(profile);
}

/** All saved evidence for the signed-in user — used to hydrate Today's
 *  Mission, the full 30-day view, and the contribution calendar. */
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  if (!(await requirePaidUser(supabase, user.id))) {
    return NextResponse.json(
      { error: 'The roadmap is part of the paid plans. Upgrade to get it.' },
      { status: 402 }
    );
  }

  const { data: rows, error } = await supabase
    .from('roadmap_evidence')
    .select('day, track_id, fields, status, created_at, updated_at')
    .eq('user_id', user.id);
  if (error) {
    console.error('roadmap evidence fetch failed:', error);
    return NextResponse.json({ error: 'Could not load your saved evidence.' }, { status: 500 });
  }

  return NextResponse.json({ evidence: (rows ?? []) as EvidenceRow[] });
}

/**
 * Save notes (draft or completed) for one day/track. Completion needs BOTH
 * an explicit client intent (`complete: true` — the "Mark complete" button)
 * AND server-side validation that the saved notes are meaningful
 * (computeEvidenceStatus against the role's practice config) — a client can
 * never mark a task complete merely by sending `status: 'completed'`, and
 * "Save notes" alone never completes a task.
 */
export async function POST(req: NextRequest) {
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
  const trackId = String(body?.track_id ?? '').trim();
  if (!Number.isInteger(day) || day < 1 || day > 30) {
    return NextResponse.json({ error: 'Invalid day.' }, { status: 400 });
  }

  const track = getTrackConfig(content.onboarding.role_id, trackId);
  if (!track || !getPracticeConfig(content.onboarding.role_id)) {
    return NextResponse.json({ error: 'Invalid track for your current roadmap.' }, { status: 400 });
  }

  const fields = sanitizeEvidenceFields(track, body?.fields);
  const wantsComplete = body?.complete === true;
  if (wantsComplete && computeEvidenceStatus(track, fields) !== 'completed') {
    return NextResponse.json(
      { error: 'Write meaningful notes before marking this task complete.' },
      { status: 400 }
    );
  }
  const status = wantsComplete ? computeEvidenceStatus(track, fields) : 'draft';
  const updatedAt = new Date().toISOString();

  const { data: saved, error } = await supabase
    .from('roadmap_evidence')
    .upsert(
      { user_id: user.id, day, track_id: trackId, fields, status, updated_at: updatedAt },
      { onConflict: 'user_id,day,track_id' }
    )
    .select('day, track_id, fields, status, created_at, updated_at')
    .single();

  if (error) {
    console.error('roadmap evidence save failed:', error);
    return NextResponse.json({ error: 'Could not save your evidence. Try again.' }, { status: 500 });
  }

  return NextResponse.json({ evidence: saved as EvidenceRow });
}
