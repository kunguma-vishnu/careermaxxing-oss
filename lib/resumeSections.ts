/**
 * Deterministic, zero-AI extraction of a few resume sections (Education,
 * Licenses & Certifications, Honors & Awards) straight from the candidate's
 * own resume text, for the Job Portal tab (components/ProfileExtras.tsx) —
 * these three have no equivalent field in AuditResult/LinkedInContent, and
 * the point is to show the candidate's own words verbatim, not an AI
 * paraphrase, so no model call is involved.
 *
 * Position-based, not line-based: an earlier version anchored headings to
 * "alone on its own line" (`^\s*education\s*:?\s*$`), which works for
 * resumes with clean line breaks but silently returns nothing for resumes
 * whose PDF-to-text extraction collapses everything into one run-on
 * paragraph with few or no newlines (confirmed against a real production
 * resume — e.g. "...TCP/IP. EDUCATION Coimbatore Institute of Technology
 * 2015-2019 Bachelor of Technology... TECHNICAL SKILLS ..." all on one
 * line). This version finds heading keywords anywhere in the raw text via
 * word-boundary regex and slices between consecutive heading positions, so
 * it works regardless of line-break layout. Still a heuristic, not a real
 * resume parser — quality depends on the resume using a recognizable
 * heading word for the section at all.
 */

export type ExtractableSection = 'education' | 'certifications';

const SECTION_HEADING_RE: Record<ExtractableSection, RegExp> = {
  education: /\beducation\b/i,
  certifications: /\b(?:licenses?\s*(?:&|and)?\s*certifications?|certifications?)\b/i,
};

/** Every heading keyword this module recognizes as a resume section
 *  boundary — used to find where a section ENDS (i.e. the next one
 *  starts), regardless of which kind was requested. */
// "projects?" deliberately requires the plural "projects" for the bare form
// — real section headings are written that way ("PROJECTS"), while the
// singular "project" shows up constantly in ordinary prose (e.g. "Best
// Trainee Project"), which previously caused false section-boundary splits
// mid-sentence.
const ANY_HEADING_SOURCE =
  '(?:work\\s+experience|professional\\s+experience|internship\\s+experience|employment(?:\\s+history)?|work\\s+history|experience|personal\\s+projects?|key\\s+projects?|selected\\s+projects?|projects|technical\\s+skills|core\\s+skills|key\\s+skills|skills|education|licenses?\\s*(?:&|and)?\\s*certifications?|certifications?|honou?rs?\\s*(?:&|and)?\\s*awards?|awards?\\s*(?:&|and)?\\s*honou?rs?|achievements?|languages?|summary|profile|publications?|contact)';

function findAllHeadingPositions(text: string): number[] {
  const re = new RegExp(`\\b${ANY_HEADING_SOURCE}\\b`, 'gi');
  const positions: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    positions.push(m.index);
    if (re.lastIndex === m.index) re.lastIndex++; // guard against zero-width matches
  }
  return positions;
}

export function extractResumeTextSection(resumeText: string | undefined, kind: ExtractableSection): string {
  if (!resumeText) return '';

  const startMatch = SECTION_HEADING_RE[kind].exec(resumeText);
  if (!startMatch) return '';
  const contentStart = startMatch.index + startMatch[0].length;

  const nextHeadingIdx = findAllHeadingPositions(resumeText)
    .filter((idx) => idx > startMatch.index)
    .sort((a, b) => a - b)[0];
  const contentEnd = nextHeadingIdx ?? resumeText.length;

  return resumeText.slice(contentStart, contentEnd).trim();
}

/**
 * Honors & Awards is often NOT its own resume section at all — real resumes
 * frequently fold a single honor/award mention inline into an Experience
 * bullet or the Education line (e.g. "Award & Honour - Best Innovation
 * Award 2019, ..." sitting inside the education blurb). So instead of
 * section-slicing, this harvests individual sentence/clause-sized fragments
 * that mention an award/honour/achievement keyword, wherever they appear.
 *
 * Section headings are used only as forced break points (inserted ahead of
 * splitting) so a run-on PDF-extracted paragraph doesn't merge an honor
 * mention together with the next section's content in the same fragment.
 */
export function extractHonorsAwardsText(resumeText: string | undefined): string {
  if (!resumeText) return '';

  const withBreaks = resumeText.replace(new RegExp(`\\b${ANY_HEADING_SOURCE}\\b`, 'gi'), '\n$&');
  const fragments = withBreaks
    .split(/(?<=[.!?])\s+|[\n●·]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const honorRe = /\b(awards?|honou?rs?|achievements?)\b/i;
  const hits = fragments.filter((f) => honorRe.test(f));

  // De-dupe (the same fragment can otherwise appear twice when a sentence
  // spans a forced break point) while preserving order.
  return Array.from(new Set(hits)).join('\n');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * All bullet points under ONE company's entry in the resume's Experience
 * section — the candidate's own original wording, not the single
 * AI-rewritten `description` sentence LinkedInContent.experience carries.
 * Reused/cross-checked against `allEntries` (every {company, role} pair from
 * the same experience list) so a role's bullets stop at the next role, not
 * just the next resume-wide section heading — needed because a run-on
 * PDF-extracted resume often has no line break between one role's last
 * bullet and the next role's title line. Both the company name AND the role
 * title are used as possible boundaries (whichever appears first in the
 * text) since a resume typically states the role title BEFORE the company
 * name on that line ("Member of Technical Staff, Athenahealth") — using
 * only the company name as the boundary left the role title dangling onto
 * the end of the previous role's last bullet.
 */
export function extractExperienceBullets(
  resumeText: string | undefined,
  company: string,
  allEntries: { company: string; role: string }[]
): string[] {
  if (!resumeText || !company.trim()) return [];

  const companyMatch = new RegExp(`\\b${escapeRegExp(company.trim())}\\b`, 'i').exec(resumeText);
  if (!companyMatch) return [];
  const contentStart = companyMatch.index + companyMatch[0].length;

  const boundaries: number[] = findAllHeadingPositions(resumeText).filter((idx) => idx > companyMatch.index);
  for (const other of allEntries) {
    if (!other.company.trim() || other.company.trim().toLowerCase() === company.trim().toLowerCase()) continue;
    for (const needle of [other.company, other.role]) {
      if (!needle?.trim()) continue;
      const otherMatch = new RegExp(`\\b${escapeRegExp(needle.trim())}\\b`, 'i').exec(resumeText.slice(contentStart));
      if (otherMatch) boundaries.push(contentStart + otherMatch.index);
    }
  }
  const contentEnd = boundaries.length ? Math.min(...boundaries) : resumeText.length;

  const slice = resumeText.slice(contentStart, contentEnd);

  // Only text that actually follows a bullet marker is captured — the role
  // title/dates/location line before the first marker is deliberately left
  // out, not treated as a bullet.
  const bulletRe = /[●•▪·]\s*([^●•▪·]+)/g;
  const bullets: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = bulletRe.exec(slice))) {
    const text = m[1].trim();
    if (text) bullets.push(text);
  }
  return bullets;
}
