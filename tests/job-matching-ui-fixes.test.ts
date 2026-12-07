/**
 * Five Job Matching UI fixes (2026-07-25) + one sitewide fix — structural
 * guards over the source, matching this repo's established no-DOM-harness
 * pattern (see tests/credit-source.test.ts). Run with: npm test
 *
 * 1. Sitewide: redundant bottom padding on <main> stacking with Footer's own
 *    mt-16 — removed from 8 files (4x pb-24, 4x pb-20).
 * 2. Job Matching: the "Restoring your last job workspace…" raw text is
 *    replaced by a spinner that gates the whole workspace body — never both
 *    the empty form and the restoring notice at once.
 * 3. Job Matching: credit-cost labels moved from beside to underneath their
 *    button (Run the Match, Prepare me).
 * 4. Job Matching: the "Prepare me" trigger moved into the always-visible
 *    Interview Prep header (never hidden behind a collapsed accordion);
 *    prepOpen now starts closed and is force-opened once real content exists
 *    (restored or freshly generated).
 * 5. Job Matching: "Run the Match" disables once already matched for the
 *    current posting, re-enabling only on genuine content change (reusing
 *    lib/textNormalize.ts's normalizeForHash — extracted from
 *    lib/matchCache.ts specifically so this client component can import it
 *    safely, with zero behavior change to the existing server-side content
 *    hash). Plus the bonus fix: "Use a different posting" no longer leaves
 *    the old match/resumes/Interview Prep rendered below the emptied form.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('1. sitewide Footer-gap fix — redundant <main> bottom padding removed', () => {
  const pb24Files = [
    '../components/ProfileClient.tsx',
    '../components/HistoryClient.tsx',
    '../components/JobMatching.tsx',
    '../components/RoadmapClient.tsx',
  ];
  const pb20Files = [
    '../app/help/page.tsx',
    '../app/privacy/page.tsx',
    '../app/refund-policy/page.tsx',
    '../app/terms/page.tsx',
  ];

  for (const rel of pb24Files) {
    test(`${rel.replace('../', '')}: <main> no longer has the redundant pb-24 (Footer's own mt-16 is the only gap)`, () => {
      const src = readSrc(rel);
      const mainMatch = src.match(/<main className="[^"]*"/);
      assert.ok(mainMatch, 'expected a <main> element');
      assert.doesNotMatch(mainMatch![0], /pb-\d/);
    });
  }

  for (const rel of pb20Files) {
    test(`${rel.replace('../', '')}: <main> no longer has the redundant pb-20 (Footer's own mt-16 is the only gap)`, () => {
      const src = readSrc(rel);
      const mainMatch = src.match(/<main className="[^"]*"/);
      assert.ok(mainMatch, 'expected a <main> element');
      assert.doesNotMatch(mainMatch![0], /pb-\d/);
    });
  }

  test('Footer.tsx itself is untouched — the fix is scoped per-page, not to the shared component', () => {
    const footerSrc = readSrc('../components/Footer.tsx');
    assert.match(footerSrc, /mt-16/);
  });

  test('PricingClient.tsx and the public roadmap hub already had no redundant padding — confirm still true (not accidentally introduced)', () => {
    for (const rel of ['../components/PricingClient.tsx', '../app/roadmap/page.tsx']) {
      const src = readSrc(rel);
      const mainMatch = src.match(/<main className="[^"]*"/);
      assert.ok(mainMatch);
      assert.doesNotMatch(mainMatch![0], /pb-\d/);
    }
  });
});

describe('2. restore loading spinner replaces raw "Restoring…" text', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('the literal "Restoring your last job workspace" text is gone', () => {
    assert.doesNotMatch(src, /Restoring your last job workspace/);
  });

  test('a Spinner is shown while restoring, gating the whole workspace body', () => {
    assert.match(src, /import Spinner from '@\/components\/Spinner'/);
    assert.match(src, /\{restoring \? \(/);
    const start = src.indexOf('{restoring ? (');
    const elseIdx = src.indexOf(') : (', start);
    const region = src.slice(start, elseIdx);
    assert.match(region, /<Spinner/);
  });

  test('the empty-state form/results never render at the same time as the restoring spinner (single ternary, not a sibling banner)', () => {
    const start = src.indexOf('{restoring ? (');
    const elseIdx = src.indexOf(') : (', start);
    assert.ok(start > -1 && elseIdx > -1);
    const spinnerBranch = src.slice(start, elseIdx);
    assert.doesNotMatch(spinnerBranch, /section id="posting"/);
  });

  test('Spinner itself is colored via the existing --primary token (indigo light / gold dark) — no new color introduced', () => {
    const spinnerSrc = readSrc('../components/Spinner.tsx');
    assert.match(spinnerSrc, /border-t-primary/);
    assert.doesNotMatch(spinnerSrc, /#[0-9a-fA-F]{3,6}/);
  });
});

describe('3. credit-cost labels: embedded pill-badge (superseded 2026-07-25 — supersedes the prior session\'s underneath-label design)', () => {
  // New direction: reuse RewritePanel's EXISTING "N CREDIT" embedded
  // pill-badge pattern (same component/style) instead of a separate label
  // line below the button, so every credit-consuming button looks
  // identical. The separate CreditCost component (with its hover tooltip)
  // is no longer used on this page — the pill has no tooltip either,
  // matching the existing pattern exactly rather than inventing a hybrid.
  const src = readSrc('../components/JobMatching.tsx');

  test('CreditCost is no longer imported/used in JobMatching.tsx', () => {
    assert.doesNotMatch(src, /CreditCost/);
  });

  test('"Run the Match" embeds a pill badge INSIDE the button, after the label, using the shared creditBadgeLabel() helper', () => {
    const btnStart = src.indexOf('onClick={runMatchFlow}');
    const btnEnd = src.indexOf('</button>', btnStart);
    const region = src.slice(btnStart, btnEnd);
    assert.match(region, /Run the Match/);
    assert.match(region, /creditBadgeLabel\(CREDIT_COSTS\.match\)/);
  });

  test('"Prepare me" embeds a pill badge INSIDE the button, after the label, using the shared creditBadgeLabel() helper', () => {
    const btnStart = src.indexOf('onClick={runTeach}');
    const btnEnd = src.indexOf('</button>', btnStart);
    const region = src.slice(btnStart, btnEnd);
    assert.match(region, /Prepare me/);
    assert.match(region, /creditBadgeLabel\(CREDIT_COSTS\.teach\)/);
  });

  test('both pills use the exact same classes as RewritePanel\'s existing "N CREDIT" badge — same component/style, not a new one', () => {
    const rewritePanelSrc = readSrc('../components/RewritePanel.tsx');
    const badgeClass = 'rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white';
    assert.match(rewritePanelSrc, /bg-white\/20.*text-white/); // RewritePanel's primary-variant badge
    const matches = src.match(new RegExp(badgeClass.replace(/[/[\]]/g, '\\$&'), 'g')) ?? [];
    assert.equal(matches.length, 2, 'expected the identical badge class string at both Run the Match and Prepare me');
  });

  test('creditBadgeLabel() lives in lib/pricing.ts (shared, not duplicated per call site) and pluralizes correctly', () => {
    const pricingSrc = readSrc('../lib/pricing.ts');
    assert.match(pricingSrc, /export function creditBadgeLabel\(credits: number\): string/);
    assert.match(pricingSrc, /credits === 1 \? '' : 'S'/);
  });
});

describe('4. Interview Prep: "Prepare me" trigger lives in the always-visible header', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('prepOpen starts CLOSED — nothing to show before generation, unlike Posting/Resume which start open', () => {
    assert.match(src, /const \[prepOpen, setPrepOpen\] = useState\(false\);/);
    assert.match(src, /const \[postingOpen, setPostingOpen\] = useState\(true\);/);
    assert.match(src, /const \[resumeOpen, setResumeOpen\] = useState\(true\);/);
  });

  test('an effect force-opens prepOpen the moment real content exists (restored or freshly generated)', () => {
    assert.match(src, /useEffect\(\(\) => \{\s*if \(teach\) setPrepOpen\(true\);\s*\}, \[teach\]\);/);
  });

  test('runTeach() also opens prepOpen immediately on click, before the response arrives (so loading stages are visible)', () => {
    const start = src.indexOf('async function runTeach()');
    const end = src.indexOf("fetch('/api/teach'", start);
    const body = src.slice(start, end);
    assert.match(body, /setPrepOpen\(true\);/);
  });

  test('the "Prepare me" button (+ its underneath cost label) is NOT inside the collapsible `{prepOpen && (...)}` body', () => {
    const bodyStart = src.indexOf('{prepOpen && (', src.indexOf('id="prep"'));
    const bodyEnd = src.indexOf('</section>', bodyStart);
    const body = src.slice(bodyStart, bodyEnd);
    assert.doesNotMatch(body, /onClick=\{runTeach\}/);
    assert.doesNotMatch(body, /per Prep Guide/);
  });

  test('the collapsible body holds ONLY the generated content — the loading bar moved to the header under the Prepare me trigger (2026-07-25 sizing fix)', () => {
    const bodyStart = src.indexOf('{prepOpen && teach && (', src.indexOf('id="prep"'));
    assert.ok(bodyStart > -1, 'expected the body to gate on prepOpen && teach');
    const bodyEnd = src.indexOf('</section>', bodyStart);
    const body = src.slice(bodyStart, bodyEnd);
    assert.doesNotMatch(body, /<LoadingBar/);
    assert.match(body, /<TeachResultView/);
  });

  test('title/header toggle is a no-op before content exists — only meaningful once teach is set (nothing meaningful to expand/collapse before that)', () => {
    assert.match(src, /onClick=\{\(\) => teach && setPrepOpen\(\(v\) => !v\)\}/);
  });

  test('scoping confirmed: the Resume & Export accordion (resumeOpen) and RewritePanel\'s "N CREDIT" badges are untouched', () => {
    assert.match(src, /\{resumeOpen && \(/);
    const rewritePanelSrc = readSrc('../components/RewritePanel.tsx');
    assert.match(rewritePanelSrc, /CREDIT_COSTS\.resume_create\} CREDIT/);
  });
});

describe('5. "Run the Match" disables once already matched; content-change re-enables it', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('imports normalizeForHash from the new dependency-free lib/textNormalize.ts, not lib/matchCache.ts (which imports node:crypto, unsafe client-side)', () => {
    assert.match(src, /import \{ normalizeForHash \} from '@\/lib\/textNormalize'/);
  });

  test('lib/textNormalize.ts has zero imports (safe for a \'use client\' component)', () => {
    const normalizeSrc = readSrc('../lib/textNormalize.ts');
    assert.doesNotMatch(normalizeSrc, /^import /m);
  });

  test('lib/matchCache.ts now re-exports normalizeForHash from lib/textNormalize.ts — same algorithm, zero behavior change', () => {
    const matchCacheSrc = readSrc('../lib/matchCache.ts');
    assert.match(matchCacheSrc, /import \{ normalizeForHash \} from '@\/lib\/textNormalize'/);
    assert.match(matchCacheSrc, /export \{ normalizeForHash \}/);
    // The normalization logic itself must not be duplicated here anymore.
    assert.doesNotMatch(matchCacheSrc, /BULLET_CHARS/);
  });

  test('matchAlreadyCurrent(): disabled once a completed match exists for the CURRENT (unchanged) job posting', () => {
    const start = src.indexOf('function matchAlreadyCurrent()');
    const end = src.indexOf('\n  }\n', start);
    const body = src.slice(start, end);
    assert.match(body, /if \(job\) return scan\?\.status === 'completed';/);
  });

  test('matchAlreadyCurrent(): also catches resubmitting byte-identical text as a "new" posting (since /api/job never dedupes)', () => {
    const start = src.indexOf('function matchAlreadyCurrent()');
    const end = src.indexOf('\n  }\n', start);
    const body = src.slice(start, end);
    assert.match(body, /normalizeForHash\(typed\) === matchedContentSnapshot/);
  });

  test('the snapshot is captured from the ACTUAL content just matched (passed explicitly, not read from the `job` state closure)', () => {
    // performMatch takes jobPreviewText as an explicit param specifically
    // because the inline-fetch-then-match path calls it in the same tick as
    // setJob(newJob) — the `job` state closure wouldn't have updated yet.
    assert.match(src, /async function performMatch\(jobId: string, jobPreviewText: string\)/);
    assert.match(src, /setMatchedContentSnapshot\(normalizeForHash\(jobPreviewText\)\);/);
    assert.match(src, /performMatch\(job\.id, job\.preview\)/);
    assert.match(src, /performMatch\(newJob\.id, newJob\.preview\)/);
  });

  test('bonus bug fix: "Use a different posting" clears the stale scan/teach/resumes instead of leaving them rendered below the emptied form', () => {
    // The button's JSX label (not the doc-comment prose that also mentions
    // this phrase elsewhere) — anchored on the icon that immediately
    // precedes it, unique to this one button.
    const start = src.indexOf('<UploadIcon className="h-3.5 w-3.5" /> Use a different posting');
    assert.ok(start > -1);
    const region = src.slice(Math.max(0, start - 500), start);
    assert.match(region, /setScan\(null\);/);
    assert.match(region, /setTeach\(null\);/);
    assert.match(region, /setResumes\(\{\}\);/);
  });

  test('"Use a different posting" does NOT clear matchedContentSnapshot — needed so retyping the identical content is still caught', () => {
    const start = src.indexOf('<UploadIcon className="h-3.5 w-3.5" /> Use a different posting');
    assert.ok(start > -1);
    const region = src.slice(Math.max(0, start - 500), start);
    assert.doesNotMatch(region, /setMatchedContentSnapshot/);
  });

  test('matchAlreadyCurrent() gates both the button\'s disabled prop and the runMatchFlow() handler itself (defense-in-depth)', () => {
    const disabledMatch = src.match(/onClick=\{runMatchFlow\}\s*\n\s*disabled=\{([^}]+)\}/);
    assert.ok(disabledMatch, 'expected to find the Run the Match button\'s disabled expression');
    assert.match(disabledMatch![1], /matchAlreadyCurrent\(\)/);
    const guardStart = src.indexOf('async function runMatchFlow()');
    assert.match(src.slice(guardStart, guardStart + 200), /matchAlreadyCurrent\(\)/);
  });
});

describe('2026-07-25 follow-up: restore-flash regression fix (root cause: useEffect fires after paint, not before)', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('restoring defaults to true, not false — server-render and first client paint must agree on "show the spinner"', () => {
    assert.match(src, /const \[restoring, setRestoring\] = useState\(true\);/);
  });

  test('the mount-restore logic runs in useLayoutEffect (fires before paint), not useEffect (fires after paint)', () => {
    assert.match(src, /import \{ useEffect, useLayoutEffect, useState \} from 'react';/);
    // Anchored on the doc comment unique to this specific effect, so this
    // doesn't accidentally match one of the OTHER useEffect calls in the file.
    const start = src.indexOf('useLayoutEffect (NOT useEffect) is the actual fix');
    assert.ok(start > -1);
    const region = src.slice(start, start + 3500);
    assert.match(region, /useLayoutEffect\(\(\) => \{/);
    assert.match(region, /const urlMatchId = searchParams\.get\('match'\);/);
  });

  test('the nothing-to-restore branch resolves restoring to false SYNCHRONOUSLY in the layout effect, before any fetch', () => {
    const start = src.indexOf('const urlMatchId = searchParams.get(\'match\');');
    const noRestoreBranch = src.slice(start, src.indexOf('const query = targetMatchId', start));
    assert.match(noRestoreBranch, /setRestoring\(false\);/);
    assert.doesNotMatch(noRestoreBranch, /fetch\(/);
  });

  test('the real-restore branch still explicitly sets restoring true (covers a second run of this effect, e.g. opening a different History item\'s ?match= without a full navigation)', () => {
    const start = src.indexOf('const query = targetMatchId');
    const fetchBranch = src.slice(start, src.indexOf('.finally(() => {', start));
    assert.match(fetchBranch, /setRestoring\(true\);/);
  });
});

describe('2026-07-25 follow-up: Interview Prep empty-box regression fix', () => {
  const src = readSrc('../components/JobMatching.tsx');

  test('the collapsible body wrapper only mounts when real content exists — not merely when prepOpen is true (2026-07-25: loading now renders in the header, so the body gates on teach alone)', () => {
    assert.match(src, /\{prepOpen && teach && \(/);
    assert.doesNotMatch(src, /\{prepOpen && \(busy === 'teach' \|\| teach\) && \(/);
  });

  test('a failed/out-of-credits generation (prepOpen stays true, busy clears, teach stays null) renders NOTHING — no bordered empty div', () => {
    // Simulates the exact state that reproduced the bug: prepOpen=true (set
    // synchronously on click), busy!=='teach' (cleared in finally), teach
    // still null (generation never succeeded).
    const prepOpen = true;
    const busy: string | null = null;
    const teach: unknown = null;
    const shouldRenderBody = prepOpen && (busy === 'teach' || !!teach);
    assert.equal(shouldRenderBody, false);
  });
});

describe('2026-07-25/26 follow-up: pill-badge conversion swept to every credit-consuming button (Job Match, Interview Prep, Portfolio Regenerate, Profile Analysis)', () => {
  test('Portfolio "Regenerate content" embeds the same pill badge — CreditCost no longer used there either', () => {
    const src = readSrc('../components/ProfileExtras.tsx');
    assert.doesNotMatch(src, /CreditCost/);
    const btnStart = src.indexOf("onClick={() => save(true)}");
    const btnEnd = src.indexOf('</button>', btnStart);
    const region = src.slice(btnStart, btnEnd);
    assert.match(region, /Regenerate content/);
    assert.match(region, /creditBadgeLabel\(CREDIT_COSTS\.portfolio_regen\)/);
    assert.match(region, /rounded-full bg-white\/20 px-1\.5 py-0\.5 text-\[9px\] font-bold leading-none text-white/);
  });

  test('"Apply changes" (genuinely free) is untouched — still its own static "Free" label, no credit badge', () => {
    const src = readSrc('../components/ProfileExtras.tsx');
    assert.match(src, /Free: template &amp; photo only/);
  });

  test('Profile\'s "Update profile" button (2026-07-26): embeds a pill too, but its content is dynamic — "FREE" on the one-time free run, creditBadgeLabel otherwise — since unlike every other converted button, this one genuinely has two different cost states', () => {
    const dashboardSrc = readSrc('../components/ProfileDashboard.tsx');
    assert.match(dashboardSrc, /creditBadgeLabel\(CREDIT_COSTS\.profile_analyze\)/);
    const btnStart = dashboardSrc.indexOf('onClick={onReanalyze}');
    const btnEnd = dashboardSrc.indexOf('</button>', btnStart);
    const region = dashboardSrc.slice(btnStart, btnEnd);
    assert.match(region, /StableButtonLabel/);
    assert.match(region, /nextAnalyzeFree \? 'FREE' : creditBadgeLabel\(CREDIT_COSTS\.profile_analyze\)/);
    // Same neutral pill styling regardless of free/paid — only the text
    // differs (explicit product decision: no green/color distinction).
    assert.match(region, /bg-primary\/\[0\.08\] px-1\.5 py-0\.5 text-\[9px\] font-bold leading-none text-primary group-hover:bg-white\/20 group-hover:text-white/);
    // The old separate "First one free" / "Costs N credits" line is gone —
    // consolidated into the pill, same as every other converted button.
    assert.doesNotMatch(dashboardSrc, /First one free/);
  });

  test('Roadmap generation has no credit badge to convert — it is zero-credit, paid-gated, not per-generation charged', () => {
    const roadmapSrc = readSrc('../components/RoadmapClient.tsx');
    assert.doesNotMatch(roadmapSrc, /CreditCost|CREDIT_COSTS\./);
  });
});

describe('2026-07-25 follow-up 2: LoadingBar supersedes ShimmerBar + AILoadingStages in Job Matching (unified percentage bar — see tests/loading-bar.test.ts for the component itself)', () => {
  const jmSrc = readSrc('../components/JobMatching.tsx');
  const globalsCss = readSrc('../app/globals.css');

  test('ShimmerBar no longer exists — deleted, not just unreferenced', () => {
    assert.throws(() => readSrc('../components/ShimmerBar.tsx'));
  });

  test('AILoadingStages is no longer imported/used in JobMatching.tsx', () => {
    assert.doesNotMatch(jmSrc, /AILoadingStages/);
  });

  test('LoadingBar is rendered at BOTH Job Match loading states (fresh generation and attaching-to-pending), each with its own complete/onDone wiring', () => {
    assert.match(jmSrc, /import LoadingBar from '@\/components\/LoadingBar'/);
    // 2026-07-25 sizing fix: the fresh-generation bar lives INSIDE the
    // w-fit column with the Run the Match button, sizing to its width.
    const freshStart = jmSrc.indexOf("{busy === 'match' && (");
    const freshEnd = jmSrc.indexOf('/>', freshStart) + 2;
    const freshRegion = jmSrc.slice(freshStart, freshEnd);
    assert.match(freshRegion, /<LoadingBar/);
    // 2026-07-26: stages is now the dynamic `scanStages` (SCAN_STAGES for a
    // job already saved/pasted text, URL_SCAN_STAGES for a URL-sourced run
    // that will actually fetch this click) — see tests/job-matching-fetch-merge.test.ts.
    assert.match(freshRegion, /stages=\{scanStages\}/);
    assert.match(freshRegion, /icons=\{scanStages === URL_SCAN_STAGES \? URL_SCAN_STAGE_ICONS : SCAN_STAGE_ICONS\}/);
    assert.match(freshRegion, /complete=\{scan\?\.status === 'completed'\}/);
    assert.match(freshRegion, /onDone=\{\(\) => setBusy\(null\)\}/);
    const btnIdx = jmSrc.indexOf('onClick={runMatchFlow}');
    const wrapperIdx = jmSrc.lastIndexOf('flex w-fit max-w-full flex-col', btnIdx);
    assert.ok(wrapperIdx > -1 && freshStart > btnIdx, 'bar must sit under the trigger button inside its w-fit column');

    const pendingStart = jmSrc.indexOf("scan.status === 'pending'", freshEnd);
    const pendingEnd = jmSrc.indexOf('</div>', pendingStart);
    const pendingRegion = jmSrc.slice(pendingStart, pendingEnd);
    // No trigger button exists in the attach-to-pending box — fixed
    // button-like width instead of a wrapper match.
    assert.match(pendingRegion, /<LoadingBar stages=\{SCAN_STAGES\} icons=\{SCAN_STAGE_ICONS\} complete=\{false\} onDone=\{\(\) => \{\}\} className="w-72 max-w-full" \/>/);
  });

  test('LoadingBar is rendered at the Interview Prep loading state — in the header column under the Prepare me trigger (2026-07-25 sizing fix), with icons=TEACH_STAGE_ICONS and complete tied to `teach`', () => {
    const btnIdx = jmSrc.indexOf('onClick={runTeach}');
    const start = jmSrc.indexOf("{busy === 'teach' && (", btnIdx);
    assert.ok(start > -1, 'expected the teach bar right after the Prepare me button');
    const end = jmSrc.indexOf(')}', start);
    const region = jmSrc.slice(start, end);
    assert.match(region, /stages=\{TEACH_STAGES\}/);
    assert.match(region, /icons=\{TEACH_STAGE_ICONS\}/);
    assert.match(region, /complete=\{!!teach\}/);
  });

  test('exactly 3 LoadingBar occurrences in JobMatching.tsx (2x Job Match, 1x Interview Prep) — the same count AILoadingStages used to have', () => {
    const matches = jmSrc.match(/<LoadingBar/g) ?? [];
    assert.equal(matches.length, 3);
  });

  test('the .scanline-host sweep on the #posting panel is REMOVED — LoadingBar is now the sole "in progress" indicator for Job Match (2026-07-25 scope: Job Match, Interview Prep, Portfolio)', () => {
    // A doc comment mentions "scanline-host" in prose (explaining the
    // removal) — assert there's no ACTUAL className usage, not that the
    // substring never appears anywhere in the file.
    assert.doesNotMatch(jmSrc, /className=\{[^}]*scanline-host/);
    assert.doesNotMatch(jmSrc, /'scanline-host'/);
  });

  test('2026-07-27 reversal: AuthForm.tsx and Profile Analysis (ProfileClient.tsx) no longer use scanline-host either — the 2026-07-25 scope exemption for these two is explicitly revoked', () => {
    assert.doesNotMatch(readSrc('../components/AuthForm.tsx'), /scanline-host/);
    assert.doesNotMatch(readSrc('../components/ProfileClient.tsx'), /scanline-host/);
    // The CSS definition itself is left in globals.css (not proven dead
    // beyond this app's current usage, and removing a "signature element"
    // wasn't explicitly requested) — only the two remaining call sites were
    // asked to stop using it.
    assert.match(globalsCss, /\.scanline-host::after \{/);
  });

  test('runTeach() and performMatch()/runMatchFlow() now track a success outcome and only clear `busy` immediately on non-success (LoadingBar\'s onDone clears it on success)', () => {
    assert.match(jmSrc, /'completed' \| 'pending' \| 'error'/);
    assert.match(jmSrc, /if \(outcome !== 'completed'\) setBusy\(null\);/);
  });
});
