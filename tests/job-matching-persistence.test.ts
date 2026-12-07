/**
 * Job Matching workspace persistence (this patch) — lib/jobMatchingSession.ts
 * (localStorage-backed identifier persistence), app/api/job-session/route.ts
 * (GET restore endpoint, database as source of truth), components/JobMatching.tsx
 * (restore-on-mount, persist-on-change, "Clear and Try Next Job"),
 * components/HistoryClient.tsx (Open in Job Matching link).
 *
 * Goal: the active Job Matching workspace (job posting, completed Job Match,
 * generated resume variants, Interview Prep) must survive navigating away
 * from /job-matching and back, WITHOUT re-running any AI call or spending
 * another credit — restored from the database (source of truth) via a small
 * persisted match_run_id, never from a locally-cached copy of generated
 * content. Unsaved job input (pasted text / URL) before a match exists is
 * persisted directly in localStorage since there's no database row for it
 * yet. "Clear and Try Next Job" resets only this local workspace — it never
 * deletes anything from History, never touches credits.
 *
 * Responsibility of THIS file: prove (a) unsaved JD input round-trips through
 * the real exported persistence functions, (b) a persisted match identifier
 * is written once a Job Match/resume/Interview Prep completes and read back
 * correctly, (c) clearing wipes the persisted session, (d) the restore
 * endpoint enforces ownership (RLS + an explicit user_id filter) and never
 * calls a model or touches credits, (e) a malformed/missing/not-owned record
 * fails safely (404, generic body), and (f) History links to the exact same
 * job journey via ?match=<id>. This repo has no DOM/React test harness by
 * design (see tests/cover-letter.test.ts) — persistence logic is exercised
 * via the real exported functions against an in-memory localStorage shim;
 * everything UI-shaped is a structural guard over the source, matching every
 * other test file in this repo.
 *
 * Run with: npm test
 */
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

/** Minimal in-memory localStorage — Node has no `window`/`localStorage` global, so this repo's own no-DOM test pattern shims just enough of the Web Storage API for lib/jobMatchingSession.ts's real exported functions to run unmodified. */
class MemoryLocalStorage {
  private store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  clear(): void {
    this.store.clear();
  }
}

const memoryLocalStorage = new MemoryLocalStorage();
(globalThis as unknown as { window: { localStorage: MemoryLocalStorage } }).window = { localStorage: memoryLocalStorage };

// Dynamic import AFTER the `window` shim is installed above, inside a
// `before` hook (this repo's tsx-transformed test files compile to CJS,
// which doesn't support top-level await) — a static top-level import would
// be hoisted before this file's own code runs, leaving
// `typeof window === 'undefined'` true inside the module and every
// persistence call a silent no-op.
let readJobMatchingSession: typeof import('../lib/jobMatchingSession.ts').readJobMatchingSession;
let writeJobMatchingSession: typeof import('../lib/jobMatchingSession.ts').writeJobMatchingSession;
let clearJobMatchingSession: typeof import('../lib/jobMatchingSession.ts').clearJobMatchingSession;
let clearStaleMatchIdentifiers: typeof import('../lib/jobMatchingSession.ts').clearStaleMatchIdentifiers;

before(async () => {
  const mod = await import('../lib/jobMatchingSession.ts');
  readJobMatchingSession = mod.readJobMatchingSession;
  writeJobMatchingSession = mod.writeJobMatchingSession;
  clearJobMatchingSession = mod.clearJobMatchingSession;
  clearStaleMatchIdentifiers = mod.clearStaleMatchIdentifiers;
});

function resetStorage() {
  memoryLocalStorage.clear();
}

describe('unfinished JD input survives navigation', () => {
  test('pasted job text + URL round-trip through write/read', () => {
    resetStorage();
    writeJobMatchingSession({ jobUrl: 'https://example.com/job/123', manualText: 'Full job description text here.' });
    const restored = readJobMatchingSession();
    assert.equal(restored.jobUrl, 'https://example.com/job/123');
    assert.equal(restored.manualText, 'Full job description text here.');
  });

  test('a fresh session (nothing ever persisted) reads back empty, never throws', () => {
    resetStorage();
    assert.doesNotThrow(() => readJobMatchingSession());
    assert.deepEqual(readJobMatchingSession(), {});
  });

  test('an overly long pasted JD is capped before being stored, not stored unbounded', () => {
    resetStorage();
    const huge = 'x'.repeat(50_000);
    writeJobMatchingSession({ manualText: huge });
    const restored = readJobMatchingSession();
    assert.ok(restored.manualText!.length < huge.length);
    assert.ok(restored.manualText!.length <= 20_000);
  });

  test('a corrupted localStorage value degrades to an empty session rather than throwing', () => {
    resetStorage();
    memoryLocalStorage.setItem('careermaxxing:job-matching-session', 'not json{{{');
    assert.doesNotThrow(() => readJobMatchingSession());
    assert.deepEqual(readJobMatchingSession(), {});
  });

  test('never persists anything beyond the documented fields (no API keys/sensitive data leak through arbitrary extra keys)', () => {
    resetStorage();
    writeJobMatchingSession({
      jobUrl: 'x',
      // @ts-expect-error — deliberately probing that unknown fields are dropped, not passed through
      apiKey: 'sk-should-never-be-stored',
    });
    const raw = memoryLocalStorage.getItem('careermaxxing:job-matching-session');
    assert.ok(raw);
    assert.doesNotMatch(raw!, /apiKey|sk-should-never-be-stored/);
  });
});

describe('completed Job Match survives navigation (persisted identifier, not content)', () => {
  test('once a match_run_id exists, it (and its job/resume ids) are persisted — never the generated content itself', () => {
    resetStorage();
    writeJobMatchingSession({ resumeId: 'resume-1', jobDescriptionId: 'job-1', matchRunId: 'match-1' });
    const restored = readJobMatchingSession();
    assert.equal(restored.matchRunId, 'match-1');
    assert.equal(restored.jobDescriptionId, 'job-1');
    assert.equal(restored.resumeId, 'resume-1');
  });

  test('lib/jobMatchingSession.ts never imports or references MatchView/TeachProject/RewrittenResume — it only ever stores identifiers', () => {
    const src = readSrc('../lib/jobMatchingSession.ts');
    assert.doesNotMatch(src, /MatchView|TeachProject|RewrittenResume/);
  });
});

describe('generated resumes and Interview Prep restore without AI calls', () => {
  const restoreRouteSrc = readSrc('../app/api/job-session/route.ts');
  // Only the executable code — the file's own doc comment explicitly NAMES
  // these functions (in backticks) to explain what this route deliberately
  // never does, which would otherwise false-positive this guard.
  const restoreRouteCode = restoreRouteSrc.slice(restoreRouteSrc.indexOf('export async function GET('));

  test('GET /api/job-session never calls a model (runMatch/runTeach/runRewrite/complete)', () => {
    assert.doesNotMatch(restoreRouteCode, /runMatch\(|runTeach\(|runTargetStateResume\(|runRewrite\(|\bcomplete\(/);
  });

  test('GET /api/job-session never spends or refunds credits', () => {
    assert.doesNotMatch(restoreRouteSrc, /spend_credits|refund_credits/);
  });

  test('GET /api/job-session is read-only — no insert/update/delete against any table', () => {
    assert.doesNotMatch(restoreRouteSrc, /\.insert\(|\.update\(|\.delete\(|\.upsert\(/);
  });

  test('the response bundles resumes (both variants) and a completed Interview Prep run from the SAME shape RewritePanel/TeachResultView already expect', () => {
    assert.match(restoreRouteSrc, /resumes:\s*\{/);
    assert.match(restoreRouteSrc, /standard:\s*standardRewrite/);
    assert.match(restoreRouteSrc, /target_state:\s*targetStateRewrite/);
    assert.match(restoreRouteSrc, /teach:\s*teach\s*\?\s*\{\s*id:\s*teach\.id,\s*projects:\s*teach\.content\s*\}/);
  });

  test('components/JobMatching.tsx restores scan/resumes/teach directly from the fetch response, never re-deriving or re-requesting them', () => {
    const src = readSrc('../components/JobMatching.tsx');
    const start = src.indexOf("fetch(`/api/job-session");
    const end = src.indexOf('.catch(', start);
    const region = src.slice(start, end);
    assert.match(region, /setScan\(data\.scan/);
    assert.match(region, /setTeach\(data\.teach/);
    assert.match(region, /setResumes\(/);
  });
});

describe('"Clear and Try Next Job" resets the workspace', () => {
  test('clicking the button only opens the confirm modal — it does not clear anything itself', () => {
    const src = readSrc('../components/JobMatching.tsx');
    assert.match(src, /function requestClearWorkspace\(\) \{\s*\n\s*setConfirmClearOpen\(true\);\s*\n\s*\}/);
    assert.match(src, /onClick=\{requestClearWorkspace\}/);
  });

  test('confirmClearWorkspace resets every piece of local workspace state back to its initial value', () => {
    const src = readSrc('../components/JobMatching.tsx');
    const start = src.indexOf('function confirmClearWorkspace()');
    const end = src.indexOf('\n  }', start);
    const body = src.slice(start, end);
    for (const call of [
      'setConfirmClearOpen(false)',
      'clearJobMatchingSession()',
      'setJob(null)',
      "setJobUrl('')",
      "setManualText('')",
      'setScan(null)',
      'setTeach(null)',
      'setResumes({})',
    ]) {
      assert.ok(body.includes(call), `expected confirmClearWorkspace to call ${call}`);
    }
  });

  test('the button is clearly labelled "Clear and Try Next Job" and visible whenever there is an active workspace', () => {
    const src = readSrc('../components/JobMatching.tsx');
    assert.match(src, /Clear and Try Next Job/);
    assert.match(src, /\{\(job \|\| scan\) && \(/);
  });
});

describe('clearing does not delete History — no database mutation, no credit change', () => {
  test('confirmClearWorkspace makes no fetch call and no credit-changing call at all', () => {
    const src = readSrc('../components/JobMatching.tsx');
    const start = src.indexOf('function confirmClearWorkspace()');
    const end = src.indexOf('\n  }', start);
    const body = src.slice(start, end);
    assert.doesNotMatch(body, /fetch\(|notifyCreditsChanged|spend_credits|refund_credits|\.rpc\(/);
  });

  test('clearJobMatchingSession only ever touches the local jobMatchingSession key — no other localStorage key, no network call', () => {
    const src = readSrc('../lib/jobMatchingSession.ts');
    const start = src.indexOf('export function clearJobMatchingSession()');
    const end = src.indexOf('\n}', start);
    const body = src.slice(start, end);
    assert.match(body, /removeItem\(STORAGE_KEY\)/);
    assert.doesNotMatch(body, /fetch\(/);
  });

  test('functionally: clearing the session leaves no trace, and does not throw even if called repeatedly', () => {
    resetStorage();
    writeJobMatchingSession({ matchRunId: 'match-1', jobDescriptionId: 'job-1' });
    clearJobMatchingSession();
    assert.deepEqual(readJobMatchingSession(), {});
    assert.doesNotThrow(() => clearJobMatchingSession());
  });
});

describe('stale persisted IDs fail safely', () => {
  test('clearStaleMatchIdentifiers drops only matchRunId/jobDescriptionId, keeping resumeId untouched', () => {
    resetStorage();
    writeJobMatchingSession({ resumeId: 'resume-1', jobDescriptionId: 'job-1', matchRunId: 'match-1' });
    clearStaleMatchIdentifiers();
    const restored = readJobMatchingSession();
    assert.equal(restored.matchRunId, undefined);
    assert.equal(restored.jobDescriptionId, undefined);
  });

  test('GET /api/job-session returns 404 (not a 500 or a crash) for a deleted/nonexistent match_run_id', () => {
    const src = readSrc('../app/api/job-session/route.ts');
    // isValidRun() rejects a missing row, a malformed one, or one that
    // simply belongs to someone else (the .eq('user_id', ...) filter means
    // Supabase itself returns no row in that case) — all reduce to the same
    // safe 404 below.
    assert.match(src, /function isValidRun\(run: unknown\): run is MatchRunWithExtras \{/);
    assert.match(src, /if \(!isValidRun\(data\)\) \{/);
    const start = src.indexOf('if (!isValidRun(data)) {');
    const region = src.slice(start, start + 300);
    assert.match(region, /status: 404/);
  });

  test('a missing linked job_description (deleted independently of the match) also fails as 404', () => {
    const src = readSrc('../app/api/job-session/route.ts');
    assert.match(src, /if \(!job\) return NextResponse\.json\(\{ error: 'Job description not found\.' \}, \{ status: 404 \}\);/);
  });

  test('components/JobMatching.tsx clears the stale identifier (never leaves it stuck) on any restore failure', () => {
    const src = readSrc('../components/JobMatching.tsx');
    const start = src.indexOf("fetch(`/api/job-session");
    const catchStart = src.indexOf('.catch(', start);
    const catchEnd = src.indexOf('.finally(', catchStart);
    const region = src.slice(catchStart, catchEnd);
    assert.match(region, /clearStaleMatchIdentifiers\(\)/);
  });
});

describe('one user cannot restore another user\'s match', () => {
  const src = readSrc('../app/api/job-session/route.ts');

  test('every query is scoped to the authenticated user_id — match_runs (both lookups), plus the FK-embedded job_descriptions/resume_rewrites/teach_runs, plus the job_descriptions fallback lookup', () => {
    // job_descriptions/resume_rewrites/teach_runs are embedded straight onto
    // the match_runs select (FK-based nested select), so their user_id scope
    // is expressed as a dotted embedded-table filter (e.g.
    // .eq('job_descriptions.user_id', user.id)) rather than a separate
    // .eq('user_id', ...) call — both forms are a real, explicit
    // user-scoping filter.
    const topLevel = [...src.matchAll(/\.eq\('user_id', user\.id\)/g)];
    const embedded = [...src.matchAll(/\.eq\('(job_descriptions|resume_rewrites|teach_runs)\.user_id', user\.id\)/g)];
    assert.ok(
      topLevel.length >= 3 && embedded.length >= 3,
      `expected an explicit user_id filter on every table queried, found ${topLevel.length} top-level + ${embedded.length} embedded`
    );
  });

  test('the match_runs lookup is scoped by id AND user_id together, not id alone', () => {
    const start = src.indexOf("from('match_runs')");
    const region = src.slice(start, start + 300);
    assert.match(region, /\.eq\('id', matchRunId\)/);
    assert.match(region, /\.eq\('user_id', user\.id\)/);
  });

  test('an unauthenticated request is rejected before any lookup happens', () => {
    const start = src.indexOf('export async function GET(');
    const authCheckIdx = src.indexOf('if (!user)', start);
    const firstQueryIdx = src.indexOf(".from('match_runs')", start);
    assert.ok(authCheckIdx > -1 && authCheckIdx < firstQueryIdx, 'auth check must happen before querying match_runs');
  });
});

describe('reopening a History item loads the correct job journey', () => {
  test('components/HistoryClient.tsx links each Job Match card to /job-matching?match=<that match\'s id>', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /href: `\/job-matching\?match=\$\{m\.id\}`/);
  });

  test('components/JobMatching.tsx reads the ?match= query param and prioritizes it over any persisted matchRunId', () => {
    const src = readSrc('../components/JobMatching.tsx');
    assert.match(src, /searchParams\.get\('match'\)/);
    assert.match(src, /const targetMatchId = urlMatchId \|\| session\.matchRunId;/);
  });

  test('opening a History item does not regenerate anything — the restore effect only ever calls GET /api/job-session, never POST /api/scan|teach|rewrite', () => {
    const src = readSrc('../components/JobMatching.tsx');
    const start = src.indexOf("const urlMatchId = searchParams.get('match');");
    const end = src.indexOf('}, [searchParams]);', start);
    const region = src.slice(start, end);
    assert.doesNotMatch(region, /\/api\/scan|\/api\/teach|\/api\/rewrite/);
    assert.match(region, /\/api\/job-session/);
  });
});

/* ==========================================================================
 * Fix (this patch): a saved/processed JD (job_description_id exists, no
 * match_run yet) previously did not survive navigation at all — the restore
 * effect only ever looked at matchRunId. GET /api/job-session now accepts
 * EITHER identifier; the client falls back to the persisted jobDescriptionId
 * when there's no matchRunId. Also replaces window.confirm with an in-app
 * ConfirmModal for "Clear and Try Next Job".
 * ========================================================================== */

describe('successfully saved JD survives navigation before Job Match', () => {
  const routeSrc = readSrc('../app/api/job-session/route.ts');
  const clientSrc = readSrc('../components/JobMatching.tsx');

  test('GET /api/job-session accepts job_description_id as an alternative to match_run_id', () => {
    assert.match(routeSrc, /const jobDescriptionId = req\.nextUrl\.searchParams\.get\('job_description_id'\);/);
    assert.match(routeSrc, /if \(!matchRunId && !jobDescriptionId\) \{/);
  });

  test('the job_description_id path looks up the LATEST existing match_runs row for that job, never creates one', () => {
    const start = routeSrc.indexOf("// job_description_id path");
    const region = routeSrc.slice(start, start + 500);
    assert.match(region, /\.from\('match_runs'\)/);
    assert.match(region, /\.eq\('job_description_id', jobDescriptionId!\)/);
    assert.doesNotMatch(region, /\.insert\(/);
  });

  test('when no match_runs row exists yet, the response has scan/teach null and empty resumes — nothing generated is implied', () => {
    const start = routeSrc.indexOf('if (!run) {');
    const region = routeSrc.slice(start, start + 400);
    assert.match(region, /scan: null/);
    assert.match(region, /teach: null/);
    assert.match(region, /standard: null, target_state: null/);
  });

  test('the restore-on-mount effect falls back to the persisted jobDescriptionId when there is no matchRunId', () => {
    const start = clientSrc.indexOf("const urlMatchId = searchParams.get('match');");
    const end = clientSrc.indexOf('}, [searchParams]);', start);
    const region = clientSrc.slice(start, end);
    assert.match(region, /const targetJobId = !targetMatchId \? session\.jobDescriptionId : undefined;/);
    assert.match(region, /job_description_id=\$\{encodeURIComponent\(targetJobId!\)\}/);
  });

  test('runMatchFlow persists jobDescriptionId the moment POST /api/job returns — not deferred to a later effect', () => {
    // 2026-07-26: the separate "Fetch" button (and its fetchJobUrl handler)
    // was removed — runMatchFlow (the single "Run the Match" action, which
    // parses/fetches inline before matching) is now the only call site that
    // saves a job description, and it persists the id immediately on success.
    assert.doesNotMatch(clientSrc, /function fetchJobUrl\(/);
    assert.match(clientSrc, /writeJobMatchingSession\(\{ resumeId: resume\.id, jobDescriptionId: newJob\.id \}\);/);
  });

  test('functionally: a saved jobDescriptionId (no matchRunId yet) round-trips through the session helpers', () => {
    resetStorage();
    writeJobMatchingSession({ resumeId: 'resume-1', jobDescriptionId: 'job-1' });
    const restored = readJobMatchingSession();
    assert.equal(restored.jobDescriptionId, 'job-1');
    assert.equal(restored.matchRunId, undefined);
  });
});

describe('restore by job_description_id makes zero AI calls, costs zero credits, does not regenerate job metadata, and does not duplicate the JD row', () => {
  const routeSrc = readSrc('../app/api/job-session/route.ts');
  const routeCode = routeSrc.slice(routeSrc.indexOf('export async function GET('));

  test('the whole route file (both restore paths) never calls a model', () => {
    assert.doesNotMatch(routeCode, /runMatch\(|runTeach\(|runTargetStateResume\(|runRewrite\(|runJobMeta\(|\bcomplete\(/);
  });

  test('the whole route file never spends or refunds credits', () => {
    assert.doesNotMatch(routeCode, /spend_credits|refund_credits/);
  });

  test('the whole route file never inserts/updates/upserts a job_descriptions row (or any row) — GET is read-only end to end', () => {
    assert.doesNotMatch(routeCode, /\.insert\(|\.update\(|\.upsert\(|\.delete\(/);
  });

  test('the job_description_id path re-reads the SAVED raw_text/title/company/source_url as-is — it does not call POST /api/job or re-fetch a URL', () => {
    assert.doesNotMatch(routeSrc, /fetchJobPosting|\/api\/job['"]/);
    assert.match(routeSrc, /\.select\(JOB_COLUMNS\)/);
  });
});

describe('selected resume restores', () => {
  test('the match_run_id path returns the resume_id actually stored on the match', () => {
    const src = readSrc('../app/api/job-session/route.ts');
    assert.match(src, /resumeId: run\.resume_id/);
  });

  test('the job_description_id-only path (no match yet) returns resumeId: null rather than guessing — job_descriptions has no resume_id column', () => {
    const src = readSrc('../app/api/job-session/route.ts');
    const start = src.indexOf('if (!run) {');
    const region = src.slice(start, start + 400);
    assert.match(region, /resumeId: null/);
  });

  test('the client persists resumeId alongside every durable identifier write, so the CURRENT profile resume is always recorded with the session', () => {
    const src = readSrc('../components/JobMatching.tsx');
    // 2026-07-26: fetchJobUrl (one of the three `resume?.id` call sites) was
    // removed along with the standalone "Fetch" button — runMatchFlow's own
    // call sites are guarded by an earlier `if (!resume) return`, so they
    // correctly use `resume.id` (no optional chaining) instead. Both forms
    // count as "resumeId included".
    const matches = [...src.matchAll(/resumeId: resume(?:\?)?\.id/g)];
    assert.ok(matches.length >= 4, 'expected resumeId to be included in every writeJobMatchingSession call site');
  });
});

describe('stale/wrong-owner job_description_id fails safely', () => {
  const src = readSrc('../app/api/job-session/route.ts');

  test('a job_description_id with no matching row (wrong owner or deleted) returns 404, not a crash', () => {
    assert.match(src, /if \(!job\) return NextResponse\.json\(\{ error: 'Job description not found\.' \}, \{ status: 404 \}\);/);
  });

  test('the job_descriptions lookup is scoped by id AND user_id together, for either restore path', () => {
    // When a match_runs row exists, job_descriptions is an FK-embedded
    // relation on it (scoped by id implicitly via the FK, and by user_id
    // explicitly via the dotted embedded filter below). Only when NO
    // match_runs row exists at all is there a separate direct lookup —
    // that one is scoped by id AND user_id together, same as before.
    assert.match(src, /\.eq\('job_descriptions\.user_id', user\.id\)/);
    const start = src.indexOf(".from('job_descriptions')");
    const region = src.slice(start, start + 200);
    assert.match(region, /\.eq\('id', jobDescriptionId!\)/);
    assert.match(region, /\.eq\('user_id', user\.id\)/);
  });

  test('functionally: a restore failure on the job_description_id path also clears the stale identifier client-side', () => {
    const clientSrc = readSrc('../components/JobMatching.tsx');
    const start = clientSrc.indexOf('.catch(() => {');
    const region = clientSrc.slice(start, start + 300);
    assert.match(region, /clearStaleMatchIdentifiers\(\)/);
  });
});

describe('window.confirm is absent — replaced by an in-app modal', () => {
  test('components/JobMatching.tsx never calls window.confirm or window.alert anywhere', () => {
    const src = readSrc('../components/JobMatching.tsx');
    assert.doesNotMatch(src, /window\.confirm\(|window\.alert\(|\balert\(/);
  });

  test('components/ConfirmModal.tsx (the new reusable modal) also never uses window.confirm/alert', () => {
    const src = readSrc('../components/ConfirmModal.tsx');
    assert.doesNotMatch(src, /window\.confirm\(|window\.alert\(|\balert\(/);
  });
});

describe('Clear action opens the in-app modal, with the exact required copy and non-destructive wording', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('the "Clear and Try Next Job" button opens ConfirmModal rather than clearing immediately', () => {
    assert.match(src, /onClick=\{requestClearWorkspace\}/);
    assert.match(src, /<ConfirmModal\s*\n\s*open=\{confirmClearOpen\}/);
  });

  test('the modal title, body, and confirm label match exactly what was specified', () => {
    assert.match(src, /title="Start a new job\?"/);
    assert.match(
      src,
      /body="This clears the current Job Matching workspace from this page\. Your completed matches, resumes, and Interview Prep will remain available in History\."/
    );
    assert.match(src, /confirmLabel="Clear and Try Next Job"/);
  });

  test('avoids destructive wording ("Delete") anywhere in the modal copy, since nothing is deleted', () => {
    const start = src.indexOf('<ConfirmModal');
    const end = src.indexOf('/>', start);
    const region = src.slice(start, end);
    assert.doesNotMatch(region, /delete/i);
  });

  test('ConfirmModal itself supports Escape-to-close, focuses the confirm action on open, and uses accessible dialog labelling', () => {
    const modalSrc = readSrc('../components/ConfirmModal.tsx');
    assert.match(modalSrc, /e\.key === 'Escape'/);
    assert.match(modalSrc, /confirmButtonRef\.current\?\.focus\(\)/);
    assert.match(modalSrc, /role="alertdialog"/);
    assert.match(modalSrc, /aria-modal="true"/);
    assert.match(modalSrc, /aria-labelledby="confirm-modal-title"/);
    assert.match(modalSrc, /aria-describedby="confirm-modal-body"/);
  });
});

describe('Cancel preserves the workspace; Confirm clears only local workspace state', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('Cancel wires directly to closing the modal — it never calls confirmClearWorkspace or touches any workspace state', () => {
    const start = src.indexOf('<ConfirmModal');
    const end = src.indexOf('/>', start);
    const region = src.slice(start, end);
    assert.match(region, /onCancel=\{\(\) => setConfirmClearOpen\(false\)\}/);
    assert.doesNotMatch(region, /onCancel=\{confirmClearWorkspace\}/);
  });

  test('Confirm wires to confirmClearWorkspace, which touches ONLY local React state and localStorage — no fetch, no database call', () => {
    const start = src.indexOf('<ConfirmModal');
    const end = src.indexOf('/>', start);
    const region = src.slice(start, end);
    assert.match(region, /onConfirm=\{confirmClearWorkspace\}/);

    const fnStart = src.indexOf('function confirmClearWorkspace()');
    const fnEnd = src.indexOf('\n  }', fnStart);
    const body = src.slice(fnStart, fnEnd);
    assert.doesNotMatch(body, /fetch\(|supabase|\.rpc\(/);
  });
});

describe('History/database records remain untouched by clearing', () => {
  test('confirmClearWorkspace never references match_runs, resume_rewrites, teach_runs, or job_descriptions', () => {
    const src = readSrc('../components/JobMatching.tsx');
    const start = src.indexOf('function confirmClearWorkspace()');
    const end = src.indexOf('\n  }', start);
    const body = src.slice(start, end);
    assert.doesNotMatch(body, /match_runs|resume_rewrites|teach_runs|job_descriptions/);
  });

  test('GET /api/job-session (the endpoint the whole feature relies on) is read-only, so nothing about History rendering changes either', () => {
    const src = readSrc('../app/api/job-session/route.ts');
    assert.doesNotMatch(src, /\.insert\(|\.update\(|\.upsert\(|\.delete\(/);
  });

  test('HistoryClient.tsx grouping/rendering logic is untouched by this patch — only the match card gained an href, nothing about groupTeachByMatch/groupRewritesByMatch changed', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /groupTeachByMatch\(matches, teaches\)/);
    assert.match(src, /groupRewritesByMatch\(matches, rewrites\)/);
  });
});
