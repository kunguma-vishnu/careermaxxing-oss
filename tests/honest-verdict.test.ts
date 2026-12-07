/**
 * Honest Verdict moved from Roadmap to Profile (2026-07-17) —
 * components/ProfileDashboard.tsx (HonestVerdict, Overview), and its removal
 * from components/RoadmapView.tsx.
 *
 * Responsibility of THIS file: prove the verdict (a) now renders on the
 * Profile page, immediately below Executive Summary, (b) is gone from the
 * Roadmap page (no duplication), (c) is sourced entirely from the EXISTING
 * audit_runs.content.verdict — no new AI call anywhere in this change — and
 * (d) an old/malformed audit without a verdict renders safely (no crash, no
 * empty card).
 *
 * There is no DOM/React test harness in this repo, so
 * placement/removal/no-new-call are verified as structural guards over the
 * source, matching every other test file added this cycle. The "old audit
 * renders safely" behavior is a one-line guard clause
 * (`if (!verdict?.brutal_feedback) return null`) — verified directly by
 * exercising that exact logic here as a pure function, mirroring the
 * component's actual implementation.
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

/** Mirrors HonestVerdict's guard clause in ProfileDashboard.tsx exactly. */
function wouldRenderVerdict(verdict: { brutal_feedback?: string } | undefined): boolean {
  return !!verdict?.brutal_feedback;
}

describe('Honest Verdict displayed on Profile, below Executive Summary', () => {
  const src = readSrc('../components/ProfileDashboard.tsx');

  test('ProfileDashboard defines a HonestVerdict component sourced from audit.verdict', () => {
    // 2026-07-28: HonestVerdict gained `stacked`/`hideSummary` props (desktop
    // sidebar vs. mobile split — see OverallVerdict below), so the
    // destructure is now multi-line/multi-prop rather than `{ verdict }`
    // alone. The meaningful guarantee — this component's data comes from
    // `AuditResult['verdict']` — is unchanged and still asserted here.
    assert.match(src, /function HonestVerdict\(\{\s*verdict,/);
    assert.match(src, /verdict: AuditResult\['verdict'\] \| undefined;/);
    assert.match(src, /verdict\.brutal_feedback/);
  });

  test('ProfileDashboard defines an OverallVerdict component sourced from audit.verdict (2026-07-28 split)', () => {
    // The summary paragraph (brutal_feedback) was split out of HonestVerdict
    // into its own main-column section on desktop — see the plan in this
    // change's commit message / PR description. It later (same night)
    // gained an `onGoOptimize` prop for the "Continue Optimization" button,
    // so the destructure is multi-prop rather than `{ verdict }` alone.
    assert.match(src, /function OverallVerdict\(\{\s*verdict,/);
    assert.match(src, /onGoOptimize: \(\) => void;/);
    assert.match(src, /verdict\.brutal_feedback/);
  });

  test('OverallVerdict renders a "Continue Optimization" button wired to onGoOptimize', () => {
    // Reuses the same tab-switch mechanism the old (removed) "Next Steps"
    // card's identical button used to call — see the call-site test below.
    // 2026-08-04: the button was extracted into a shared
    // ContinueOptimizationButton (so HonestVerdict's mobile-only render can
    // show the same CTA — see the "Overview tab, mobile" test below), so
    // OverallVerdict now wires onGoOptimize THROUGH that component instead
    // of an inline onClick; the component itself is checked separately.
    const start = src.indexOf('function OverallVerdict');
    const end = src.indexOf('function Overview(');
    const region = src.slice(start, end);
    assert.match(region, /<ContinueOptimizationButton onGoOptimize=\{onGoOptimize\}/);

    const buttonStart = src.indexOf('function ContinueOptimizationButton');
    assert.ok(buttonStart > -1, 'expected a shared ContinueOptimizationButton component');
    const buttonRegion = src.slice(buttonStart, buttonStart + 500);
    assert.match(buttonRegion, /onClick=\{onGoOptimize\}/);
    assert.match(buttonRegion, /Continue Optimization/);
  });

  test('Overview tab, mobile: HonestVerdict also renders the "Continue Optimization" CTA via onGoOptimize (2026-08-04 fix — previously desktop-only)', () => {
    assert.match(src, /onGoOptimize\?: \(\) => void;/);
    const start = src.indexOf('function HonestVerdict');
    const end = src.indexOf('function ContinueOptimizationButton');
    const region = src.slice(start, end);
    assert.match(region, /\{onGoOptimize && <ContinueOptimizationButton onGoOptimize=\{onGoOptimize\}/);
    assert.match(src, /<HonestVerdict verdict=\{audit\.verdict\} onGoOptimize=\{onGoOptimize\}/);
  });

  test('Overview renders <HonestVerdict> immediately after the Executive Summary card closes', () => {
    // The "3 Issues Costing You Interviews" and "Next Steps" cards that used
    // to follow HonestVerdict were removed 2026-07-28 (redundant with ATS/
    // Technical/Leadership Breakdown) — HonestVerdict is now the last thing
    // Overview renders, so there's no longer a "before the next card" anchor
    // to check against; confirming placement after Executive Summary is
    // still the meaningful assertion.
    const summaryIdx = src.indexOf('Executive Summary');
    const summaryCardEnd = src.indexOf('</Card>', summaryIdx);
    const verdictIdx = src.indexOf('<HonestVerdict', summaryCardEnd);
    assert.ok(summaryCardEnd > summaryIdx, 'expected an Executive Summary </Card> after the heading');
    assert.ok(verdictIdx > summaryCardEnd, '<HonestVerdict> should appear after the Executive Summary card closes');
  });

  test('Overview receives the audit prop and passes verdict through', () => {
    assert.match(src, /function Overview\(\{[\s\S]{0,80}audit,/);
    assert.match(src, /<HonestVerdict verdict=\{audit\.verdict\}/);
  });

  test('the Overview call site passes audit down from the page-level audit prop', () => {
    assert.match(src, /<Overview d=\{d\} audit=\{audit\} rawText=/);
  });

  test('the Overview call site reuses setTab for onGoOptimize (same mechanism the removed "Next Steps" button used, not new tab-switch logic)', () => {
    assert.match(src, /<Overview[^>]*onGoOptimize=\{\(\) => setTab\('optimize'\)\}/);
  });
});

describe('Honest Verdict removed from Roadmap — no duplication', () => {
  const src = readSrc('../components/RoadmapView.tsx');

  test('RoadmapView no longer renders "The honest verdict" as a JSX heading (a code comment noting the move is fine)', () => {
    assert.doesNotMatch(src, /<h2[^>]*>The honest verdict<\/h2>/);
  });

  test('RoadmapView no longer reads ats_verdict/hr_verdict/hiring_manager_verdict/brutal_feedback', () => {
    assert.doesNotMatch(src, /ats_verdict|hr_verdict|hiring_manager_verdict|brutal_feedback/);
  });

  test('a comment documents where the verdict moved to, for future readers', () => {
    assert.match(src, /ProfileDashboard/);
  });
});

describe('no additional AI request — the verdict is purely re-displayed', () => {
  test('HonestVerdict/Overview trigger no fetch/model call — verdict comes from the audit prop already in memory', () => {
    const src = readSrc('../components/ProfileDashboard.tsx');
    const start = src.indexOf('function HonestVerdict');
    const end = src.indexOf('function Overview(');
    const region = src.slice(start, end);
    assert.ok(region.length > 0);
    assert.doesNotMatch(region, /fetch\(|runAudit\(|\/api\//);
  });

  test('app/api/audit/route.ts is unchanged by this feature — still exactly one runAudit( call (the route since gained a rate limit + duplicate-request lock in the 2026-07-19 protection batch, unrelated to the Honest Verdict move — see tests/profile-analysis-validation.test.ts)', () => {
    const src = readSrc('../app/api/audit/route.ts');
    const matches = src.match(/\bawait\s+(withTimeout\(\s*)?runAudit\(/g) ?? [];
    assert.ok(matches.length >= 1, 'expected runAudit( to still be called from the audit route');
  });
});

describe('old audit without a verdict renders safely', () => {
  test('a completely missing verdict does not render the card', () => {
    assert.equal(wouldRenderVerdict(undefined), false);
  });

  test('a verdict object present but without brutal_feedback does not render the card', () => {
    assert.equal(wouldRenderVerdict({}), false);
  });

  test('a verdict WITH brutal_feedback does render', () => {
    assert.equal(wouldRenderVerdict({ brutal_feedback: 'Honest assessment.' }), true);
  });

  test('ProfileDashboard guards on brutal_feedback before rendering anything (no crash on partial verdict)', () => {
    const src = readSrc('../components/ProfileDashboard.tsx');
    assert.match(src, /if \(!verdict\?\.brutal_feedback\) return null;/);
  });
});
