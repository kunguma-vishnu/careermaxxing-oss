/**
 * Authorization for the site-content editor (/admin/content, lib/admin.ts's
 * isContentEditorId/isContentEditorUser) and the "GitHub token never reaches
 * client code" invariant for lib/content/github.ts. Same conventions as
 * tests/admin-access.test.ts, which covers the sibling ADMIN_USER_IDS path.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isContentEditorId, isContentEditorUser } from '../lib/admin.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');

const ADMIN_UUID = '11111111-1111-4111-8111-111111111111';
const CONTENT_EDITOR_UUID = '22222222-2222-4222-8222-222222222222';
const RANDOM_UUID = '33333333-3333-4333-8333-333333333333';

describe('isContentEditorId', () => {
  test('an ADMIN_USER_IDS entry is implicitly a content editor', () => {
    assert.equal(isContentEditorId(ADMIN_UUID, ADMIN_UUID, ''), true);
  });

  test('a CONTENT_EDITOR_USER_IDS entry that is NOT an admin is still a content editor', () => {
    assert.equal(isContentEditorId(CONTENT_EDITOR_UUID, ADMIN_UUID, CONTENT_EDITOR_UUID), true);
  });

  test('a user in neither allowlist is denied', () => {
    assert.equal(isContentEditorId(RANDOM_UUID, ADMIN_UUID, CONTENT_EDITOR_UUID), false);
  });

  test('signed-out (no userId) is never a content editor', () => {
    assert.equal(isContentEditorId(null, ADMIN_UUID, CONTENT_EDITOR_UUID), false);
    assert.equal(isContentEditorId(undefined, ADMIN_UUID, CONTENT_EDITOR_UUID), false);
  });

  test('both allowlists unset denies everyone', () => {
    assert.equal(isContentEditorId(ADMIN_UUID, undefined, undefined), false);
  });

  test('a malformed CONTENT_EDITOR_USER_IDS value safely denies everyone it would have covered', () => {
    assert.equal(isContentEditorId(CONTENT_EDITOR_UUID, ADMIN_UUID, 'not-a-uuid,,DROP TABLE profiles;'), false);
  });
});

describe('isContentEditorUser reads both env vars', () => {
  test('respects ADMIN_USER_IDS and CONTENT_EDITOR_USER_IDS independently', () => {
    const prevAdmin = process.env.ADMIN_USER_IDS;
    const prevEditor = process.env.CONTENT_EDITOR_USER_IDS;
    try {
      process.env.ADMIN_USER_IDS = ADMIN_UUID;
      process.env.CONTENT_EDITOR_USER_IDS = CONTENT_EDITOR_UUID;
      assert.equal(isContentEditorUser(ADMIN_UUID), true);
      assert.equal(isContentEditorUser(CONTENT_EDITOR_UUID), true);
      assert.equal(isContentEditorUser(RANDOM_UUID), false);
    } finally {
      if (prevAdmin === undefined) delete process.env.ADMIN_USER_IDS;
      else process.env.ADMIN_USER_IDS = prevAdmin;
      if (prevEditor === undefined) delete process.env.CONTENT_EDITOR_USER_IDS;
      else process.env.CONTENT_EDITOR_USER_IDS = prevEditor;
    }
  });
});

describe('app/admin/content/page.tsx: authorization ordering', () => {
  const page = readFileSync(join(repoRoot, 'app', 'admin', 'content', 'page.tsx'), 'utf8');

  test('unauthenticated visitors are redirected to /login', () => {
    assert.match(page, /if \(!user\) redirect\('\/login'\);/);
  });

  test('a non-content-editor gets a generic notFound(), not a custom "access denied" page', () => {
    assert.match(page, /if \(!isContentEditorUser\(user\.id\)\) notFound\(\);/);
  });

  test('GitHub content is only read after both authorization checks', () => {
    const authIdx = page.indexOf('if (!isContentEditorUser(user.id)) notFound();');
    const readIdx = page.indexOf('getContentConfig()');
    assert.ok(authIdx >= 0 && readIdx >= 0);
    assert.ok(readIdx > authIdx, 'getContentConfig() must be called after the content-editor authorization check');
  });
});

describe('app/api/admin/content/route.ts: authorization', () => {
  const route = readFileSync(join(repoRoot, 'app', 'api', 'admin', 'content', 'route.ts'), 'utf8');

  test('both GET and PATCH require requireContentEditor() before doing any work', () => {
    assert.match(route, /export async function GET\(\)[\s\S]{0,80}requireContentEditor\(\)/);
    assert.match(route, /export async function PATCH\(req: Request\)[\s\S]{0,80}requireContentEditor\(\)/);
  });
});

describe('GITHUB_CONTENT_TOKEN never leaks to the client', () => {
  test('lib/content/github.ts is never referenced via a NEXT_PUBLIC_ variable', () => {
    const source = readFileSync(join(repoRoot, 'lib', 'content', 'github.ts'), 'utf8');
    assert.doesNotMatch(source, /NEXT_PUBLIC_GITHUB_CONTENT_TOKEN/);
    assert.match(source, /process\.env\.GITHUB_CONTENT_TOKEN/);
  });

  test("no 'use client' component imports lib/content/github", () => {
    const offenders: string[] = [];
    function walk(dir: string) {
      for (const entry of readdirSync(dir)) {
        if (entry === 'node_modules' || entry === '.next' || entry === '.git') continue;
        const full = join(dir, entry);
        const stat = statSync(full);
        if (stat.isDirectory()) {
          walk(full);
        } else if (/\.(tsx?|jsx?)$/.test(entry)) {
          const content = readFileSync(full, 'utf8');
          const isClientComponent = /^\s*['"]use client['"]/.test(content);
          if (isClientComponent && /from ['"]@\/lib\/content\/github['"]/.test(content)) {
            offenders.push(full);
          }
        }
      }
    }
    walk(join(repoRoot, 'components'));
    walk(join(repoRoot, 'app'));
    assert.deepEqual(offenders, []);
  });
});
