/**
 * Regression tests for the RoadmapClient.tsx renderer-selection bug: a v4
 * roadmap was misclassified as legacy (isLegacyForV3 checked only
 * `!== 3`, which also matched v4) and routed into the old v2-shaped
 * RoadmapView component, which crashed reading
 * `roadmap.plan.target_readiness` on content that has no `.plan` at all.
 *
 * Covers:
 *   - classification: v4 content is not legacy; v3 content is not legacy;
 *     genuine pre-v3 content IS legacy (lib/roadmap/validate.ts)
 *   - RoadmapClient.tsx's routing order/guards (static source check — this
 *     repo has no component-rendering test harness, so the JSX branch
 *     conditions themselves are asserted directly against the source)
 *   - RoadmapView.tsx's defensive guard against a missing `.plan` (static
 *     source check + the same classification fixtures used above)
 *
 * No network/model calls anywhere in this file. Run with: npm test
 * (tsx --test tests/*.test.ts).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  CURRENT_ROADMAP_SCHEMA_VERSION_V3,
  CURRENT_ROADMAP_SCHEMA_VERSION_V4,
  isRoadmapPlanV3,
  isRoadmapPlanV4,
  isLegacyForV3,
} from '../lib/roadmap/validate.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientSrc = readFileSync(path.join(__dirname, '..', 'components/RoadmapClient.tsx'), 'utf8');
const legacyViewSrc = readFileSync(path.join(__dirname, '..', 'components/RoadmapView.tsx'), 'utf8');

// ============================ Classification (what drives the routing decision) ============================

describe('Renderer-selection classification: v4 -> DualRoadmapViewV4, v3 -> DualRoadmapView, pre-v3 -> RoadmapView', () => {
  test('schema v4 content selects the v4 path: not legacy, isRoadmapPlanV4 true, isRoadmapPlanV3 false', () => {
    const v4Content = { roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V4 };
    assert.equal(isLegacyForV3(v4Content), false);
    assert.equal(isRoadmapPlanV4(v4Content), true);
    assert.equal(isRoadmapPlanV3(v4Content), false);
  });

  test('schema v3 content selects the v3 path: not legacy, isRoadmapPlanV3 true, isRoadmapPlanV4 false', () => {
    const v3Content = { roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V3 };
    assert.equal(isLegacyForV3(v3Content), false);
    assert.equal(isRoadmapPlanV3(v3Content), true);
    assert.equal(isRoadmapPlanV4(v3Content), false);
  });

  test('genuine pre-v3 content (old v2 nested version) selects the legacy RoadmapView path', () => {
    const oldV2Content = { target_company: 'Acme', plan: { roadmap_schema_version: 2, weeks: [] } };
    assert.equal(isLegacyForV3(oldV2Content), true);
    assert.equal(isRoadmapPlanV3(oldV2Content), false);
    assert.equal(isRoadmapPlanV4(oldV2Content), false);
  });

  test('genuine pre-v3 content (no version anywhere) selects the legacy RoadmapView path', () => {
    const trueLegacy = { target_company: 'Acme', plan: { weeks: [] } };
    assert.equal(isLegacyForV3(trueLegacy), true);
    assert.equal(isRoadmapPlanV3(trueLegacy), false);
    assert.equal(isRoadmapPlanV4(trueLegacy), false);
  });

  test('a fully valid v3/v4 row never simultaneously satisfies more than one path', () => {
    for (const content of [
      { roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V3 },
      { roadmap_schema_version: CURRENT_ROADMAP_SCHEMA_VERSION_V4 },
    ]) {
      const paths = [isLegacyForV3(content) && !isRoadmapPlanV3(content) && !isRoadmapPlanV4(content), isRoadmapPlanV3(content), isRoadmapPlanV4(content)];
      assert.equal(paths.filter(Boolean).length, 1, `expected exactly one renderer path for ${JSON.stringify(content)}`);
    }
  });
});

// ============================ RoadmapClient.tsx routing source (static check) ============================

describe('RoadmapClient.tsx routes to the correct renderer (static source check)', () => {
  test('the legacy branch never routes v3/v4 content into RoadmapView, even if `legacy` is ever wrong again', () => {
    const legacyBranchStart = clientSrc.indexOf('} else if (\n    rm.legacy');
    assert.ok(legacyBranchStart >= 0, 'expected the hardened legacy branch condition');
    const branchSlice = clientSrc.slice(legacyBranchStart, legacyBranchStart + 400);
    assert.ok(branchSlice.includes('!isRoadmapPlanV3(rm.roadmap)'), 'legacy branch must exclude v3 content');
    assert.ok(branchSlice.includes('!isRoadmapPlanV4(rm.roadmap)'), 'legacy branch must exclude v4 content');
  });

  test('v4 is checked (and rendered via DualRoadmapViewV4) before the v3 branch', () => {
    const v4Index = clientSrc.indexOf('isRoadmapPlanV4(rm.roadmap)) {\n    body = (\n      <DualRoadmapViewV4');
    const v3Index = clientSrc.indexOf('isRoadmapPlanV3(rm.roadmap)) {\n    body = (\n      <>');
    assert.ok(v4Index >= 0, 'expected an isRoadmapPlanV4 branch rendering DualRoadmapViewV4');
    assert.ok(v3Index >= 0, 'expected an isRoadmapPlanV3 branch rendering DualRoadmapView');
    assert.ok(v4Index < v3Index, 'the v4 branch must be checked before the v3 branch');
  });

  test('RoadmapView is only ever rendered from the legacy branch, nowhere else', () => {
    const renderSites = (clientSrc.match(/<RoadmapView\b/g) ?? []).length;
    assert.equal(renderSites, 1, `expected exactly one <RoadmapView> render site, found ${renderSites}`);
  });
});

// ============================ RoadmapView.tsx defensive guard (static check) ============================

describe('RoadmapView.tsx degrades gracefully instead of crashing on missing plan data', () => {
  test('never reads roadmap.plan.target_readiness without first checking rm.roadmap.plan exists', () => {
    const guardIndex = legacyViewSrc.indexOf('!rm.roadmap.plan');
    const readIndex = legacyViewSrc.indexOf('rm.roadmap.plan.target_readiness');
    assert.ok(guardIndex >= 0, 'expected a guard checking rm.roadmap.plan');
    assert.ok(readIndex >= 0, 'expected the actual field read to still exist');
    assert.ok(guardIndex < readIndex, 'the guard must appear before the unguarded read');
  });

  test('shows a clean "needs to be regenerated" fallback instead of crashing', () => {
    assert.match(legacyViewSrc, /This older roadmap needs to be regenerated/);
    assert.ok(legacyViewSrc.includes('Rebuild my roadmap'));
  });

  test('the fallback and the normal content block are mutually exclusive on rm.roadmap.plan', () => {
    // Two occurrences expected: the negated fallback guard ("!rm.roadmap.plan
    // &&") and the positive normal-content guard ("rm.roadmap.plan &&") —
    // counting substring occurrences rather than a single .includes() check
    // because "!rm.roadmap.plan &&" itself contains "rm.roadmap.plan &&" as
    // a substring, which would make a naive .includes() pass even if the
    // positive-guard branch didn't exist.
    const occurrences = (legacyViewSrc.match(/rm\.roadmap\.plan &&/g) ?? []).length;
    assert.equal(occurrences, 2, `expected exactly 2 occurrences (negated fallback + positive content guard), found ${occurrences}`);
    assert.ok(legacyViewSrc.includes('!rm.roadmap.plan &&'), 'expected the fallback branch to gate on a missing plan');
  });
});
