/**
 * Race a promise against a timeout so a route can ALWAYS return a clean JSON
 * response within its own deadline, instead of running until Vercel's
 * platform-level `maxDuration` kills the function outright.
 *
 * Why this matters: a killed serverless function returns a plain-text/HTML
 * gateway error, not JSON. Client code that does `await res.json()` then
 * throws, and if that throw isn't caught, any `setBusy(null)` scheduled
 * after it never runs — the UI is left showing "Analyzing…" forever. Racing
 * against an internal timeout (comfortably under `maxDuration`) means the
 * route's own try/catch gets a chance to run, refund credits if needed, and
 * return a real error payload before the platform ever steps in.
 *
 * Note: this does not abort the underlying work (unpdf/model calls don't
 * expose a cancellation hook here) — it just guarantees the HTTP response
 * itself is not left hanging past a known bound.
 */
export class TimeoutError extends Error {
  constructor(message = 'Operation timed out') {
    super(message);
    this.name = 'TimeoutError';
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, message?: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(message)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}
