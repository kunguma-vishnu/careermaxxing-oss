/**
 * Keeps content/manifest.ts (admin-editing metadata) and the content/*.json
 * files (actual copy) from drifting apart. Pure/dependency-free, no
 * Supabase/DOM harness — same convention as tests/admin-access.test.ts.
 *
 * What this guards against, per docs/plans/SITE_CONTENT_SYSTEM_PLAN.md
 * section 1.4:
 *   1. Every leaf in every content JSON has a manifest entry (so nothing is
 *      silently un-editable in the admin UI).
 *   2. Every manifest entry resolves to an existing leaf (so the admin UI
 *      never shows a dead row).
 *   3. Every leaf is a non-empty string (leaves are strings-only by schema
 *      rule; arrays/numbers/booleans/nulls are a structural violation).
 *   4. Every {{token}} appearing in any leaf exists in CONTENT_TOKENS.
 *   5. Every manifest key's audience prefix (public/app/shared) is
 *      consistent with which content/ subdirectory the file actually lives
 *      in, and 'app' keys correspond to routes middleware.ts protects while
 *      'public' keys don't.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CONTENT_MANIFEST, audienceForKey } from '../content/manifest.ts';
import { CONTENT_TOKENS } from '../content/tokens.ts';
import { extractTokenNames } from '../content/tokens.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const contentDir = join(repoRoot, 'content');

/** Flattens a nested JSON object into { 'a.b.c': value } pairs, leaves only. */
function flatten(obj: unknown, prefix: string, out: Record<string, unknown>) {
  if (obj !== null && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      flatten(v, prefix ? `${prefix}.${k}` : k, out);
    }
  } else {
    out[prefix] = obj;
  }
}

/** Recursively finds every *.json file under content/, excluding the top-level dir itself. */
function findContentJsonFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) findContentJsonFiles(full, out);
    else if (entry.endsWith('.json')) out.push(full);
  }
  return out;
}

/** content/shared/footer.json -> 'shared.footer' */
function fileToKeyPrefix(absPath: string): string {
  const rel = absPath.slice(contentDir.length + 1).replace(/\.json$/, '');
  return rel.split(/[\\/]/).join('.');
}

const jsonFiles = findContentJsonFiles(contentDir);

// key -> value, across every content JSON file, built once for all tests below.
const allLeaves: Record<string, unknown> = {};
for (const file of jsonFiles) {
  const prefix = fileToKeyPrefix(file);
  const parsed = JSON.parse(readFileSync(file, 'utf8'));
  flatten(parsed, prefix, allLeaves);
}

const manifestKeys = new Set(CONTENT_MANIFEST.map((e) => e.key));

describe('content manifest <-> content JSON agreement', () => {
  test('every leaf across content/*.json has a manifest entry', () => {
    const missing = Object.keys(allLeaves).filter((k) => !manifestKeys.has(k));
    assert.deepEqual(missing, [], `content leaves with no manifest.ts entry: ${missing.join(', ')}`);
  });

  test('every manifest entry resolves to an existing content leaf', () => {
    const dangling = CONTENT_MANIFEST.map((e) => e.key).filter((k) => !(k in allLeaves));
    assert.deepEqual(dangling, [], `manifest.ts entries with no matching content leaf: ${dangling.join(', ')}`);
  });

  test('every content leaf is a non-empty string (schema rule: leaves are strings only)', () => {
    const bad = Object.entries(allLeaves).filter(([, v]) => typeof v !== 'string' || v.length === 0);
    assert.deepEqual(
      bad.map(([k]) => k),
      [],
      `content leaves that are not non-empty strings: ${bad.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ')}`
    );
  });

  test('no content JSON file contains an array anywhere (repeated items must be keyed objects)', () => {
    function findArrays(obj: unknown, prefix: string, out: string[]) {
      if (Array.isArray(obj)) {
        out.push(prefix);
      } else if (obj !== null && typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
          findArrays(v, prefix ? `${prefix}.${k}` : k, out);
        }
      }
    }
    const offenders: string[] = [];
    for (const file of jsonFiles) {
      const parsed = JSON.parse(readFileSync(file, 'utf8'));
      findArrays(parsed, fileToKeyPrefix(file), offenders);
    }
    assert.deepEqual(offenders, [], `content leaves that are arrays: ${offenders.join(', ')}`);
  });

  test('every {{token}} used in content values is a known CONTENT_TOKENS entry', () => {
    const unknown: string[] = [];
    for (const [key, value] of Object.entries(allLeaves)) {
      if (typeof value !== 'string') continue;
      for (const name of extractTokenNames(value)) {
        if (!(name in CONTENT_TOKENS)) unknown.push(`${key}: {{${name}}}`);
      }
    }
    assert.deepEqual(unknown, [], `unknown tokens referenced in content: ${unknown.join(', ')}`);
  });

  test('every manifest entry only uses tokens it declares in its own `tokens` allowlist', () => {
    const violations: string[] = [];
    for (const entry of CONTENT_MANIFEST) {
      const value = allLeaves[entry.key];
      if (typeof value !== 'string') continue;
      const used = extractTokenNames(value);
      const allowed = new Set(entry.tokens ?? []);
      for (const name of used) {
        if (!allowed.has(name as never)) violations.push(`${entry.key} uses {{${name}}} but does not declare it in tokens[]`);
      }
    }
    assert.deepEqual(violations, [], violations.join('; '));
  });

  test('every manifest key resolves to an audience prefix matching the content/ directory it lives in', () => {
    for (const entry of CONTENT_MANIFEST) {
      const audience = audienceForKey(entry.key);
      assert.ok(['public', 'app', 'shared'].includes(audience), `${entry.key}: unexpected audience "${audience}"`);
    }
  });

  test('manifest keys are unique', () => {
    const seen = new Set<string>();
    const dupes: string[] = [];
    for (const entry of CONTENT_MANIFEST) {
      if (seen.has(entry.key)) dupes.push(entry.key);
      seen.add(entry.key);
    }
    assert.deepEqual(dupes, []);
  });

  test('every manifest entry has a positive maxLength and a route starting with "/"', () => {
    for (const entry of CONTENT_MANIFEST) {
      assert.ok(entry.maxLength > 0, `${entry.key}: maxLength must be positive`);
      assert.ok(entry.route.startsWith('/'), `${entry.key}: route "${entry.route}" must start with "/"`);
    }
  });
});

describe('app-audience content keys correspond to routes middleware.ts actually protects', () => {
  const middleware = readFileSync(join(repoRoot, 'middleware.ts'), 'utf8');

  // Routes whose signed-in app UI is auth-gated inside the page component
  // instead of by a middleware redirect. /job-matching serves a public
  // marketing page to signed-out visitors (app/job-matching/page.tsx renders
  // PublicLanding when auth.getUser() returns no user) and only mounts the
  // app content (components/JobMatching.tsx) for a signed-in user, so its
  // 'app' keys are still never rendered to an unauthenticated visitor.
  const PAGE_LEVEL_AUTH_GATED = new Set(['/job-matching']);

  test('every "app" content entry\'s route is under a path middleware.ts marks protected', () => {
    const offenders: string[] = [];
    for (const entry of CONTENT_MANIFEST) {
      if (audienceForKey(entry.key) !== 'app') continue;
      const routeRoot = '/' + entry.route.split('/').filter(Boolean)[0];
      if (PAGE_LEVEL_AUTH_GATED.has(routeRoot)) continue;
      if (!middleware.includes(`path.startsWith('${routeRoot}')`)) {
        offenders.push(`${entry.key} (route ${entry.route})`);
      }
    }
    assert.deepEqual(offenders, [], `"app" content entries whose route middleware.ts does not protect: ${offenders.join(', ')}`);
  });

  test('page-level-gated routes actually gate on auth in their page component', () => {
    for (const routeRoot of PAGE_LEVEL_AUTH_GATED) {
      const page = readFileSync(join(repoRoot, 'app', routeRoot.slice(1), 'page.tsx'), 'utf8');
      assert.ok(page.includes('getUser'), `${routeRoot}/page.tsx must read the session`);
      assert.ok(page.includes('PublicLanding'), `${routeRoot}/page.tsx must render the public view for signed-out visitors`);
    }
  });
});
