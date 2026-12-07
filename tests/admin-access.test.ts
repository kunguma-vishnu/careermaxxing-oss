/**
 * Admin allowlist authorization (lib/admin.ts) for the private analytics
 * dashboard (app/admin/analytics). Pure/dependency-free — no Supabase/DOM
 * harness needed; the actual auth.getUser() resolution is exercised only by
 * the real app (see app/admin/analytics/page.tsx), this file covers the
 * allowlist logic and the "never exposed to the client" invariant.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isAdminId, parseAdminUserIds, isAdminUser } from '../lib/admin.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');

const VALID_UUID_A = '11111111-1111-4111-8111-111111111111';
const VALID_UUID_B = '22222222-2222-4222-8222-222222222222';

describe('parseAdminUserIds', () => {
  test('parses a single UUID', () => {
    const ids = parseAdminUserIds(VALID_UUID_A);
    assert.equal(ids.has(VALID_UUID_A), true);
    assert.equal(ids.size, 1);
  });

  test('parses comma-separated UUIDs, trimming whitespace', () => {
    const ids = parseAdminUserIds(`  ${VALID_UUID_A} , ${VALID_UUID_B}  `);
    assert.equal(ids.size, 2);
    assert.equal(ids.has(VALID_UUID_A), true);
    assert.equal(ids.has(VALID_UUID_B), true);
  });

  test('is case-insensitive', () => {
    const ids = parseAdminUserIds(VALID_UUID_A.toUpperCase());
    assert.equal(ids.has(VALID_UUID_A), true);
  });

  test('malformed entries are dropped, not thrown', () => {
    const ids = parseAdminUserIds(`not-a-uuid,,${VALID_UUID_A},also garbage,`);
    assert.equal(ids.size, 1);
    assert.equal(ids.has(VALID_UUID_A), true);
  });

  test('undefined/empty/whitespace-only input yields an empty set, never throws', () => {
    assert.equal(parseAdminUserIds(undefined).size, 0);
    assert.equal(parseAdminUserIds(null).size, 0);
    assert.equal(parseAdminUserIds('').size, 0);
    assert.equal(parseAdminUserIds('   ').size, 0);
    assert.equal(parseAdminUserIds(',,,').size, 0);
  });

  test('a fully malformed ADMIN_USER_IDS value safely denies everyone', () => {
    const ids = parseAdminUserIds('DROP TABLE profiles; --, admin@example.com, 12345');
    assert.equal(ids.size, 0);
    assert.equal(isAdminId(VALID_UUID_A, 'DROP TABLE profiles; --, admin@example.com, 12345'), false);
  });
});

describe('isAdminId', () => {
  test('signed-out (no userId) is never admin', () => {
    assert.equal(isAdminId(null, VALID_UUID_A), false);
    assert.equal(isAdminId(undefined, VALID_UUID_A), false);
    assert.equal(isAdminId('', VALID_UUID_A), false);
  });

  test('a non-admin authenticated user is denied', () => {
    assert.equal(isAdminId(VALID_UUID_B, VALID_UUID_A), false);
  });

  test('an allowlisted admin user is accepted', () => {
    assert.equal(isAdminId(VALID_UUID_A, VALID_UUID_A), true);
    assert.equal(isAdminId(VALID_UUID_A, `${VALID_UUID_B},${VALID_UUID_A}`), true);
  });

  test('an unset allowlist denies every user, including one that looks like a valid UUID', () => {
    assert.equal(isAdminId(VALID_UUID_A, undefined), false);
    assert.equal(isAdminId(VALID_UUID_A, ''), false);
  });

  test('a non-UUID userId is denied even if it string-matches part of the allowlist', () => {
    assert.equal(isAdminId('not-a-uuid', 'not-a-uuid'), false);
  });
});

describe('isAdminUser reads ADMIN_USER_IDS from process.env only', () => {
  test('respects process.env.ADMIN_USER_IDS', () => {
    const prev = process.env.ADMIN_USER_IDS;
    try {
      process.env.ADMIN_USER_IDS = VALID_UUID_A;
      assert.equal(isAdminUser(VALID_UUID_A), true);
      assert.equal(isAdminUser(VALID_UUID_B), false);

      delete process.env.ADMIN_USER_IDS;
      assert.equal(isAdminUser(VALID_UUID_A), false);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_USER_IDS;
      else process.env.ADMIN_USER_IDS = prev;
    }
  });
});

describe('app/admin/analytics/page.tsx: authorization ordering', () => {
  const page = readFileSync(join(repoRoot, 'app', 'admin', 'analytics', 'page.tsx'), 'utf8');

  test('unauthenticated visitors are redirected to /login', () => {
    assert.match(page, /if \(!user\) redirect\('\/login'\);/);
  });

  test('authenticated non-admins get a generic notFound(), not a custom "access denied" page that could leak admin-ness', () => {
    assert.match(page, /if \(!isAdminUser\(user\.id\)\) notFound\(\);/);
  });

  test('the service-role client is created only after both authorization checks, not before', () => {
    const authIdx = page.indexOf("if (!isAdminUser(user.id)) notFound();");
    const serviceIdx = page.indexOf('createServiceClient()');
    assert.ok(authIdx >= 0 && serviceIdx >= 0, 'expected to find both the admin check and the service-client call');
    assert.ok(serviceIdx > authIdx, 'createServiceClient() must be called after the admin authorization check');
  });

  test('uses the RLS-respecting user-scoped client (not the service client) to resolve the caller identity', () => {
    const beforeAuthCheck = page.slice(0, page.indexOf('isAdminUser(user.id)'));
    assert.match(beforeAuthCheck, /createClient\(\)/);
    assert.doesNotMatch(beforeAuthCheck, /createServiceClient\(\)/);
  });
});

describe('middleware.ts also covers /admin (defense in depth, not the authorization boundary)', () => {
  const middleware = readFileSync(join(repoRoot, 'middleware.ts'), 'utf8');

  test("the matcher includes '/admin/:path*'", () => {
    assert.match(middleware, /'\/admin\/:path\*'/);
  });

  test("the isProtected check includes path.startsWith('/admin')", () => {
    assert.match(middleware, /path\.startsWith\('\/admin'\)/);
  });
});

describe('ADMIN_USER_IDS never leaks to the client', () => {
  test('lib/admin.ts is never referenced via a NEXT_PUBLIC_ variable', () => {
    const source = readFileSync(join(repoRoot, 'lib', 'admin.ts'), 'utf8');
    assert.doesNotMatch(source, /NEXT_PUBLIC_ADMIN_USER_IDS/);
    assert.match(source, /process\.env\.ADMIN_USER_IDS/);
  });

  test("no 'use client' component imports lib/admin", () => {
    // Walk components/ and app/ (skipping node_modules/.next) looking for any
    // file that both starts with 'use client' and imports lib/admin — that
    // combination would mean the allowlist logic (and potentially the env
    // var, if ever inlined) ships to the browser bundle.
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
          if (isClientComponent && /from ['"]@\/lib\/admin['"]/.test(content)) {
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
