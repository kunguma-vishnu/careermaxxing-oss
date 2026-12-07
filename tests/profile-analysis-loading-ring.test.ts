/**
 * Profile Analysis's circular LoadingRing (2026-07-26) — replaces
 * AILoadingStages/AUDIT_STAGES' plain text rotator in ProfileClient.tsx
 * (EmptyState, first-ever upload) and ProfileDashboard.tsx (sidebar card,
 * re-analysis). Scoped ONLY to Profile Analysis — every other flow keeps
 * LoadingBar (see tests/loading-bar.test.ts).
 *
 * No DOM/React harness in this repo — structural source-text assertions,
 * matching the established pattern (tests/loading-bar.test.ts,
 * tests/payment-status-lifecycle.test.ts). AUDIT_STAGES/AUDIT_STAGE_ICONS
 * themselves are plain .ts data (no JSX), so those are imported and
 * exercised for real. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { AUDIT_STAGES, AUDIT_STAGE_ICONS } from '../lib/aiLoadingStages.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const loadingRingSrc = readSrc('../components/LoadingRing.tsx');
const profileClientSrc = readSrc('../components/ProfileClient.tsx');
const profileDashboardSrc = readSrc('../components/ProfileDashboard.tsx');

describe('AUDIT_STAGE_ICONS: one real icon per AUDIT_STAGES entry, same order — no invented stage copy', () => {
  test('same length as AUDIT_STAGES', () => {
    assert.equal(AUDIT_STAGE_ICONS.length, AUDIT_STAGES.length);
  });

  test('every entry is a function (an icon component), not a string/placeholder', () => {
    for (const Icon of AUDIT_STAGE_ICONS) {
      assert.equal(typeof Icon, 'function');
    }
  });

  test('AUDIT_STAGES itself is untouched — still the real 5 messages/timings, none trimmed to force-fit the reference mockup\'s 4-step example', () => {
    assert.equal(AUDIT_STAGES.length, 5);
    assert.equal(AUDIT_STAGES[0].message, 'Reading your resume…');
    assert.equal(AUDIT_STAGES[4].message, 'Packaging your final report…');
  });
});

describe('LoadingRing: props, sizing, gradient reuse, checklist row states', () => {
  test('accepts stages, icons, complete, onDone, optional size and className', () => {
    assert.match(loadingRingSrc, /stages: LoadingStage\[\];/);
    assert.match(loadingRingSrc, /icons: readonly \(\(props: \{ className\?: string \}\) => JSX\.Element\)\[\];/);
    assert.match(loadingRingSrc, /complete: boolean;/);
    assert.match(loadingRingSrc, /onDone: \(\) => void;/);
    assert.match(loadingRingSrc, /size\?: 'default' \| 'score';/);
  });

  test('2026-07-27: the score-card variant is sized EXACTLY like the static ScoreRing it replaces, via one shared exported constant (not two hand-copied numbers that can drift)', () => {
    assert.match(loadingRingSrc, /export const SCORE_RING_GEOMETRY = \{ diameter: 140, stroke: 10, radius: 52 \} as const;/);
    assert.match(loadingRingSrc, /score: \{ \.\.\.SCORE_RING_GEOMETRY, percentClass: 'text-3xl' \}/);
    // ProfileDashboard's ScoreRing must consume that same constant rather
    // than re-declaring its own geometry.
    assert.match(profileDashboardSrc, /import LoadingRing, \{ SCORE_RING_GEOMETRY \} from '@\/components\/LoadingRing';/);
    assert.match(profileDashboardSrc, /const \{ diameter, stroke, radius \} = SCORE_RING_GEOMETRY;/);
    assert.doesNotMatch(profileDashboardSrc, /const r = 52;/);
  });

  test('the default variant keeps its previous derived geometry exactly (making radius explicit changed nothing)', () => {
    assert.match(loadingRingSrc, /default: \{ diameter: 168, stroke: 10, radius: 79, percentClass: 'text-3xl' \}/);
  });

  test('gradient stroke reuses the existing --progress-* tokens (LoadingBar\'s family), not new hardcoded colors', () => {
    assert.match(loadingRingSrc, /rgb\(var\(--progress-from\)\)/);
    assert.match(loadingRingSrc, /rgb\(var\(--progress-to\)\)/);
    assert.match(loadingRingSrc, /rgb\(var\(--progress-end\)\)/);
    assert.doesNotMatch(loadingRingSrc, /#[0-9a-fA-F]{3,6}/);
  });

  test('the stroke gradient does NOT switch to solid green on success — matches .loading-bar-success keeping the same 3-stop gradient; only the percent text/checkmark turn green', () => {
    const strokeMatch = loadingRingSrc.match(/stroke=\{`url\(#\$\{gradientId\}\)`\}/);
    assert.ok(strokeMatch, 'expected the progress circle to always use the gradient, not a conditional solid color');
  });

  test('score size renders only the ring + current-stage text, no step checklist (it lives in a 260px sidebar card)', () => {
    const scoreStart = loadingRingSrc.indexOf("if (size === 'score')");
    const scoreEnd = loadingRingSrc.indexOf('\n  }\n', scoreStart);
    const scoreBody = loadingRingSrc.slice(scoreStart, scoreEnd);
    assert.doesNotMatch(scoreBody, /stages\.map/);
  });

  test('default size renders a checklist row per stage with done/active/pending states derived from stageIndex', () => {
    assert.match(loadingRingSrc, /stages\.map\(\(stage, i\) => \{/);
    assert.match(loadingRingSrc, /i < stageIndex \|\| status === 'success' \? 'done' : i === stageIndex \? 'active' : 'pending'/);
  });
});

describe('ProfileClient.tsx: complete/onDone wiring for the real analysis path only', () => {
  test('LoadingRing (not AILoadingStages) is used in the EmptyState panel, fed AUDIT_STAGES/AUDIT_STAGE_ICONS', () => {
    assert.match(profileClientSrc, /import LoadingRing from '@\/components\/LoadingRing';/);
    assert.match(profileClientSrc, /import \{ AUDIT_STAGES, AUDIT_STAGE_ICONS \} from '@\/lib\/aiLoadingStages';/);
    assert.doesNotMatch(profileClientSrc, /AILoadingStages/);
  });

  test('justCompletedAudit flips true only on the real model-backed success branch, not on 402/409/system_generated/error exits', () => {
    const runStart = profileClientSrc.indexOf('async function run(');
    const runEnd = profileClientSrc.indexOf('\n  }\n', runStart);
    const runBody = profileClientSrc.slice(runStart, runEnd);
    // Each early exit clears busy immediately (setBusy(null) then return;) —
    // checked individually rather than via a blanket split, since the very
    // first guard (`if (!id) return;`) intentionally has neither (nothing
    // was set busy yet at that point).
    assert.match(runBody, /setModal\(\{ kind: 'credits' \}\);\s*setBusy\(null\);\s*return;/);
    assert.match(runBody, /setRepeatWarn\(\{ resumeId: id, filename, prior: data\.prior \}\);\s*setBusy\(null\);\s*return;/);
    assert.match(runBody, /notifyCreditsChanged\(\);\s*setBusy\(null\);\s*return;\s*\}\s*\/\/ System-generated/);
    assert.match(runBody, /setBusy\(null\);\s*return;\s*\}\s*setSystemNotice\(null\);/);
    assert.match(runBody, /setModal\(\{ kind: 'server' \}\);\s*notifyCreditsChanged\(\);\s*setBusy\(null\);\s*\}$/);
    // The real-success tail sets justCompletedAudit(true) instead of clearing busy directly.
    assert.match(runBody, /setJustCompletedAudit\(true\);/);
  });

  test('onAnalyzeDone clears both justCompletedAudit and busy — this is the only place the success path clears busy', () => {
    const start = profileClientSrc.indexOf('function onAnalyzeDone()');
    const end = profileClientSrc.indexOf('\n  }\n', start);
    const body = profileClientSrc.slice(start, end);
    assert.match(body, /setJustCompletedAudit\(false\);/);
    assert.match(body, /setBusy\(null\);/);
  });

  test('upload() no longer double-clears busy after delegating to run() — run() owns clearing it on that path', () => {
    const uploadStart = profileClientSrc.indexOf('async function upload(');
    const uploadEnd = profileClientSrc.indexOf('\n  }\n', uploadStart);
    const uploadBody = profileClientSrc.slice(uploadStart, uploadEnd);
    const delegateStart = uploadBody.indexOf('if (!audit) {');
    const delegateEnd = uploadBody.indexOf('}', delegateStart);
    const delegateBranch = uploadBody.slice(delegateStart, delegateEnd);
    assert.match(delegateBranch, /await run\(row\.id, row\.filename\);/);
    assert.doesNotMatch(delegateBranch, /setBusy\(null\)/);
  });
});

describe('ProfileDashboard.tsx: button pill conversion + score-card LoadingRing', () => {
  test('Update profile button uses StableButtonLabel with all 4 busy-state variants', () => {
    assert.match(profileDashboardSrc, /import StableButtonLabel from '@\/components\/StableButtonLabel';/);
    assert.match(
      profileDashboardSrc,
      /variants={\['Waiting for upload…', 'Analyzing…', 'Analyze uploaded resume', 'Update profile'\]}/
    );
  });

  test('the score card uses LoadingRing size="score", not the default/checklist variant', () => {
    assert.match(profileDashboardSrc, /<LoadingRing[\s\S]*?size="score"/);
  });

  test('analyzeComplete/onAnalyzeDone are real props, threaded into LoadingRing\'s complete/onDone', () => {
    assert.match(profileDashboardSrc, /analyzeComplete\?: boolean;/);
    assert.match(profileDashboardSrc, /onAnalyzeDone\?: \(\) => void;/);
    assert.match(profileDashboardSrc, /complete={analyzeComplete}/);
  });
});

describe('2026-07-27 fix: Update profile button no longer overflows in the 260px sidebar', () => {
  // Live-DOM repro confirmed: icon + StableButtonLabel's widest-variant
  // reservation + the credit pill together measured ~221px, but the
  // lg:grid-cols-[260px_1fr] sidebar column only leaves ~208-212px of
  // content width after the Card's p-6 padding — every busy-state label
  // overflowed identically (not just the longer ones), wrapping the pill
  // to 2 lines and spilling past the button's border. Fixed with a
  // deterministic two-row button (icon+label row, pill row below) instead
  // of a single flex row — no width dependency, can't overflow regardless
  // of label length.
  test('the button is a flex-col with two explicit rows: icon+label together, then the pill on its own row', () => {
    const btnStart = profileDashboardSrc.indexOf('onClick={onReanalyze}');
    const btnRegionStart = profileDashboardSrc.lastIndexOf('<button', btnStart);
    const btnEnd = profileDashboardSrc.indexOf('</button>', btnStart);
    const region = profileDashboardSrc.slice(btnRegionStart, btnEnd);
    assert.match(region, /flex w-full flex-col items-center justify-center gap-1/);
    // icon + label share one inner row...
    const iconLabelStart = region.indexOf('<span className="flex items-center gap-2">');
    assert.ok(iconLabelStart > -1, 'expected an icon+label row wrapper');
    const iconLabelEnd = region.indexOf('</span>', region.indexOf('StableButtonLabel', iconLabelStart));
    const iconLabelRegion = region.slice(iconLabelStart, iconLabelEnd);
    assert.match(iconLabelRegion, /<SparkIcon/);
    assert.match(iconLabelRegion, /<StableButtonLabel/);
    // ...and the pill comes after that row closes, not inside it.
    const pillIdx = region.indexOf('rounded-full bg-primary/[0.08]');
    assert.ok(pillIdx > iconLabelEnd, 'expected the pill after the icon+label row, not inside it');
  });
});

describe('2026-07-27 fix: uploaded-file chip moved below the action buttons', () => {
  test('the pendingUpload chip renders after both the Upload and Update-profile buttons (and the LoadingRing), not before them', () => {
    const uploadBtnIdx = profileDashboardSrc.indexOf('Upload a resume (up)');
    const reanalyzeBtnIdx = profileDashboardSrc.indexOf('onClick={onReanalyze}');
    const chipIdx = profileDashboardSrc.indexOf('Click to discard this upload');
    assert.ok(uploadBtnIdx > -1 && reanalyzeBtnIdx > -1 && chipIdx > -1);
    assert.ok(chipIdx > uploadBtnIdx, 'chip must come after the Upload button');
    assert.ok(chipIdx > reanalyzeBtnIdx, 'chip must come after the Update-profile button');
  });
});

describe('2026-07-27: icon-before-label extended to every stage list, including the score-card LoadingRing', () => {
  test('LoadingRing score mode also shows the current stage\'s icon (previously text-only)', () => {
    const scoreStart = loadingRingSrc.indexOf("if (size === 'score')");
    const scoreEnd = loadingRingSrc.indexOf('\n  }\n', scoreStart);
    const scoreBody = loadingRingSrc.slice(scoreStart, scoreEnd);
    assert.match(scoreBody, /const CurrentIcon = icons\[stageIndex\];/);
    assert.match(scoreBody, /<CurrentIcon className="mt-0\.5 h-3\.5 w-3\.5 flex-none text-primary" \/>/);
  });

  test('LoadingBar now takes a per-stage icons array (was a single static icon for the whole bar)', () => {
    const loadingBarSrc = readSrc('../components/LoadingBar.tsx');
    assert.match(loadingBarSrc, /icons: readonly \(\(props: \{ className\?: string \}\) => JSX\.Element\)\[\];/);
    assert.match(loadingBarSrc, /const Icon = icons\[stageIndex\];/);
  });

  test('every remaining stage list (all 6 other flows, 8 arrays total incl. URL_SCAN_STAGES and TARGET_STATE_STAGES) has a matching, same-length icon array — all real components/icons.tsx exports, nothing invented', async () => {
    const mod = await import('../lib/aiLoadingStages.ts');
    const pairs: Array<[keyof typeof mod, keyof typeof mod]> = [
      ['SCAN_STAGES', 'SCAN_STAGE_ICONS'],
      ['URL_SCAN_STAGES', 'URL_SCAN_STAGE_ICONS'],
      ['TEACH_STAGES', 'TEACH_STAGE_ICONS'],
      ['ROADMAP_STAGES', 'ROADMAP_STAGE_ICONS'],
      ['PROJECT_BLOCK_STAGES', 'PROJECT_BLOCK_STAGE_ICONS'],
      ['PORTFOLIO_STAGES', 'PORTFOLIO_STAGE_ICONS'],
      ['REWRITE_STAGES', 'REWRITE_STAGE_ICONS'],
      ['TARGET_STATE_STAGES', 'TARGET_STATE_STAGE_ICONS'],
    ];
    for (const [stagesKey, iconsKey] of pairs) {
      const stages = mod[stagesKey] as unknown as { message: string }[];
      const icons = mod[iconsKey] as unknown as unknown[];
      assert.equal(icons.length, stages.length, `${String(iconsKey)} must match ${String(stagesKey)}'s length`);
      for (const Icon of icons) assert.equal(typeof Icon, 'function', `${String(iconsKey)} entries must be icon components`);
    }
  });
});

describe('2026-07-27 reversal: scanline-host removed from AuthForm.tsx and ProfileClient.tsx', () => {
  test('neither file references scanline-host anymore', () => {
    assert.doesNotMatch(readSrc('../components/AuthForm.tsx'), /scanline-host/);
    assert.doesNotMatch(profileClientSrc, /scanline-host/);
  });
});
