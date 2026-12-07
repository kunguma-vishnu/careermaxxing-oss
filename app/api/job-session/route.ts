import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const JOB_COLUMNS = 'id, raw_text, title, company, source_url';

interface JobRow {
  id: string;
  raw_text: string;
  title: string | null;
  company: string | null;
  source_url: string | null;
}

interface RewriteRow {
  id: string;
  content: unknown;
  variant: string | null;
  flags: unknown;
  created_at: string;
}

interface TeachRow {
  id: string;
  content: unknown;
  created_at: string;
}

interface MatchRunRow {
  id: string;
  status: string;
  error_message: string | null;
  match_score: number | null;
  summary: string | null;
  rewritten_bullets: unknown;
  analysis: Record<string, unknown> | null;
  resume_id: string;
  job_description_id: string;
}

/** match_runs plus its FK-embedded relations — see MATCH_RUN_WITH_EXTRAS_COLUMNS. Embeds can come back as an object or a one-element array depending on relation cardinality; normalize with `firstOrSelf`. */
interface MatchRunWithExtras extends MatchRunRow {
  job_descriptions: JobRow | JobRow[] | null;
  resume_rewrites: RewriteRow[] | null;
  teach_runs: TeachRow[] | null;
}

const MATCH_RUN_COLUMNS =
  'id, status, error_message, match_score, summary, rewritten_bullets, analysis, resume_id, job_description_id';

// job_descriptions (forward FK: match_runs.job_description_id -> job_descriptions.id),
// resume_rewrites and teach_runs (reverse FK: *.match_run_id -> match_runs.id) are all
// embedded in the SAME request as the match_runs row via PostgREST's FK-based nested
// select — none of them need data other than what's already a column on match_runs, so
// there's no real reason to fetch them as separate round trips.
const MATCH_RUN_WITH_EXTRAS_COLUMNS = `${MATCH_RUN_COLUMNS}, job_descriptions(${JOB_COLUMNS}), resume_rewrites(id, content, variant, flags, created_at), teach_runs(id, content, created_at)`;

/** A single relation embed can come back as an object or a one-element array — normalize either to the object (mirrors app/api/teach/export/route.ts's helper of the same name). */
function firstOrSelf<T>(v: T | T[] | null | undefined): T | null {
  if (Array.isArray(v)) return (v[0] as T) ?? null;
  return (v as T) ?? null;
}

function jobPayload(job: JobRow) {
  return {
    id: job.id,
    preview: job.raw_text.slice(0, 400),
    title: job.title ?? null,
    company: job.company ?? null,
    sourceUrl: job.source_url ?? null,
  };
}

// Deliberately does NOT require match_score/summary to be present — a
// 'pending' (still generating) or 'failed' row has neither, and both must
// still restore (so the client can poll or show a recoverable error) rather
// than being treated as a 404 the way a genuinely missing/not-owned row is.
function isValidRun(run: unknown): run is MatchRunWithExtras {
  const r = run as Partial<MatchRunRow> | null;
  return !!r && typeof r.id === 'string' && typeof r.job_description_id === 'string' && typeof r.status === 'string';
}

/** Resumes (both variants) and a completed Interview Prep run, if any exist for this match — read straight off the FK-embedded relations already present on `run`, no further queries. */
function bundleMatchExtras(run: MatchRunWithExtras) {
  const rewrites = run.resume_rewrites ?? [];
  const standardRewrite = rewrites.find((r) => (r.variant ?? 'standard') !== 'target_state');
  const targetStateRewrite = rewrites.find((r) => r.variant === 'target_state');
  // Deliberately does not filter on `status` — that column may not exist yet
  // in every environment (see supabase/2026-07-17-teach-idempotency.sql's
  // rollout note in app/history/page.tsx); a 'pending' row always has
  // content=null, filtered out below the same way History does it.
  const teachRow = (run.teach_runs ?? [])[0] ?? null;
  const teach = teachRow && Array.isArray(teachRow.content) && teachRow.content.length > 0 ? teachRow : null;

  return {
    resumeId: run.resume_id,
    scan: {
      id: run.id,
      status: run.status,
      error_message: run.error_message ?? null,
      match_score: run.match_score,
      summary: run.summary,
      bullets: run.rewritten_bullets ?? [],
      ...(run.analysis ?? {}),
    },
    resumes: {
      standard: standardRewrite
        ? {
            id: standardRewrite.id,
            resume: standardRewrite.content,
            flags: standardRewrite.flags ?? [],
            created_at: standardRewrite.created_at,
          }
        : null,
      target_state: targetStateRewrite
        ? {
            id: targetStateRewrite.id,
            resume: targetStateRewrite.content,
            flags: targetStateRewrite.flags ?? [],
            created_at: targetStateRewrite.created_at,
          }
        : null,
    },
    teach: teach ? { id: teach.id, projects: teach.content } : null,
  };
}

/**
 * Read-only restore endpoint for the /job-matching workspace persistence
 * feature — GET only, never mutates anything, never spends/refunds credits,
 * never calls a model (no runMatch/runTeach/runTargetStateResume/runJobMeta,
 * no `complete()`). Given an identifier the caller already owns (via RLS —
 * `createClient()` is the anon/cookie-scoped client, never the service
 * client — plus an explicit `user_id` filter on every query as
 * defense-in-depth), returns the SAME shape POST /api/scan already returns
 * for `scan`, the originating job posting's title/company/source URL/text
 * preview, any resume(s) already created for this match (both variants, same
 * shape RewritePanel's `existing` prop expects), and a completed Interview
 * Prep run if one exists.
 *
 * Two independent restore paths, mutually exclusive:
 *  - `match_run_id` — a Job Match exists (in ANY status); returns the full
 *    bundle with `scan.status` set to 'pending' | 'completed' | 'failed' so
 *    the client can poll, render the result, or show a recoverable error
 *    respectively — see app/api/scan/route.ts's durable lifecycle.
 *  - `job_description_id` — a job posting was saved but no Job Match has run
 *    yet (or the caller doesn't know of one). The saved job_descriptions row
 *    is re-read as-is (never re-fetched from a URL, never re-run through
 *    runJobMeta, never re-inserted) — if a match_runs row already exists for
 *    this job (pending, completed, or failed), its full bundle is returned
 *    too (a genuine prior/in-flight match should never look unmatched just
 *    because the client only remembered the job id); otherwise
 *    `scan`/`resumes`/`teach` are all null, exactly matching "return no
 *    generated content unless linked records actually exist."
 *
 * This is the "use existing stored DB records as the source of truth"
 * requirement — the client never trusts a locally-cached copy of generated
 * content, only a small persisted identifier (see lib/jobMatchingSession.ts);
 * every restore re-reads the real rows here.
 *
 * Every failure mode (missing identifier, no such row, row not owned by this
 * user, a malformed/legacy analysis blob) returns a 404 with a generic body —
 * the client's job is simply to clear its persisted identifier and fall back
 * to a fresh workspace, never to distinguish WHY it failed.
 */
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const matchRunId = req.nextUrl.searchParams.get('match_run_id');
  const jobDescriptionId = req.nextUrl.searchParams.get('job_description_id');
  if (!matchRunId && !jobDescriptionId) {
    return NextResponse.json({ error: 'Missing match_run_id or job_description_id.' }, { status: 400 });
  }

  // Explicit user_id filter is defense-in-depth alongside RLS (same pattern
  // as app/api/teach/route.ts's fetchExistingRun) — belt-and-suspenders, not
  // a substitute for RLS being the real authorization boundary. Applied to
  // the embedded relations too (job_descriptions/resume_rewrites/teach_runs),
  // not just the top-level match_runs row.
  let run: MatchRunWithExtras | null = null;

  if (matchRunId) {
    const { data } = await supabase
      .from('match_runs')
      .select(MATCH_RUN_WITH_EXTRAS_COLUMNS)
      .eq('id', matchRunId)
      .eq('user_id', user.id)
      .eq('job_descriptions.user_id', user.id)
      .eq('resume_rewrites.user_id', user.id)
      .eq('teach_runs.user_id', user.id)
      .order('created_at', { ascending: false, referencedTable: 'resume_rewrites' })
      .order('created_at', { ascending: false, referencedTable: 'teach_runs' })
      .limit(1, { referencedTable: 'teach_runs' })
      .maybeSingle();
    if (!isValidRun(data)) {
      // Not found, not owned by this user, or a malformed row — all three
      // fail the same safe way: 404, nothing restored.
      return NextResponse.json({ error: 'Match not found.' }, { status: 404 });
    }
    run = data;
  } else {
    // job_description_id path: look for the latest match already run for
    // this job — never create one, never re-derive it from anything.
    const { data } = await supabase
      .from('match_runs')
      .select(MATCH_RUN_WITH_EXTRAS_COLUMNS)
      .eq('job_description_id', jobDescriptionId!)
      .eq('user_id', user.id)
      .eq('job_descriptions.user_id', user.id)
      .eq('resume_rewrites.user_id', user.id)
      .eq('teach_runs.user_id', user.id)
      .order('created_at', { ascending: false })
      .order('created_at', { ascending: false, referencedTable: 'resume_rewrites' })
      .order('created_at', { ascending: false, referencedTable: 'teach_runs' })
      .limit(1, { referencedTable: 'teach_runs' })
      .limit(1)
      .maybeSingle();
    if (isValidRun(data)) run = data;
  }

  // job_descriptions comes along for free as an embed on `run` whenever a
  // match exists — only when there's no match_runs row to embed from (a
  // saved job with no Job Match yet) is a separate lookup actually needed,
  // since there's nothing to embed it onto.
  let job: JobRow | null = run ? firstOrSelf(run.job_descriptions) : null;
  if (run === null) {
    const { data } = await supabase
      .from('job_descriptions')
      .select(JOB_COLUMNS)
      .eq('id', jobDescriptionId!)
      .eq('user_id', user.id)
      .maybeSingle();
    job = data;
  }
  if (!job) return NextResponse.json({ error: 'Job description not found.' }, { status: 404 });

  if (!run) {
    // A saved job posting with no Job Match yet — restore the job only.
    // Deliberately no `scan`/`resumes`/`teach` here: nothing was generated,
    // so nothing is returned as if it had been.
    return NextResponse.json({
      job: jobPayload(job),
      resumeId: null,
      scan: null,
      resumes: { standard: null, target_state: null },
      teach: null,
    });
  }

  const extras = bundleMatchExtras(run);
  return NextResponse.json({ job: jobPayload(job), ...extras });
}
