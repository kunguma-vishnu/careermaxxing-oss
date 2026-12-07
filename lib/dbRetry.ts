/**
 * Retry a single-row Supabase read that a transient failure (cold start,
 * connection-pool congestion, network blip, brief RLS hiccup) would otherwise
 * turn into a silently wrong "no row" result.
 *
 * This exists for exactly one hazard class: a `.maybeSingle()` lookup whose
 * absence drives a create-vs-reuse or free-vs-paid decision. There, a failed
 * read that comes back as `data: null` is indistinguishable from "this user
 * genuinely has no row yet", so the caller would misprice a paid regenerate as
 * a free first-create, mint a brand-new slug/identity, and overwrite the
 * existing row — with no signal that anything went wrong. Retrying turns an
 * almost-always-transient blip into a correct read; only a persistent failure
 * surfaces as an error the caller can stop on.
 *
 * Every call site runs this BEFORE any AI or credit step, so retrying costs
 * nothing but latency, and the latency is bounded (default: two retries at
 * ~250ms then ~500ms → ≤~750ms of added wait) so a real outage fails fast
 * rather than hanging the request. On success it returns immediately.
 *
 * It never throws: a thrown rejection from the query is caught and treated the
 * same as an `{ error }` result, so callers only ever branch on the returned
 * `error` field.
 */

export interface RetryResult<T> {
  data: T | null;
  error: unknown;
}

export interface RetryOptions {
  /** Short description of the lookup, for the retry/failure logs. */
  label: string;
  /** Total tries, including the first. Default 3 (i.e. up to 2 retries). */
  attempts?: number;
  /** First backoff delay in ms; each retry doubles it. Default 250. */
  baseDelayMs?: number;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * PostgREST PGRST303 "JWT issued at future": clock skew inside Supabase's own
 * infrastructure — the auth server that mints an access token (typically via
 * the middleware's token refresh moments before a page render) runs slightly
 * ahead of the PostgREST clock that validates it, so a just-minted token's
 * `iat` is "in the future". Confirmed in production 2026-08-24: a token
 * refreshed by the Vercel middleware at 09:43:20 was rejected by PostgREST at
 * 09:43:21, and all three default retries failed because they span only
 * ~750ms — inside the skew window. Unlike other transient failures, this one
 * deterministically HEALS with wall-clock time (the token becomes valid once
 * the validating clock catches up), so it gets a longer schedule below
 * instead of the default 250/500ms. Matched on the message, not the bare
 * PGRST303 code — PGRST303 also covers "JWT expired", which only gets MORE
 * expired by waiting.
 */
export function isJwtClockSkewError(error: unknown): boolean {
  const e = error as { message?: unknown } | null;
  return !!e && typeof e.message === 'string' && e.message.toLowerCase().includes('jwt issued at future');
}

/** Retry delays for the clock-skew class: last attempt lands ~6s after the first. */
const JWT_SKEW_DELAYS_MS = [2000, 4000];

export async function selectSingleWithRetry<T>(
  run: () => PromiseLike<RetryResult<T>>,
  opts: RetryOptions
): Promise<RetryResult<T>> {
  const attempts = Math.max(1, opts.attempts ?? 3);
  const baseDelayMs = opts.baseDelayMs ?? 250;

  let result: RetryResult<T> = { data: null, error: new Error('query never ran') };
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      result = await run();
    } catch (err) {
      // A rejected query (network-level) is the same recoverable case as a
      // returned error — normalize it so callers only inspect `error`.
      result = { data: null, error: err };
    }
    if (!result.error) return result;

    if (attempt < attempts) {
      const delay = isJwtClockSkewError(result.error)
        ? JWT_SKEW_DELAYS_MS[Math.min(attempt - 1, JWT_SKEW_DELAYS_MS.length - 1)]
        : baseDelayMs * 2 ** (attempt - 1); // 250, 500, ...
      console.warn(
        `[dbRetry] ${opts.label} failed (attempt ${attempt}/${attempts}) — retrying in ${delay}ms:`,
        result.error
      );
      await sleep(delay);
    }
  }

  console.error(`[dbRetry] ${opts.label} failed after ${attempts} attempts:`, result.error);
  return result;
}
