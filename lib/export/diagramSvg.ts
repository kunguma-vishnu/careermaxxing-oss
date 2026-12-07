import type { StructuredDiagram } from '@/lib/ai';
import { layoutDiagram, NODE_TYPE_STYLE, wrapLabel } from '@/lib/diagramLayout';
import { textToPathData } from '@/lib/export/diagramText';

export interface RenderedDiagramSvg {
  svg: string;
  width: number;
  height: number;
}

/**
 * Builds a standalone SVG XML string for a StructuredDiagram — the SAME
 * layout data (lib/diagramLayout.ts) the web UI (components/DiagramView.tsx)
 * renders from, so a diagram looks structurally identical everywhere. Used
 * server-side to rasterize a PNG (see lib/export/diagramPng.ts) embedded by
 * BOTH the DOCX exporter (lib/export/teachDocx.ts) and the PDF exporter
 * (lib/export/teachPdf.tsx) — entirely local, deterministic string building,
 * no headless browser, no external service.
 *
 * All label text is pre-converted to <path> outlines (lib/export/diagramText.ts)
 * rather than emitted as <text> elements: librsvg (sharp's SVG rasterizer)
 * resolves <text> fonts via the host's fontconfig, and the serverless
 * production runtime has no fonts installed — <text> labels rendered as tofu
 * boxes there while working locally. Do not reintroduce <text>/font-family
 * into this SVG; paths need no font resolution anywhere.
 */
export function buildDiagramSvg(diagram: StructuredDiagram): RenderedDiagramSvg {
  const layout = layoutDiagram(diagram);

  const edgeMarkup = layout.edges
    .map((e) => {
      const label = e.label
        ? `<path d="${textToPathData(e.label, { x: e.labelX, y: e.labelY - 4, size: 10 })}" fill="#5b6577" />`
        : '';
      return `<line x1="${e.x1}" y1="${e.y1}" x2="${e.x2}" y2="${e.y2}" stroke="#5b6577" stroke-width="1.5" marker-end="url(#arrow)" />${label}`;
    })
    .join('\n');

  const nodeMarkup = layout.nodes
    .map((n) => {
      const style = NODE_TYPE_STYLE[n.type];
      const [line1, line2] = wrapLabel(n.label);
      const textY1 = n.y + n.h / 2 + (line2 ? -3 : 4);
      const textY2 = n.y + n.h / 2 + 12;
      const cx = n.x + n.w / 2;
      const line2Markup = line2
        ? `\n<path d="${textToPathData(line2, { x: cx, y: textY2, size: 11, bold: true })}" fill="${style.text}" />`
        : '';
      return `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1.5" />
<path d="${textToPathData(line1, { x: cx, y: textY1, size: 11, bold: true })}" fill="${style.text}" />${line2Markup}`;
    })
    .join('\n');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}">
<defs>
<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
<path d="M0,0 L10,5 L0,10 z" fill="#5b6577" />
</marker>
</defs>
<rect x="0" y="0" width="${layout.width}" height="${layout.height}" fill="#ffffff" />
${edgeMarkup}
${nodeMarkup}
</svg>`;

  return { svg, width: layout.width, height: layout.height };
}
