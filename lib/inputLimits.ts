/**
 * Server-side input-size guardrails for Interview Prep generation
 * (app/api/teach/route.ts). These sit IN FRONT OF lib/ai.ts's own `clip()` —
 * `clip()` protects the model call itself (truncates to a bounded prompt);
 * this protects the route from an obviously abusive payload before it's even
 * read into a prompt (wasted DB read, wasted CPU building the request).
 *
 * Not a quality knob: normal resumes/job descriptions are always far under
 * this ceiling, so legitimate generations are never truncated or degraded by
 * this check — it only rejects payloads far outside anything a real resume
 * or job posting could be.
 */

/** Comfortably above any real resume/job description (a few thousand words); anything past this is not a legitimate document. */
export const MAX_RAW_TEXT_CHARS = 200_000;

export interface PayloadSizeCheck {
  ok: boolean;
  reason?: string;
}

export function checkPayloadSize(resumeText: string, jobText: string): PayloadSizeCheck {
  if (resumeText.length > MAX_RAW_TEXT_CHARS) {
    return { ok: false, reason: 'Resume text is too large to process.' };
  }
  if (jobText.length > MAX_RAW_TEXT_CHARS) {
    return { ok: false, reason: 'Job description text is too large to process.' };
  }
  return { ok: true };
}
