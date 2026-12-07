import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Duplicate-request lock for single-row-per-user resources (roadmaps,
 * portfolios — both `user_id primary key` with NOT NULL content columns
 * that can't hold a null "pending" placeholder the way audit_runs/
 * resume_rewrites do). Backed by generation_locks
 * (supabase/2026-07-19-protection-batch.sql), owned by the caller (RLS:
 * auth.uid() = user_id) so the normal user-scoped Supabase client can
 * acquire/release it directly. INSERT is the lock — a losing concurrent
 * request gets a 23505 conflict.
 */

const STALE_LOCK_MS = 3 * 60 * 1000;

export type GenerationLockResource = 'roadmap' | 'portfolio';

export async function acquireGenerationLock(
  supabase: SupabaseClient,
  userId: string,
  resource: GenerationLockResource
): Promise<boolean> {
  const { error } = await supabase.from('generation_locks').insert({ user_id: userId, resource });
  if (!error) return true;
  if (error.code !== '23505') throw error;

  // Reclaim a stale lock left by a crashed/timed-out prior attempt rather
  // than locking the user out forever.
  const { data: existingLock } = await supabase
    .from('generation_locks')
    .select('locked_at')
    .eq('user_id', userId)
    .eq('resource', resource)
    .maybeSingle();
  const ageMs = existingLock ? Date.now() - new Date(existingLock.locked_at).getTime() : Infinity;
  if (ageMs <= STALE_LOCK_MS) return false;

  await supabase.from('generation_locks').delete().eq('user_id', userId).eq('resource', resource);
  const retry = await supabase.from('generation_locks').insert({ user_id: userId, resource });
  return !retry.error;
}

export async function releaseGenerationLock(
  supabase: SupabaseClient,
  userId: string,
  resource: GenerationLockResource
): Promise<void> {
  await supabase.from('generation_locks').delete().eq('user_id', userId).eq('resource', resource);
}

/**
 * Read-only: is a generation currently in flight for this user/resource?
 * True only for a FRESH lock (within STALE_LOCK_MS — the same window
 * acquireGenerationLock uses before reclaiming) so a crashed prior attempt
 * never reads as perpetually "generating". Added 2026-07-25 for the Roadmap
 * navigate-away flow: GET /api/roadmap reports this as `generating`, letting
 * a client that remounts mid-generation attach and poll for the result
 * instead of showing a stale/empty workspace (see
 * components/roadmap/RoadmapOnboarding.tsx). Never acquires, refreshes, or
 * releases anything.
 */
export async function isGenerationInProgress(
  supabase: SupabaseClient,
  userId: string,
  resource: GenerationLockResource
): Promise<boolean> {
  const { data } = await supabase
    .from('generation_locks')
    .select('locked_at')
    .eq('user_id', userId)
    .eq('resource', resource)
    .maybeSingle();
  if (!data) return false;
  return Date.now() - new Date(data.locked_at).getTime() <= STALE_LOCK_MS;
}
