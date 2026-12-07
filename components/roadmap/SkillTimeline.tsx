'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDownIcon } from '@/components/icons';

/**
 * DEPRECATED (2026-07-24): no page imports this anymore — every public
 * role/practice page migrated to components/roadmap/RoadmapDiagram.tsx (a
 * clickable node-graph spine with a slide-over detail sidebar, instead of
 * this component's inline accordion). Left in place rather than deleted in
 * case of rollback; safe to remove once RoadmapDiagram has been live a
 * while. Do not build new pages against this — use RoadmapDiagram.
 *
 * Shared, content-agnostic vertical "spine" timeline for the public
 * role-learning roadmap pages (app/roadmap/[role-slug]/page.tsx).
 *
 * Visual language only — NOT content. A central spine runs top-to-bottom;
 * skill nodes branch alternately left and right off it on desktop, ordered
 * foundational (top) → advanced (bottom), each joined to the spine by a
 * connector line + arrowhead and a numbered node marker.
 *
 * Mobile (≤ md): the spine moves to a left rail and every node stacks in a
 * single column to its right, in order — no side-by-side branching, no
 * horizontal scroll. Build-once chrome: every future role page reuses this by
 * passing its own hand-authored `nodes`, so the timeline never gets rebuilt.
 *
 * Accordion (2026-07-20): each step collapses to just its badge + title;
 * clicking expands it and closes whichever other step was open (single-open
 * across the whole timeline). This is the one part of the component that
 * needs client-side state — the page itself stays a server component and is
 * still statically generated, only this leaf hydrates for interactivity.
 */
export interface SkillTimelinePoint {
  /** Optional bold lead-in (e.g. a language name), rendered before the text. */
  label?: string;
  text: string;
}

export interface SkillTimelineNode {
  /** Order marker shown inside the spine node, e.g. "01". */
  step: string;
  title: string;
  summary: string;
  points?: SkillTimelinePoint[];
  chips?: string[];
  /** Optional highlighted aside — a gotcha, rule of thumb, or trade-off. */
  callout?: string;
  /** Optional icon shown in the card header. */
  icon?: ReactNode;
}

export default function SkillTimeline({ nodes }: { nodes: SkillTimelineNode[] }) {
  // First step starts open as a hint that steps are expandable; every other
  // step starts collapsed. Single-open: setting this to a new step's key
  // implicitly closes whichever one was previously open.
  const [openStep, setOpenStep] = useState<string | null>(nodes[0]?.step ?? null);
  const idPrefix = useId();

  return (
    <ol className="relative mt-10 flex flex-col gap-8 md:gap-12">
      {/* Central spine — left rail on mobile, centered on desktop. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-[19px] w-px -translate-x-1/2 bg-gradient-to-b from-hairline via-primary/40 to-hairline md:left-1/2"
      />

      {nodes.map((node, i) => {
        const isLeft = i % 2 === 0;
        const isOpen = openStep === node.step;
        const buttonId = `${idPrefix}-header-${node.step}`;
        const panelId = `${idPrefix}-panel-${node.step}`;
        return (
          <li key={node.step} className="relative list-none">
            {/* Numbered node marker, centered on the spine at both breakpoints. */}
            <span
              aria-hidden
              className={`absolute top-6 left-[19px] z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-bg text-xs font-semibold transition-colors md:left-1/2 ${
                isOpen ? 'border-primary text-primary' : 'border-hairline text-mist'
              }`}
            >
              {node.step}
            </span>

            {/* Connector line: spine → card. */}
            <span
              aria-hidden
              className={
                isLeft
                  ? 'absolute top-6 left-[19px] h-px w-7 -translate-y-1/2 bg-hairline md:left-1/2 md:w-8 md:-translate-x-full'
                  : 'absolute top-6 left-[19px] h-px w-7 -translate-y-1/2 bg-hairline md:left-1/2 md:w-8'
              }
            />

            {/* Arrowhead at the card-facing end of the connector. */}
            <span
              aria-hidden
              className={
                isLeft
                  ? 'absolute top-6 left-[42px] h-0 w-0 -translate-y-1/2 border-y-[5px] border-l-[7px] border-y-transparent border-l-hairline md:left-1/2 md:-translate-x-8 md:border-l-0 md:border-r-[7px] md:border-r-hairline'
                  : 'absolute top-6 left-[42px] h-0 w-0 -translate-y-1/2 border-y-[5px] border-l-[7px] border-y-transparent border-l-hairline md:left-1/2 md:translate-x-8'
              }
            />

            {/* Card — pushed into one half of the spine on desktop. */}
            <div className={`pl-12 md:pl-0 ${isLeft ? 'md:pr-[calc(50%+2rem)]' : 'md:pl-[calc(50%+2rem)]'}`}>
              <article
                className={`panel overflow-hidden transition-colors ${
                  isOpen ? 'border-primary/50 bg-primary/[0.03] shadow-[0_0_0_1px_rgb(var(--primary)/0.12)]' : ''
                }`}
              >
                <h3 className="m-0">
                  <button
                    type="button"
                    id={buttonId}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenStep(isOpen ? null : node.step)}
                    className="flex w-full items-center gap-2.5 p-5 text-left"
                  >
                    {node.icon && (
                      <span
                        className={`flex h-8 w-8 flex-none items-center justify-center rounded-lg transition-colors ${
                          isOpen ? 'bg-primary/15 text-primary' : 'bg-primary/10 text-primary'
                        }`}
                      >
                        {node.icon}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="readout block text-mist">Step {node.step}</span>
                      <span className="block text-base font-semibold text-navy">{node.title}</span>
                    </span>
                    <ChevronDownIcon
                      aria-hidden
                      className={`h-4 w-4 flex-none text-mist transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </h3>

                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      aria-hidden={!isOpen}
                      className="px-5 pb-5"
                    >
                      <p className="text-sm leading-relaxed text-slate">{node.summary}</p>

                      {node.points && node.points.length > 0 && (
                        <ul className="mt-3 flex flex-col gap-2">
                          {node.points.map((p, j) => (
                            <li key={j} className="flex gap-2 text-sm leading-relaxed text-slate">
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
                        <p className="mt-3 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
                          {node.callout}
                        </p>
                      )}

                      {node.chips && node.chips.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {node.chips.map((chip) => (
                            <span
                              key={chip}
                              className="rounded-full border border-hairline px-2.5 py-1 text-xs text-slate"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
