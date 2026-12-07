/**
 * Score-band system + count-up reveal (2026-07-27) for the Profile Analysis
 * score card.
 *
 * lib/scoreBand.ts is pure data/logic, so it's imported and exercised for
 * real. useCountUp and the React wiring are verified structurally (no
 * DOM/React harness in this repo — same convention as
 * tests/loading-bar.test.ts). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { scoreBandFor } from '../lib/scoreBand.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const countUpSrc = readSrc('../lib/useCountUp.ts');
const scoreBandSrc = readSrc('../lib/scoreBand.ts');
const dashboardSrc = readSrc('../components/ProfileDashboard.tsx');
const clientSrc = readSrc('../components/ProfileClient.tsx');
const globalsCss = readSrc('../app/globals.css');

describe('scoreBandFor: thresholds exactly as specified in the reference sheet', () => {
  test('boundary values land in the right band (every threshold checked from both sides)', () => {
    const cases: Array<[number, string]> = [
      [0, 'needs-improvement'],
      [39, 'needs-improvement'],
      [40, 'developing'],
      [59, 'developing'],
      [60, 'good-progress'],
      [74, 'good-progress'],
      [75, 'strong'],
      [89, 'strong'],
      [90, 'excellent'],
      [100, 'excellent'],
    ];
    for (const [score, expected] of cases) {
      assert.equal(scoreBandFor(score).id, expected, `score ${score}`);
    }
  });

  test('labels match the reference sheet, including the 89/90 label split', () => {
    assert.equal(scoreBandFor(20).label, 'Needs improvement');
    assert.equal(scoreBandFor(50).label, 'Developing');
    assert.equal(scoreBandFor(68).label, 'Good progress');
    assert.equal(scoreBandFor(88).label, 'Strong profile');
    assert.equal(scoreBandFor(92).label, 'Excellent');
  });

  test('75-100 is ONE green gradient — "Strong profile" and "Excellent" differ in LABEL only, sharing the green token (the confirmed reconciliation of the sheet\'s swatch table vs its label table)', () => {
    assert.equal(scoreBandFor(80).token, 'green');
    assert.equal(scoreBandFor(95).token, 'green');
    assert.notEqual(scoreBandFor(80).label, scoreBandFor(95).label);
  });

  test('each lower band gets its own distinct colour token', () => {
    assert.equal(scoreBandFor(10).token, 'red');
    assert.equal(scoreBandFor(45).token, 'amber');
    assert.equal(scoreBandFor(70).token, 'blue');
  });

  test('out-of-range and non-finite scores clamp instead of throwing — this renders a user-facing card off model data', () => {
    assert.equal(scoreBandFor(-20).id, 'needs-improvement');
    assert.equal(scoreBandFor(140).id, 'excellent');
    assert.equal(scoreBandFor(Number.NaN).id, 'needs-improvement');
    assert.equal(scoreBandFor(Number.POSITIVE_INFINITY).id, 'needs-improvement');
  });

  test('the two green bands (strong/excellent) reuse the same note text — verifies the reconciliation described in scoreBand.ts\'s header comment, not a copy against an external source', () => {
    assert.equal(scoreBandFor(80).note, scoreBandFor(95).note);
  });

  test('2026-07-26: lib/dashboard.ts\'s old band/bandNote (85/70/55 thresholds) were removed as dead code once the public landing carousel migrated to scoreBandFor — this was their only consumer repo-wide', () => {
    const dashboardLib = readSrc('../lib/dashboard.ts');
    assert.doesNotMatch(dashboardLib, /bandNote/);
    assert.doesNotMatch(dashboardLib, /\bband:/);
    const carouselSrc = readSrc('../components/HeroJourneyCarousel.tsx');
    assert.doesNotMatch(carouselSrc, /data\.band/);
    assert.match(carouselSrc, /scoreBandFor/);
  });
});

describe('colour tokens live in globals.css, both themes, no raw hex in components', () => {
  test('every band token family is defined with the reference sheet\'s exact gradient values', () => {
    assert.match(globalsCss, /--score-red-from: 239 68 68;/); // #EF4444
    assert.match(globalsCss, /--score-red-to: 251 113 133;/); // #FB7185
    assert.match(globalsCss, /--score-amber-from: 245 158 11;/); // #F59E0B
    assert.match(globalsCss, /--score-amber-to: 250 204 21;/); // #FACC15
    assert.match(globalsCss, /--score-blue-from: 59 130 246;/); // #3B82F6
    assert.match(globalsCss, /--score-blue-to: 99 102 241;/); // #6366F1
    assert.match(globalsCss, /--score-green-from: 16 185 129;/); // #10B981
    assert.match(globalsCss, /--score-green-to: 132 204 22;/); // #84CC16
  });

  test('every token family is defined in BOTH :root and .dark (a missing dark value would render an invalid colour, not fall back)', () => {
    for (const token of ['red', 'amber', 'blue', 'green']) {
      for (const part of ['from', 'to', 'text']) {
        const occurrences = globalsCss.match(new RegExp(`--score-${token}-${part}:`, 'g')) ?? [];
        assert.equal(occurrences.length, 2, `--score-${token}-${part} should be defined twice (light + dark)`);
      }
    }
  });

  test('per the sheet\'s accessibility note, amber TEXT is a darker step than the bright amber gradient — never #FACC15 as body text', () => {
    assert.match(globalsCss, /--score-amber-text: 180 83 9;/); // #B45309, light mode
    assert.doesNotMatch(globalsCss, /--score-amber-text: 250 204 21;/);
  });

  test('ScoreRing references the tokens, never raw hex', () => {
    const start = dashboardSrc.indexOf('function ScoreRing(');
    const end = dashboardSrc.indexOf('\n}', start);
    const body = dashboardSrc.slice(start, end);
    assert.match(body, /rgb\(var\(--score-\$\{band\.token\}-from\)\)/);
    assert.match(body, /rgb\(var\(--score-\$\{band\.token\}-to\)\)/);
    assert.match(body, /rgb\(var\(--score-\$\{band\.token\}-text\)\)/);
    assert.doesNotMatch(body, /#[0-9a-fA-F]{3,6}/);
    // The old fixed indigo gradient is gone.
    assert.doesNotMatch(body, /rgb\(var\(--primary\)\)/);
  });
});

describe('useCountUp: animation gating', () => {
  test('runId 0 means no animation — the stored score renders immediately (plain page reload must not replay)', () => {
    assert.match(countUpSrc, /useState\(\(\) => \(runId === 0 \? target : from\)\)/);
    assert.match(countUpSrc, /if \(runId === 0\) \{\s*setValue\(target\);\s*return;\s*\}/);
  });

  test('a non-zero runId animates from `from` (0 by default), and CHANGING it replays (runId is an effect dep)', () => {
    assert.match(countUpSrc, /setValue\(from\);/);
    assert.match(countUpSrc, /\}, \[target, runId, from\]\);/);
  });

  test('honors prefers-reduced-motion by jumping straight to the target', () => {
    assert.match(countUpSrc, /prefers-reduced-motion: reduce/);
  });

  test('cancels its animation frame on unmount — no setState after teardown', () => {
    assert.match(countUpSrc, /cancelAnimationFrame\(frameRef\.current\)/);
  });

  test('is a SEPARATE hook from useHonestProgress, not a reuse of the progress simulator', () => {
    // The doc comment names useHonestProgress in prose (explaining WHY they
    // are separate) — assert there's no real import/call, not that the
    // substring is absent. Same convention as the scanline-host test in
    // tests/job-matching-ui-fixes.test.ts.
    assert.doesNotMatch(countUpSrc, /import .*useHonestProgress/);
    assert.doesNotMatch(countUpSrc, /useHonestProgress\(/);
    assert.doesNotMatch(countUpSrc, /CAP_PERCENT/);
  });

  test('rounds per frame so the band recomputes on whole numbers', () => {
    assert.match(countUpSrc, /setValue\(Math\.round\(from \+ \(target - from\) \* easeOut\(t\)\)\)/);
  });
});

describe('band colour tracks the ANIMATED value, not the final target (the "must sweep red->amber->blue->green" requirement)', () => {
  test('ScoreRing derives its band from the interpolated `displayed` value', () => {
    const start = dashboardSrc.indexOf('function ScoreRing(');
    const end = dashboardSrc.indexOf('\n}', start);
    const body = dashboardSrc.slice(start, end);
    assert.match(body, /const displayed = useCountUp\(value, runId\);/);
    assert.match(body, /const band = scoreBandFor\(displayed\);/);
    // Explicitly NOT derived from the final target.
    assert.doesNotMatch(body, /scoreBandFor\(value\)/);
  });

  test('the ring arc is drawn from `displayed` too, so number and arc move together', () => {
    const start = dashboardSrc.indexOf('function ScoreRing(');
    const end = dashboardSrc.indexOf('\n}', start);
    const body = dashboardSrc.slice(start, end);
    assert.match(body, /Math\.min\(100, displayed\)/);
  });

  test('the band label/note render INSIDE ScoreRing, sharing `displayed` — they can never show the destination band while the ring is still climbing', () => {
    const start = dashboardSrc.indexOf('function ScoreRing(');
    const end = dashboardSrc.indexOf('\n}', start);
    const body = dashboardSrc.slice(start, end);
    assert.match(body, /\{band\.label\}/);
    assert.match(body, /\{band\.note\}/);
    // The card must no longer render the old dashboard-derived band/note.
    assert.doesNotMatch(dashboardSrc, /\{d\.band\}/);
    assert.doesNotMatch(dashboardSrc, /\{d\.bandNote\}/);
  });
});

describe('the ring swap happens in the SCORE card, and the redundant second ring is gone', () => {
  test('card 1 swaps ScoreRing <-> LoadingRing on busy, at score geometry', () => {
    const anchor = dashboardSrc.indexOf('Resume score');
    const region = dashboardSrc.slice(anchor, anchor + 1200);
    assert.match(region, /busy === 'audit' \? \(/);
    assert.match(region, /<LoadingRing/);
    assert.match(region, /size="score"/);
    assert.match(region, /<ScoreRing value=\{d\.overall\} runId=\{scoreRunId\} \/>/);
  });

  test('exactly ONE LoadingRing remains in ProfileDashboard — the second, smaller one next to the button (the reported "ring in the wrong place") is removed', () => {
    const occurrences = dashboardSrc.match(/<LoadingRing/g) ?? [];
    assert.equal(occurrences.length, 1);
  });
});

describe('unmount-timing fix: the result is committed only after the ring finishes', () => {
  test('run() stashes the payload instead of committing `audit` immediately (committing it unmounted EmptyState mid-climb on a first-ever analysis)', () => {
    const runStart = clientSrc.indexOf('async function run(');
    const runEnd = clientSrc.indexOf('\n  }\n', runStart);
    const runBody = clientSrc.slice(runStart, runEnd);
    assert.match(runBody, /pendingResultRef\.current = \{/);
    // The success tail must NOT call setAudit directly any more.
    const tail = runBody.slice(runBody.indexOf('setSystemNotice(null);'));
    assert.doesNotMatch(tail, /setAudit\(/);
  });

  test('onAnalyzeDone is what commits the result AND arms the count-up — one mechanism covering first-ever and re-analysis alike', () => {
    const start = clientSrc.indexOf('function onAnalyzeDone()');
    const end = clientSrc.indexOf('\n  }\n', start);
    const body = clientSrc.slice(start, end);
    assert.match(body, /setAudit\(result\.audit\)/);
    assert.match(body, /setAuditRunId\(result\.auditRunId\)/);
    assert.match(body, /setAuditMeta\(result\.meta\)/);
    assert.match(body, /setScoreRunId\(\(n\) => n \+ 1\)/);
    assert.match(body, /setBusy\(null\)/);
  });

  test('scoreRunId starts at 0 (no animation on a plain reload) and is threaded into ProfileDashboard', () => {
    assert.match(clientSrc, /const \[scoreRunId, setScoreRunId\] = useState\(0\);/);
    assert.match(clientSrc, /scoreRunId=\{scoreRunId\}/);
    assert.match(dashboardSrc, /scoreRunId = 0,/);
  });

  test('the nonce is bumped ONLY inside onAnalyzeDone — never on mount, never on a reload path', () => {
    const occurrences = clientSrc.match(/setScoreRunId\(/g) ?? [];
    assert.equal(occurrences.length, 1);
  });
});

describe('useCountUp: optional `from` param (2026-07-26, HeroJourneyCarousel)', () => {
  test('defaults to 0 so the two pre-existing callers (ProfileDashboard, ProfileClient) are unaffected', () => {
    assert.match(countUpSrc, /export function useCountUp\(target: number, runId: number, from: number = 0\): number/);
  });

  test('interpolates from `from` to `target`, not always from 0', () => {
    assert.match(countUpSrc, /setValue\(Math\.round\(from \+ \(target - from\) \* easeOut\(t\)\)\)/);
    assert.match(countUpSrc, /setValue\(from\);/);
  });
});

describe('HeroJourneyCarousel (2026-07-26): migrated to scoreBandFor, chained count-up reveal', () => {
  const carouselSrc = readSrc('../components/HeroJourneyCarousel.tsx');

  test('imports scoreBandFor and useCountUp instead of a local tone()/toneClasses() system', () => {
    assert.match(carouselSrc, /import \{ scoreBandFor \} from '@\/lib\/scoreBand';/);
    assert.match(carouselSrc, /import \{ useCountUp \} from '@\/lib\/useCountUp';/);
    assert.doesNotMatch(carouselSrc, /function tone\(/);
    assert.doesNotMatch(carouselSrc, /function toneClasses\(/);
  });

  test('ScoreGauge computes its band from its own `value` prop — no more externally-passed colorClass', () => {
    const start = carouselSrc.indexOf('function ScoreGauge(');
    const end = carouselSrc.indexOf('\n}', start);
    const body = carouselSrc.slice(start, end);
    assert.doesNotMatch(body, /colorClass/);
    assert.match(body, /scoreBandFor\(value\)/);
  });

  test('three chained count-up legs: 0->33, 33->overall, overall->potential', () => {
    assert.match(carouselSrc, /useCountUp\(33, analysingSeq, 0\)/);
    assert.match(carouselSrc, /useCountUp\(data\.overall, scoreSeq, 33\)/);
    assert.match(carouselSrc, /useCountUp\(data\.potential, improvedSeq, data\.overall\)/);
  });

  test('useSlideReveal ties each leg to its real slide index (1, 2, 5) so it replays every loop', () => {
    assert.match(carouselSrc, /useSlideReveal\(slide, 1\)/);
    assert.match(carouselSrc, /useSlideReveal\(slide, 2\)/);
    assert.match(carouselSrc, /useSlideReveal\(slide, 5\)/);
  });

  test('the Issues slide keeps its own severity system — untouched, not a score band', () => {
    assert.match(carouselSrc, /function severityClasses\(/);
    assert.match(carouselSrc, /severityClasses\(issue\.severity\)/);
  });

  test('HeroDashboardData no longer carries band/bandNote', () => {
    const start = carouselSrc.indexOf('export interface HeroDashboardData');
    const end = carouselSrc.indexOf('\n}', start);
    const body = carouselSrc.slice(start, end);
    assert.doesNotMatch(body, /band/);
  });
});
