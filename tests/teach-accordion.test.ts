/**
 * Interview Prep accordion display (added 2026-07-17, revised to make every
 * item independently collapsible in the same-day follow-up correction, and
 * Phase 3's first-POC-open study presentation) — components/TeachResultView.tsx
 * and lib/teachSections.ts.
 *
 * Interview Prep generation itself (app/api/teach/route.ts, lib/ai.ts's
 * runTeach) is UNCHANGED by this patch — see tests/teach-generation.test.ts
 * for that. This file's sole responsibility is the DISPLAY change: every
 * generated section (project overview, architecture, data flow, trade-offs,
 * failure scenarios, testing strategy, interview defence, likely follow-up
 * questions, every other section the model produced) is its own
 * independent collapsible accordion item — closed by default, openable and
 * closable independently of every other item, with zero AI calls on open,
 * since the content is already fully pre-generated and stored.
 *
 * Responsibility of THIS file: prove (a) the first POC defaults open while
 * later POCs and inner sections default closed, (b) opening one section never
 * closes another (a Set of open keys, not one exclusive key), (c) each
 * header exposes aria-expanded/aria-controls (and the panel
 * aria-labelledby) for keyboard accessibility, (d) toggling is pure local
 * state — no fetch/AI call anywhere in the toggle path, (e) a diagram still
 * renders before that section's body text once opened, (f) HistoryClient.tsx
 * renders Interview Prep via this SAME component (no separate/duplicated
 * rendering path), and (g) the PDF/DOCX exports remain fully expanded
 * regardless of the on-screen
 * accordion state, because they render straight from resolveTeachSections,
 * never from this component's React state, and legacy rows (resolved via
 * the same resolveTeachSections fallback) get the accordion for free with
 * no special-casing.
 *
 * Structural guards over the source, matching the pattern used by
 * tests/honest-verdict.test.ts for source-order assertions — this repo has
 * no DOM/React test harness. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { resolveTeachPresentation } from '../lib/teachSections.ts';
import type { TeachProject } from '../lib/ai.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('components/TeachResultView.tsx — Phase 3 per-POC study accordion', () => {
  const src = readSrc('../components/TeachResultView.tsx');

  test('the first POC starts open by default while later POCs remain closed', () => {
    assert.match(src, /useState\(startExpanded \?\? index === 0\)/);
  });

  test('sections start closed — openKeys initializes to an empty Set unless the page-level "Expand all" control explicitly requests otherwise', () => {
    // `startExpanded` (added for JobMatching.tsx's Expand all/Collapse all)
    // is optional and, when omitted — every call site except JobMatching.tsx
    // itself — the ternary's false branch is `[]`, i.e. the exact same empty
    // Set as before. Only an explicit `startExpanded={true}` pre-populates it.
    assert.match(src, /useState<Set<string>>\(\s*\(\) => new Set\(startExpanded \? sections\.map\(\(s\) => s\.key\) : \[\]\)\s*\)/);
    assert.doesNotMatch(src, /useState\(true\)/);
  });

  test('every section opens/closes INDEPENDENTLY — a Set of open keys, not a single exclusive key', () => {
    // A single `openKey: string | null` (mutually exclusive, closing the
    // previous section whenever a new one opens) would fail this: users
    // must be able to have multiple unrelated sections open at once.
    assert.match(src, /const \[openKeys, setOpenKeys\] = useState<Set<string>>/);
    assert.doesNotMatch(src, /useState<string \| null>/);
  });

  test('the toggle function only adds/removes ONE key — opening one section never removes another from the open set', () => {
    const start = src.indexOf('function toggle(key: string)');
    const end = src.indexOf('\n  }\n', start);
    const body = src.slice(start, end);
    assert.match(body, /next\.delete\(key\)/);
    assert.match(body, /next\.add\(key\)/);
    // The toggle body only ever touches the single `key` it was called
    // with — it never clears the whole set or touches any other key.
    assert.doesNotMatch(body, /new Set\(\)|\.clear\(\)/);
  });

  test('each section header is a real <button> with aria-expanded and aria-controls', () => {
    assert.match(src, /aria-expanded=\{isOpen\}/);
    assert.match(src, /aria-controls=\{panelId\}/);
  });

  test('the expanded panel has role="region" and aria-labelledby pointing back at the header', () => {
    assert.match(src, /role="region" aria-labelledby=\{headerId\}/);
  });

  test('a code-computed one-line preview is shown while collapsed — no new AI field', () => {
    assert.match(src, /function previewLine\(/);
    // Wrapped in parens post-redesign (multi-line, to fit the exact-style
    // pass's `mt-[3px]` class) rather than a single-line expression —
    // same underlying condition/content.
    assert.match(src, /\{!isOpen && \(\s*<span[^>]*>\{previewLine\(value\)\}<\/span>\s*\)\}/);
  });

  test('toggling calls no fetch, no /api/, and no AI-related function — pure local state', () => {
    const start = src.indexOf('onClick={() => toggle(key)}');
    assert.ok(start > -1);
    assert.doesNotMatch(src, /\/api\/teach\/diagrams/);
    assert.doesNotMatch(src, /Generate explanation/i);
    // The whole toggle() function body (the only thing the click handler
    // calls) contains no fetch/await — pure local Set mutation.
    const fnStart = src.indexOf('function toggle(key: string)');
    const fnEnd = src.indexOf('\n  }\n', fnStart);
    const fnBody = src.slice(fnStart, fnEnd);
    assert.doesNotMatch(fnBody, /fetch\(|await /);
  });

  test('a diagram, when present, renders before that section\'s body text inside the opened panel', () => {
    // Widened from 900 — the redesign added an "Architecture diagram ·
    // generated" badge above <DiagramView> and a highlighted "how you'd
    // defend this" wrapper around the body text of interview-question
    // sections, pushing the body text's class string further down the
    // source. The invariant itself (diagram before body) is unchanged.
    const panelStart = src.indexOf('role="region"');
    const panelSlice = src.slice(panelStart, panelStart + 1600);
    const diagramIdx = panelSlice.indexOf('DiagramView');
    // `text-sm` -> `text-[13px]` in the exact-style pass (matching the
    // imported design's literal 13px/1.7 body text) — same class prefix.
    const bodyIdx = panelSlice.indexOf('whitespace-pre-wrap text-[13px]');
    assert.ok(diagramIdx > -1 && bodyIdx > -1);
    assert.ok(diagramIdx < bodyIdx, 'the diagram must render before the section body inside the panel');
  });

  test('every section is still sourced from resolveTeachSections — same data, only the display changed', () => {
    assert.match(src, /resolveTeachPresentation\(project\)/);
    assert.match(readSrc('../lib/teachSections.ts'), /const sections = resolveTeachSections\(project\)/);
    assert.match(src, /sections\.map\(/);
  });

  test('every open POC shows the required study overview and role-specific deep-dive labels', () => {
    for (const label of [
      'Independent POC',
      'Why this project was suggested',
      'What job requirement it covers',
      'What you must learn',
      'What you should build',
      'Likely interview questions',
      'Strong answer guidance',
      'Role-specific details',
    ]) {
      assert.match(src, new RegExp(label));
    }
  });

  test('legacy pre-2026-07-17 Mermaid diagram block is preserved, out of scope for the accordion', () => {
    assert.match(src, /legacyDiagrams/);
    assert.match(src, /<Mermaid title="Structure"/);
  });
});

describe('lib/teachSections.ts — presentation compatibility', () => {
  test('modern role-aware sections become deep dives and keep generated interview guidance', () => {
    const project: TeachProject = {
      project: 'Independent POC — Editorial content engine',
      final_wording: 'Built an editorial content engine for a defined audience.',
      sections: [
        { title: 'Audience, brief, and purpose', body: 'Define the audience and brief.' },
        { title: 'Research and source evaluation', body: 'Validate primary and secondary sources.' },
        { title: 'Likely interview questions and strong answers', body: 'Q: Why this audience? A: It matched the brief.' },
      ],
    };
    const presentation = resolveTeachPresentation(project);
    assert.equal(presentation.title, 'Editorial content engine');
    assert.equal(presentation.whatToBuild, project.final_wording);
    assert.equal(presentation.interviewGuidance, project.sections![2].body);
    assert.deepEqual(
      presentation.deepDiveSections.map((section) => section.label),
      ['Audience, brief, and purpose', 'Research and source evaluation'],
    );
    assert.doesNotMatch(presentation.deepDiveSections.map((section) => section.label).join(' '), /HLD|LLD|API|database/i);
  });

  test('legacy fixed-field records still produce a complete presentation without regeneration', () => {
    const legacy: TeachProject = {
      project: 'Legacy project',
      hld: 'Existing high-level design notes.',
      tradeoffs: 'Existing trade-off notes.',
    };
    const presentation = resolveTeachPresentation(legacy);
    assert.equal(presentation.title, legacy.project);
    assert.match(presentation.whatToBuild, /Build Legacy project/);
    assert.match(presentation.interviewGuidance, /Expect questions/);
    assert.deepEqual(
      presentation.deepDiveSections.map((section) => section.label),
      ['High-level design', 'Tradeoffs'],
    );
  });
});

describe('HistoryClient.tsx renders Interview Prep via the SAME TeachResultView component', () => {
  test('no separate/duplicated Interview Prep rendering path exists in HistoryClient.tsx', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /import TeachResultView from '@\/components\/TeachResultView'/);
    assert.match(src, /<TeachResultView projects=\{linkedTeach\.content\} teachRunId=\{linkedTeach\.id\}/);
    assert.match(src, /<TeachResultView projects=\{t\.content \?\? \[\]\} teachRunId=\{t\.id\}/);
    // No independent section-rendering logic (e.g. a second `.map(` over
    // project sections) exists outside the shared component.
    assert.doesNotMatch(src, /resolveTeachSections/);
  });
});

describe('PDF/DOCX exports remain fully expanded regardless of accordion state', () => {
  test('lib/export/teachPdf.tsx renders every section unconditionally from resolveTeachSections, not from TeachResultView', () => {
    const src = readSrc('../lib/export/teachPdf.tsx');
    assert.match(src, /resolveTeachSections\(project\)/);
    assert.doesNotMatch(src, /openKey|aria-expanded|TeachResultView/);
  });

  test('lib/export/teachDocx.ts renders every section unconditionally from resolveTeachSections, not from TeachResultView', () => {
    const src = readSrc('../lib/export/teachDocx.ts');
    assert.match(src, /resolveTeachSections\(project\)/);
    assert.doesNotMatch(src, /openKey|aria-expanded|TeachResultView/);
  });
});

describe('legacy rows are accordion-compatible with no special-casing', () => {
  test('resolveTeachSections normalizes both role-adaptive `sections` and legacy fixed fields into one shape the accordion already handles', () => {
    const src = readSrc('../lib/teachSections.ts');
    assert.match(src, /if \(project\.sections\?\.length\)/);
    assert.match(src, /TEXT_FIELDS\.flatMap/);
  });
});
