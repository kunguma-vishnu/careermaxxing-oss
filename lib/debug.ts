/**
 * Opt-in error diagnostics.
 *
 * By default the API returns friendly, generic error messages to the browser
 * (e.g. "The audit failed. Run it again.") while the real cause is only in the
 * server logs via console.error. That's right for production, but painful when
 * you're trying to figure out WHY a request failed.
 *
 * Set the env var DEBUG_ERRORS=1 (in Vercel → Project → Settings → Environment
 * Variables, then redeploy) to also include a `detail` field in error JSON
 * responses, carrying the underlying error message — e.g.
 *   { "error": "The audit failed. Run it again.",
 *     "detail": "Gemini API 429: ... RESOURCE_EXHAUSTED" }
 * Read it in the browser DevTools → Network tab → the failing request →
 * Response. Turn it back off (delete the var / set to 0) when you're done.
 */
export const DEBUG_ERRORS = process.env.DEBUG_ERRORS === '1';

export function errorDetail(err: unknown): string {
  if (err instanceof Error) return err.message;
  try {
    return typeof err === 'string' ? err : JSON.stringify(err);
  } catch {
    return 'unknown error';
  }
}

/**
 * Merge a `detail` field (the real error message) into an error payload, but
 * only when DEBUG_ERRORS is enabled. Use in route catch blocks:
 *   return NextResponse.json(withDetail({ error: 'The audit failed.' }, err), { status: 502 });
 */
export function withDetail<T extends Record<string, unknown>>(
  payload: T,
  err: unknown
): T & { detail?: string } {
  return DEBUG_ERRORS ? { ...payload, detail: errorDetail(err) } : payload;
}
