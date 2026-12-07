import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Request-scoped user identity for AI telemetry events.
 *
 * lib/aiRetry.ts fires `ai_provider_failed` / `ai_provider_retried` (via
 * lib/aiTelemetry.ts) from inside the retry loops, which know nothing about
 * the signed-in user — so every one of those events historically landed with
 * user_id null, unlike the route-fired failure events (credit_spend_failed
 * etc.) that pass userId directly. Threading a userId parameter down through
 * every runX() signature in lib/ai.ts would touch dozens of functions;
 * instead, each AI route binds the authenticated user here once, right after
 * its auth check, and logAITelemetry reads it back.
 *
 * `enterWith()` binds the value to the CURRENT async execution context:
 * every subsequent await in the same request (including the telemetry calls
 * deep inside lib/aiRetry.ts) sees it, while concurrent requests each keep
 * their own value — unlike a module-level variable, which would leak across
 * overlapping requests. Node-runtime only (`node:async_hooks`), which every
 * AI route already declares via `export const runtime = 'nodejs'`.
 */
const aiTelemetryUserStore = new AsyncLocalStorage<{ userId: string }>();

/** Call once per request, right after auth — see the module doc comment. */
export function bindAITelemetryUser(userId: string): void {
  aiTelemetryUserStore.enterWith({ userId });
}

/** The user bound to the current request, or null outside any bound request. */
export function currentAITelemetryUserId(): string | null {
  return aiTelemetryUserStore.getStore()?.userId ?? null;
}
