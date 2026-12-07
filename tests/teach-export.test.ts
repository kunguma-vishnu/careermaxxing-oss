/**
 * Interview Prep DOCX/PDF export (added 2026-07-17) —
 * lib/teachSections.ts, lib/export/teachDocx.ts, lib/export/teachPdf.tsx,
 * lib/export/format.ts (buildTeachExportFilename), app/api/teach/export/route.ts,
 * components/TeachResultView.tsx.
 *
 * Responsibility of THIS file: prove the export (a) renders a real DOCX/PDF
 * from the already-stored teach_runs.content with NO LLM call and NO credit
 * deduction, (b) enforces auth + ownership the same way the resume export
 * does, (c) sends the correct MIME type and a filename built from
 * company/role (e.g. Roku_Backend_Engineer_Interview_Prep.pdf), (d) is
 * reachable from both required surfaces (current results and History) via
 * the one shared TeachResultView component, and (e) still works for a
 * legacy teach_runs row (fixed hld/lld/... fields, no `sections`, no
 * `diagrams`).
 *
 * renderTeachDocx/renderTeachPdf are exercised directly (pure Node
 * functions, no network/auth). Auth/ownership/credit/MIME-type/filename
 * behavior is verified as structural guards over the route source, matching
 * tests/pdf-export.test.ts's established pattern — there is no
 * DOM/network/Supabase test harness in this repo by design.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderTeachDocx } from '../lib/export/teachDocx.ts';
import { renderTeachPdf } from '../lib/export/teachPdf.tsx';
import { resolveTeachSections } from '../lib/teachSections.ts';
import { buildTeachExportFilename, resolveExportFormat } from '../lib/export/format.ts';
import { buildDiagramSvg } from '../lib/export/diagramSvg.ts';
import type { TeachProject } from '../lib/ai.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

function isPdfBuffer(buf: Buffer): boolean {
  return buf.subarray(0, 5).toString('utf8') === '%PDF-';
}

const MODERN_PROJECT: TeachProject = {
  project: 'Distributed Payment Reconciliation Service',
  sections: [
    { title: 'High-level design', body: 'Ingest from Kafka, reconcile against an append-only ledger.' },
    { title: 'DB schema', body: 'ledger(id PK, account_id, amount, ts, seq)', mono: true },
    { title: 'Trade-offs', body: 'Chose append-only for auditability over raw latency.' },
  ],
  diagrams: {
    class_diagram: 'classDiagram\nclass PaymentService',
    sequence_diagram: 'sequenceDiagram\nClient->>API: POST /reconcile',
    state_diagram: 'stateDiagram-v2\n[*] --> Pending',
  },
};

/** Shaped like a teach_runs row saved before role-adaptive `sections` existed. */
const LEGACY_PROJECT: TeachProject = {
  project: 'Legacy Project',
  hld: 'Old-style high-level design text.',
  lld: 'Old-style low-level design text.',
  db_schema: 'legacy_table(id PK)',
  tradeoffs: 'Some legacy trade-off notes.',
  // no `sections`, no `diagrams` — the export must still work.
};

/** A modern project with a real STRUCTURED diagram (2026-07-17+) on one section — the current-format shape, distinct from MODERN_PROJECT's legacy `diagrams` field above. */
const PROJECT_WITH_STRUCTURED_DIAGRAM: TeachProject = {
  project: 'Real-Time Device API',
  sections: [
    {
      title: 'System architecture',
      body: 'Edge devices connect over WebSockets to a fleet of gateway nodes; gateways publish to Kafka.',
      diagram: {
        title: 'Device API architecture',
        description: 'How a device connection flows through the system.',
        direction: 'horizontal',
        nodes: [
          { id: 'device', label: 'Device', type: 'client' },
          { id: 'gateway', label: 'Gateway', type: 'service' },
          { id: 'kafka', label: 'Kafka', type: 'queue' },
        ],
        edges: [
          { from: 'device', to: 'gateway', label: 'WS' },
          { from: 'gateway', to: 'kafka', label: 'publish' },
        ],
      },
    },
    { title: 'Trade-offs', body: 'WebSockets over long-polling for latency; costs sticky connections.' },
  ],
};

describe('diagram embedding in PDF/DOCX export — rendered before the explanation', () => {
  test('PDF: a project with a structured diagram exports without throwing (real rasterization via sharp)', async () => {
    const buf = await renderTeachPdf([PROJECT_WITH_STRUCTURED_DIAGRAM], { role: 'Backend Engineer', company: 'Roku' });
    assert.ok(isPdfBuffer(buf));
    assert.ok(buf.length > 1000, 'expected a real, non-trivial PDF once an embedded diagram image is included');
  });

  test('DOCX: a project with a structured diagram exports without throwing (real rasterization via sharp)', async () => {
    const buf = await renderTeachDocx([PROJECT_WITH_STRUCTURED_DIAGRAM], { role: 'Backend Engineer', company: 'Roku' });
    assert.ok(Buffer.isBuffer(buf));
    assert.ok(buf.length > 1000);
  });

  test('lib/export/teachPdf.tsx places the diagram block before the section label in source order', () => {
    const src = readSrc('../lib/export/teachPdf.tsx');
    const diagramIdx = src.indexOf('diagram.title');
    const sectionLabelIdx = src.indexOf('styles.sectionLabel}>{section.label}');
    assert.ok(diagramIdx > -1 && sectionLabelIdx > -1);
    assert.ok(diagramIdx < sectionLabelIdx, 'the diagram must render before the section label/explanation');
  });

  test('lib/export/teachDocx.ts places the diagram paragraphs before the section-label paragraph in source order', () => {
    const src = readSrc('../lib/export/teachDocx.ts');
    const diagramIdx = src.indexOf('section.diagram.title');
    const sectionLabelIdx = src.indexOf('text: section.label');
    assert.ok(diagramIdx > -1 && sectionLabelIdx > -1);
    assert.ok(diagramIdx < sectionLabelIdx, 'the diagram must render before the section label/explanation');
  });

  test('the PDF diagram image is scaled to fit within the page width', () => {
    const src = readSrc('../lib/export/teachPdf.tsx');
    assert.match(src, /MAX_DIAGRAM_WIDTH_PT/);
    assert.match(src, /Math\.min\(MAX_DIAGRAM_WIDTH_PT, width\)/);
  });

  test('the PDF diagram block uses wrap={false} so it is never cut across a page break', () => {
    const src = readSrc('../lib/export/teachPdf.tsx');
    assert.match(src, /wrap=\{false\}/);
  });

  test('the DOCX diagram image is scaled to fit within a typical page content width', () => {
    const src = readSrc('../lib/export/teachDocx.ts');
    assert.match(src, /MAX_DIAGRAM_WIDTH_PX/);
    assert.match(src, /Math\.min\(MAX_DIAGRAM_WIDTH_PX, width\)/);
  });

  test('a diagram-rendering failure is logged and skipped rather than failing the whole export', () => {
    const pdfSrc = readSrc('../lib/export/teachPdf.tsx');
    const docxSrc = readSrc('../lib/export/teachDocx.ts');
    assert.match(pdfSrc, /logExportFailure\('diagram_render'/);
    assert.match(docxSrc, /logExportFailure\('diagram_render'/);
  });
});

describe('diagram label text is font-independent of the host environment', () => {
  const diagram = {
    title: 'Device API architecture',
    direction: 'horizontal' as const,
    nodes: [
      { id: 'device', label: 'Device', type: 'client' as const },
      { id: 'gateway', label: 'Gateway', type: 'service' as const },
    ],
    edges: [{ from: 'device', to: 'gateway', label: 'WS' }],
  };

  test('the generated SVG contains NO <text> elements and NO font references — labels are vector <path> outlines', () => {
    const { svg } = buildDiagramSvg(diagram);
    // The bug (twice over): <text> labels depend on librsvg resolving a font
    // via the host's fontconfig at raster time — the serverless production
    // runtime has no fonts, so labels rendered as tofu boxes; an embedded
    // base64 @font-face was ALSO silently ignored by librsvg (verified:
    // byte-identical raster output with and without it). Only pre-converted
    // path outlines are safe: they need no font resolution anywhere.
    assert.doesNotMatch(svg, /<text/);
    assert.doesNotMatch(svg, /font-family/);
    assert.doesNotMatch(svg, /@font-face/);
  });

  test('every label (2 node labels + 1 edge label) produces a non-empty path outline', () => {
    const { svg } = buildDiagramSvg(diagram);
    // Label paths carry a fill color; the arrow marker's path does too, so
    // expect marker + edge label + 2 node labels = 4 filled paths minimum.
    const paths = svg.match(/<path d="[^"]+" fill="[^"]+"/g) ?? [];
    assert.ok(paths.length >= 4, `expected >= 4 filled <path> elements, got ${paths.length}`);
    for (const p of paths) {
      const d = /d="([^"]*)"/.exec(p)?.[1] ?? '';
      assert.ok(d.length > 10, 'each label path must contain real outline data');
    }
  });

  test('label path generation is deterministic — same diagram, identical SVG', () => {
    assert.equal(buildDiagramSvg(diagram).svg, buildDiagramSvg(diagram).svg);
  });
});

describe('legacy Mermaid-source diagrams remain exportable, unchanged', () => {
  test('PDF: a legacy row with the old `diagrams` field still exports its Mermaid source as text', async () => {
    const buf = await renderTeachPdf([MODERN_PROJECT], { role: 'Backend Engineer', company: 'Roku' });
    assert.ok(isPdfBuffer(buf));
  });

  test('DOCX: a legacy row with the old `diagrams` field still exports its Mermaid source as text', async () => {
    const buf = await renderTeachDocx([MODERN_PROJECT], { role: 'Backend Engineer', company: 'Roku' });
    assert.ok(buf.length > 0);
  });

  test('the legacy Mermaid source block is clearly labeled as a legacy record, not silently mixed with structured diagrams', () => {
    const pdfSrc = readSrc('../lib/export/teachPdf.tsx');
    const docxSrc = readSrc('../lib/export/teachDocx.ts');
    assert.match(pdfSrc, /Mermaid source, legacy record/);
    assert.match(docxSrc, /Mermaid source, legacy record/);
  });
});

describe('resolveTeachSections — shared with the live UI, handles both row shapes', () => {
  test('role-adaptive `sections` are used as-is when present', () => {
    const sections = resolveTeachSections(MODERN_PROJECT);
    assert.equal(sections.length, 3);
    assert.equal(sections[0].label, 'High-level design');
    assert.equal(sections[1].mono, true);
  });

  test('legacy fixed fields (no `sections`) are mapped to the same shape', () => {
    const sections = resolveTeachSections(LEGACY_PROJECT);
    const labels = sections.map((s) => s.label);
    assert.ok(labels.includes('High-level design'));
    assert.ok(labels.includes('Low-level design'));
    assert.ok(labels.includes('DB schema'));
    assert.ok(labels.includes('Tradeoffs'));
  });

  test('a project with neither sections nor any legacy field resolves to an empty list, not a crash', () => {
    assert.deepEqual(resolveTeachSections({ project: 'Empty' }), []);
  });
});

describe('renderTeachDocx / renderTeachPdf — pure render of stored content', () => {
  test('DOCX: produces a non-empty buffer for a modern project with diagrams', async () => {
    const buf = await renderTeachDocx([MODERN_PROJECT], { role: 'Backend Engineer', company: 'Roku' });
    assert.ok(Buffer.isBuffer(buf));
    assert.ok(buf.length > 0);
  });

  test('PDF: produces a valid PDF (magic header) for a modern project with diagrams', async () => {
    const buf = await renderTeachPdf([MODERN_PROJECT], { role: 'Backend Engineer', company: 'Roku' });
    assert.ok(isPdfBuffer(buf));
  });

  test('DOCX: legacy project (no sections, no diagrams) still exports without throwing', async () => {
    const buf = await renderTeachDocx([LEGACY_PROJECT], { role: '', company: '' });
    assert.ok(buf.length > 0);
  });

  test('PDF: legacy project (no sections, no diagrams) still exports without throwing', async () => {
    const buf = await renderTeachPdf([LEGACY_PROJECT], { role: '', company: '' });
    assert.ok(isPdfBuffer(buf));
  });

  test('multi-project export (mixed modern + legacy) renders without throwing, both formats', async () => {
    const meta = { role: 'Backend Engineer', company: 'Roku' };
    assert.ok((await renderTeachDocx([MODERN_PROJECT, LEGACY_PROJECT], meta)).length > 0);
    assert.ok(isPdfBuffer(await renderTeachPdf([MODERN_PROJECT, LEGACY_PROJECT], meta)));
  });

  test('an empty projects array does not throw', async () => {
    const meta = { role: '', company: '' };
    assert.ok((await renderTeachDocx([], meta)).length > 0);
    assert.ok(isPdfBuffer(await renderTeachPdf([], meta)));
  });
});

describe('buildTeachExportFilename', () => {
  test('builds "Company_Role_Interview_Prep.ext" when both are known', () => {
    assert.equal(buildTeachExportFilename('Roku', 'Backend Engineer', 'pdf'), 'Roku_Backend_Engineer_Interview_Prep.pdf');
    assert.equal(buildTeachExportFilename('Roku', 'Backend Engineer', 'docx'), 'Roku_Backend_Engineer_Interview_Prep.docx');
  });

  test('sanitizes special characters', () => {
    assert.equal(buildTeachExportFilename('Roku, Inc.', 'Sr. Backend Engineer!', 'pdf'), 'Roku_Inc_Sr_Backend_Engineer_Interview_Prep.pdf');
  });

  test('falls back to "Interview_Prep.ext" when neither company nor role is known', () => {
    assert.equal(buildTeachExportFilename(null, undefined, 'pdf'), 'Interview_Prep.pdf');
    assert.equal(buildTeachExportFilename('', '', 'docx'), 'Interview_Prep.docx');
  });

  test('uses whichever of company/role is known when only one is present', () => {
    assert.equal(buildTeachExportFilename('Roku', '', 'pdf'), 'Roku_Interview_Prep.pdf');
    assert.equal(buildTeachExportFilename('', 'Backend Engineer', 'pdf'), 'Backend_Engineer_Interview_Prep.pdf');
  });
});

describe('resolveExportFormat (shared with the resume exporter)', () => {
  test('defaults to docx, recognizes pdf', () => {
    assert.equal(resolveExportFormat(null), 'docx');
    assert.equal(resolveExportFormat('pdf'), 'pdf');
    assert.equal(resolveExportFormat('anything-else'), 'docx');
  });
});

describe('no LLM call, no credit deduction — structural guards', () => {
  test('lib/export/teachDocx.ts and lib/export/teachPdf.tsx never call the model layer', () => {
    for (const rel of ['../lib/export/teachDocx.ts', '../lib/export/teachPdf.tsx']) {
      const src = readSrc(rel);
      assert.doesNotMatch(src, /\brunTeach\(|\brunMatch\(|\brunAudit\(|\bcomplete\(/);
      assert.match(src, /import type \{ TeachProject \} from '@\/lib\/ai'/);
    }
  });

  test('the export route never spends/refunds credits and never calls a run*() model function', () => {
    const src = readSrc('../app/api/teach/export/route.ts');
    assert.doesNotMatch(src, /spend_credits|refund_credits/);
    assert.doesNotMatch(src, /\brunTeach\(|\brunMatch\(|\brunAudit\(/);
  });
});

describe('authenticated ownership enforcement', () => {
  const src = readSrc('../app/api/teach/export/route.ts');

  test('rejects unauthenticated requests', () => {
    assert.match(src, /auth\.getUser\(\)/);
    assert.match(src, /if \(!user\)/);
  });

  test('the teach_runs lookup is scoped to the caller', () => {
    assert.match(src, /teach_runs['"]?\)[\s\S]{0,200}\.eq\('user_id', user\.id\)/);
  });

  test('company/role for the filename are resolved server-side from the DB join, never trusted from client query params', () => {
    assert.match(src, /match_runs\(job_descriptions\(title, company\)\)/);
    assert.doesNotMatch(src, /searchParams\.get\('company'\)|searchParams\.get\('role'\)/);
  });
});

describe('correct MIME type and filename', () => {
  const src = readSrc('../app/api/teach/export/route.ts');

  test('pdf branch sends application/pdf with a built filename', () => {
    assert.match(src, /'Content-Type':\s*'application\/pdf'/);
    assert.match(src, /buildTeachExportFilename/);
  });

  test('docx branch sends the OOXML MIME type', () => {
    assert.match(src, /vnd\.openxmlformats-officedocument\.wordprocessingml\.document/);
  });
});

describe('available from current results and History — one shared component, no duplicated state', () => {
  test('TeachResultView renders both download links', () => {
    const src = readSrc('../components/TeachResultView.tsx');
    assert.match(src, /\/api\/teach\/export\?id=\$\{teachRunId\}&format=docx/);
    assert.match(src, /\/api\/teach\/export\?id=\$\{teachRunId\}&format=pdf/);
  });

  test('JobMatching renders TeachResultView for the current result', () => {
    const src = readSrc('../components/JobMatching.tsx');
    // Multi-line post-redesign (also passes startExpanded/key for the
    // page-level Expand all/Collapse all control) — same underlying
    // projects/teachRunId wiring.
    assert.match(src, /<TeachResultView\s+projects=\{teach\.projects\}\s+teachRunId=\{teach\.id\}/);
  });

  test('HistoryClient renders TeachResultView for past teach runs', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /<TeachResultView projects=\{t\.content/);
  });
});
