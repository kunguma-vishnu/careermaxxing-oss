import type { createClient } from '@/lib/supabase/server';

/**
 * Append-only credit ledger. Records every credit spend so History can show
 * how credits were spent even for actions whose generated content is stored as
 * a single upsert row (LinkedIn & Job Portals, Portfolio) and thus overwritten
 * on regeneration. Best-effort: a ledger write must never fail the request.
 *
 * Per-run actions (Job Scan, Profile analysis, Prep Guide, Create resume)
 * already keep one row per run, so they don't need the ledger — but nothing
 * stops logging them here later if we want one unified source.
 */
export async function logCreditEvent(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  event: { action: string; label: string; amount: number; meta?: Record<string, unknown> }
): Promise<void> {
  try {
    await supabase.from('credit_events').insert({
      user_id: userId,
      action: event.action,
      label: event.label,
      amount: event.amount,
      meta: event.meta ?? null,
    });
  } catch (err) {
    console.error('logCreditEvent failed (non-fatal):', err);
  }
}
