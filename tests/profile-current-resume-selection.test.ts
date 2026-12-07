/**
 * Production bug fix (added 2026-07-18) — "Update profile" stayed clickable
 * on the Profile route when no resume was currently uploaded/selected,
 * because `selected` (components/ProfileClient.tsx) initialized itself from
 * history (`resumes[0]?.id`, the latest/previous uploaded resume) instead of
 * requiring an EXPLICIT current-session selection. A previous audit result
 * being displayed (from `initialAudit`, server-fetched history) has no
 * relationship to whether a resume is currently selected in this workspace
 * visit — displaying that result must never by itself re-enable analysis.
 *
 * Fix: `selected` now starts at `null` and is set ONLY by an explicit
 * in-session action (`upload()`'s `setSelected(row.id)`); `discardUpload()`
 * clears it back to `null` rather than falling back to any other resume in
 * `list`. `canAnalyze={!!selected}` (components/ProfileDashboard.tsx) and
 * `run()`'s `if (!id) return;` early return are unchanged — the bug was
 * purely in what fed `selected`, not in how it gated the button.
 *
 * Follow-up bug fix (2026-07-19) — see test 6 below: `selected` was set
 * correctly on upload, but nothing ever cleared it back to `null` after a
 * SUCCESSFUL analysis, so "Update profile" stayed clickable (and would
 * silently re-charge a credit) on the already-analyzed resume even with no
 * new upload since. Fix: `run()`'s success path now clears `selected` to
 * `null` right alongside the existing `setPending(null)`.
 *
 * This repo has no DOM/React test harness by design (see
 * tests/cover-letter.test.ts) — structural guards over the source. Run with:
 * npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const clientSrc = readSrc('../components/ProfileClient.tsx');
const dashboardSrc = readSrc('../components/ProfileDashboard.tsx');

describe('selected never derives from history — only an explicit in-session action sets it', () => {
  test('selected initializes to null, never resumes[0]/initialAudit/any historical id', () => {
    assert.match(clientSrc, /const \[selected, setSelected\] = useState<string \| null>\(null\);/);
    // The bug: this exact pattern (falling back to the latest/previous
    // resume) must never reappear as the initial value of `selected`.
    assert.doesNotMatch(clientSrc, /useState<string \| null>\(resumes\[0\]\?\.id/);
  });

  test('1. previous analysis (initialAudit) exists, but no current resume selected → canAnalyze is false, button disabled', () => {
    // initialAudit only ever feeds `audit`/`auditRunId`/`auditMeta` — never
    // `selected` — so a displayed prior result cannot enable the button.
    const selectedInitStart = clientSrc.indexOf('const [selected, setSelected]');
    const region = clientSrc.slice(selectedInitStart, selectedInitStart + 100);
    assert.doesNotMatch(region, /initialAudit/);
    assert.match(dashboardSrc, /disabled=\{!!busy \|\| !canAnalyze\}/);
    assert.match(clientSrc, /canAnalyze=\{!!selected\}/);
  });

  test('2. historical resumes exist (resumes prop non-empty), but no current resume selected → canAnalyze is false, button disabled', () => {
    // `resumes` (the historical list prop) must not appear anywhere near
    // `selected`'s own initialization.
    const selectedInitStart = clientSrc.indexOf('const [selected, setSelected]');
    const region = clientSrc.slice(selectedInitStart, selectedInitStart + 100);
    assert.doesNotMatch(region, /resumes\[0\]/);
    assert.doesNotMatch(region, /\bresumes\b/);
  });

  test('3. an explicit current resume selection (an in-session action) enables the button', () => {
    // `selected` is only ever set to a REAL id by an explicit in-session
    // action: upload() reacting to a just-completed upload,
    // adoptCreatedResume() reacting to the user confirming "update profile
    // with this resume" (2026-07-25), or onIntakeGenerated() reacting to a
    // completed guided "No Resume" builder draft (2026-08-31, same rule:
    // just-created-this-visit, never derived from history). `null` is set by
    // discardUpload(), by run()'s success path (2026-07-19 fix — see the
    // stale-selection test below), by the system-resume short-circuit, and
    // by repeatClose() — never anywhere else, and never derived from history.
    const setSelectedCalls = [...clientSrc.matchAll(/setSelected\(([^)]*)\)/g)].map((m) => m[1].trim());
    assert.deepEqual(setSelectedCalls.sort(), ['null', 'null', 'null', 'null', 'row.id', 'row.id', 'row.id'].sort());
    const uploadStart = clientSrc.indexOf('async function upload(');
    const uploadEnd = clientSrc.indexOf('\n  }\n', uploadStart);
    assert.match(clientSrc.slice(uploadStart, uploadEnd), /setSelected\(row\.id\)/);
    const adoptStart = clientSrc.indexOf('function adoptCreatedResume(');
    assert.ok(adoptStart > -1, 'adoptCreatedResume must exist');
    assert.match(clientSrc.slice(adoptStart, adoptStart + 400), /setSelected\(row\.id\)/);
    const intakeStart = clientSrc.indexOf('function onIntakeGenerated(');
    assert.ok(intakeStart > -1, 'onIntakeGenerated must exist');
    assert.match(clientSrc.slice(intakeStart, intakeStart + 400), /setSelected\(row\.id\)/);
  });

  test('6. a successful analysis clears `selected` — a stale selection must not leave "Update profile" clickable with no new resume uploaded', () => {
    // Production bug (2026-07-19): after analyzing resume A, `selected` stayed
    // set to A's id (only `pending` was cleared on success), so canAnalyze
    // stayed true and the button stayed clickable — clicking it again
    // silently re-charged a credit to re-run the AI on the identical,
    // already-analyzed resume. Fix: clear `selected` in the SAME success
    // block that clears `pending`, so canAnalyze goes back to false until an
    // explicit new upload (setSelected(row.id)) re-enables it.
    const runStart = clientSrc.indexOf('async function run(');
    const runEnd = clientSrc.indexOf('\n  }\n', runStart);
    const runBody = clientSrc.slice(runStart, runEnd);
    const pendingClearIdx = runBody.indexOf('setPending(null)');
    const selectedClearIdx = runBody.indexOf('setSelected(null)');
    assert.ok(pendingClearIdx > -1, 'setPending(null) should still run on success');
    assert.ok(selectedClearIdx > -1, 'setSelected(null) must be added to the success path');
    assert.ok(selectedClearIdx > pendingClearIdx, 'setSelected(null) should sit alongside setPending(null) in the success block');
    // Must be inside the success block (before the credits/router.refresh
    // calls that only run on success), not in the catch block.
    const catchIdx = runBody.indexOf('} catch {');
    assert.ok(catchIdx === -1 || selectedClearIdx < catchIdx, 'the clear must happen on the success path, not in the catch block');
  });

  test('4. the button stays disabled while busy, independent of selection', () => {
    assert.match(dashboardSrc, /disabled=\{!!busy \|\| !canAnalyze\}/);
  });

  test('5. run() never calls the API when there is no explicit current resume id — discardUpload never falls back to a historical resume either', () => {
    const runStart = clientSrc.indexOf('async function run(');
    const runFetchIdx = clientSrc.indexOf("fetch('/api/audit'", runStart);
    const runGuard = clientSrc.slice(runStart, runFetchIdx);
    assert.match(runGuard, /const id = resumeId \?\? selected;/);
    assert.match(runGuard, /if \(!id\) return;/);

    const discardStart = clientSrc.indexOf('function discardUpload()');
    const discardEnd = clientSrc.indexOf('\n  }\n', discardStart);
    const discardBody = clientSrc.slice(discardStart, discardEnd);
    assert.match(discardBody, /setSelected\(null\)/);
    assert.doesNotMatch(discardBody, /list\.find/);
  });
});
