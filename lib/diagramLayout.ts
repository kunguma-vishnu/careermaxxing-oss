import type { StructuredDiagram, TeachDiagramNode } from '@/lib/ai';

/**
 * Pure, deterministic layout for a StructuredDiagram — no rendering, no
 * dependencies. The SAME layout (node positions/sizes, edge anchor points)
 * is consumed by three renderers so a diagram looks structurally identical
 * everywhere it appears:
 *   - components/DiagramView.tsx (web UI, raw DOM <svg>)
 *   - lib/export/diagramSvg.ts (an SVG string rasterized to PNG via sharp,
 *     embedded by both the DOCX exporter (lib/export/teachDocx.ts) and the
 *     PDF exporter (lib/export/teachPdf.tsx))
 *
 * Deliberately simple: a grid layout in the given direction (a single row/
 * column for small diagrams, wrapping into a bounded number of columns for
 * larger ones) with straight, border-anchored edges. This is a "lightweight
 * deterministic renderer", not a general graph-layout engine (no dagre/
 * elk/graphviz dependency) — good enough for the capped ~12 node / ~15 edge
 * diagrams this feature ever produces (see lib/ai.ts MAX_DIAGRAM_NODES/EDGES).
 */

export interface LayoutNode {
  id: string;
  label: string;
  type: TeachDiagramNode['type'];
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutEdge {
  from: string;
  to: string;
  label?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
}

export interface DiagramLayout {
  width: number;
  height: number;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
}

export const NODE_W = 150;
export const NODE_H = 52;
const GAP_X = 56;
const GAP_Y = 60;
const PADDING = 20;
/** Horizontal diagrams wrap into rows past this many nodes, keeping the export width bounded. */
const MAX_COLS_HORIZONTAL = 4;

/** Point on `from`'s border closest to `to`'s center — simple, deterministic, no curve math. */
function anchorPoint(from: LayoutNode, to: LayoutNode): [number, number] {
  const fromCx = from.x + from.w / 2;
  const fromCy = from.y + from.h / 2;
  const toCx = to.x + to.w / 2;
  const toCy = to.y + to.h / 2;
  const dx = toCx - fromCx;
  const dy = toCy - fromCy;
  if (from.id === to.id) return [fromCx, from.y]; // self-loop: anchor to the top edge
  if (Math.abs(dx) > Math.abs(dy)) {
    return [dx > 0 ? from.x + from.w : from.x, fromCy];
  }
  return [fromCx, dy > 0 ? from.y + from.h : from.y];
}

export function layoutDiagram(diagram: StructuredDiagram): DiagramLayout {
  const nodes = diagram.nodes;
  const n = Math.max(nodes.length, 1);
  const horizontal = diagram.direction !== 'vertical';
  const cols = horizontal ? Math.min(n, MAX_COLS_HORIZONTAL) : 1;
  const rows = Math.ceil(n / cols);

  const positioned: LayoutNode[] = nodes.map((node, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      id: node.id,
      label: node.label,
      type: node.type,
      x: PADDING + col * (NODE_W + GAP_X),
      y: PADDING + row * (NODE_H + GAP_Y),
      w: NODE_W,
      h: NODE_H,
    };
  });

  const byId = new Map(positioned.map((p) => [p.id, p]));
  const edges: LayoutEdge[] = [];
  for (const e of diagram.edges) {
    const from = byId.get(e.from);
    const to = byId.get(e.to);
    if (!from || !to) continue; // already validated upstream (validateStructuredDiagram); defensive here too
    const [x1, y1] = anchorPoint(from, to);
    const [x2, y2] = anchorPoint(to, from);
    edges.push({ from: e.from, to: e.to, label: e.label, x1, y1, x2, y2, labelX: (x1 + x2) / 2, labelY: (y1 + y2) / 2 });
  }

  const width = PADDING * 2 + cols * NODE_W + Math.max(0, cols - 1) * GAP_X;
  const height = PADDING * 2 + rows * NODE_H + Math.max(0, rows - 1) * GAP_Y;

  return { width, height, nodes: positioned, edges };
}

/** Per-node-type color palette, shared by every renderer so a "database" box always looks the same. */
export const NODE_TYPE_STYLE: Record<TeachDiagramNode['type'], { fill: string; stroke: string; text: string }> = {
  client: { fill: '#eef3fa', stroke: '#2e6dc5', text: '#0b2350' },
  service: { fill: '#eaf7ef', stroke: '#1f9d55', text: '#0d3d21' },
  database: { fill: '#fdf3e3', stroke: '#c98a1a', text: '#4a2e05' },
  cache: { fill: '#f5eefc', stroke: '#8a4fd1', text: '#331a4d' },
  queue: { fill: '#fdeeee', stroke: '#c94b4b', text: '#4d1414' },
  external: { fill: '#f0f0f0', stroke: '#666666', text: '#222222' },
  component: { fill: '#f6f9fd', stroke: '#5b6577', text: '#1a1f2b' },
};

/** Splits a node label into up to 2 lines of ~18 chars so it fits inside NODE_W without measuring text. */
export function wrapLabel(label: string, maxCharsPerLine = 20): [string, string?] {
  if (label.length <= maxCharsPerLine) return [label];
  const words = label.split(' ');
  let line1 = '';
  let i = 0;
  while (i < words.length && (line1 + words[i]).length <= maxCharsPerLine) {
    line1 += (line1 ? ' ' : '') + words[i];
    i++;
  }
  const rest = words.slice(i).join(' ');
  if (!rest) return [line1];
  const line2 = rest.length > maxCharsPerLine ? rest.slice(0, maxCharsPerLine - 1) + '…' : rest;
  return [line1 || label.slice(0, maxCharsPerLine), line2];
}
