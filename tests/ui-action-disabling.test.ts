/**
 * UI-state patch (added 2026-07-18) — two buttons that stayed enabled when
 * clicking them would be pointless or wasteful:
 *   (1) "Update profile" ("Analyse Profile") in components/ProfileDashboard.tsx
 *       — already fixed in an earlier patch (canAnalyze), reconfirmed here.
 *   (2) "Prepare me" (Interview Prep) in components/JobMatching.tsx — stayed
 *       enabled even after saved/restored Interview Prep already existed for
 *       the current Job Match, risking a second API call and a second
 *       2-credit charge for content already on screen.
 *
 * Scope: UI disabled-state only. No idempotency/caching/fingerprint/migration
 * work, no API changes — app/api/teach/route.ts's own server-side lock
 * (supabase/2026-07-17-teach-idempotency.sql) is unchanged and untouched by
 * this patch; this is a client-side guard against calling it needlessly.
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

describe('Bug 1 — Analyse Profile button reflects resume selection, not just the click handler', () => {
  const dashboardSrc = readSrc('../components/ProfileDashboard.tsx');
  const clientSrc = readSrc('../components/ProfileClient.tsx');

  test('1. disabled when no resume is selected (canAnalyze false)', () => {
    // The disabled attribute itself depends on canAnalyze — not merely a
    // no-op inside the click handler — so the button is visually and
    // functionally unclickable, not just silently ignored on click.
    assert.match(dashboardSrc, /disabled=\{!!busy \|\| !canAnalyze\}/);
    assert.match(clientSrc, /canAnalyze=\{!!selected\}/);
  });

  test('2. enabled when a valid resume is selected (canAnalyze true) and nothing is busy', () => {
    // The ONLY two conditions gating this button are `busy` and
    // `!canAnalyze` — no other clause could keep it disabled once a resume
    // is selected and nothing is in flight.
    const start = dashboardSrc.indexOf('onClick={onReanalyze}');
    const region = dashboardSrc.slice(start, start + 200);
    const match = region.match(/disabled=\{([^}]+)\}/);
    assert.ok(match, 'expected to find the "Update profile" button\'s disabled expression');
    const expr = match![1].replace(/\s+/g, '');
    assert.equal(expr, '!!busy||!canAnalyze');
  });

  test('3. disabled while analysis is running (busy === "audit")', () => {
    assert.match(dashboardSrc, /disabled=\{!!busy \|\| !canAnalyze\}/);
    // busy is set to 'audit' for the duration of the request in ProfileClient's run().
    const start = clientSrc.indexOf('async function run(');
    const end = clientSrc.indexOf("fetch('/api/audit'", start);
    const body = clientSrc.slice(start, end);
    assert.match(body, /setBusy\('audit'\)/);
  });
});

describe('Bug 2 — "Prepare me" reflects saved Interview Prep existence and in-flight generation', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('4. once saved Interview Prep already exists for this Job Match (teach is set), the "Prepare me" button is ABSENT, not merely disabled', () => {
    // 2026-07-25 redesign: the header renders a 3-way ternary —
    // `{teach && busy !== 'teach' ? (<export links + chevron>) : outOfCredits === 'teach' ? (<out-of-credits banner>) : (<Prepare me button + LoadingBar>)}`
    // — so the button's onClick can only ever appear in the FINAL (falsy)
    // branch, strictly after the truthy-teach branch's own markup. (The
    // `busy !== 'teach'` guard keeps the falsy branch — and its LoadingBar —
    // mounted through the success flash; the trigger button itself is still
    // absent once teach exists because runTeach can't fire again while busy,
    // and after onDone clears busy the truthy branch takes over.) There is
    // nothing left to "disable" in the teach-exists case: the trigger simply
    // isn't rendered (see test 7 below for the defense-in-depth guard on the
    // handler itself, for belt-and-suspenders against any other trigger path).
    const teachBranchStart = src.indexOf("{teach && busy !== 'teach' ? (");
    const outOfCreditsBranchStart = src.indexOf("outOfCredits === 'teach' ? (", teachBranchStart);
    const onClickIdx = src.indexOf('onClick={runTeach}');
    assert.ok(teachBranchStart > -1 && outOfCreditsBranchStart > -1 && onClickIdx > -1);
    assert.ok(
      onClickIdx > outOfCreditsBranchStart,
      'the Prepare me button must sit strictly after the truthy-teach and out-of-credits branches — never alongside/inside them'
    );
  });

  test('5. disabled while generation is in progress (busy === "teach")', () => {
    assert.match(src, /disabled=\{busy !== null\}/);
    const start = src.indexOf('async function runTeach()');
    const end = src.indexOf('\n  }\n', start);
    const body = src.slice(start, end);
    assert.match(body, /setBusy\('teach'\)/);
  });

  test('6. enabled whenever nothing is running (the button itself only ever renders when there is no saved Interview Prep)', () => {
    // The ONLY condition gating this button is `busy !== null` — the old
    // `|| !!teach` clause was redundant by construction after the redesign
    // (the button no longer renders at all once `teach` exists) and was
    // removed rather than kept as dead defensive code.
    const match = src.match(/onClick=\{runTeach\}\s*\n\s*disabled=\{([^}]+)\}/);
    assert.ok(match, 'expected to find the Prepare me button\'s disabled expression');
    const expr = match![1].replace(/\s+/g, '');
    assert.equal(expr, 'busy!==null');
  });

  test('7. runTeach() itself never calls the API if saved Interview Prep already exists — defense-in-depth beyond the disabled button', () => {
    const start = src.indexOf('async function runTeach()');
    const guardEnd = src.indexOf("fetch('/api/teach'", start);
    const guardRegion = src.slice(start, guardEnd);
    assert.match(guardRegion, /if \(!scan \|\| teach\) return;/);
  });

  test('reopening saved Interview Prep remains free — the restore/poll paths that populate `teach` never call POST /api/teach', () => {
    // Restore-on-mount effect (GET /api/job-session) and the pending-match
    // poll effect both set `teach` directly from the read-only restore
    // response — neither path is inside runTeach, so populating a saved
    // result never touches the paid endpoint.
    const setTeachSites = [...src.matchAll(/setTeach\(([^)]*)\)/g)].map((m) => m[1]);
    assert.ok(setTeachSites.length >= 2, 'expected setTeach to be called from more than just runTeach (restore + poll)');
    assert.ok(
      setTeachSites.some((s) => s.includes('data.teach')),
      'expected at least one setTeach(...) call fed directly by a restore/poll response, not runTeach\'s own state'
    );
  });

  test('accordion/export behavior is untouched — TeachResultView is still rendered unconditionally once `teach` exists', () => {
    // Multi-line post-redesign (also passes startExpanded/key/hideHeading
    // for the page-level Expand all/Collapse all control and the outer
    // "Interview prep" card's own header — see JobMatching.tsx/
    // TeachResultView.tsx) — still gated on nothing but `teach` existing,
    // same as before. `{teach && (` alone is no longer unique (the card's
    // header also uses it for the project-count badge/DOCX/PDF links), so
    // anchor on the component tag itself instead.
    const start = src.indexOf('<TeachResultView');
    assert.ok(start > -1, 'expected <TeachResultView to be rendered');
    const region = src.slice(Math.max(0, start - 150), start + 200);
    assert.match(region, /\{teach && \(/);
    assert.match(region, /<TeachResultView/);
    assert.match(region, /projects=\{teach\.projects\}/);
    assert.match(region, /teachRunId=\{teach\.id\}/);
  });
});
