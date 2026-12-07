import type { RewrittenResume } from '@/lib/ai';
import { bulletPath } from '@/lib/resumeFlags';

/** ATS-safe template definitions: single column, standard headings, no tables. */
export type TemplateId = 'classic' | 'modern' | 'compact';

export interface TemplateSpec {
  id: TemplateId;
  label: string;
  serif: boolean; // Times vs Helvetica/Arial family
  nameSize: number; // pt
  headingSize: number;
  bodySize: number;
  lineGap: number; // extra pt between lines
  sectionGap: number; // pt before a section heading
  uppercaseHeadings: boolean;
  centerName: boolean;
  // Two-column ("Deedy"-style) layout: a narrow left rail for reference-type
  // sections (Skills/Education/Certifications) and a wide right column for the
  // narrative sections (Summary/Experience/Projects). This is a deliberate,
  // labelled exception to the repo's otherwise single-column / no-table
  // ATS-safe convention — it looks sharper but parses worse in strict ATS
  // (see splitSections below and the UI warning in components/TemplatePicker.tsx).
  twoColumn?: boolean;
  // Accent colour used only by the two-column template (surname + section
  // headings). Grayscale-only templates leave this undefined. Hex is already
  // the convention in the export renderers (e.g. '#444444'), unlike the
  // Tailwind-token app UI.
  accentColor?: string;
}

export const TEMPLATES: Record<TemplateId, TemplateSpec> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    serif: true,
    nameSize: 20,
    headingSize: 12,
    bodySize: 10.5,
    lineGap: 3,
    sectionGap: 12,
    uppercaseHeadings: false,
    centerName: true,
  },
  // Two-column, "Deedy CV"-inspired layout (generalized: the original's
  // academic sections like Coursework/Publications/Research don't exist in our
  // generic resume shape, so we route by section role instead — see
  // splitSections). Keeps the id 'modern' so existing ?template=modern links
  // and stored choices keep resolving; only the layout/label changed.
  modern: {
    id: 'modern',
    label: 'Two-Column',
    serif: false,
    nameSize: 24,
    headingSize: 10.5,
    bodySize: 9.5,
    lineGap: 2.5,
    sectionGap: 12,
    uppercaseHeadings: true,
    centerName: false,
    twoColumn: true,
    accentColor: '#245a7d',
  },
  compact: {
    id: 'compact',
    label: 'Compact',
    serif: false,
    nameSize: 16,
    headingSize: 10,
    bodySize: 9,
    lineGap: 2,
    sectionGap: 8,
    uppercaseHeadings: true,
    centerName: false,
  },
};

export function getTemplate(id: string | null): TemplateSpec {
  return TEMPLATES[(id ?? 'classic') as TemplateId] ?? TEMPLATES.classic;
}

/** Flatten the structured resume into ordered sections for either renderer.
 *  `bulletPaths`/`textPath` are optional resume-flag anchors (see
 *  lib/resumeFlags.ts) — only present on blocks that can carry a flag
 *  (Summary's text, Experience/Projects bullets). Every other renderer
 *  (DOCX/PDF) simply never reads these two fields. */
export interface Section {
  heading: string;
  blocks: { title?: string; subtitle?: string; bullets?: string[]; bulletPaths?: string[]; text?: string; textPath?: string }[];
}

export function toSections(r: RewrittenResume): Section[] {
  const sections: Section[] = [];
  if (r.summary) sections.push({ heading: 'Summary', blocks: [{ text: r.summary, textPath: 'summary' }] });
  if (r.skills?.length)
    sections.push({
      heading: 'Skills',
      blocks: r.skills.map((s) => ({ text: `${s.category}: ${s.items.join(', ')}` })),
    });
  if (r.experience?.length)
    sections.push({
      heading: 'Experience',
      blocks: r.experience.map((e, i) => ({
        title: `${e.role}, ${e.company}`,
        subtitle: e.dates,
        bullets: e.bullets,
        bulletPaths: e.bullets.map((_, j) => bulletPath('experience', i, j)),
      })),
    });
  if (r.projects?.length)
    sections.push({
      heading: 'Projects',
      blocks: r.projects.map((p, i) => ({
        title: p.name,
        subtitle: p.tech,
        bullets: p.bullets,
        bulletPaths: p.bullets.map((_, j) => bulletPath('projects', i, j)),
      })),
    });
  if (r.education?.length)
    sections.push({
      heading: 'Education',
      blocks: r.education.map((e) => ({ text: `${e.degree}, ${e.school} (${e.year})` })),
    });
  if (r.certifications?.length)
    sections.push({
      heading: 'Certifications',
      blocks: r.certifications.map((c) => ({ text: c })),
    });
  if (r.achievements?.length)
    sections.push({
      heading: 'Achievements',
      blocks: r.achievements.map((a) => ({ text: a })),
    });
  // Catch-all sections (Languages, Shift/Availability, Publications, etc.)
  // with no dedicated field — see RewrittenResume's doc comment for the
  // content-loss incident this exists to prevent. Heading is verbatim from
  // the source, one Section per original heading.
  for (const sec of r.other_sections ?? []) {
    if (sec.items?.length) sections.push({ heading: sec.heading, blocks: sec.items.map((item) => ({ text: item })) });
  }
  return sections;
}

/**
 * Headings routed to the narrow left rail of the two-column template — the
 * short, scannable "reference" sections. Everything else (Summary, Experience,
 * Projects — the narrative that carries the resume) goes in the wide right
 * column. Matched by the generic labels toSections() emits, so this stays
 * role-agnostic: a Video Editor's Skills and a Backend Engineer's Skills route
 * the same way. Kept in sync with toSections()'s heading strings.
 */
const TWO_COLUMN_LEFT_HEADINGS = new Set(['Skills', 'Education', 'Certifications', 'Achievements']);

/**
 * Partition the flat section list into the two columns. Because toSections()
 * already omits any empty section, a missing section (e.g. no Projects) simply
 * never appears in either column — no placeholder, no blank gap. If a whole
 * column ends up empty (e.g. a resume with only narrative and no reference
 * sections), callers render the remaining column full-width instead of leaving
 * a dead rail.
 */
export function splitSections(sections: Section[]): { left: Section[]; right: Section[] } {
  const left: Section[] = [];
  const right: Section[] = [];
  for (const section of sections) {
    (TWO_COLUMN_LEFT_HEADINGS.has(section.heading) ? left : right).push(section);
  }
  return { left, right };
}

/** Split a full name into "given names" + surname for the two-column header's
 *  Deedy-style two-tone treatment. A single-token name has no surname part. */
export function splitName(name: string): { first: string; last: string } {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first: parts[0] ?? '', last: '' };
  const last = parts.pop() as string;
  return { first: parts.join(' '), last };
}

/**
 * Hard content budget so the export stays within ~2 pages. DOCX paginates
 * dynamically and we can't measure an exact page count ahead of render, so
 * this cap keeps output bounded instead of silently running long. Numbers
 * below are calibrated against the "classic" template at ~10.5pt body text;
 * other templates run smaller, so this is a conservative (safe) cap, not a
 * precise one.
 */
const MAX_EXPERIENCE_ENTRIES = 4;
const MAX_PROJECT_ENTRIES = 3;
const MAX_BULLETS_PER_ENTRY = 4;
const MAX_SUMMARY_CHARS = 500;
const MAX_SKILL_CATEGORIES = 6;
const MAX_SKILL_ITEMS_PER_CATEGORY = 10;
const MAX_CERTIFICATIONS = 6;
const MAX_ACHIEVEMENTS = 6;
const MAX_OTHER_SECTIONS = 3;
const MAX_OTHER_SECTION_ITEMS = 6;

/** Cuts at the last word boundary at or before `maxChars` instead of mid-word. */
function truncateAtWordBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim() + '…';
}

export function capToTwoPages(r: RewrittenResume): RewrittenResume {
  return {
    ...r,
    summary: r.summary ? truncateAtWordBoundary(r.summary, MAX_SUMMARY_CHARS) : r.summary,
    skills: (r.skills ?? []).slice(0, MAX_SKILL_CATEGORIES).map((s) => ({
      ...s,
      items: s.items.slice(0, MAX_SKILL_ITEMS_PER_CATEGORY),
    })),
    experience: (r.experience ?? []).slice(0, MAX_EXPERIENCE_ENTRIES).map((e) => ({
      ...e,
      bullets: e.bullets.slice(0, MAX_BULLETS_PER_ENTRY),
    })),
    projects: (r.projects ?? []).slice(0, MAX_PROJECT_ENTRIES).map((p) => ({
      ...p,
      bullets: p.bullets.slice(0, MAX_BULLETS_PER_ENTRY),
    })),
    certifications: (r.certifications ?? []).slice(0, MAX_CERTIFICATIONS),
    achievements: (r.achievements ?? []).slice(0, MAX_ACHIEVEMENTS),
    other_sections: (r.other_sections ?? []).slice(0, MAX_OTHER_SECTIONS).map((sec) => ({
      ...sec,
      items: sec.items.slice(0, MAX_OTHER_SECTION_ITEMS),
    })),
  };
}
