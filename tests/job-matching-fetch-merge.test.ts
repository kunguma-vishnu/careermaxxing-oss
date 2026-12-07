/**
 * Part 1 (2026-07-26): the separate "Fetch" button for URL-sourced job
 * postings is removed — "Run the Match" now fetches the URL inline as part
 * of the same click, one action instead of two.
 *
 * Root cause / design notes:
 * - fetchJobUrl() was already just a thin, purely-additive preview wrapper
 *   around the exact same /api/job POST that runMatchFlow's own no-job
 *   branch already performed inline — removing the button is mostly UI
 *   surgery, not new plumbing.
 * - Credit order is untouched: /api/job never spends credits (only
 *   /api/scan does, via performMatch, strictly after a job is saved), and
 *   a failed fetch (`!jobData.fetched`) returns before performMatch is ever
 *   called — zero charge on a fetch failure, same as before this change.
 * - LoadingBar stages: URL_SCAN_STAGES (lib/aiLoadingStages.ts) is used
 *   only when THIS click will trigger a live server-side fetch (no job
 *   saved yet, a URL present, no pasted text) — matches exactly when
 *   /api/job's own url-fetch branch fires. Pasted-text runs (with or
 *   without a URL alongside) keep plain SCAN_STAGES.
 * - Companion fix: "Use a different posting" now also clears `jobUrl` —
 *   previously it only cleared `job`, so matchAlreadyCurrent()'s fallback
 *   branch (job is null) hashed the raw URL STRING against
 *   matchedContentSnapshot (a hash of the previously FETCHED job text),
 *   which could never match — the button could look re-enabled and
 *   re-charge for byte-identical content without the user changing anything.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');
const jmSrc = readSrc('../components/JobMatching.tsx');
const stagesSrc = readSrc('../lib/aiLoadingStages.ts');
const jobRouteSrc = readSrc('../app/api/job/route.ts');

describe('1. the separate "Fetch" button is gone', () => {
  test('fetchJobUrl no longer exists as a function', () => {
    assert.doesNotMatch(jmSrc, /async function fetchJobUrl\(/);
  });

  test('no button with the literal "Fetch" label remains in the URL input row', () => {
    assert.doesNotMatch(jmSrc, />\s*Fetch\s*<\/button>/);
    assert.doesNotMatch(jmSrc, /'Fetching…' : 'Fetch'/);
  });

  test('the URL input is now a single full-width field (no adjacent button eating half the row)', () => {
    const start = jmSrc.indexOf('placeholder="Paste the job posting URL"');
    const region = jmSrc.slice(Math.max(0, start - 200), start + 200);
    assert.match(region, /className="w-full rounded-lg/);
  });
});

describe('2. credit order is unchanged — /api/job never spends, only /api/scan does', () => {
  test('/api/job route has no spend_credits/refund_credits calls anywhere', () => {
    assert.doesNotMatch(jobRouteSrc, /spend_credits|refund_credits/);
  });

  test('a failed fetch in runMatchFlow returns before performMatch is ever called (zero charge)', () => {
    const start = jmSrc.indexOf('async function runMatchFlow()');
    const end = jmSrc.indexOf('async function runTeach()', start);
    const body = jmSrc.slice(start, end);
    const fetchFailIdx = body.indexOf('if (!jobData.fetched)');
    const returnIdx = body.indexOf('return;', fetchFailIdx);
    const performMatchIdx = body.indexOf('performMatch(newJob.id');
    assert.ok(fetchFailIdx > -1 && returnIdx > -1 && performMatchIdx > -1);
    assert.ok(returnIdx < performMatchIdx, 'the fetch-failure return must come before the performMatch call');
  });
});

describe('3. URL_SCAN_STAGES — a distinct loading stage for URL-sourced runs only', () => {
  test('URL_SCAN_STAGES exists: "Fetching job posting…" prepended to the existing SCAN_STAGES', () => {
    const start = stagesSrc.indexOf('export const URL_SCAN_STAGES');
    const region = stagesSrc.slice(start, start + 200);
    assert.match(region, /message: 'Fetching job posting…'/);
    assert.match(region, /\.\.\.SCAN_STAGES/);
  });

  test('runMatchFlow selects URL_SCAN_STAGES ONLY when there is no pasted text and a URL is present (matches /api/job\'s own fetch-vs-parse branch)', () => {
    assert.match(jmSrc, /setScanStages\(!trimmedText && trimmedUrl \? URL_SCAN_STAGES : SCAN_STAGES\);/);
  });

  test('the job-already-saved branch resets to plain SCAN_STAGES — no stale "Fetching…" stage from a PRIOR url-sourced run', () => {
    const start = jmSrc.indexOf('if (job) {\n      setScanStages(SCAN_STAGES);');
    assert.ok(start > -1, 'expected setScanStages(SCAN_STAGES) at the top of the job-already-saved branch');
  });

  test('the fresh-generation LoadingBar renders the selected scanStages, not a hardcoded SCAN_STAGES', () => {
    const start = jmSrc.indexOf("busy === 'match' && (");
    const region = jmSrc.slice(start, jmSrc.indexOf('/>', start) + 2);
    assert.match(region, /stages=\{scanStages\}/);
  });

  test('the attach-to-pending box (a DIFFERENT tab\'s in-flight run) is unaffected — still plain SCAN_STAGES, since this tab never chose a stage list for a run it did not start', () => {
    const start = jmSrc.indexOf("scan.status === 'pending'", jmSrc.indexOf("busy === 'match' && ("));
    const region = jmSrc.slice(start, jmSrc.indexOf('</div>', start));
    assert.match(region, /<LoadingBar stages=\{SCAN_STAGES\}/);
  });
});

describe('4. distinct, clear fetch-failure error (unchanged mechanism, still zero-charge)', () => {
  test('a failed fetch sets both an inline error AND the manualReason hint, distinct from generic validation copy', () => {
    assert.match(jmSrc, /setError\("We couldn't read that link\. Paste the job description below and run the match again\."\);/);
    assert.match(jmSrc, /setManualReason\(jobData\.reason \?\? null\);/);
  });
});

describe('5. companion fix: "Use a different posting" also clears jobUrl', () => {
  test('the handler calls setJobUrl(\'\') alongside setJob(null)', () => {
    const start = jmSrc.indexOf('setJob(null);\n                        setManualReason(null);');
    assert.ok(start > -1);
    const region = jmSrc.slice(start, start + 1200);
    assert.match(region, /setJobUrl\(''\);/);
  });

  test('matchAlreadyCurrent\'s fallback branch (job is null) can no longer be fooled by a stale jobUrl string surviving a posting swap', () => {
    // Structural proof: setJobUrl('') sits in the same handler as setJob(null),
    // so job and jobUrl are always cleared together — the fallback branch's
    // `typed = (manualText || jobUrl).trim()` can never see a URL string left
    // over from a previous, already-matched posting.
    const start = jmSrc.indexOf('onClick={() => {\n                        setJob(null);');
    assert.ok(start > -1);
    const region = jmSrc.slice(start, start + 800);
    assert.match(region, /setJob\(null\);/);
    assert.match(region, /setJobUrl\(''\);/);
  });
});
