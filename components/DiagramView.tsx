import type { StructuredDiagram } from '@/lib/ai';
import { layoutDiagram, NODE_TYPE_STYLE, wrapLabel } from '@/lib/diagramLayout';

/**
 * Deterministic SVG rendering of a StructuredDiagram for the web UI — pure
 * layout math from lib/diagramLayout.ts, same data the PDF/DOCX exporters
 * use (lib/export/diagramSvg.ts, rasterized to PNG and embedded by
 * lib/export/teachPdf.tsx and lib/export/teachDocx.ts). No external
 * diagram-rendering service, no client-side JS diagram library.
 */
export default function DiagramView({ diagram }: { diagram: StructuredDiagram }) {
  const layout = layoutDiagram(diagram);
  const arrowSize = 7;

  return (
    <div className="rounded-lg border border-hairline bg-white p-4 shadow-sm">
      <p className="readout text-slate">{diagram.title}</p>
      {diagram.description && <p className="mt-1 text-xs text-sage">{diagram.description}</p>}
      <div className="mt-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          width={layout.width}
          height={layout.height}
          className="mx-auto max-w-full"
          role="img"
          aria-label={diagram.title}
        >
          <defs>
            <marker
              id="diagram-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth={arrowSize}
              markerHeight={arrowSize}
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" fill="#5b6577" />
            </marker>
          </defs>
          {layout.edges.map((e, i) => (
            <g key={i}>
              <line
                x1={e.x1}
                y1={e.y1}
                x2={e.x2}
                y2={e.y2}
                stroke="#5b6577"
                strokeWidth={1.5}
                markerEnd="url(#diagram-arrow)"
              />
              {e.label && (
                <text
                  x={e.labelX}
                  y={e.labelY - 4}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#5b6577"
                  style={{ paintOrder: 'stroke', stroke: '#ffffff', strokeWidth: 3 }}
                >
                  {e.label}
                </text>
              )}
            </g>
          ))}
          {layout.nodes.map((n) => {
            const style = NODE_TYPE_STYLE[n.type];
            const [line1, line2] = wrapLabel(n.label);
            return (
              <g key={n.id}>
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  rx={8}
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth={1.5}
                />
                <text
                  x={n.x + n.w / 2}
                  y={n.y + n.h / 2 + (line2 ? -3 : 4)}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill={style.text}
                >
                  {line1}
                </text>
                {line2 && (
                  <text x={n.x + n.w / 2} y={n.y + n.h / 2 + 12} textAnchor="middle" fontSize={11} fontWeight={600} fill={style.text}>
                    {line2}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
