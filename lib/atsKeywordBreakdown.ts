/**
 * Purely deterministic, role-agnostic keyword/pattern scan of a resume's
 * raw_text (+ filename for the format check) — no AI call, no shared state
 * with lib/dashboard.ts or any other Overview section. Backs the compact
 * "Resume ATS Breakdown" checklist. Intentionally shallow: contact-field/
 * section/keyword pattern matching only, not a structural layout parser
 * (that heavier system was built and retracted separately — see docs).
 * Deliberately role-blind — the role-aware 5th contact slot (GitHub/
 * Dribbble/Behance/Portfolio) lives entirely in the separate
 * lib/roleDigitalPresence.ts, which is the only module in this feature
 * that knows about AtsRoleFamily.
 */

export interface AtsBreakdown {
  contact: {
    email: boolean;
    phone: boolean;
    linkedin: boolean;
    /** Best-effort heuristic (header-area comma pattern or explicit marker)
     *  — meaningfully less reliable than the other 3 contact checks. */
    location: boolean;
  };
  /** A short headline/tagline line directly under the name, distinct from a
   *  labeled Summary/Objective SECTION (see sections.core below). Best-effort
   *  like location. */
  headlinePresent: boolean;
  sections: {
    /** Must-have: Experience, Education, Skills, Summary/Objective. */
    core: { found: string[]; missing: string[] };
    /** Good-to-have: Projects, Certifications, Achievements. Only ever
     *  reported as "found" — never framed as missing/a deficiency. */
    bonus: { found: string[] };
  };
  /** Raw count of role-agnostic action/impact verbs found anywhere. */
  keywordUsage: { count: number; strong: boolean };
  /** Percentage of bullet-marker lines that contain a measurable metric.
   *  percentage is null when no bullet markers were detected at all (common
   *  after PDF text extraction strips them) — `strong` then falls back to a
   *  small raw-count check instead of an undefined ratio. */
  quantifiedAchievements: {
    quantifiedBullets: number;
    totalBullets: number;
    percentage: number | null;
    strong: boolean;
  };
  /** present=true means the resume USES first-person pronouns — inverted
   *  color logic at render time (absence is the good state). */
  firstPersonPronouns: { present: boolean };
  /** Rough length/page estimate from word count — not real pagination. */
  length: { wordCount: number; estimatedPages: number; withinRange: boolean };
}

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/i;
/** Candidate spans of digits/separators — filtered below by actual digit
 *  count so a bare date range like "2020 - 2023" (8 digits) doesn't
 *  false-positive as a phone number; a real phone number has 9+ digits. */
const PHONE_CANDIDATE_RE = /\+?[\d\s().-]{9,}/g;
const LINKEDIN_RE = /linkedin\.com\/|linkedin\.[a-z]{2,}\/|\blinkedin\b/i;

function hasPhoneNumber(text: string): boolean {
  const candidates = text.match(PHONE_CANDIDATE_RE) ?? [];
  return candidates.some((c) => (c.match(/\d/g) ?? []).length >= 9);
}

/** Best-effort only: scoped to the first 6 non-empty lines (the conventional
 *  contact-header area) to keep false positives down — a "City, State"-style
 *  comma pattern anywhere in a bullet ("Led team, increased revenue") would
 *  otherwise false-positive constantly. Still not as reliable as email/phone
 *  detection; the UI must present it with lower confidence. */
const LOCATION_MARKER_RE = /📍|location\s*:|based in/i;
const CITY_COMMA_RE = /\b[A-Z][A-Za-z.]+(?:\s[A-Z][A-Za-z.]+)?,\s*[A-Z][A-Za-z]{1,}\b/;

function headerLines(text: string, count: number): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, count);
}

function hasLocation(text: string): boolean {
  const joined = headerLines(text, 6).join('\n');
  return LOCATION_MARKER_RE.test(joined) || CITY_COMMA_RE.test(joined);
}

const CORE_SECTION_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'Experience', re: /\b(work experience|professional experience|employment history|work history|experience)\b/i },
  { label: 'Education', re: /\b(education|academic background)\b/i },
  { label: 'Skills', re: /\b(technical skills|skills)\b/i },
  { label: 'Summary/Objective', re: /\b(summary|objective|profile)\b/i },
];

const BONUS_SECTION_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'Projects', re: /\bprojects?\b/i },
  { label: 'Certifications', re: /\bcertifications?\b/i },
  { label: 'Achievements', re: /\b(achievements?|awards?)\b/i },
];

const ALL_SECTION_PATTERNS = [...CORE_SECTION_PATTERNS, ...BONUS_SECTION_PATTERNS];

/** Headline/bio: the first line (after the name, within the header area)
 *  that isn't itself a contact/location line or a section header, and has
 *  plausible tagline length. Distinct from the Summary SECTION check above
 *  — this looks for an unlabeled one-liner, not a labeled paragraph section. */
function findHeadline(text: string): boolean {
  const lines = headerLines(text, 6);
  return lines.slice(1).some((line) => {
    if (line.length < 10 || line.length > 120) return false;
    if (EMAIL_RE.test(line) || hasPhoneNumber(line) || LINKEDIN_RE.test(line)) return false;
    if (LOCATION_MARKER_RE.test(line) || CITY_COMMA_RE.test(line)) return false;
    if (ALL_SECTION_PATTERNS.some(({ re }) => re.test(line))) return false;
    return true;
  });
}

/** Fixed, role-agnostic action/impact verbs — deliberately not tied to any
 *  AtsRoleFamily classification (must stay isolated from lib/roleFamilyDimensions.ts). */
const KEYWORD_LIST = [
  'led', 'built', 'designed', 'developed', 'launched', 'managed', 'created',
  'improved', 'increased', 'reduced', 'decreased', 'optimized', 'automated', 'delivered',
  'implemented', 'architected', 'drove', 'owned', 'shipped', 'scaled', 'streamlined',
  'achieved', 'exceeded', 'spearheaded', 'coordinated', 'mentored', 'negotiated',
  'analyzed', 'researched', 'presented', 'collaborated', 'resolved', 'migrated',
  'redesigned', 'accelerated', 'generated', 'saved', 'grew', 'established',
];
const KEYWORD_RE = new RegExp(`\\b(${KEYWORD_LIST.join('|')})\\b`, 'gi');
/** >=5 action-verb hits anchors to this feature's own fixture data: a
 *  compact ~7-9-bullet sample resume naturally produced 4-6 hits, so 5 sits
 *  in the middle, separating "some effort" from "none/very few". */
const KEYWORD_STRONG_THRESHOLD = 5;

/** Deliberately narrow — only unambiguous quantification markers (%, currency,
 *  multiplier suffixes), never a bare number, since bare digits also match
 *  years/phone numbers/zip codes and would make this noise, not signal. */
const QUANTIFIED_LINE_RE = /(?:\d+(?:[.,]\d+)?\s*%|[₹$€£]\s*\d|\b\d+(?:[.,]\d+)?\s*(?:x|k|m|million|billion|lakh|crore)\b)/i;
const BULLET_LINE_RE = /^[•\-*▪◦‣●]\s*/;
/** Lower than typical "50-60% of experience bullets" resume advice, because
 *  the denominator here is EVERY bullet-marker line resume-wide (Skills/
 *  Education bullets included, not scoped to Experience — scoping would need
 *  section-boundary parsing), which dilutes the ratio for well-organized
 *  resumes that use bullets outside Experience too. */
const QUANTIFIED_PERCENTAGE_THRESHOLD = 30;
/** Fallback when zero bullet markers are detected at all (common after PDF
 *  text extraction strips them) — a raw-count check instead of an undefined
 *  percentage, so the chip still shows something inside the 4-color system. */
const QUANTIFIED_FALLBACK_COUNT_THRESHOLD = 2;

const FIRST_PERSON_RE = /\b(i'm|i|my|myself)\b/i;

/** Rough word-count-per-page conversion (~550 words/page is a common resume
 *  density estimate) — not real pagination, just an order-of-magnitude proxy. */
const WORDS_PER_PAGE = 550;

type ExperienceBucket = 'junior' | 'mid' | 'senior';
const PAGE_RANGE: Record<ExperienceBucket, [number, number]> = {
  junior: [0.5, 1.5],
  mid: [0.7, 2.5],
  senior: [1, 3.5],
};

function parseExperienceBucket(yearsExperience: string | undefined | null, level: string | undefined | null): ExperienceBucket {
  const yearsMatch = (yearsExperience ?? '').match(/(\d+)/);
  if (yearsMatch) {
    const years = parseInt(yearsMatch[1], 10);
    if (years <= 2) return 'junior';
    if (years <= 6) return 'mid';
    return 'senior';
  }
  const lvl = (level ?? '').toLowerCase();
  if (/junior|entry|associate|intern/.test(lvl)) return 'junior';
  if (/senior|staff|principal|lead|director|vp|head/.test(lvl)) return 'senior';
  return 'mid';
}

export function computeAtsBreakdown(
  rawText: string | null | undefined,
  yearsExperience?: string | null,
  level?: string | null
): AtsBreakdown {
  const text = rawText ?? '';

  const coreFound: string[] = [];
  const coreMissing: string[] = [];
  for (const { label, re } of CORE_SECTION_PATTERNS) {
    (re.test(text) ? coreFound : coreMissing).push(label);
  }
  const bonusFound = BONUS_SECTION_PATTERNS.filter(({ re }) => re.test(text)).map(({ label }) => label);

  const keywordMatches = text.match(KEYWORD_RE);
  const keywordCount = keywordMatches ? keywordMatches.length : 0;

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const bulletLines = lines.filter((l) => BULLET_LINE_RE.test(l));
  const totalBullets = bulletLines.length;
  const quantifiedBullets = bulletLines.filter((l) => QUANTIFIED_LINE_RE.test(l)).length;
  const anyLineQuantifiedCount = lines.filter((l) => QUANTIFIED_LINE_RE.test(l)).length;
  const percentage = totalBullets > 0 ? Math.round((quantifiedBullets / totalBullets) * 100) : null;
  const quantifiedStrong =
    percentage !== null ? percentage >= QUANTIFIED_PERCENTAGE_THRESHOLD : anyLineQuantifiedCount >= QUANTIFIED_FALLBACK_COUNT_THRESHOLD;

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const estimatedPages = wordCount / WORDS_PER_PAGE;
  const bucket = parseExperienceBucket(yearsExperience, level);
  const [minPages, maxPages] = PAGE_RANGE[bucket];
  const withinRange = wordCount === 0 ? false : estimatedPages >= minPages && estimatedPages <= maxPages;

  return {
    contact: {
      email: EMAIL_RE.test(text),
      phone: hasPhoneNumber(text),
      linkedin: LINKEDIN_RE.test(text),
      location: hasLocation(text),
    },
    headlinePresent: findHeadline(text),
    sections: {
      core: { found: coreFound, missing: coreMissing },
      bonus: { found: bonusFound },
    },
    keywordUsage: { count: keywordCount, strong: keywordCount >= KEYWORD_STRONG_THRESHOLD },
    quantifiedAchievements: { quantifiedBullets, totalBullets, percentage, strong: quantifiedStrong },
    firstPersonPronouns: { present: FIRST_PERSON_RE.test(text) },
    length: { wordCount, estimatedPages: Math.round(estimatedPages * 10) / 10, withinRange },
  };
}

const SAFE_FILE_EXTENSIONS = new Set(['pdf', 'docx', 'doc']);

export interface FileFormatCheck {
  extension: string | null;
  isSafe: boolean;
}

/** Deterministic filename-extension check — no file content parsing. */
export function computeFileFormatCheck(filename: string | undefined | null): FileFormatCheck {
  const match = (filename ?? '').match(/\.([a-z0-9]+)$/i);
  const extension = match ? match[1].toLowerCase() : null;
  return { extension, isSafe: extension !== null && SAFE_FILE_EXTENSIONS.has(extension) };
}
