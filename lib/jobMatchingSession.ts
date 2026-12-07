/**
 * Client-side persistence for the /job-matching workspace — survives a page
 * navigation or reload without re-running any AI call or spending another
 * credit. Deliberately stores ONLY small identifiers plus whatever raw text
 * the user has already typed for a job not yet submitted — never generated
 * content (Job Match result, resumes, Interview Prep), which always comes
 * back from the database as the source of truth via GET /api/job-session
 * (see that route and components/JobMatching.tsx). Never stores API keys,
 * credentials, or any other sensitive data.
 */

const STORAGE_KEY = 'careermaxxing:job-matching-session';

/** A JD paste this long is already an outlier; capped so a runaway paste can't bloat localStorage indefinitely. */
const MAX_MANUAL_TEXT_CHARS = 20_000;

export interface JobMatchingSession {
  /** The profile resume active when this session was last saved — used only to notice a resume change, never to render a "selected resume" UI (there's exactly one, the profile's latest). */
  resumeId?: string;
  /** Set once a job posting has been fetched/pasted and saved. */
  jobDescriptionId?: string;
  /** Set once a Job Match has completed for jobDescriptionId. */
  matchRunId?: string;
  /** Unsaved job-input, persisted only until jobDescriptionId is set. */
  jobUrl?: string;
  manualMode?: boolean;
  manualText?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

/** Never throws — a parse/storage failure degrades to an empty session rather than breaking the page. */
export function readJobMatchingSession(): JobMatchingSession {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    const out: JobMatchingSession = {};
    if (typeof parsed.resumeId === 'string') out.resumeId = parsed.resumeId;
    if (typeof parsed.jobDescriptionId === 'string') out.jobDescriptionId = parsed.jobDescriptionId;
    if (typeof parsed.matchRunId === 'string') out.matchRunId = parsed.matchRunId;
    if (typeof parsed.jobUrl === 'string') out.jobUrl = parsed.jobUrl;
    if (typeof parsed.manualMode === 'boolean') out.manualMode = parsed.manualMode;
    if (typeof parsed.manualText === 'string') out.manualText = parsed.manualText;
    return out;
  } catch {
    return {};
  }
}

/** Never throws — localStorage can fail (quota, private browsing); persistence is best-effort and must never break the page. */
export function writeJobMatchingSession(session: JobMatchingSession): void {
  if (typeof window === 'undefined') return;
  try {
    const safe: JobMatchingSession = {
      ...(session.resumeId ? { resumeId: session.resumeId } : {}),
      ...(session.jobDescriptionId ? { jobDescriptionId: session.jobDescriptionId } : {}),
      ...(session.matchRunId ? { matchRunId: session.matchRunId } : {}),
      ...(session.jobUrl ? { jobUrl: session.jobUrl } : {}),
      ...(session.manualMode ? { manualMode: session.manualMode } : {}),
      ...(session.manualText ? { manualText: session.manualText.slice(0, MAX_MANUAL_TEXT_CHARS) } : {}),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch {
    /* best-effort only */
  }
}

/** "Clear and Try Next Job" — wipes the entire persisted workspace. Never touches any database row/credit. */
export function clearJobMatchingSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* best-effort only */
  }
}

/**
 * A persisted matchRunId/jobDescriptionId turned out to be stale (the record
 * was deleted, ownership check failed, or the restored result was malformed)
 * — drop only those two fields so the page falls back to a fresh workspace,
 * without discarding unsaved jobUrl/manualText the user might separately be
 * composing (in practice these are mutually exclusive: a match only exists
 * once a job was already submitted).
 */
export function clearStaleMatchIdentifiers(): void {
  const current = readJobMatchingSession();
  writeJobMatchingSession({ ...current, matchRunId: undefined, jobDescriptionId: undefined });
}
