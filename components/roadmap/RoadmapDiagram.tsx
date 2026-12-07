'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CheckIcon, XIcon } from '@/components/icons';

/**
 * Visual node-graph roadmap for the public role-learning pages
 * (app/roadmap/[role-slug]/page.tsx) — roadmap.sh-style layout: a central
 * spine of closed, solid node boxes running top to bottom, with optional
 * small "branch" clusters of related/alternative items hanging off a node
 * to its left or right, connected by a dotted line.
 *
 * Replaces the older accordion-style SkillTimeline (components/roadmap/
 * SkillTimeline.tsx, still used by pages not yet migrated to this diagram —
 * see that file's own docstring). Nodes here never expand inline: clicking
 * one opens a slide-over detail sidebar instead (this file's
 * <DetailSidebar>), matching roadmap.sh's own click-for-resources panel.
 *
 * Branch items are informational only (not independently clickable) — they
 * exist to show real alternative/adjacent tools without inventing a second
 * click target per item. The sidebar deliberately has no external resource
 * links: this app has a house rule against generating unverified URLs (see
 * app/roadmap/dsa-75/page.tsx), so sidebar content is the same hand-authored
 * summary/points/callout data the old accordion used, just relocated.
 *
 * Desktop (md+): 3-column CSS grid (left branch | spine | right branch), one
 * row per node. A single overlay grid (same column template) draws one
 * continuous spine line down the exact center of the middle column,
 * decoupled from row content — no per-row pixel math, no JS measurement.
 * Mobile (< md): single column; a node's branch (if any) renders as a
 * compact inline list directly below it instead of beside it.
 */
export interface RoadmapDiagramPoint {
  /** Optional bold lead-in (e.g. a language name), rendered before the text. */
  label?: string;
  text: string;
}

export interface RoadmapDiagramBranch {
  side: 'left' | 'right';
  /** Optional small heading above the branch cluster, e.g. "Pick one". */
  heading?: string;
  items: string[];
}

export interface RoadmapDiagramNode {
  /** Order marker shown inside the spine node, e.g. "01". */
  step: string;
  title: string;
  summary: string;
  points?: RoadmapDiagramPoint[];
  chips?: string[];
  /** Optional highlighted aside — a gotcha, rule of thumb, or trade-off. */
  callout?: string;
  /** Optional icon shown in the node box. */
  icon?: ReactNode;
  branch?: RoadmapDiagramBranch;
}

const GRID_COLS = 'grid-cols-[minmax(0,200px)_minmax(0,340px)_minmax(0,200px)]';

function BranchCluster({ branch }: { branch: RoadmapDiagramBranch }) {
  return (
    <div className={`flex flex-col gap-1.5 ${branch.side === 'left' ? 'items-end text-right' : 'items-start text-left'}`}>
      {branch.heading && <p className="readout text-mist">{branch.heading}</p>}
      <div className="panel flex flex-col gap-1.5 p-3">
        {branch.items.map((item) => (
          <div key={item} className="flex items-center gap-2 text-xs text-slate">
            {branch.side === 'left' && <span>{item}</span>}
            <CheckIcon className="h-3 w-3 flex-none text-success" />
            {branch.side === 'right' && <span>{item}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function NodeBox({
  node,
  onClick,
  isSelected,
}: {
  node: RoadmapDiagramNode;
  onClick: () => void;
  isSelected: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-4 py-3 text-left shadow-sm transition-transform hover:-translate-y-0.5 ${
        isSelected ? 'bg-primary-dark text-on-primary ring-2 ring-primary/40' : 'bg-primary text-on-primary'
      }`}
    >
      {node.icon && <span className="flex h-6 w-6 flex-none items-center justify-center rounded-md bg-white/15">{node.icon}</span>}
      <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">{node.title}</span>
    </button>
  );
}

function DetailSidebar({ node, onClose }: { node: RoadmapDiagramNode | null; onClose: () => void }) {
  const open = node !== null;

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      <div
        aria-hidden
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-ink/40 transition-opacity ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={node?.title ?? 'Roadmap step details'}
        className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-y-auto bg-surface shadow-2xl transition-transform duration-300 ease-in-out sm:max-w-sm ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {node && (
          <div className="flex flex-1 flex-col p-6">
            <div className="flex items-start justify-between gap-3">
              <span className="readout text-primary">Step {node.step}</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-mist hover:bg-surface-2 hover:text-navy"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-2 text-xl font-semibold text-navy">{node.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate">{node.summary}</p>

            {node.points && node.points.length > 0 && (
              <ul className="mt-4 flex flex-col gap-2.5">
                {node.points.map((p, i) => (
                  <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate">
                    <span aria-hidden className="mt-2 h-1 w-1 flex-none rounded-full bg-primary/60" />
                    <span>
                      {p.label && <span className="font-semibold text-ink">{p.label}: </span>}
                      {p.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {node.callout && (
              <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
                {node.callout}
              </p>
            )}

            {node.chips && node.chips.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {node.chips.map((chip) => (
                  <span key={chip} className="rounded-full border border-hairline px-2.5 py-1 text-xs text-slate">
                    {chip}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
}

export default function RoadmapDiagram({ nodes }: { nodes: RoadmapDiagramNode[] }) {
  const [selected, setSelected] = useState<RoadmapDiagramNode | null>(null);

  return (
    <div className="relative mt-10">
      {/* Desktop: 3-column grid with a continuous spine line down the center column. */}
      <div className="relative hidden md:block">
        <div aria-hidden className={`pointer-events-none absolute inset-0 grid ${GRID_COLS} gap-x-6`}>
          <div />
          <div className="relative">
            <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-hairline" />
          </div>
          <div />
        </div>
        <div className={`relative grid ${GRID_COLS} items-center gap-x-6 gap-y-8`}>
          {nodes.map((node) => (
            <div key={node.step} className="contents">
              <div>{node.branch?.side === 'left' && <BranchCluster branch={node.branch} />}</div>
              <div className="relative">
                <NodeBox node={node} isSelected={selected?.step === node.step} onClick={() => setSelected(node)} />
              </div>
              <div>{node.branch?.side === 'right' && <BranchCluster branch={node.branch} />}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile: single column; a branch (if any) renders inline below its node. */}
      <div className="flex flex-col gap-6 md:hidden">
        {nodes.map((node) => (
          <div key={node.step} className="flex flex-col gap-2">
            <NodeBox node={node} isSelected={selected?.step === node.step} onClick={() => setSelected(node)} />
            {node.branch && (
              <div className="ml-4 flex flex-wrap gap-x-4 gap-y-1 border-l border-dashed border-hairline pl-4">
                {node.branch.items.map((item) => (
                  <span key={item} className="flex items-center gap-1.5 text-xs text-slate">
                    <CheckIcon className="h-3 w-3 flex-none text-success" />
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <DetailSidebar node={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
