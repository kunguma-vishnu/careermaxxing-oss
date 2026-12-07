import { AIError, toAIError } from './aiErrors';
import { logAITelemetry } from './aiTelemetry';

/** Initial attempt + 2 retries, per the reliability spec. */
const MAX_ATTEMPTS = 3;

const BASE_DELAY_MS = 400;
/** Cap on computed exponential backoff (excludes an explicit Retry-After). */
const MAX_BACKOFF_DELAY_MS = 4000;
/**
 * Rate limits get their own, slower schedule (2026-07-26, after a real
 * Gemini 429 on project-block generation was retried once after only 390ms
 * — well inside the same rate-limit window — and then failed outright).
 * A 429 is the provider saying "too many requests per unit time": a
 * sub-second retry is close to guaranteed to hit the same window, so the
 * base delay starts at 2s (≈2s → ≈4s → ≈8s with the same full jitter),
 * and rate-limited failures are allowed up to RATE_LIMIT_MAX_ATTEMPTS
 * total attempts even when the caller lowered `maxAttempts` — those lower
 * caps (runAudit/runMatch's 2, the roadmap blueprint/block calls' 2) were
 * reasoned about DETERMINISTIC failures (same broken output every attempt),
 * a rationale that doesn't apply to a transient 429. Worst-case added wait
 * ≈2+4+8 = ~14s, comfortably inside every AI route's maxDuration (120s+).
 * An explicit provider signal (Retry-After header or Google's RetryInfo
 * retryDelay) still takes precedence, capped by MAX_RETRY_AFTER_MS.
 */
const RATE_LIMIT_BASE_DELAY_MS = 2000;
const RATE_LIMIT_MAX_BACKOFF_DELAY_MS = 8000;
const RATE_LIMIT_MAX_ATTEMPTS = 4;
/**
 * Cap on how long we'll honor a provider's Retry-After header. Providers can
 * ask for long waits (e.g. daily-quota resets); honoring that verbatim could
 * blow a route's `maxDuration` budget with nothing to show for it. Capping
 * still respects the signal ("back off"), just not indefinitely.
 */
const MAX_RETRY_AFTER_MS = 8000;

function computeDelayMs(attempt: number, retryAfterMs?: number, rateLimited = false): number {
  if (typeof retryAfterMs === 'number' && Number.isFinite(retryAfterMs)) {
    return Math.min(retryAfterMs, MAX_RETRY_AFTER_MS);
  }
  const base = rateLimited ? RATE_LIMIT_BASE_DELAY_MS : BASE_DELAY_MS;
  const maxCap = rateLimited ? RATE_LIMIT_MAX_BACKOFF_DELAY_MS : MAX_BACKOFF_DELAY_MS;
  const cap = Math.min(maxCap, base * 2 ** (attempt - 1));
  // Full jitter in [50%, 100%] of the cap — avoids thundering-herd retries
  // while still growing with attempt number.
  return Math.round(cap * (0.5 + Math.random() * 0.5));
}

/**
 * The attempt budget an error is judged against: rate-limited failures may
 * use up to RATE_LIMIT_MAX_ATTEMPTS regardless of a caller's lower
 * `maxAttempts` (see the schedule comment above); every other category
 * keeps the caller's cap. A mixed sequence is judged per-error — e.g. with
 * maxAttempts=2: 429 then schema-mismatch stops at the schema failure
 * (attempt 2 ≥ its cap of 2), while 429 → 429 → 429 keeps going to 4.
 */
function attemptCapFor(category: string, maxAttempts: number): number {
  return category === 'rate_limited' ? Math.max(maxAttempts, RATE_LIMIT_MAX_ATTEMPTS) : maxAttempts;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface RetryContext {
  /** Short stable name for the calling runX() function, e.g. 'audit', 'match'. */
  operation: string;
  provider: string;
  model: string;
}

export interface RetryOptions {
  /**
   * Overrides MAX_ATTEMPTS (3) for this call only. Currently only
   * runAudit/runMatch pass 2 — both pin `temperature: 0` for deterministic
   * scoring, which means a malformed/schema-mismatch failure is the SAME
   * broken output every attempt, so a 3rd identical-strategy retry is pure
   * wasted spend, not a real chance at success (unlike a transient
   * rate_limited/provider_unavailable failure, where retrying unchanged is
   * appropriate). Every other caller omits this and keeps 3.
   */
  maxAttempts?: number;
}

/**
 * Bounded retry for a single provider call.
 *
 * Only retries AIErrors whose `retryable` flag is true — rate_limited,
 * provider_unavailable, provider_timeout, network_error, malformed_response
 * (see lib/aiErrors.ts). Auth errors, invalid requests, context-too-large,
 * and safety blocks are re-thrown immediately on the first attempt.
 *
 * `fn` receives the 1-based attempt number so a caller can vary its own
 * behavior per attempt (e.g. runAudit/runMatch raising temperature above 0
 * on a retry, once determinism has already failed to produce valid output —
 * see RetryOptions above). Existing zero-arg callers (`() => Promise<T>`)
 * remain valid without changes — TS allows a function with fewer parameters
 * wherever one with more is expected.
 *
 * IMPORTANT for credit correctness: `fn` must be side-effect-free apart from
 * the provider call + JSON parse/validation (no DB writes, no credit
 * spend/refund, no history rows). Every route in app/api/** spends credits
 * ONCE before calling a runX() function and refunds ONCE in its own catch
 * block if runX() ultimately rejects — retries happening entirely inside
 * runX() (i.e. inside `fn` here) never touch that accounting, so a retried
 * call can only ever result in at most one spend and at most one refund,
 * never a duplicate of either.
 */
export async function withProviderRetry<T>(
  ctx: RetryContext,
  fn: (attempt: number) => Promise<T>,
  opts: RetryOptions = {}
): Promise<T> {
  const startedAt = Date.now();
  const maxAttempts = opts.maxAttempts ?? MAX_ATTEMPTS;

  // No fixed loop bound: the effective cap is per-error-category (see
  // attemptCapFor) — the throw below is the only exit for failures, and
  // every category's cap is finite, so the loop always terminates.
  for (let attempt = 1; ; attempt++) {
    try {
      const result = await fn(attempt);
      await logAITelemetry({
        operation: ctx.operation,
        provider: ctx.provider,
        model: ctx.model,
        attempt_count: attempt,
        latency_ms: Date.now() - startedAt,
        final_status: 'success',
        fallback_used: false,
      });
      return result;
    } catch (err) {
      const aiErr = toAIError(err);
      const isLastAttempt = attempt >= attemptCapFor(aiErr.category, maxAttempts);

      if (!aiErr.retryable || isLastAttempt) {
        await logAITelemetry({
          operation: ctx.operation,
          provider: ctx.provider,
          model: ctx.model,
          attempt_count: attempt,
          latency_ms: Date.now() - startedAt,
          final_status: 'failure',
          failure_category: aiErr.category,
          provider_status_code: aiErr.statusCode,
          retryable: aiErr.retryable,
          fallback_used: false,
        });
        throw aiErr;
      }

      const delay = computeDelayMs(attempt, aiErr.retryAfterMs, aiErr.category === 'rate_limited');
      // Operational log only — category/attempt/delay, never request/response content.
      console.error(
        `[ai_retry] ${ctx.operation} attempt ${attempt}/${attemptCapFor(aiErr.category, maxAttempts)} failed (${aiErr.category}${
          aiErr.statusCode ? ` ${aiErr.statusCode}` : ''
        }), retrying in ${delay}ms`
      );
      await sleep(delay);
    }
  }
}

export interface FallbackRetryContext {
  /** Short stable name for the calling runX() function, e.g. 'teach'. */
  operation: string;
}

/**
 * Outcome of a successful `withProviderFallbackRetry` call — carries enough
 * bookkeeping for the caller to report accurate usage/cost tracking (see
 * lib/aiUsage.ts) without this module needing to know anything about
 * credits, DB rows, or per-feature model names itself.
 */
export interface FallbackOutcome<T> {
  value: T;
  /** The provider that actually produced `value` — the first entry of `providers` unless a fallback occurred. */
  servedProvider: string;
  /** Total attempts made across ALL providers (sum, not per-provider) — an accurate retry count for usage tracking. */
  totalAttempts: number;
  /** True iff `servedProvider` is not `providers[0]` — a fallback to a later provider occurred. */
  fallbackUsed: boolean;
  /** The AIFailureCategory that caused failover to the next provider — set only when fallbackUsed. */
  fallbackReason?: string;
}

/**
 * Bounded retry PLUS provider fallback for a single logical AI call — used
 * by the three "complex" features (Job Match, Tailor-made Resume,
 * Interview Prep — see lib/ai.ts's `complexFeatureProviders`), per the
 * reliability spec's explicit scoping; every other runX() keeps using plain
 * `withProviderRetry` above, unchanged (light features stay single-provider,
 * no fallback).
 *
 * For each provider in `providers` (in order — the caller decides the
 * order, e.g. lib/ai.ts's `complexFeatureProviders()`, which only lists
 * providers with an API key actually set, so an unconfigured provider is
 * never silently used): runs the SAME bounded-retry loop as
 * withProviderRetry (MAX_ATTEMPTS attempts, classified retry, Retry-After
 * honored). If that provider's attempts are exhausted with a RETRYABLE
 * failure and another provider remains, moves on to it — this is the
 * fail-over. A non-retryable failure (auth, invalid request, context-too-
 * large, safety block, schema mismatch) stops immediately without trying
 * further providers, same as within a single provider's own retry loop. If
 * every provider is exhausted, throws the last error with a message naming
 * every provider that was tried (not exposing keys/internals — AIError.message
 * is server-side-only; publicMessage stays generic).
 *
 * Credit-correctness note: identical contract to withProviderRetry — `fn`
 * must be side-effect-free apart from the provider call + parse/validation.
 * The caller spends credits ONCE before this runs and refunds ONCE if it
 * ultimately rejects, regardless of how many providers/attempts were tried
 * inside — a failed attempt followed by a successful one is still
 * exactly ONE resolved call from the caller's point of view, and total
 * exhaustion of every provider is still exactly ONE rejected call.
 */
export async function withProviderFallbackRetry<T>(
  ctx: FallbackRetryContext,
  providers: readonly string[],
  fn: (provider: string, attempt: number) => Promise<T>,
  opts: RetryOptions = {}
): Promise<FallbackOutcome<T>> {
  if (providers.length === 0) {
    throw new AIError({ category: 'auth_error', message: 'No AI provider is configured' });
  }

  const maxAttemptsPerProvider = opts.maxAttempts ?? MAX_ATTEMPTS;
  let lastError: AIError | null = null;
  let totalAttempts = 0;
  let fallbackReason: string | undefined;

  for (let providerIndex = 0; providerIndex < providers.length; providerIndex++) {
    const currentProvider = providers[providerIndex];
    const isLastProvider = providerIndex === providers.length - 1;
    const startedAt = Date.now();

    // Same unbounded-loop-with-per-category-cap shape as withProviderRetry
    // above — the catch block's break/throw paths are the only exits.
    for (let attempt = 1; ; attempt++) {
      totalAttempts++;
      try {
        const result = await fn(currentProvider, attempt);
        await logAITelemetry({
          operation: ctx.operation,
          provider: currentProvider,
          model: currentProvider, // model id isn't known generically here; the route's own aiUsage log carries the real model
          attempt_count: attempt,
          latency_ms: Date.now() - startedAt,
          final_status: 'success',
          fallback_used: providerIndex > 0,
        });
        return {
          value: result,
          servedProvider: currentProvider,
          totalAttempts,
          fallbackUsed: providerIndex > 0,
          fallbackReason,
        };
      } catch (err) {
        const aiErr = toAIError(err);
        lastError = aiErr;
        const isLastAttemptForProvider = attempt >= attemptCapFor(aiErr.category, maxAttemptsPerProvider);

        if (!aiErr.retryable || isLastAttemptForProvider) {
          await logAITelemetry({
            operation: ctx.operation,
            provider: currentProvider,
            model: currentProvider,
            attempt_count: attempt,
            latency_ms: Date.now() - startedAt,
            final_status: 'failure',
            failure_category: aiErr.category,
            provider_status_code: aiErr.statusCode,
            retryable: aiErr.retryable,
            fallback_used: providerIndex > 0,
          });
          break; // stop retrying THIS provider — either permanent, or attempts exhausted
        }

        const delay = computeDelayMs(attempt, aiErr.retryAfterMs, aiErr.category === 'rate_limited');
        console.error(
          `[ai_retry] ${ctx.operation} provider=${currentProvider} attempt ${attempt}/${attemptCapFor(aiErr.category, maxAttemptsPerProvider)} failed (${aiErr.category}${
            aiErr.statusCode ? ` ${aiErr.statusCode}` : ''
          }), retrying in ${delay}ms`
        );
        await sleep(delay);
      }
    }

    // This provider's attempts are exhausted. Only move to the next provider
    // for a retryable-class failure (rate limit, unavailable, timeout,
    // network, malformed) — a permanent failure (auth/invalid/context/safety/
    // schema-mismatch) would fail identically on any other provider, so
    // don't waste a call.
    if (!isLastProvider && lastError?.retryable) {
      fallbackReason = lastError.category;
      console.error(
        `[ai_retry] ${ctx.operation} provider=${currentProvider} exhausted (${lastError.category}) — failing over to ${providers[providerIndex + 1]}`
      );
      continue;
    }
    break;
  }

  throw (
    lastError ??
    new AIError({ category: 'unknown_provider_error', message: `${ctx.operation}: no provider produced a result` })
  );
}
