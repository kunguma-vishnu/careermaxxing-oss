import { createServiceClient } from '@/lib/supabase/server';

/**
 * Per-user/per-operation request throttle, backed by rate_limit_hits
 * (supabase/2026-07-19-protection-batch.sql). Protects against a client
 * hammering an AI-triggering route (buggy retry loop, scripted abuse) —
 * NOT a substitute for the duplicate-request/idempotency locks on
 * individual routes, which prevent a single double-click from double-
 * charging. This is a courtesy ceiling on top of that: "no legitimate user
 * needs N of this action per window."
 *
 * Best-effort and fails OPEN: if the count/insert itself fails (DB hiccup),
 * the request is allowed rather than blocked — a broken rate limiter must
 * never take the product down, matching trackServerEvent's convention.
 */

export interface RateLimitConfig {
  windowSeconds: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  /** Only set when !allowed — how long until the window rolls off. */
  retryAfterSeconds?: number;
}

/** Standard per-route limits (per user). See docs/CAREERMAXXING_MASTER_CONTEXT.md's protection-batch discussion for rationale on each number. */
export const RATE_LIMITS: Record<string, RateLimitConfig> = {
  audit: { windowSeconds: 600, maxRequests: 5 }, // 10 min
  match: { windowSeconds: 600, maxRequests: 10 },
  teach: { windowSeconds: 900, maxRequests: 5 }, // 15 min — heaviest single call
  roadmap: { windowSeconds: 600, maxRequests: 3 }, // 30-day cooldown is the real guard; this just stops rapid resubmits
  project_block: { windowSeconds: 600, maxRequests: 5 },
  portfolio: { windowSeconds: 600, maxRequests: 5 },
  // Free template/photo-only "Apply changes" (no AI, no credit) — capped
  // separately from the paid `portfolio` regenerate limit above, which stays
  // untouched. 1 per rolling 24h is the actual guard here, not rapid-resubmit
  // protection.
  portfolio_apply: { windowSeconds: 24 * 60 * 60, maxRequests: 1 },
  rewrite: { windowSeconds: 600, maxRequests: 8 },
  // Guided "No Resume" intake generation — credit-free and deliberately
  // unlimited by product design (see lib/ai.ts's runIntakeResume), so this
  // is a pure abuse ceiling, not a usage limit: generous enough for a real
  // candidate to iterate on their answers several times in one sitting.
  resume_intake: { windowSeconds: 600, maxRequests: 10 },
  // Site-content publish (app/api/admin/content PATCH). Not abuse protection
  // so much as a ceiling on Vercel build minutes — every publish triggers a
  // full rebuild. See docs/plans/SITE_CONTENT_SYSTEM_PLAN.md section 4.3.
  content_publish: { windowSeconds: 3600, maxRequests: 10 },
};

export async function checkRateLimit(
  userId: string,
  operation: string,
  { windowSeconds, maxRequests }: RateLimitConfig
): Promise<RateLimitResult> {
  try {
    const supabase = createServiceClient();
    const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
    const { count, error } = await supabase
      .from('rate_limit_hits')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('operation', operation)
      .gte('created_at', since);
    if (error) {
      console.error('checkRateLimit count failed (failing open):', error);
      return { allowed: true };
    }
    if ((count ?? 0) >= maxRequests) {
      return { allowed: false, retryAfterSeconds: windowSeconds };
    }
    // Record this request as counting toward the window. Non-fatal if it
    // fails — worst case, one request under-counts and the window is
    // slightly more permissive than configured.
    const { error: insertError } = await supabase
      .from('rate_limit_hits')
      .insert({ user_id: userId, operation });
    if (insertError) console.error('checkRateLimit insert failed (non-fatal):', insertError);
    return { allowed: true };
  } catch (err) {
    console.error('checkRateLimit failed (failing open):', err);
    return { allowed: true };
  }
}
