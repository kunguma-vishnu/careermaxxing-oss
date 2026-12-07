/**
 * Bug fix (2026-07-19) — the Profile header dropped email/LinkedIn/location
 * (and never had GitHub at all) for real resumes, despite the raw resume
 * text containing all of them. Root-caused by direct inspection of stored
 * audit_runs rows: Gemini's structured output for AUDIT_RESPONSE_SCHEMA's
 * `header` sub-object had NO `required` list, so it was free to omit
 * location/email/linkedin/current_role/current_company entirely — observed
 * cramming all of that (plus its own reasoning notes) into the `website`
 * string instead of populating the dedicated fields. Separately, `github`
 * was never a field anywhere (interface/prompt/schema/UI), so a GitHub URL
 * had nowhere to go and got merged into `website` alongside LeetCode.
 *
 * Fix: header's own fields get a `required` list (same pattern already
 * proven for the top-level sections — see tests/match-content-cache.test.ts),
 * and a new `github` field is added end-to-end (AuditResult, the prompt,
 * AUDIT_RESPONSE_SCHEMA, and a GithubIcon chip in PersonalHeader).
 *
 * This repo has no DOM/React test harness by design — structural guards
 * over the source. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const HEADER_FIELDS = [
  'name',
  'current_role',
  'current_company',
  'location',
  'email',
  'phone',
  'website',
  'linkedin',
  'github',
];

function auditResponseSchemaHeaderRegion(src: string): string {
  const schemaStart = src.indexOf('const AUDIT_RESPONSE_SCHEMA');
  const schemaEnd = src.indexOf('export async function runAudit');
  const schema = src.slice(schemaStart, schemaEnd);
  const headerStart = schema.indexOf('header: {');
  const headerEnd = schema.indexOf('\n    },', headerStart);
  return schema.slice(headerStart, headerEnd);
}

describe('lib/ai.ts — AuditResult["header"] includes github', () => {
  const src = readSrc('../lib/ai.ts');

  test('interface declares an optional github field alongside the other header fields', () => {
    const start = src.indexOf('export interface AuditResult');
    const headerStart = src.indexOf('header?: {', start);
    const headerEnd = src.indexOf('};', headerStart);
    const region = src.slice(headerStart, headerEnd);
    assert.match(region, /github\?: string/);
  });
});

describe('lib/ai.ts — AUDIT_SYSTEM prompt requests github in the header schema', () => {
  const src = readSrc('../lib/ai.ts');

  test('the prompt\'s JSON schema block lists a "github" key in header', () => {
    const idx = src.indexOf('"header":');
    const region = src.slice(idx, idx + 900);
    assert.match(region, /"github":/);
  });

  test('the prompt tells the model website is NOT for GitHub/LeetCode', () => {
    const idx = src.indexOf('"header":');
    const region = src.slice(idx, idx + 900);
    assert.match(region, /NOT GitHub\/LeetCode/);
  });
});

describe('lib/ai.ts — AUDIT_RESPONSE_SCHEMA.header requires every field (root cause of the dropped-fields bug)', () => {
  const src = readSrc('../lib/ai.ts');

  test('header declares a github property', () => {
    const region = auditResponseSchemaHeaderRegion(src);
    assert.match(region, /github: \{ type: 'STRING' \}/);
  });

  test('header has its own required list covering all 9 fields — this is the actual fix, not just adding github', () => {
    const region = auditResponseSchemaHeaderRegion(src);
    const requiredMatch = region.match(/required: \[[\s\S]*?\]/);
    assert.ok(requiredMatch, 'header object has no required list — Gemini can still omit fields');
    for (const key of HEADER_FIELDS) {
      assert.match(requiredMatch![0], new RegExp(`'${key}'`), `header.required is missing '${key}'`);
    }
  });

  test('header stays nullable (the whole header block can still be absent for pre-2026-07-09 audits)', () => {
    const region = auditResponseSchemaHeaderRegion(src);
    assert.match(region, /nullable: true/);
  });
});

describe('components/icons.tsx — GithubIcon exists', () => {
  const src = readSrc('../components/icons.tsx');

  test('exports a GithubIcon following the existing stroke-based icon convention', () => {
    assert.match(src, /export const GithubIcon = \(p: IconProps\) => \(/);
  });
});

describe('components/ProfileDashboard.tsx — PersonalHeader renders a GitHub chip', () => {
  const src = readSrc('../components/ProfileDashboard.tsx');

  test('imports GithubIcon', () => {
    assert.match(src, /GithubIcon,/);
  });

  test('pushes a GitHub chip when h.github is present, alongside the existing location/email/phone/website/linkedin chips', () => {
    const start = src.indexOf('function PersonalHeader');
    const end = src.indexOf('return (', start);
    const region = src.slice(start, end);
    for (const field of ['location', 'email', 'phone', 'website', 'linkedin', 'github']) {
      assert.match(region, new RegExp(`h\\.${field}\\?\\.trim\\(\\)`), `PersonalHeader no longer checks h.${field}`);
    }
    assert.match(region, /Icon: GithubIcon/);
  });

  test('the GitHub chip label strips the github.com/ prefix, matching the linkedin.com/in/ stripping already done for LinkedIn', () => {
    const start = src.indexOf('if (h.github?.trim())');
    const end = src.indexOf('});', start);
    const region = src.slice(start, end);
    assert.match(region, /github\\\.com\\\//);
  });
});
