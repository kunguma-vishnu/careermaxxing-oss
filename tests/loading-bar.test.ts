/**
 * LoadingBar (2026-07-25) — unified gradient-percentage progress bar,
 * replacing AILoadingStages + ShimmerBar across 6 flows: Job Match,
 * Interview Prep, Roadmap generation + project-block continuation,
 * Create/Tailor Resume (both variants), Portfolio generation. Profile
 * Analysis is deliberately excluded from THIS list — not one of the 6 flows
 * named for this replacement. It moved (2026-07-26) from AILoadingStages to
 * the circular LoadingRing (components/LoadingRing.tsx), which shares this
 * same honest-percentage mechanic via lib/useHonestProgress.ts rather than
 * duplicating it — see tests/profile-analysis-loading-ring.test.ts.
 *
 * Structural guards over the source, matching this repo's established
 * no-DOM-harness pattern (see tests/credit-source.test.ts), plus a few
 * behavioral unit tests on the pure percentage/stage-selection math itself
 * (extracted inline below, mirroring the component's own logic exactly —
 * no DOM rendering needed to verify arithmetic). Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { LoadingStage } from '../components/AILoadingStages.tsx';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');
const loadingBarSrc = readSrc('../components/LoadingBar.tsx');
const globalsCss = readSrc('../app/globals.css');
// 2026-07-26: the honest-percentage mechanic (CAP_PERCENT, success-flash
// timing, stage-selection math) was extracted out of LoadingBar.tsx into
// this shared hook so LoadingRing (circular variant, Profile Analysis) can
// reuse it verbatim instead of a second hand-rolled copy.
const honestProgressSrc = readSrc('../lib/useHonestProgress.ts');
const loadingRingSrc = readSrc('../components/LoadingRing.tsx');

const CAP_PERCENT = 88;

/** Mirrors LoadingBar's own stage-selection + percent math exactly, so this
 *  file can unit-test the arithmetic without a DOM/React harness. */
function computeAt(stages: LoadingStage[], elapsed: number) {
  const timeToLastStage = stages.slice(0, -1).reduce((sum, s) => sum + s.minMs, 0) || 1;
  let cumulative = 0;
  let stageIndex = stages.length - 1;
  for (let i = 0; i < stages.length; i++) {
    if (elapsed < cumulative + stages[i].minMs || i === stages.length - 1) {
      stageIndex = i;
      break;
    }
    cumulative += stages[i].minMs;
  }
  const percent = Math.min(CAP_PERCENT, Math.round((elapsed / timeToLastStage) * CAP_PERCENT));
  return { stageIndex, percent };
}

const FIXTURE_STAGES: LoadingStage[] = [
  { message: 'Stage 1', minMs: 1000 },
  { message: 'Stage 2', minMs: 2000 },
  { message: 'Stage 3 (last)', minMs: 5000 }, // never consulted for timing, see below
];

describe('percentage mechanic: honest, derived from the SAME clock that picks the stage message', () => {
  test('percent is 0 at elapsed=0', () => {
    assert.equal(computeAt(FIXTURE_STAGES, 0).percent, 0);
  });

  test('percent climbs linearly toward CAP_PERCENT as elapsed approaches timeToLastStage (sum of all but the LAST stage\'s minMs)', () => {
    // timeToLastStage = 1000 + 2000 = 3000 (stage 3's own 5000 excluded)
    const atHalfway = computeAt(FIXTURE_STAGES, 1500);
    assert.equal(atHalfway.percent, Math.round((1500 / 3000) * CAP_PERCENT));
    assert.ok(atHalfway.percent > 0 && atHalfway.percent < CAP_PERCENT);
  });

  test('percent hits exactly CAP_PERCENT right at timeToLastStage, and holds there indefinitely after (never exceeds it while not yet complete)', () => {
    assert.equal(computeAt(FIXTURE_STAGES, 3000).percent, CAP_PERCENT);
    assert.equal(computeAt(FIXTURE_STAGES, 3000 + 999_999).percent, CAP_PERCENT);
  });

  test('the LAST stage\'s minMs is genuinely excluded from timeToLastStage — mirrors a real quirk in AILoadingStages\' own scheduling (it never schedules a timeout past the final index, so that value was always dead data there too)', () => {
    const withHugeLastStage: LoadingStage[] = [{ message: 'a', minMs: 1000 }, { message: 'b (last)', minMs: 999_999 }];
    // timeToLastStage should be 1000 (just the first stage), NOT 1000 + 999999
    assert.equal(computeAt(withHugeLastStage, 1000).percent, CAP_PERCENT);
  });

  test('stage selection advances in lockstep with percent — both driven by the same elapsed-time clock, can never drift apart', () => {
    assert.equal(computeAt(FIXTURE_STAGES, 500).stageIndex, 0);
    assert.equal(computeAt(FIXTURE_STAGES, 1500).stageIndex, 1);
    assert.equal(computeAt(FIXTURE_STAGES, 3500).stageIndex, 2); // holds on final stage past timeToLastStage
  });

  test('AILoadingStages itself really does never schedule past the final stage index (confirms the "dead data" claim above against the actual source, not just this file\'s own mirrored logic)', () => {
    const aiLoadingStagesSrc = readSrc('../components/AILoadingStages.tsx');
    assert.match(aiLoadingStagesSrc, /if \(cancelled \|\| i >= stages\.length - 1\) return;/);
  });
});

describe('LoadingBar component: props, success-flash mechanic, no hardcoded colors', () => {
  test('accepts stages, icons (2026-07-27: one per stage, not a single static icon), complete, onDone, and an optional className', () => {
    assert.match(loadingBarSrc, /stages: LoadingStage\[\];/);
    assert.match(loadingBarSrc, /icons: readonly \(\(props: \{ className\?: string \}\) => JSX\.Element\)\[\];/);
    assert.match(loadingBarSrc, /complete: boolean;/);
    assert.match(loadingBarSrc, /onDone: \(\) => void;/);
    assert.match(loadingBarSrc, /const Icon = icons\[stageIndex\];/);
  });

  test('LoadingBar delegates the mechanic to the shared hook, not a second copy', () => {
    assert.match(loadingBarSrc, /import \{ useHonestProgress \} from '@\/lib\/useHonestProgress';/);
    assert.match(loadingBarSrc, /useHonestProgress\(stages, complete, onDone\)/);
  });

  test('flipping `complete` to true starts a fixed-duration success flash before calling onDone — not an immediate unmount (lib/useHonestProgress.ts)', () => {
    assert.match(honestProgressSrc, /export const SUCCESS_FLASH_MS = 500;/);
    assert.match(honestProgressSrc, /if \(!complete\) return;/);
    assert.match(honestProgressSrc, /setFlashing\(true\);/);
    assert.match(honestProgressSrc, /setTimeout\(onDone, SUCCESS_FLASH_MS\)/);
  });

  test('percent jumps straight to 100 during the flash, regardless of the simulated climb — never shows a value lower than reality once complete (lib/useHonestProgress.ts)', () => {
    assert.match(honestProgressSrc, /const percent = flashing \? 100 : simulatedPercent;/);
  });

  test('CAP_PERCENT is in the requested 85-90 range (lib/useHonestProgress.ts)', () => {
    const match = honestProgressSrc.match(/export const CAP_PERCENT = (\d+);/);
    assert.ok(match);
    const cap = Number(match![1]);
    assert.ok(cap >= 85 && cap <= 90, `expected CAP_PERCENT in [85,90], got ${cap}`);
  });

  test('LoadingRing (circular variant, Profile Analysis) shares the exact same hook — never a duplicated mechanic', () => {
    assert.match(loadingRingSrc, /import \{ useHonestProgress \} from '@\/lib\/useHonestProgress';/);
    assert.match(loadingRingSrc, /useHonestProgress\(stages, complete, onDone\)/);
    assert.doesNotMatch(loadingRingSrc, /const CAP_PERCENT/);
    assert.doesNotMatch(loadingRingSrc, /const SUCCESS_FLASH_MS/);
  });

  test('three visual states map to three distinct CSS classes: loading (active), almost-done, success', () => {
    assert.match(loadingBarSrc, /loading-bar-success/);
    assert.match(loadingBarSrc, /loading-bar-almost/);
    assert.match(loadingBarSrc, /loading-bar-active/);
  });

  test('no hardcoded hex colors in the component itself — theming lives entirely in globals.css tokens', () => {
    assert.doesNotMatch(loadingBarSrc, /#[0-9a-fA-F]{3,6}/);
  });

  test('CSS: gradients use the dedicated --progress-from/to/end tokens (2026-07-25 pixel-comparison fix: --primary/--indigo were ~10 deg apart in light mode = invisible gradient, and --primary goes GOLD in dark mode — the bar must stay indigo->purple in both themes, success finishes magenta)', () => {
    // Tokens defined in BOTH :root and .dark — the dark values deliberately do NOT follow --primary's gold shift.
    assert.match(globalsCss, /--progress-from: 79 70 229;/);
    assert.match(globalsCss, /--progress-to: 168 85 247;/);
    assert.match(globalsCss, /--progress-end: 236 72 153;/);
    assert.match(globalsCss, /--progress-from: 99 102 241;/);
    assert.match(globalsCss, /\.loading-bar-active \{\s*background-image: linear-gradient\(90deg, rgb\(var\(--progress-from\)\), rgb\(var\(--progress-to\)\)\);/);
    assert.match(globalsCss, /\.loading-bar-almost \{\s*background-image: linear-gradient\(90deg, rgb\(var\(--progress-from\) \/ 0\.55\), rgb\(var\(--progress-to\) \/ 0\.55\)\);/);
    assert.match(globalsCss, /\.loading-bar-success \{\s*background-image: linear-gradient\(90deg, rgb\(var\(--progress-from\)\), rgb\(var\(--progress-to\)\), rgb\(var\(--progress-end\)\)\);/);
    // Track pairs with the fill and stays visible on both themes.
    assert.match(globalsCss, /\.loading-bar-track \{\s*background-color: rgb\(var\(--progress-from\) \/ 0\.08\);/);
  });

  test('the dotted texture overlay is a fixed low-opacity white decoration, not a semantic/brand color — and is isolated to its own ::after rule (easy to drop per the approved "drop if it hurts legibility" fallback)', () => {
    assert.match(globalsCss, /\.loading-bar-fill::after \{/);
    assert.match(globalsCss, /radial-gradient\(rgb\(255 255 255 \/ 0\.35\) 1px, transparent 1\.5px\)/);
  });

  test('respects prefers-reduced-motion (same practice as the scanline/ShimmerBar precedent)', () => {
    assert.match(globalsCss, /@media \(prefers-reduced-motion: reduce\) \{\s*\.loading-bar-fill \{ transition: none !important; \}/);
  });
});

describe('all 6 flows wired to LoadingBar (Profile Analysis/AUDIT_STAGES deliberately excluded)', () => {
  // 2026-07-27: each flow now wires a per-stage icons array (mirroring
  // LoadingRing's checklist icons) instead of one static icon for the whole
  // bar. Job Match's fresh-generation instance switches between SCAN_STAGES
  // and URL_SCAN_STAGES at runtime, so its icons prop is a ternary rather
  // than a single constant name — handled as a special case below.
  const cases: Array<[string, string, string, string]> = [
    ['Interview Prep', '../components/JobMatching.tsx', 'TEACH_STAGES', 'TEACH_STAGE_ICONS'],
    ['Roadmap generation', '../components/roadmap/RoadmapOnboarding.tsx', 'ROADMAP_STAGES', 'ROADMAP_STAGE_ICONS'],
    [
      'Roadmap project-block continuation',
      '../components/roadmap/ProjectSprintBlocksView.tsx',
      'PROJECT_BLOCK_STAGES',
      'PROJECT_BLOCK_STAGE_ICONS',
    ],
    ['Create/Tailor Resume', '../components/RewritePanel.tsx', 'REWRITE_STAGES', 'REWRITE_STAGE_ICONS'],
    ['Portfolio generation', '../components/ProfileExtras.tsx', 'PORTFOLIO_STAGES', 'PORTFOLIO_STAGE_ICONS'],
  ];

  for (const [label, file, stageList, iconsList] of cases) {
    test(`${label}: LoadingBar imported, wired with ${stageList} and icons={${iconsList}}`, () => {
      const src = readSrc(file);
      assert.match(src, /import LoadingBar from '@\/components\/LoadingBar'/, `${label}: expected LoadingBar import`);
      assert.match(src, new RegExp(`stages=\\{${stageList}\\}`), `${label}: expected stages={${stageList}}`);
      assert.match(src, new RegExp(`icons=\\{${iconsList}\\}`), `${label}: expected icons={${iconsList}}`);
      assert.doesNotMatch(src, /AILoadingStages/, `${label}: AILoadingStages must be fully removed`);
    });
  }

  test('Job Match: LoadingBar imported, wired with SCAN_STAGES/URL_SCAN_STAGES (both instances) and their matching icon arrays', () => {
    const src = readSrc('../components/JobMatching.tsx');
    assert.match(src, /import LoadingBar from '@\/components\/LoadingBar'/);
    // Fresh-generation instance: dynamic stages + a matching dynamic icons ternary.
    assert.match(src, /stages=\{scanStages\}/);
    assert.match(src, /icons=\{scanStages === URL_SCAN_STAGES \? URL_SCAN_STAGE_ICONS : SCAN_STAGE_ICONS\}/);
    // Attaching-to-pending instance: fixed SCAN_STAGES/SCAN_STAGE_ICONS.
    assert.match(src, /stages=\{SCAN_STAGES\} icons=\{SCAN_STAGE_ICONS\}/);
    assert.doesNotMatch(src, /AILoadingStages/);
  });

  test('Profile Analysis (ProfileDashboard.tsx, ProfileClient.tsx) uses LoadingRing/AUDIT_STAGES, never LoadingBar or the retired AILoadingStages — deliberately excluded from the 6-flow LoadingBar list', () => {
    for (const file of ['../components/ProfileDashboard.tsx', '../components/ProfileClient.tsx']) {
      const src = readSrc(file);
      assert.match(src, /LoadingRing/);
      assert.match(src, /AUDIT_STAGES/);
      assert.doesNotMatch(src, /AILoadingStages/);
      assert.doesNotMatch(src, /LoadingBar/);
    }
  });

  test('RoadmapOnboarding: onDone (the parent-swap-the-view callback) is only called from LoadingBar\'s OWN onDone, after the success flash — not immediately on fetch success (which would unmount before the flash plays)', () => {
    const src = readSrc('../components/roadmap/RoadmapOnboarding.tsx');
    const genStart = src.indexOf('async function generate()');
    const genEnd = src.indexOf('\n  }\n', genStart);
    const genBody = src.slice(genStart, genEnd);
    // The fetch-success branch must NOT call onDone(...) directly.
    assert.doesNotMatch(genBody, /\bonDone\(\{/);
    assert.match(genBody, /setPendingResult\(\{/);
    // LoadingBar's onDone is where the parent callback actually fires.
    const renderStart = src.indexOf('<LoadingBar');
    const renderEnd = src.indexOf('/>', renderStart);
    const renderRegion = src.slice(renderStart, renderEnd);
    assert.match(renderRegion, /complete=\{!!pendingResult\}/);
    assert.match(renderRegion, /if \(result\) onDone\(result\);/);
  });

  test('ProjectSprintBlocksView: onPlanUpdated is deferred the same way — held in pendingBlock, only applied from LoadingBar\'s onDone (recomputing nextBlock immediately on fetch success would unmount the bar before the flash plays)', () => {
    const src = readSrc('../components/roadmap/ProjectSprintBlocksView.tsx');
    const genStart = src.indexOf('async function generateNextBlock()');
    const genEnd = src.indexOf('\n  }\n', genStart);
    const genBody = src.slice(genStart, genEnd);
    assert.doesNotMatch(genBody, /\bonPlanUpdated\(/);
    assert.match(genBody, /setPendingBlock\(\{/);
    const renderStart = src.indexOf('<LoadingBar');
    const renderEnd = src.indexOf('/>\n              )}', renderStart);
    const renderRegion = src.slice(renderStart, renderEnd);
    assert.match(renderRegion, /complete=\{!!pendingBlock\}/);
    assert.match(renderRegion, /onPlanUpdated\(block\.plan\);/);
  });

  test('RewritePanel: both variants (standard, target_state) leave busy[variant] set on success — outcome tracked per call, only non-completed clears busy immediately', () => {
    const src = readSrc('../components/RewritePanel.tsx');
    const start = src.indexOf('async function run(variant: Variant');
    const end = src.indexOf('\n  }\n', start);
    const body = src.slice(start, end);
    assert.match(body, /let outcome: 'completed' \| 'error' = 'error';/);
    assert.match(body, /if \(outcome !== 'completed'\) setBusy\(\(prev\) => \(\{ \.\.\.prev, \[variant\]: false \}\)\);/);
    // 2026-07-25: complete is per-RUN state (runComplete), not !!results[variant] —
    // on a force-regenerate the old result already exists, so !!results[variant]
    // made the bar flash success instantly at 0%.
    assert.match(src, /const \[runComplete, setRunComplete\] = useState<Record<Variant, boolean>>/);
    assert.match(body, /setRunComplete\(\(prev\) => \(\{ \.\.\.prev, \[variant\]: false \}\)\);/);
    assert.match(src, /complete=\{runComplete\.target_state\}/);
    assert.match(src, /complete=\{runComplete\.standard\}/);
    assert.doesNotMatch(src, /complete=\{!!results\./);
  });

  test('Portfolio: save() tracks saveComplete separately from busy, reset at the start of every call', () => {
    const src = readSrc('../components/ProfileExtras.tsx');
    assert.match(src, /const \[saveComplete, setSaveComplete\] = useState\(false\);/);
    const start = src.indexOf('async function save(regenerate: boolean)');
    const end = src.indexOf('\n  }\n', start);
    const body = src.slice(start, end);
    assert.match(body, /setSaveComplete\(false\);/); // reset at start
    assert.match(body, /setSaveComplete\(true\);/); // set on success
    assert.match(src, /complete=\{saveComplete\}/);
  });
});
