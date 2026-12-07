/**
 * Structured diagram schema, validation, and deterministic rendering (added
 * 2026-07-17) — lib/ai.ts (validateStructuredDiagram), lib/diagramLayout.ts,
 * lib/export/diagramSvg.ts, lib/export/diagramPng.ts.
 *
 * Responsibility of THIS file: prove (a) malformed diagrams are dropped
 * without throwing and without invalidating the enclosing section, (b) node
 * ID uniqueness and edge-reference validity are enforced, (c) node/edge
 * counts are capped, (d) the layout is pure/deterministic (same input ->
 * same output, in-bounds coordinates), and (e) the SVG/PNG renderers produce
 * real, well-formed output with zero AI calls. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateStructuredDiagram, type StructuredDiagram } from '../lib/ai.ts';
import { layoutDiagram, wrapLabel, NODE_TYPE_STYLE } from '../lib/diagramLayout.ts';
import { buildDiagramSvg } from '../lib/export/diagramSvg.ts';
import { renderDiagramPng } from '../lib/export/diagramPng.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const GOOD_DIAGRAM = {
  title: 'Request flow',
  description: 'How a request moves through the system.',
  direction: 'horizontal',
  nodes: [
    { id: 'client', label: 'Client', type: 'client' },
    { id: 'api', label: 'API Gateway', type: 'service' },
    { id: 'db', label: 'Postgres', type: 'database' },
  ],
  edges: [
    { from: 'client', to: 'api', label: 'HTTPS' },
    { from: 'api', to: 'db', label: 'SQL' },
  ],
};

describe('validateStructuredDiagram — malformed input degrades safely, never throws', () => {
  test('accepts a well-formed diagram', () => {
    const result = validateStructuredDiagram(GOOD_DIAGRAM);
    assert.ok(result);
    assert.equal(result!.nodes.length, 3);
    assert.equal(result!.edges.length, 2);
  });

  test('rejects non-object input without throwing', () => {
    assert.doesNotThrow(() => validateStructuredDiagram(null));
    assert.doesNotThrow(() => validateStructuredDiagram('a string'));
    assert.doesNotThrow(() => validateStructuredDiagram(42));
    assert.equal(validateStructuredDiagram(null), undefined);
  });

  test('rejects a diagram with no title, or with nodes/edges not arrays', () => {
    assert.equal(validateStructuredDiagram({ nodes: [], edges: [] }), undefined);
    assert.equal(validateStructuredDiagram({ title: 'x', nodes: 'not-an-array', edges: [] }), undefined);
  });

  test('drops duplicate node ids — node IDs must be unique', () => {
    const result = validateStructuredDiagram({
      ...GOOD_DIAGRAM,
      nodes: [
        { id: 'a', label: 'First A', type: 'service' },
        { id: 'a', label: 'Second A (duplicate id)', type: 'service' },
        { id: 'b', label: 'B', type: 'database' },
      ],
      edges: [],
    });
    assert.ok(result);
    assert.equal(result!.nodes.length, 2);
    assert.equal(result!.nodes.find((n) => n.id === 'a')!.label, 'First A');
  });

  test('drops edges referencing a node id that does not exist', () => {
    const result = validateStructuredDiagram({
      ...GOOD_DIAGRAM,
      edges: [
        { from: 'client', to: 'api' },
        { from: 'client', to: 'nonexistent-node' },
        { from: 'ghost', to: 'db' },
      ],
    });
    assert.ok(result);
    assert.equal(result!.edges.length, 1);
    assert.equal(result!.edges[0].from, 'client');
  });

  test('caps nodes at MAX_DIAGRAM_NODES (~12) even if the model returns more', () => {
    const manyNodes = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, label: `Node ${i}`, type: 'service' }));
    const result = validateStructuredDiagram({ ...GOOD_DIAGRAM, nodes: manyNodes, edges: [] });
    assert.ok(result);
    assert.ok(result!.nodes.length <= 12, `expected at most 12 nodes, got ${result!.nodes.length}`);
  });

  test('caps edges at MAX_DIAGRAM_EDGES (~15) even if the model returns more', () => {
    const nodes = Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, label: `Node ${i}`, type: 'service' }));
    const edges = Array.from({ length: 40 }, (_, i) => ({ from: `n${i % 12}`, to: `n${(i + 1) % 12}` }));
    const result = validateStructuredDiagram({ ...GOOD_DIAGRAM, nodes, edges });
    assert.ok(result);
    assert.ok(result!.edges.length <= 15, `expected at most 15 edges, got ${result!.edges.length}`);
  });

  test('an unknown node "type" falls back to "component" rather than being rejected', () => {
    const result = validateStructuredDiagram({
      ...GOOD_DIAGRAM,
      nodes: [{ id: 'x', label: 'X', type: 'not-a-real-type' }],
      edges: [],
    });
    assert.ok(result);
    assert.equal(result!.nodes[0].type, 'component');
  });

  test('a diagram with zero valid nodes after filtering is dropped entirely', () => {
    const result = validateStructuredDiagram({ ...GOOD_DIAGRAM, nodes: [{}, { id: '' }], edges: [] });
    assert.equal(result, undefined);
  });

  test('direction defaults to horizontal for anything other than the literal "vertical"', () => {
    assert.equal(validateStructuredDiagram({ ...GOOD_DIAGRAM, direction: 'sideways' })!.direction, 'horizontal');
    assert.equal(validateStructuredDiagram({ ...GOOD_DIAGRAM, direction: 'vertical' })!.direction, 'vertical');
  });
});

describe('layoutDiagram — pure, deterministic positioning', () => {
  const diagram = validateStructuredDiagram(GOOD_DIAGRAM) as StructuredDiagram;

  test('produces one positioned node per input node, all with in-bounds, non-negative coordinates', () => {
    const layout = layoutDiagram(diagram);
    assert.equal(layout.nodes.length, 3);
    for (const n of layout.nodes) {
      assert.ok(n.x >= 0 && n.y >= 0);
      assert.ok(n.x + n.w <= layout.width);
      assert.ok(n.y + n.h <= layout.height);
    }
  });

  test('is deterministic — the same diagram always produces the same layout', () => {
    const a = layoutDiagram(diagram);
    const b = layoutDiagram(diagram);
    assert.deepEqual(a, b);
  });

  test('every edge only references node ids present in the diagram (already validated upstream, defensive here too)', () => {
    const layout = layoutDiagram(diagram);
    const ids = new Set(layout.nodes.map((n) => n.id));
    for (const e of layout.edges) {
      assert.ok(ids.has(e.from));
      assert.ok(ids.has(e.to));
    }
  });

  test('a vertical diagram stacks nodes in a single column (same x, increasing y)', () => {
    const vertical = { ...diagram, direction: 'vertical' as const };
    const layout = layoutDiagram(vertical);
    const xs = new Set(layout.nodes.map((n) => n.x));
    assert.equal(xs.size, 1, 'expected all nodes to share the same x in a vertical layout');
  });

  test('a large horizontal diagram wraps into multiple rows rather than one unbounded-width row', () => {
    const wide: StructuredDiagram = {
      ...diagram,
      direction: 'horizontal',
      nodes: Array.from({ length: 10 }, (_, i) => ({ id: `n${i}`, label: `N${i}`, type: 'component' as const })),
      edges: [],
    };
    const layout = layoutDiagram(wide);
    const ys = new Set(layout.nodes.map((n) => n.y));
    assert.ok(ys.size > 1, 'expected more than one row once node count exceeds the column cap');
  });

  test('every node type has a defined color style (no runtime lookup gap)', () => {
    for (const type of ['client', 'service', 'database', 'cache', 'queue', 'external', 'component'] as const) {
      assert.ok(NODE_TYPE_STYLE[type]);
    }
  });
});

describe('wrapLabel', () => {
  test('short labels are returned as a single line', () => {
    assert.deepEqual(wrapLabel('API'), ['API']);
  });

  test('long labels wrap into two lines rather than overflowing', () => {
    const [line1, line2] = wrapLabel('A Very Long Service Name Indeed');
    assert.ok(line1.length <= 20);
    assert.ok(line2);
  });
});

describe('buildDiagramSvg — SVG string generation, no AI call', () => {
  const diagram = validateStructuredDiagram(GOOD_DIAGRAM) as StructuredDiagram;

  test('produces well-formed SVG XML with one path outline per label (labels are never <text>)', () => {
    const { svg, width, height } = buildDiagramSvg(diagram);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(svg, /<\/svg>$/);
    // Labels are pre-converted to vector <path> outlines (lib/export/diagramText.ts)
    // so rasterization needs no font resolution; the literal label strings must
    // therefore NOT appear in the markup, but each must contribute a filled path:
    // arrow marker + 2 edge labels + 3 node labels = 6 filled paths.
    assert.doesNotMatch(svg, /<text/);
    const paths = svg.match(/<path d="[^"]{10,}" fill="[^"]+"/g) ?? [];
    assert.equal(paths.length, 6, `expected 6 filled paths, got ${paths.length}`);
    assert.ok(width > 0 && height > 0);
  });

  test('special XML characters in labels cannot inject markup (label text never enters the XML)', () => {
    const withSpecialChars: StructuredDiagram = {
      title: 'X & Y <test>',
      direction: 'horizontal',
      nodes: [{ id: 'a', label: 'A & B "quoted"', type: 'service' }],
      edges: [],
    };
    const { svg } = buildDiagramSvg(withSpecialChars);
    // Path-outline labels make XML injection structurally impossible: the raw
    // label never appears in the markup in any form, escaped or not.
    assert.doesNotMatch(svg, /A & B "quoted"/);
    assert.doesNotMatch(svg, /A &amp; B &quot;quoted&quot;/);
    assert.doesNotMatch(svg, /<text/);
    // The label still renders: the node must carry a non-trivial path outline.
    const paths = svg.match(/<path d="[^"]{10,}" fill="[^"]+"/g) ?? [];
    assert.equal(paths.length, 2, 'arrow marker + one node label path');
  });
});

describe('renderDiagramPng — local rasterization via sharp, no AI call, no external service', () => {
  test('produces a valid PNG buffer for a real diagram', async () => {
    const diagram = validateStructuredDiagram(GOOD_DIAGRAM) as StructuredDiagram;
    const { buffer, width, height } = await renderDiagramPng(diagram);
    assert.ok(Buffer.isBuffer(buffer));
    // PNG magic bytes.
    assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(width > 0 && height > 0);
  });

  test('lib/export/diagramPng.ts never calls the model layer or an external HTTP service', () => {
    const src = readSrc('../lib/export/diagramPng.ts');
    assert.doesNotMatch(src, /\bfetch\(|runTeach\(|runMatch\(|\bcomplete\(/);
    assert.match(src, /from ['"]sharp['"]|import\(['"]sharp['"]\)/);
  });
});

describe('malformed diagrams never invalidate the enclosing Interview Prep result', () => {
  test('lib/ai.ts validates the diagram independently per section — a bad diagram degrades to undefined, never throws or rejects the whole project', () => {
    const src = readSrc('../lib/ai.ts');
    assert.match(src, /const diagram = s\.diagram \? validateStructuredDiagram\(s\.diagram, `\$\{path\}\.diagram`\) : undefined;/);
  });
});
