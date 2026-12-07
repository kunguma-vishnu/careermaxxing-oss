/**
 * Server-side job posting fetch. Failure here is an EXPECTED outcome —
 * LinkedIn and several major boards block scraping by design. When it fails,
 * the UI offers manual paste as a first-class path, not an error state.
 */

const MIN_USEFUL_LENGTH = 200;

export interface JobFetchResult {
  ok: boolean;
  text?: string;
  reason?: string;
}

// Hosts that reliably serve a login/consent wall to bots instead of the
// posting — no point fetching, send the user straight to manual paste.
const WALLED_HOSTS = ['linkedin.com', 'glassdoor.com', 'ziprecruiter.com'];

export async function fetchJobPosting(url: string): Promise<JobFetchResult> {
  let parsed: URL;
  try {
    parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('bad protocol');
  } catch {
    return { ok: false, reason: 'That does not look like a valid URL.' };
  }

  const host = parsed.hostname.replace(/^www\./, '');
  if (WALLED_HOSTS.some((h) => host === h || host.endsWith('.' + h))) {
    const name = host.split('.').slice(-2, -1)[0];
    const pretty = name ? name[0].toUpperCase() + name.slice(1) : 'This site';
    return {
      ok: false,
      reason: `${pretty} requires a login, so its postings can’t be fetched automatically.`,
    };
  }

  let res: Response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    res = await fetch(parsed.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timeout);
  } catch {
    return { ok: false, reason: 'The site did not respond.' };
  }

  if (!res.ok) {
    return { ok: false, reason: `The site returned ${res.status}.` };
  }

  const html = await res.text();
  const text = extractBodyText(html);

  if (looksLikeAuthWall(text)) {
    return {
      ok: false,
      reason: 'That link led to a sign-in page, not the job posting.',
    };
  }

  if (text.length < MIN_USEFUL_LENGTH) {
    return {
      ok: false,
      reason: 'The page did not contain enough readable text. Many job boards block automated access.',
    };
  }

  return { ok: true, text: trimTrailingJunk(text) };
}

/**
 * Many boards return a login/consent page (HTTP 200) instead of the posting
 * when hit by a bot. Detect that so the login text never becomes the "job
 * description" the match runs against.
 */
const AUTH_WALL_SIGNS = [
  'sign in with apple',
  'sign in with a passkey',
  'sign in with google',
  'join now',
  'new to linkedin',
  'you must be signed in',
  'please enable javascript',
  'enable javascript to',
  'log in to continue',
  'sign in to continue',
  'create a free account',
  'user agreement',
  'cookie policy',
];

function looksLikeAuthWall(text: string): boolean {
  const lower = text.toLowerCase();
  if (
    lower.includes('sign in with a passkey') ||
    lower.includes('sign in with apple') ||
    (lower.includes('sign in') && lower.includes('user agreement') && text.length < 1500)
  ) {
    return true;
  }
  const hits = AUTH_WALL_SIGNS.reduce((n, s) => (lower.includes(s) ? n + 1 : n), 0);
  return hits >= 2 && text.length < 3000;
}

/**
 * Job boards append long "related content" sections after the posting
 * (similar jobs, people also viewed, footer link farms). Cut at the first
 * such marker past a minimum offset, then cap length — junk wastes model
 * tokens and can push a request over free-tier limits.
 */
const JUNK_MARKERS = [
  'Similar jobs',
  'People also viewed',
  'People also searched',
  'Similar Searches',
  'Explore collaborative articles',
  'More searches',
  'Looking for talent?',
];
const MAX_JOB_TEXT_CHARS = 12_000;

function trimTrailingJunk(text: string): string {
  let cut = text.length;
  for (const marker of JUNK_MARKERS) {
    const i = text.indexOf(marker);
    if (i > MIN_USEFUL_LENGTH && i < cut) cut = i;
  }
  return text.slice(0, Math.min(cut, MAX_JOB_TEXT_CHARS)).trim();
}

function extractBodyText(html: string): string {
  let s = html;
  // Strip non-content blocks entirely.
  s = s.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  s = s.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  s = s.replace(/<nav[\s\S]*?<\/nav>/gi, ' ');
  s = s.replace(/<footer[\s\S]*?<\/footer>/gi, ' ');
  s = s.replace(/<header[\s\S]*?<\/header>/gi, ' ');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  // Keep some block structure as line breaks.
  s = s.replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  // Drop all remaining tags.
  s = s.replace(/<[^>]+>/g, ' ');
  // Decode the handful of entities that matter.
  s = s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');
  // Collapse whitespace.
  s = s
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return s.trim();
}
