/**
 * Locale/time-zone-PINNED date formatting (en-IN / Asia/Kolkata), shared by
 * any client component that renders a stored timestamp. Extracted out of
 * components/HistoryClient.tsx (2026-07-17) so components/RewritePanel.tsx
 * can reuse it too, rather than duplicating the same hydration-safety fix.
 *
 * `dt.getDate()`/`getHours()`/etc. read the *runtime's local* time zone —
 * UTC on the Vercel server, the visitor's own zone in the browser — which
 * disagree for part of every day and produce React hydration errors if used
 * directly. Pinning locale + time zone explicitly makes the formatted string
 * byte-identical between the server render and the client hydration pass.
 */
const DATE_LOCALE = 'en-IN';
const DATE_TZ = 'Asia/Kolkata';

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function fmtDate(d: string): string {
  const dt = new Date(d);
  const parts = new Intl.DateTimeFormat(DATE_LOCALE, {
    timeZone: DATE_TZ,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(dt);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? '1');
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  return `${month} ${ordinal(day)} ${year}`;
}

export function fmtTime(d: string): string {
  const dt = new Date(d);
  const parts = new Intl.DateTimeFormat(DATE_LOCALE, {
    timeZone: DATE_TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(dt);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const ap = (parts.find((p) => p.type === 'dayPeriod')?.value ?? 'AM').toUpperCase();
  return `${hour}:${minute}${ap}`;
}

/** Convenience combination for a compact "Created <date> · <time>" line. */
export function fmtDateTime(d: string): string {
  return `${fmtDate(d)} · ${fmtTime(d)}`;
}
