import { trackServerEvent } from '@/lib/analytics/server';
import { createServiceClient } from '@/lib/supabase/server';
import { USD_TO_INR } from '@/lib/pricing';
import type { UsageInfo } from '@/lib/ai';

/**
 * AI token/cost/fallback usage tracking, called from every AI-triggering
 * route (audit, match, teach, roadmap's 3 model calls, project-block,
 * portfolio, both rewrite variants — see each route's call sites).
 * Two destinations:
 *
 *  1. analytics_events (supabase/2026-07-10-analytics-events.sql) via
 *     trackServerEvent, as an `ai_usage_recorded` event — the original
 *     destination, kept for the admin-analytics allowlist/funnel tooling
 *     that already reads it (see lib/aiTelemetry.ts's logAITelemetry for the
 *     companion operational retry/latency signal this complements).
 *  2. ai_usage (supabase/2026-07-19-protection-batch.sql) — a durable,
 *     directly-queryable per-call row (not buried in a jsonb metadata
 *     blob), added specifically so per-feature/provider/model cost history
 *     exists before an admin dashboard is built. Service-role write, same
 *     access pattern as analytics_events (RLS enabled, zero policies).
 *
 * Never store: full resume content, full job description, full generated
 * content, prompts, or API keys — only counts/labels, enforced again by
 * lib/analytics/sanitize.ts's allowlist on the way into analytics_events.
 *
 * Metadata key naming note: lib/analytics/sanitize.ts drops any key
 * containing "token" (a deliberate secret-leak guard). Token counts are
 * therefore recorded under "usage_input_units" / "usage_output_units"
 * instead of the more obvious "*_tokens" names in the analytics_events path;
 * ai_usage's own columns are named input_tokens/output_tokens directly since
 * that sanitizer never runs against it.
 *
 * Pricing below is an ILLUSTRATIVE ESTIMATE (per-1K-token USD rates), not
 * invoiced pricing — flagged via `usage_is_estimate` on every event. Update
 * PRICING_USD_PER_1K if real negotiated/billed rates differ (never record a
 * zero cost when usage is known and pricing configuration exists).
 * cost_inr on the ai_usage row is derived from cost_usd_total via
 * lib/pricing.ts's USD_TO_INR — same "illustrative, not invoiced" caveat.
 */

const PRICING_USD_PER_1K: Record<string, { input: number; output: number }> = {
  'gemini-3.6-flash': { input: 0.0003, output: 0.0025 },
};

export interface AIUsageEvent {
  userId: string;
  feature:
    | 'match'
    | 'rewrite'
    | 'target_state_resume'
    | 'interview_prep'
    | 'audit'
    | 'audit_bullet_topup'
    | 'roadmap_strategy'
    | 'roadmap_interview'
    | 'roadmap_project'
    | 'project_block'
    | 'portfolio'
    | 'linkedin_optimize'
    | 'portals_optimize'
    | 'structure'
    | 'resume_intake'
    | 'diagrams';
  /** match_run_id / resume_rewrites id / teach_run id — whichever applies to this feature. */
  runId?: string;
  /** The provider/model that WOULD have been tried first (providers[0] from complexFeatureProviders()) — e.g. 'gemini' / 'gemini-3.6-flash'. */
  primaryProvider: string;
  primaryModel: string;
  /** The provider/model that ACTUALLY served the request (may equal primary, or be the fallback). */
  provider: string;
  model: string;
  /** Total attempts made across ALL providers (sum, not per-provider) — an accurate retry count. */
  attempt: number;
  fallbackUsed: boolean;
  /** The AIFailureCategory that triggered failover — set only when fallbackUsed. */
  fallbackReason?: string;
  usage?: UsageInfo;
  success: boolean;
  errorCategory?: string;
  durationMs: number;
}

/** Rounds to 6 decimal places — USD estimates for a single call are fractions of a cent. */
function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export async function logAIUsage(event: AIUsageEvent): Promise<void> {
  const pricing = PRICING_USD_PER_1K[event.model];
  const hasUsage = !!event.usage && (event.usage.input_tokens != null || event.usage.output_tokens != null);
  const inputUnits = event.usage?.input_tokens ?? 0;
  const outputUnits = event.usage?.output_tokens ?? 0;
  const costInput = pricing ? round6((inputUnits / 1000) * pricing.input) : 0;
  const costOutput = pricing ? round6((outputUnits / 1000) * pricing.output) : 0;
  const costTotal = round6(costInput + costOutput);
  const isEstimate = !hasUsage || !pricing;

  try {
    // Full detail, never key-count-limited (unlike the persisted metadata
    // below) — still never includes the resume, the job description, the
    // system/user instructions given to the model, generated output, or
    // API keys — only counts/labels/categories.
    console.log(
      '[ai_usage]',
      JSON.stringify({
        feature: event.feature,
        run_id: event.runId ?? null,
        primary_provider: event.primaryProvider,
        primary_model: event.primaryModel,
        provider: event.provider,
        model: event.model,
        attempt: event.attempt,
        fallback_used: event.fallbackUsed,
        fallback_reason: event.fallbackReason ?? null,
        input_tokens: inputUnits,
        output_tokens: outputUnits,
        cost_input_usd: costInput,
        cost_output_usd: costOutput,
        cost_usd_total: costTotal,
        is_estimate: isEstimate,
        duration_ms: event.durationMs,
        success: event.success,
        error_category: event.errorCategory ?? null,
      })
    );
  } catch {
    // Logging must never break the calling request.
  }

  // Durable, directly-queryable history — see this file's top doc comment.
  // Best-effort: never let a logging failure break the calling request.
  // Runs BEFORE the analytics_events path so the durable row never depends
  // on trackServerEvent/sanitizeMetadata completing without throwing.
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from('ai_usage').insert({
      user_id: event.userId,
      operation: event.feature,
      provider: event.provider,
      model: event.model,
      input_tokens: event.usage?.input_tokens ?? null,
      output_tokens: event.usage?.output_tokens ?? null,
      attempt_count: event.attempt,
      status: event.success ? 'success' : 'failure',
      cost_usd: hasUsage ? costTotal : null,
      cost_inr: hasUsage ? round6(costTotal * USD_TO_INR) : null,
    });
    if (error) console.error('ai_usage insert failed (non-fatal):', error);
  } catch (err) {
    console.error('ai_usage insert failed (non-fatal):', err);
  }

  // Awaited — see lib/analytics/server.ts's doc comment on why an
  // un-awaited insert can be lost once a serverless response returns.
  //
  // Exactly 12 keys (sanitizeMetadata's MAX_KEYS cap — see
  // lib/analytics/sanitize.ts): primary_provider/primary_model let a query
  // distinguish the intended route from the one that served it without
  // needing the fuller console.log line. cost is combined into one
  // cost_usd_total (rather than a separate input/output split) and
  // usage_is_estimate is dropped from the persisted row specifically to
  // stay within the cap — both remain in the console.log above in full.
  await trackServerEvent({
    eventName: 'ai_usage_recorded',
    userId: event.userId,
    action: event.feature,
    status: event.success ? 'success' : (event.errorCategory ?? 'failure'),
    metadata: {
      run_id: event.runId ?? '',
      primary_provider: event.primaryProvider,
      primary_model: event.primaryModel,
      provider: event.provider,
      model: event.model,
      attempt: event.attempt,
      fallback_used: event.fallbackUsed,
      fallback_reason: event.fallbackReason ?? '',
      usage_input_units: inputUnits,
      usage_output_units: outputUnits,
      cost_usd_total: costTotal,
      duration_ms: event.durationMs,
    },
  });
}
