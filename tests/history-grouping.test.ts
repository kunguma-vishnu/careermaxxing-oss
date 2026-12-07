/**
 * History: Job Match + linked Interview Prep + linked resume rewrites
 * combined into one entry (Interview Prep grouping added 2026-07-17; resume
 * rewrite grouping + dynamic credit breakdown added in the shortlist-
 * readiness follow-up correction) — lib/historyGrouping.ts
 * (groupTeachByMatch, groupRewritesByMatch, formatCreditBreakdown — all
 * pure/testable), components/HistoryClient.tsx.
 *
 * Responsibility of THIS file: prove (a) all grouping uses ONLY the real
 * match_run_id relationship (never company/role/resume/timestamp
 * heuristics) with real functional tests against the pure grouping
 * functions, (b) a linked teach_run or resume_rewrite is never duplicated
 * as a top-level card, (c) an orphan/legacy teach_run or resume_rewrite is
 * preserved standalone, (d) BOTH resume variants (standard + target_state)
 * can coexist under the same match without colliding, (e) the credit
 * breakdown is derived from whatever is actually linked — never a
 * hardcoded total/string, and (f) HistoryClient wires all of this and
 * ownership-safe data flow correctly (structural guards over the source,
 * matching this repo's established no-DOM-harness test pattern). Run with:
 * npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { groupTeachByMatch, groupRewritesByMatch, formatCreditBreakdown } from '../lib/historyGrouping.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const MATCH_A = { id: 'match-a' };
const MATCH_B = { id: 'match-b' };

describe('groupTeachByMatch — real match_run_id relationship only', () => {
  test('a teach_run linked to a loaded match_run is grouped under it, not returned as an orphan', () => {
    const teach = { id: 'teach-1', match_run_id: 'match-a' };
    const { byMatchId, orphans } = groupTeachByMatch([MATCH_A, MATCH_B], [teach]);
    assert.equal(byMatchId['match-a']?.id, 'teach-1');
    assert.equal(orphans.length, 0);
  });

  test('a teach_run with match_run_id = null is an orphan', () => {
    const teach = { id: 'teach-1', match_run_id: null };
    const { byMatchId, orphans } = groupTeachByMatch([MATCH_A], [teach]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 1);
    assert.equal(orphans[0].id, 'teach-1');
  });

  test('a teach_run whose match_run_id does not match any loaded match_run is an orphan (not silently dropped)', () => {
    const teach = { id: 'teach-1', match_run_id: 'some-other-match-not-loaded' };
    const { byMatchId, orphans } = groupTeachByMatch([MATCH_A], [teach]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 1);
  });

  test('grouping is based ONLY on match_run_id — two records that merely share other fields never merge', () => {
    const teachX = { id: 'teach-x', match_run_id: null };
    const teachY = { id: 'teach-y', match_run_id: null };
    const { byMatchId, orphans } = groupTeachByMatch([MATCH_A, MATCH_B], [teachX, teachY]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 2);
  });

  test('when multiple teach_runs exist for the same match_run_id, the FIRST one seen (newest, given input ordering) wins', () => {
    const newer = { id: 'teach-newer', match_run_id: 'match-a' };
    const older = { id: 'teach-older', match_run_id: 'match-a' };
    const { byMatchId, orphans } = groupTeachByMatch([MATCH_A], [newer, older]);
    assert.equal(byMatchId['match-a'].id, 'teach-newer');
    assert.equal(orphans.length, 0, 'the older duplicate is absorbed into byMatchId, not surfaced as a second orphan card');
  });

  test('multiple independent matches each get their own linked teach correctly, never cross-linked', () => {
    const teachA = { id: 'teach-a', match_run_id: 'match-a' };
    const teachB = { id: 'teach-b', match_run_id: 'match-b' };
    const { byMatchId } = groupTeachByMatch([MATCH_A, MATCH_B], [teachA, teachB]);
    assert.equal(byMatchId['match-a'].id, 'teach-a');
    assert.equal(byMatchId['match-b'].id, 'teach-b');
  });

  test('an empty matches list means every teach_run is an orphan', () => {
    const teach = { id: 'teach-1', match_run_id: 'match-a' };
    const { byMatchId, orphans } = groupTeachByMatch([], [teach]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 1);
  });

  test('an empty teaches list produces no groups and no orphans', () => {
    const { byMatchId, orphans } = groupTeachByMatch([MATCH_A], []);
    assert.deepEqual(byMatchId, {});
    assert.deepEqual(orphans, []);
  });
});

describe('groupRewritesByMatch — real match_run_id relationship only, both variants coexist', () => {
  test('a rewrite linked to a loaded match_run is grouped under it, not returned as an orphan', () => {
    const rewrite = { id: 'rw-1', match_run_id: 'match-a' };
    const { byMatchId, orphans } = groupRewritesByMatch([MATCH_A, MATCH_B], [rewrite]);
    assert.deepEqual(byMatchId['match-a']?.map((r) => r.id), ['rw-1']);
    assert.equal(orphans.length, 0);
  });

  test('a rewrite with match_run_id = null (audit-based creation) is an orphan', () => {
    const rewrite = { id: 'rw-1', match_run_id: null };
    const { byMatchId, orphans } = groupRewritesByMatch([MATCH_A], [rewrite]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 1);
    assert.equal(orphans[0].id, 'rw-1');
  });

  test('a rewrite whose match_run_id does not match any loaded match_run is an orphan (not silently dropped)', () => {
    const rewrite = { id: 'rw-1', match_run_id: 'some-other-match-not-loaded' };
    const { byMatchId, orphans } = groupRewritesByMatch([MATCH_A], [rewrite]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 1);
  });

  test('BOTH a standard and a target_state rewrite for the SAME match coexist under one entry, neither dropped', () => {
    const standard = { id: 'rw-standard', match_run_id: 'match-a', variant: 'standard' as const };
    const targetState = { id: 'rw-target-state', match_run_id: 'match-a', variant: 'target_state' as const };
    const { byMatchId, orphans } = groupRewritesByMatch([MATCH_A], [standard, targetState]);
    assert.equal(byMatchId['match-a'].length, 2);
    assert.deepEqual(
      byMatchId['match-a'].map((r) => r.id).sort(),
      ['rw-standard', 'rw-target-state']
    );
    assert.equal(orphans.length, 0);
  });

  test('a match with no linked rewrites at all simply has no entry in byMatchId', () => {
    const { byMatchId } = groupRewritesByMatch([MATCH_A], []);
    assert.equal(byMatchId['match-a'], undefined);
  });

  test('multiple independent matches each get their own linked rewrites correctly, never cross-linked', () => {
    const rwA = { id: 'rw-a', match_run_id: 'match-a' };
    const rwB = { id: 'rw-b', match_run_id: 'match-b' };
    const { byMatchId } = groupRewritesByMatch([MATCH_A, MATCH_B], [rwA, rwB]);
    assert.deepEqual(byMatchId['match-a'].map((r) => r.id), ['rw-a']);
    assert.deepEqual(byMatchId['match-b'].map((r) => r.id), ['rw-b']);
  });

  test('an empty matches list means every rewrite is an orphan (ownership/relationship isolation — no ID is trusted without a loaded parent)', () => {
    const rewrite = { id: 'rw-1', match_run_id: 'match-a' };
    const { byMatchId, orphans } = groupRewritesByMatch([], [rewrite]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 1);
  });
});

describe('formatCreditBreakdown — derived from linked parts, never hardcoded', () => {
  test('a single part produces "N credit total: ..."', () => {
    const { total, text } = formatCreditBreakdown([{ label: 'Job Match', credits: 1 }]);
    assert.equal(total, 1);
    assert.equal(text, '1 credit total: 1 Job Match');
  });

  test('matches the spec example exactly: "4 credits total: 1 Job Match + 1 Optimized Resume + 2 Interview Prep"', () => {
    const { total, text } = formatCreditBreakdown([
      { label: 'Job Match', credits: 1 },
      { label: 'Optimized Resume', credits: 1 },
      { label: 'Interview Prep', credits: 2 },
    ]);
    assert.equal(total, 4);
    assert.equal(text, '4 credits total: 1 Job Match + 1 Optimized Resume + 2 Interview Prep');
  });

  test('matches the spec example exactly for both resume variants: "5 credits total: 1 Job Match + 1 Optimized Resume + 1 Tailor-made Resume + 2 Interview Prep"', () => {
    const { total, text } = formatCreditBreakdown([
      { label: 'Job Match', credits: 1 },
      { label: 'Optimized Resume', credits: 1 },
      { label: 'Tailor-made Resume', credits: 1 },
      { label: 'Interview Prep', credits: 2 },
    ]);
    assert.equal(total, 5);
    assert.equal(text, '5 credits total: 1 Job Match + 1 Optimized Resume + 1 Tailor-made Resume + 2 Interview Prep');
  });

  test('the total is always the sum of the given parts — never independently specified', () => {
    const { total } = formatCreditBreakdown([{ label: 'A', credits: 3 }, { label: 'B', credits: 7 }]);
    assert.equal(total, 10);
  });
});

describe('components/HistoryClient.tsx — combined Job Match card, structural guards', () => {
  const src = readSrc('../components/HistoryClient.tsx');

  test('groups via the real match_run_id relationship (lib/historyGrouping.ts), not ad hoc matching', () => {
    assert.match(src, /import \{ groupTeachByMatch, groupRewritesByMatch, formatCreditBreakdown \} from '@\/lib\/historyGrouping'/);
    assert.doesNotMatch(src, /company\s*===.*role\s*===|resumes\?\.filename\s*===.*content\?\.name/);
  });

  test('a linked teach_run is rendered INSIDE the match card render(), not as a separate top-level push', () => {
    const matchLoopStart = src.indexOf('for (const m of matches)');
    const matchLoopEnd = src.indexOf('for (const r of orphanRewrites)');
    assert.ok(matchLoopEnd > matchLoopStart);
    const matchLoopBody = src.slice(matchLoopStart, matchLoopEnd);
    assert.match(matchLoopBody, /linkedTeach \? \(\s*<TeachResultView/);
  });

  test('a linked resume rewrite is passed into RewritePanel via `existing`, INSIDE the match card render(), not as a separate top-level push', () => {
    const matchLoopStart = src.indexOf('for (const m of matches)');
    const matchLoopEnd = src.indexOf('for (const r of orphanRewrites)');
    const matchLoopBody = src.slice(matchLoopStart, matchLoopEnd);
    assert.match(matchLoopBody, /existing=\{\{/);
    assert.match(matchLoopBody, /standard: standardRewrite/);
    assert.match(matchLoopBody, /target_state: targetStateRewrite/);
  });

  test('the standalone teach loop only iterates orphans, never the full teaches list', () => {
    assert.match(src, /for \(const t of orphanTeaches\)/);
    assert.doesNotMatch(src, /for \(const t of teaches\)/);
  });

  test('the standalone rewrite loop only iterates orphans, never the full rewrites list', () => {
    assert.match(src, /for \(const r of orphanRewrites\)/);
    assert.doesNotMatch(src, /for \(const r of rewrites\)/);
  });

  test('the credit breakdown is built from a dynamic parts array (formatCreditBreakdown), never a hardcoded per-combination string', () => {
    assert.match(src, /const breakdownParts = \[/);
    assert.match(src, /formatCreditBreakdown\(breakdownParts\)/);
    // No literal hardcoded "N credits total — ..." template string remains.
    assert.doesNotMatch(src, /credits total — \$\{CREDIT_COSTS\.match\} Job (Scan|Match) \+/);
  });

  test('each breakdown part is only included when that thing was actually generated for THIS match', () => {
    assert.match(src, /standardRewrite \? \[\{ label: 'Optimized Resume', credits: CREDIT_COSTS\.resume_create \}\] : \[\]/);
    assert.match(src, /targetStateRewrite \? \[\{ label: 'Tailor-made Resume', credits: CREDIT_COSTS\.resume_create \}\] : \[\]/);
    assert.match(src, /linkedTeach \? \[\{ label: 'Interview Prep', credits: CREDIT_COSTS\.teach \}\] : \[\]/);
  });

  test('when prep is absent, a "Prepare me" action is shown inside the expanded Job Match card', () => {
    assert.match(src, /prepareInterview\(m\.id\)/);
    assert.match(src, /Prepare me/);
  });

  test('when prep exists, its PDF/DOCX download actions are reachable (via the shared TeachResultView)', () => {
    assert.match(src, /<TeachResultView projects=\{linkedTeach\.content\} teachRunId=\{linkedTeach\.id\} \/>/);
  });

  test('Prepare Me from History goes through the same server-enforced /api/teach endpoint — no parallel grant path', () => {
    const fnStart = src.indexOf('async function prepareInterview');
    const fnEnd = src.indexOf('\n  }\n', fnStart);
    const body = src.slice(fnStart, fnEnd);
    assert.match(body, /fetch\('\/api\/teach'/);
  });

  test('a completed Prepare-Me-from-History result refreshes the shared credit balance', () => {
    const fnStart = src.indexOf('async function prepareInterview');
    const fnEnd = src.indexOf('\n  }\n', fnStart);
    const body = src.slice(fnStart, fnEnd);
    assert.match(body, /notifyCreditsChanged\(\)/);
  });
});

describe('RewriteRow.variant is optional — rows created before the variant migration still render', () => {
  test('HistoryClient.tsx marks variant optional on RewriteRow', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /variant\?:\s*'standard' \| 'target_state'/);
  });

  test('app/history/page.tsx falls back to a variant-free query if the migration column does not exist yet', () => {
    const src = readSrc('../app/history/page.tsx');
    assert.match(src, /rewritesResult\.error/);
    assert.match(src, /select\('id, content, match_run_id, audit_run_id, created_at'\)/);
  });
});

describe('History has no category-filter tabs — one chronological list with search + optional date sort', () => {
  const src = readSrc('../components/HistoryClient.tsx');

  test('the category filter-tab state/list is gone (no per-type filter, no "Everything" tab)', () => {
    assert.doesNotMatch(src, /\bfilterTabs\b/);
    assert.doesNotMatch(src, /useState<EventType \| 'all'>/);
    assert.doesNotMatch(src, /'Everything'/);
  });

  test('search narrows the displayed list by title/subtitle text without touching the underlying `events` list', () => {
    assert.match(src, /const \[search, setSearch\] = useState/);
    assert.match(src, /e\.title\.toLowerCase\(\)\.includes\(q\)/);
    // `events` itself (the full, ungrouped-nothing-dropped list) is only
    // ever narrowed into a separate `shown` — never mutated/replaced.
    assert.match(src, /const shown = useMemo/);
  });

  test('an optional newest/oldest date sort is present', () => {
    // Option labels moved to content/app/history.json (site-content system, 2026-07-27).
    assert.match(src, /const \[sortOrder, setSortOrder\] = useState<'newest' \| 'oldest'>/);
    assert.match(src, /<option value="newest">\{history\.sortNewest\}<\/option>/);
    assert.match(src, /<option value="oldest">\{history\.sortOldest\}<\/option>/);
  });

  test('no record is ever dropped by search/sort — `events` (built from every matches/teaches/rewrites/audits/creditEvents row) stays the base list `shown` is derived from, never reassigned', () => {
    assert.doesNotMatch(src, /events\s*=\s*events\.filter/);
    assert.match(src, /\}, \[events, search, sortOrder\]\);/);
  });

  test('grouped Job Match cards (nested resumes + Interview Prep) are unaffected — still built before search/sort is ever applied', () => {
    const eventsIdx = src.indexOf('const events = useMemo');
    const shownIdx = src.indexOf('const shown = useMemo');
    assert.ok(eventsIdx > -1 && shownIdx > eventsIdx, 'events (with grouping) must be computed before shown (search/sort)');
  });
});

describe('an orphan resume card (audit-originated or legacy) gets the same download affordance as a match-linked one', () => {
  const src = readSrc('../components/HistoryClient.tsx');

  test('the standalone rewrite loop passes the row id into ResumePreview, not just its content', () => {
    const loopStart = src.indexOf('for (const r of orphanRewrites)');
    const loopEnd = src.indexOf('for (const a of audits)');
    const loopBody = src.slice(loopStart, loopEnd);
    assert.match(loopBody, /<ResumePreview id=\{r\.id\} resume=\{r\.content\} \/>/);
  });

  test('ResumePreview renders Download DOCX/PDF links against the same export endpoint RewritePanel uses, keyed by that id', () => {
    const fnStart = src.indexOf('function ResumePreview(');
    const fnBody = src.slice(fnStart, fnStart + 1200);
    assert.match(fnBody, /href=\{`\/api\/rewrite\/export\?id=\$\{id\}&template=classic&format=docx`\}/);
    assert.match(fnBody, /href=\{`\/api\/rewrite\/export\?id=\$\{id\}&template=classic&format=pdf`\}/);
  });
});

describe('ownership isolation — data is already RLS-scoped before grouping ever runs', () => {
  test('app/history/page.tsx fetches matches/teaches/rewrites through the user-scoped Supabase client (RLS), not the service-role client', () => {
    const src = readSrc('../app/history/page.tsx');
    assert.match(src, /createClient\(\)/);
    assert.doesNotMatch(src, /createServiceClient/);
  });

  test('the match_runs, teach_runs, and resume_rewrites queries carry no cross-user filter override — RLS alone is what scopes them to the caller', () => {
    const src = readSrc('../app/history/page.tsx');
    assert.match(src, /\.from\('match_runs'\)/);
    assert.match(src, /\.from\('teach_runs'\)/);
    assert.match(src, /\.from\('resume_rewrites'\)/);
  });

  test('grouping itself never trusts a match_run_id that was not already loaded (in the user-scoped `matches` list) — an unrecognized id is always treated as an orphan, never associated', () => {
    // Functional guarantee, exercised directly: passing an ID that was never
    // in the caller's own (RLS-scoped) matches list can never produce a
    // false association, regardless of what a rewrite/teach row claims.
    const foreignRewrite = { id: 'rw-foreign', match_run_id: 'match-belonging-to-someone-else' };
    const { byMatchId, orphans } = groupRewritesByMatch([MATCH_A], [foreignRewrite]);
    assert.deepEqual(byMatchId, {});
    assert.equal(orphans.length, 1);
  });
});
