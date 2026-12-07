/**
 * Server-side-only AI call telemetry. Deliberately narrow schema: every
 * field is operational metadata (which provider/model, how many attempts,
 * how long, what failed). Never add a field carrying resume text, job
 * description text, prompts, PII (email/phone), API keys, or raw provider
 * response bodies — check any new field against that list before adding it.
 *
 * Logs go to stdout (Vercel function logs) as a single JSON line prefixed
 * `[ai_telemetry]` so they're greppable without a dedicated log pipeline.
 * No analytics dashboard consumes this yet (out of scope for this change).
 */

import { trackServerEvent } from '@/lib/analytics/server';
import { currentAITelemetryUserId } from '@/lib/aiTelemetryContext';

export type AITelemetryStatus = 'success' | 'failure';

export interface AITelemetryEvent {
  operation: string;
  provider: string;
  model: string;
  attempt_count: number;
  latency_ms: number;
  final_status: AITelemetryStatus;
  failure_category?: string;
  provider_status_code?: number;
  retryable?: boolean;
  fallback_used: boolean;
}

export async function logAITelemetry(event: AITelemetryEvent): Promise<void> {
  try {
    console.log('[ai_telemetry]', JSON.stringify(event));
  } catch {
    // Telemetry must never break the calling request.
  }

  // Best-effort analytics mirror of the same event (Phase 1 funnel work).
  // Additive only — does not change what's logged above or anything in
  // lib/aiRetry.ts's control flow. Same narrow, PII-free fields as the
  // console log. trackServerEvent swallows its own errors, so this can
  // never reject; it's awaited (rather than fire-and-forget) because in a
  // serverless function an un-awaited insert can be cut off when the
  // response returns and the execution context is frozen — see the doc
  // comment on trackServerEvent in lib/analytics/server.ts.
  try {
    // Bound per-request by each AI route (lib/aiTelemetryContext.ts) — this
    // is the only identity available here, since the retry loops that call
    // this function never see the signed-in user directly. Null outside a
    // bound request, matching the events' historical shape.
    const userId = currentAITelemetryUserId();
    const metadata = {
      operation: event.operation,
      provider: event.provider,
      model: event.model,
      attempt_count: event.attempt_count,
      latency_ms: event.latency_ms,
    };
    if (event.final_status === 'failure') {
      await trackServerEvent({
        eventName: 'ai_provider_failed',
        userId,
        action: event.operation,
        status: event.failure_category,
        metadata: {
          ...metadata,
          provider_status_code: event.provider_status_code ?? '',
          retryable: event.retryable ?? false,
        },
      });
    }
    // attempt_count > 1 means at least one retry happened before landing on
    // this outcome (success or failure) — fire regardless of which.
    if (event.attempt_count > 1) {
      await trackServerEvent({ eventName: 'ai_provider_retried', userId, action: event.operation, status: event.final_status, metadata });
    }
  } catch {
    // Analytics must never break the calling request.
  }
}
