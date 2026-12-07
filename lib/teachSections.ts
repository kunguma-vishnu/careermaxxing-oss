import type { TeachProject, StructuredDiagram } from '@/lib/ai';

/** One resolved, display-ready section of an Interview Prep project. */
export interface ResolvedTeachSection {
  key: string;
  label: string;
  value: string;
  mono: boolean;
  /** Present only for role-adaptive sections that carry a structured diagram (2026-07-17+). Legacy fixed fields never have one. */
  diagram?: StructuredDiagram;
}

/** Display-only study structure derived from an already-saved prep record. */
export interface ResolvedTeachPresentation {
  title: string;
  whySuggested: string;
  jobRequirement: string;
  whatToLearn: string;
  whatToBuild: string;
  interviewGuidance: string;
  deepDiveSections: ResolvedTeachSection[];
}

const TEXT_FIELDS: [keyof TeachProject, string][] = [
  ['hld', 'High-level design'],
  ['lld', 'Low-level design'],
  ['pseudocode', 'Pseudocode'],
  ['db_schema', 'DB schema'],
  ['api_contracts', 'API contracts'],
  ['configs', 'Important configs'],
  ['tradeoffs', 'Tradeoffs'],
  ['goals', 'Optimizing for'],
];

const MONO_FIELDS = new Set(['pseudocode', 'db_schema', 'api_contracts', 'configs']);

/**
 * Resolves a project's sections for display, handling both shapes a stored
 * teach_runs row can be in:
 *  - role-adaptive `sections` (runs from 2026-07-09 onward) — used as-is.
 *  - the legacy fixed hld/lld/pseudocode/... fields (older runs) — mapped to
 *    the same {key,label,value,mono} shape so every consumer (the live UI,
 *    the DOCX export, the PDF export) renders identically regardless of which
 *    shape the row is in.
 *
 * Single source of truth for this fallback so it can't drift between the
 * live TeachResultView UI and the export renderers — see
 * components/TeachResultView.tsx, lib/export/teachDocx.ts, lib/export/teachPdf.tsx.
 */
export function resolveTeachSections(project: TeachProject): ResolvedTeachSection[] {
  if (project.sections?.length) {
    return project.sections.map((s, i) => ({
      key: `s${i}`,
      label: s.title,
      value: s.body,
      mono: !!s.mono,
      ...(s.diagram ? { diagram: s.diagram } : {}),
    }));
  }
  return TEXT_FIELDS.flatMap(([key, label]) => {
    const value = project[key];
    if (!value || typeof value !== 'string') return [];
    return [{ key: String(key), label, value, mono: MONO_FIELDS.has(String(key)) }];
  });
}

function displayProjectTitle(project: TeachProject): string {
  const title = project.project.trim();
  return title.replace(/^independent poc\b\s*(?:[—–:\-]\s*)?/i, '').trim() || title;
}

function isInterviewGuidanceSection(section: ResolvedTeachSection): boolean {
  return /interview|question|answer|defend/i.test(section.label);
}

/**
 * Builds the Phase 3 study presentation entirely from an existing stored
 * TeachProject. It never fetches, regenerates, or mutates saved content.
 * Modern role-aware rows keep their generated section titles; legacy fixed-
 * field rows first pass through resolveTeachSections and therefore remain
 * readable through the same UI.
 */
export function resolveTeachPresentation(project: TeachProject): ResolvedTeachPresentation {
  const sections = resolveTeachSections(project);
  const interviewSection = sections.find(isInterviewGuidanceSection);
  const deepDiveSections = sections.filter((section) => section !== interviewSection);
  const title = displayProjectTitle(project);
  const learningTopics = deepDiveSections.map((section) => section.label).join(', ');
  const finalWording = project.final_wording?.trim();

  return {
    title,
    whySuggested:
      'This Independent POC turns a target-job capability gap into a concrete project you can build, explain, and defend in an interview.',
    jobRequirement: `Practical, interview-ready capability in ${title}.`,
    whatToLearn:
      learningTopics ||
      'The responsibilities, process, tools, stakeholders, decisions, and outcomes needed to explain this project end to end.',
    whatToBuild: finalWording || `Build ${title} and be ready to explain the work, decisions, and outcome end to end.`,
    interviewGuidance:
      interviewSection?.value ||
      'Expect questions about the problem, your approach, tools, decisions, trade-offs, and outcome. Strong answers should explain why each choice fits the target role and clearly identify this work as an independent POC.',
    deepDiveSections,
  };
}
