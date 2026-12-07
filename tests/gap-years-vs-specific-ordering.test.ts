/**
 * Part 2 (2026-07-26): the "Gap:" field in the UI is literally
 * `result.major_gaps?.[0]` (components/MatchResultView.tsx) — not a
 * separately-derived field. GAP CALIBRATION (lib/ai.ts's MATCH_SYSTEM)
 * classified years-of-experience as a REAL gap on equal footing with
 * everything else, with only "the worst one goes FIRST" as ordering
 * guidance — no tie-break between a generic, unfixable structural
 * shortfall (years) and a specific, actionable technical gap. Real
 * examples (Roku 82/100, Google Ads 70/100) showed the model defaulting
 * to a generic years restatement even when a more specific gap was
 * already named in its own summary.
 *
 * Fix: an explicit ORDERING AMONG REAL GAPS rule — a substantively-
 * identified specific/actionable gap leads major_gaps and drives the
 * summary; years-of-experience only headlines when it's an explicit, hard,
 * JD-stated numeric requirement AND no more specific gap is substantively
 * present. Live before/after verification (3 resume/JD pairs, real Gemini
 * calls) run manually — see the session's before/after output; not
 * reproduced here since model output isn't deterministic enough for a
 * structural regex to encode directly.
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
const aiSrc = readSrc('../lib/ai.ts');

describe('ORDERING AMONG REAL GAPS — the new tie-break rule', () => {
  const start = aiSrc.indexOf('GAP CALIBRATION —');
  const end = aiSrc.indexOf('For ai_readiness,', start);
  const gapCalibrationSection = aiSrc.slice(start, end);

  test('the rule exists, sits between the REAL-gaps classification and the TRANSFERABLE-TOOLING rule', () => {
    assert.match(gapCalibrationSection, /- ORDERING AMONG REAL GAPS —/);
    const realGapsIdx = gapCalibrationSection.indexOf('- REAL gaps (belong in major_gaps');
    const orderingIdx = gapCalibrationSection.indexOf('- ORDERING AMONG REAL GAPS —');
    const transferableIdx = gapCalibrationSection.indexOf('- TRANSFERABLE-TOOLING differences are NOT real gaps:');
    assert.ok(realGapsIdx > -1 && orderingIdx > -1 && transferableIdx > -1);
    assert.ok(realGapsIdx < orderingIdx && orderingIdx < transferableIdx);
  });

  test('a specific/actionable gap leads major_gaps and drives the summary when substantively identified', () => {
    assert.match(
      gapCalibrationSection,
      /THAT gap leads major_gaps and drives the summary — a generic years-of-experience restatement must not be the headline/
    );
  });

  test('years-of-experience only leads when BOTH an explicit hard numeric requirement AND no more specific gap is present', () => {
    assert.match(gapCalibrationSection, /Years-of-experience only leads\/headlines when BOTH:/);
    assert.match(gapCalibrationSection, /\(i\) the JD states it as an explicit, hard, non-negotiable numeric requirement in requirement language/);
    assert.match(gapCalibrationSection, /\(ii\) no more specific gap is substantively present/);
  });

  test('anti-overcorrection: a real years shortfall may still appear, just demoted to secondary — never silently dropped', () => {
    assert.match(
      gapCalibrationSection,
      /A genuine, material years shortfall may still appear as a SECONDARY entry \(not first\) alongside a leading specific gap — this reordering is about which gap is most prominent, never about deleting a real one\./
    );
  });

  test('the pre-existing anti-leniency rule (REAL gaps are never softened) is untouched by this addition', () => {
    assert.match(
      gapCalibrationSection,
      /Do not overcorrect into leniency: this calibration never softens \(a\)-\(c\) above\./
    );
  });
});

describe('the "Gap:" UI field is still exactly major_gaps[0] — confirms the fix works through the existing rendering path, no new field needed', () => {
  test('MatchResultView renders gap from major_gaps[0] at all three ScoreCard call sites', () => {
    const src = readSrc('../components/MatchResultView.tsx');
    const matches = src.match(/gap=\{result\.major_gaps\?\.\[0\]\}/g) ?? [];
    assert.equal(matches.length, 3);
  });
});
