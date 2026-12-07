'use client';

import { useState } from 'react';
import type { TeachProject } from '@/lib/ai';
import { resolveTeachPresentation } from '@/lib/teachSections';
import Mermaid from '@/components/Mermaid';
import DiagramView from '@/components/DiagramView';
import { DownloadIcon } from '@/components/icons';

/** The circular "+/−" toggle used at both the project row and section row level — the imported design uses one uniform 30px size at every nesting level. */
function ToggleSymbol({ open }: { open: boolean }) {
  return (
    <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full border border-hairline bg-surface text-base font-medium leading-none text-ink">
      {open ? '−' : '+'}
    </span>
  );
}

/**
 * Cheap, code-computed one-line preview shown while a section is collapsed —
 * the first sentence of the (already-generated) body, truncated. Never a new
 * AI field, never an extra token spent — pure string truncation, same
 * "formatting/truncation belongs in code, not the model" pattern used
 * elsewhere in this app (e.g. lib/ai.ts's clip()).
 */
function previewLine(body: string, max = 140): string {
  const firstSentence = body.split(/(?<=[.!?])\s+/)[0]?.trim() ?? body.trim();
  return firstSentence.length > max ? `${firstSentence.slice(0, max - 1).trimEnd()}…` : firstSentence;
}

/**
 * TEACH_SYSTEM always asks for one titled section of "likely interview
 * questions & answers" per project, but the exact wording is model-chosen
 * ("TITLES YOU CHOOSE to fit the field" — see lib/ai.ts). Rather than
 * inventing a fake per-question card split from unstructured prose (the
 * section's `body` is one free-text block, not a structured Q&A array —
 * see TeachSection in lib/ai.ts), this just detects the section by its
 * title so it can get the accent "how you'd defend this" treatment the
 * imported design uses. A section whose model-chosen title doesn't match
 * simply falls back to the plain body style below — never breaks.
 */
function isDefenseSection(label: string): boolean {
  return /question|defend/i.test(label);
}

/**
 * Interview Prep is generated in FULL up front (see app/api/teach/route.ts)
 * — every project, every section, every diagram already exists in
 * `projects` by the time this renders. The first POC starts open for study;
 * every other POC and every role-specific deep-dive section remains locally
 * expandable/collapsible. None of those toggles fetches or calls the model,
 * since the content is already sitting in memory. Diagram (when present)
 * renders before the section's body text, same placement as before this
 * became an accordion.
 *
 * Flat divided list, not a stack of bordered cards — every project row and
 * every section row is separated from its neighbor by a single hairline
 * top border, matching the imported design exactly (it deliberately drops
 * the per-row card/radius treatment used elsewhere on this page).
 */
/**
 * `startExpanded`, when explicitly set, seeds every project's AND every
 * section's initial open state — used for the page-level "Expand all/
 * Collapse all" control (see JobMatching.tsx), which remounts this whole
 * tree via a key change rather than reaching into this local state
 * directly. When omitted (including History), only the first POC starts
 * open and its deep-dive sections start closed.
 */
function ProjectCard({
  project,
  index,
  startExpanded,
}: {
  project: TeachProject;
  index: number;
  startExpanded?: boolean;
}) {
  const presentation = resolveTeachPresentation(project);
  const sections = presentation.deepDiveSections;
  const legacyDiagrams = project.diagrams;
  const [projectOpen, setProjectOpen] = useState(startExpanded ?? index === 0);
  // Each section (project overview, architecture, data flow, trade-offs,
  // failure scenarios, testing strategy, interview defence, likely
  // follow-up questions, every other generated section — one per model
  // "section" title, see TEACH_SYSTEM) is its own INDEPENDENT accordion
  // item: a Set of open keys, not a single exclusive key, so opening one
  // never closes another — each opens/closes on its own.
  const [openKeys, setOpenKeys] = useState<Set<string>>(
    () => new Set(startExpanded ? sections.map((s) => s.key) : [])
  );

  function toggle(key: string) {
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div id={`teach-project-${index}`} className="scroll-mt-24 border-t border-hairline">
      <button
        type="button"
        aria-expanded={projectOpen}
        aria-controls={`teach-project-${index}-panel`}
        onClick={() => setProjectOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-0.5 py-[18px] text-left"
      >
        <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-[9px] bg-primary/10 text-xs font-bold text-primary">
          {String(index + 1).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-primary">Independent POC</span>
          <h3 className="truncate text-[14.5px] font-bold text-ink">{presentation.title}</h3>
        </div>
        <ToggleSymbol open={projectOpen} />
      </button>

      {projectOpen && (
        <div id={`teach-project-${index}-panel`} className="px-0.5 pb-4">
          <div className="border-t border-hairline py-4">
            <p className="readout mb-3 text-slate">Study overview</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Why this project was suggested', presentation.whySuggested],
                ['What job requirement it covers', presentation.jobRequirement],
                ['What you must learn', presentation.whatToLearn],
                ['What you should build', presentation.whatToBuild],
              ].map(([label, value]) => (
                <div key={label} className="rounded-[10px] border border-hairline bg-surface-2 p-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-mist">{label}</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-[1.65] text-slate">{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-hairline py-4">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-primary">
              Likely interview questions
            </p>
            <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-[1.65] text-slate">
              {presentation.interviewGuidance}
            </p>
            <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.08em] text-primary">
              Strong answer guidance
            </p>
            <p className="mt-2 text-[12.5px] leading-[1.65] text-slate">
              Connect each answer to the problem, your process, the decisions you made, the result you targeted, and what
              you would improve next. Be clear that this is an Independent POC, not former-employer work.
            </p>
          </div>

          {sections.length > 0 && <p className="readout border-t border-hairline pb-1 pt-4 text-slate">Role-specific details</p>}
          <div className="flex flex-col">
            {sections.map(({ key, label, value, mono, diagram }) => {
              const isOpen = openKeys.has(key);
              const headerId = `teach-${index}-${key}-header`;
              const panelId = `teach-${index}-${key}-panel`;
              return (
                <div key={key} className="border-t border-hairline">
                  <button
                    id={headerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggle(key)}
                    className="flex w-full items-center gap-3.5 px-1 py-4 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-bold text-ink">{label}</span>
                      {!isOpen && (
                        <span className="mt-[3px] block truncate text-xs text-mist">{previewLine(value)}</span>
                      )}
                    </span>
                    <ToggleSymbol open={isOpen} />
                  </button>
                  {isOpen && (
                    <div id={panelId} role="region" aria-labelledby={headerId} className="px-1 pb-[18px]">
                      {/* Diagram before the detailed explanation, per spec. */}
                      {diagram && (
                        <div className="mb-3 rounded-[10px] bg-surface-2 p-4">
                          <span className="inline-block rounded-md bg-primary/[0.08] px-[9px] py-[3px] font-mono text-[9.5px] uppercase tracking-[0.08em] text-primary">
                            Architecture diagram · generated
                          </span>
                          <div className="mt-4">
                            <DiagramView diagram={diagram} />
                          </div>
                        </div>
                      )}
                      {mono ? (
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded-[8px] border border-hairline bg-surface-2 p-3 font-mono text-xs leading-relaxed text-ink">
                          {value}
                        </pre>
                      ) : isDefenseSection(label) ? (
                        <div className="rounded-[10px] bg-primary/[0.06] px-4 py-[14px]">
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-primary">
                            How you&apos;d defend this
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-[1.65] text-slate">{value}</p>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap text-[13px] leading-[1.7] text-slate">{value}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legacy Mermaid diagrams — rows generated before structured
              per-section diagrams shipped (pre-2026-07-17). Shown openly, no
              toggle (no per-item structure to collapse), so an old record
              still displays something useful. */}
          {legacyDiagrams && (
            <div className="mt-5 border-t border-hairline pt-4">
              <p className="readout mb-3 text-slate">Diagrams</p>
              <div className="flex flex-col gap-4">
                <Mermaid title="Structure" code={legacyDiagrams.class_diagram} />
                <Mermaid title="Flow" code={legacyDiagrams.sequence_diagram} />
                <Mermaid title="Lifecycle" code={legacyDiagrams.state_diagram} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * `hideHeading` suppresses the project-count/subtitle/DOCX/PDF row —
 * set by JobMatching.tsx, which renders its own richer version of that row
 * as part of the outer "Interview prep" card header (same `hideHeading`
 * pattern RewritePanel.tsx already uses for "Create resume & export").
 * HistoryClient.tsx (the only other call site) omits it and keeps the
 * original self-contained header. See ProjectCard's doc comment for what
 * `startExpanded` does.
 */
export default function TeachResultView({
  projects,
  teachRunId,
  startExpanded,
  hideHeading,
}: {
  projects: TeachProject[];
  teachRunId: string;
  startExpanded?: boolean;
  hideHeading?: boolean;
}) {
  return (
    <div className={hideHeading ? undefined : 'mt-3 flex flex-col gap-4'}>
      {!hideHeading && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-ink">
              {projects.length} project{projects.length === 1 ? '' : 's'}
              <span className="rounded-full bg-primary/[0.08] px-2 py-0.5 text-[11px] font-bold text-primary">
                ready
              </span>
            </p>
            <p className="mt-0.5 text-xs text-mist">
              Study each Independent POC. The first one is open, and every detailed section opens only when you choose it.
            </p>
          </div>
          {/* Export the already-stored Interview Prep — no LLM call, no
              credit spend, works from current results and from History
              alike since this component is rendered from both. Exports
              render every section fully expanded regardless of the
              on-screen accordion state (see lib/export/teachPdf.tsx /
              lib/export/teachDocx.ts, which read straight from
              resolveTeachSections). */}
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`/api/teach/export?id=${teachRunId}&format=docx`}
              className="flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary"
            >
              <DownloadIcon className="h-3.5 w-3.5" /> DOCX
            </a>
            <a
              href={`/api/teach/export?id=${teachRunId}&format=pdf`}
              className="flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-slate hover:border-primary hover:text-primary"
            >
              <DownloadIcon className="h-3.5 w-3.5" /> PDF
            </a>
          </div>
        </div>
      )}

      <div className="flex flex-col">
        {projects.map((p, i) => (
          <ProjectCard key={i} project={p} index={i} startExpanded={startExpanded} />
        ))}
      </div>
    </div>
  );
}
