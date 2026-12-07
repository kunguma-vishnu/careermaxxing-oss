/**
 * Purely deterministic career-gap detector — replaces the earlier AI-judged
 * leadership_breakdown.career_gap (removed 2026-07-28 after it produced
 * unreliable output; same root-cause class as the "model doesn't know
 * today's date" tenure bug fixed the same night, but simpler to just make
 * deterministic than to keep patching prompt-side). No AI call.
 *
 * Approach: extract every "date - date" style range found anywhere in
 * raw_text (education dates, job dates — deliberately not scoped to a
 * specific section, since that would need section-boundary parsing this
 * feature has consistently avoided elsewhere), merge overlapping/adjacent
 * ranges into a single timeline, and flag any gap between consecutive
 * merged ranges past a threshold that's clearly more than a normal
 * notice-period gap between jobs.
 *
 * Deliberately best-effort like the rest of this feature's deterministic
 * checks (Location, Headline/Bio): resume date formats vary widely, and a
 * bare year range (no month) is treated with the most generous possible
 * bounds (Jan of the start year through Dec of the end year) specifically
 * to avoid false-positiving a gap that isn't real — under-detecting is the
 * safer failure mode here, not over-detecting.
 */

const MONTHS = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];
const MONTH_RE = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
// Non-capturing here deliberately — parseDateToken() runs its own separate
// regex match against each extracted token string, so this only needs to
// bound the token, not capture inside it (an earlier version capturing the
// year here shifted RANGE_RE's own group indices, silently pulling the
// START token's year into what should have been the END token).
const DATE_TOKEN_RE = `(?:${MONTH_RE}\\.?\\s+)?\\d{4}`;
const RANGE_RE = new RegExp(`(${DATE_TOKEN_RE})\\s*(?:-|–|—|to)\\s*(present|current|now|${DATE_TOKEN_RE})`, 'gi');

interface MonthIndex {
  /** Months since year 0 (year*12 + monthIndex0based) — a plain comparable integer. */
  index: number;
}

function monthNameToIndex(name: string | undefined): number {
  if (!name) return -1;
  const lower = name.toLowerCase().slice(0, 3);
  return MONTHS.indexOf(lower);
}

function parseDateToken(token: string, defaultMonth: 0 | 11): MonthIndex | null {
  const match = token.match(new RegExp(`(${MONTH_RE})?\\.?\\s*(\\d{4})`, 'i'));
  if (!match) return null;
  const year = parseInt(match[2], 10);
  if (year < 1950 || year > 2100) return null; // sanity bound, not a real resume year
  const monthIdx = monthNameToIndex(match[1]);
  const month = monthIdx >= 0 ? monthIdx : defaultMonth;
  return { index: year * 12 + month };
}

function todayMonthIndex(): number {
  const now = new Date();
  return now.getFullYear() * 12 + now.getMonth();
}

export interface DateRange {
  start: number;
  end: number;
}

/** Exported for tests — extracts raw (start, end) month-index ranges without merging/gap logic. */
export function extractDateRanges(text: string): DateRange[] {
  const ranges: DateRange[] = [];
  const matches = Array.from(text.matchAll(RANGE_RE));
  for (const m of matches) {
    const startToken = m[1];
    const endToken = m[2];
    const start = parseDateToken(startToken, 0);
    if (!start) continue;
    const isOngoing = /^(present|current|now)$/i.test(endToken);
    const end = isOngoing ? { index: todayMonthIndex() } : parseDateToken(endToken, 11);
    if (!end) continue;
    if (end.index < start.index) continue; // malformed/backwards — skip rather than guess
    ranges.push({ start: start.index, end: end.index });
  }
  return ranges;
}

/** A gap shorter than this (in months) is a normal notice period / month-
 *  boundary rounding artifact, not a real career gap worth flagging. */
const GAP_THRESHOLD_MONTHS = 3;

export interface CareerGapResult {
  detected: boolean;
  /** Longest single gap found, in months — null when no gap is detected. */
  longestGapMonths: number | null;
}

export function detectCareerGap(rawText: string | null | undefined): CareerGapResult {
  const text = rawText ?? '';
  const ranges = extractDateRanges(text);
  if (ranges.length < 2) return { detected: false, longestGapMonths: null };

  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: DateRange[] = [sorted[0]];
  for (const r of sorted.slice(1)) {
    const last = merged[merged.length - 1];
    if (r.start <= last.end + 1) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  let longestGap = 0;
  for (let i = 1; i < merged.length; i++) {
    const gap = merged[i].start - merged[i - 1].end;
    if (gap > longestGap) longestGap = gap;
  }

  return longestGap >= GAP_THRESHOLD_MONTHS ? { detected: true, longestGapMonths: longestGap } : { detected: false, longestGapMonths: null };
}
