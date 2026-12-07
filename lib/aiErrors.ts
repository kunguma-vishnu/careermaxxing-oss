/**
 * Normalized AI/provider error taxonomy.
 *
 * The provider call site in lib/ai.ts (Gemini REST) throws an AIError with
 * one of the categories below instead of a raw provider error, so
 * lib/aiRetry.ts and route catch blocks can reason about failures the same
 * way everywhere.
 *
 * Safety note: `message` on an AIError may carry a short, truncated slice of
 * a provider error body (status text, quota description, auth failure text)
 * for server-side logs / DEBUG_ERRORS (see lib/debug.ts). Provider error
 * bodies describe the REQUEST's metadata (rate limits, auth, schema
 * violations) — not the resume/job text we sent — so this is safe as long as
 * callers only pass provider-generated error text here, never user input.
 * `publicMessage` is the only field that should ever reach a client response
 * by default; it never contains provider internals.
 */

export type AIFailureCategory =
  | 'rate_limited'
  | 'provider_unavailable'
  | 'provider_timeout'
  | 'network_error'
  | 'invalid_request'
  | 'auth_error'
  | 'safety_blocked'
  | 'context_too_large'
  | 'malformed_response'
  | 'schema_mismatch'
  | 'truncated_response'
  | 'unknown_provider_error';

/**
 * Categories a bounded retry is allowed to act on (lib/aiRetry.ts). Everything
 * else is treated as permanent — retrying it either can't succeed (auth,
 * invalid request, context too large, safety block) or would silently mask a
 * bug (unknown_provider_error, kept non-retryable deliberately: better to
 * surface an unrecognized failure than spend an extra model call guessing).
 *
 * `malformed_response` IS retryable: a model occasionally returns
 * empty/truncated JSON (e.g. cut off by a token limit), and a fresh
 * generation attempt often succeeds where the first didn't (this mirrors the
 * pre-existing single-retry behavior for bad JSON, now folded into the same
 * bounded attempt budget instead of an unconditional extra call).
 *
 * `schema_mismatch` is deliberately NOT retryable — a response the provider
 * considered COMPLETE (no truncation, no empty candidate) but that still
 * doesn't parse as/match the expected JSON shape is a deterministic modeling
 * failure, not a temporary provider outage; retrying it inside the same
 * bounded-attempt budget as a real outage would burn attempts (and, for
 * Gemini specifically, free-tier quota) on a failure a retry is unlikely to
 * fix. See lib/ai.ts's Gemini branch of complete() for where this is raised.
 *
 * `truncated_response` IS retryable: a response cut off by the provider's own
 * token limit (Gemini finishReason MAX_TOKENS) is NEVER accepted as a
 * complete result, regardless of whether the partial JSON happens to still
 * parse — see lib/ai.ts's complete(), which throws this instead of returning
 * the partial text. A fresh attempt may simply not truncate next time — this is the fix for a
 * production incident where a truncated Gemini response was silently
 * accepted and stored, with resume_positioning_potential/
 * capability_potential_after_proof both silently defaulting to
 * current_evidence_score (58/58/58) once the truncation dropped those
 * fields from the "successfully parsed" JSON.
 */
const RETRYABLE_CATEGORIES: ReadonlySet<AIFailureCategory> = new Set<AIFailureCategory>([
  'rate_limited',
  'provider_unavailable',
  'provider_timeout',
  'network_error',
  'malformed_response',
  'truncated_response',
]);

const DEFAULT_PUBLIC_MESSAGE =
  "It's not you. Our service is temporarily failing. Please try again in a few minutes.";

export class AIError extends Error {
  readonly category: AIFailureCategory;
  readonly retryable: boolean;
  readonly statusCode?: number;
  readonly retryAfterMs?: number;
  /** Safe to show a user as-is; never contains provider internals or secrets. */
  readonly publicMessage: string;

  constructor(opts: {
    category: AIFailureCategory;
    message: string;
    statusCode?: number;
    retryAfterMs?: number;
    publicMessage?: string;
    cause?: unknown;
    /**
     * Overrides the category-derived `retryable` default for this ONE error
     * instance, without changing the category's global default for every
     * other caller. Used sparingly — e.g. `roadmap_strategy` rethrows a
     * caught `truncated_response` with `retryableOverride: false` because it
     * deliberately does not implement a higher-output-cap retry (see
     * lib/ai.ts's runRoadmapStrategy), so retrying at the same fixed cap
     * would just burn attempts on a guaranteed repeat truncation. Every
     * other `truncated_response` throw site is unaffected and stays
     * retryable via the category default below.
     */
    retryableOverride?: boolean;
  }) {
    super(opts.message, opts.cause !== undefined ? { cause: opts.cause } : undefined);
    this.name = 'AIError';
    this.category = opts.category;
    this.statusCode = opts.statusCode;
    this.retryAfterMs = opts.retryAfterMs;
    this.retryable = opts.retryableOverride ?? RETRYABLE_CATEGORIES.has(opts.category);
    this.publicMessage = opts.publicMessage ?? DEFAULT_PUBLIC_MESSAGE;
  }
}

export function isAIError(err: unknown): err is AIError {
  return err instanceof AIError;
}

/** Wrap an unexpected non-AIError throw (a bug, a truly unrecognized failure) safely. */
export function toAIError(err: unknown): AIError {
  if (isAIError(err)) return err;
  const message = err instanceof Error ? err.message : String(err);
  return new AIError({ category: 'unknown_provider_error', message });
}

/** Classify an HTTP failure from the Gemini REST API by status + a short body snippet. */
export function classifyHttpFailure(status: number, bodySnippet: string): AIFailureCategory {
  const text = bodySnippet.toLowerCase();
  if (status === 429) return 'rate_limited';
  if (status === 401 || status === 403) return 'auth_error';
  if (status >= 500) return 'provider_unavailable';
  if (status >= 400) {
    if (/context length|maximum context|too many tokens|token limit|input is too long|reduce the length/.test(text)) {
      return 'context_too_large';
    }
    if (/safety|blocked|content policy|content filter/.test(text)) {
      return 'safety_blocked';
    }
    return 'invalid_request'; // permanent 4xx, not 429
  }
  return 'unknown_provider_error';
}

/** Parse a `Retry-After` header (seconds or HTTP-date form) into a millisecond delay. */
/**
 * Parse Google's `google.rpc.RetryInfo` retryDelay (e.g. `"retryDelay": "13s"`,
 * fractional `"1.5s"` also occurs) out of a 429 response body. Google's
 * Gemini/Vertex 429s routinely OMIT the Retry-After header (verified in the
 * 2026-07-25 project-block incident) but embed this in `error.details` —
 * without it the backoff has no provider signal at all. Regex over the raw
 * body text rather than JSON.parse: the body may be truncated or non-JSON,
 * and this must never throw on garbage.
 */
export function parseGoogleRetryDelayMs(body: string | null | undefined): number | undefined {
  if (!body) return undefined;
  const m = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (!m) return undefined;
  const seconds = Number(m[1]);
  return Number.isFinite(seconds) ? Math.max(0, Math.round(seconds * 1000)) : undefined;
}

export function parseRetryAfterMs(headerValue: string | null | undefined): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue);
  if (!Number.isNaN(seconds)) return Math.max(0, seconds * 1000);
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) return Math.max(0, dateMs - Date.now());
  return undefined;
}
