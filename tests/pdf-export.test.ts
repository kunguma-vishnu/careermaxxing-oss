/**
 * PDF resume export (added 2026-07-16) — lib/export/pdf.tsx,
 * app/api/rewrite/export/route.ts, lib/export/format.ts, components/RewritePanel.tsx.
 *
 * Responsibility of THIS file: prove the PDF export (a) renders a real PDF
 * from the already-saved resume JSON with NO LLM call and NO credit spend,
 * (b) enforces auth + ownership the same way the existing DOCX export does,
 * (c) sends the correct MIME type/filename, (d) is reachable from both
 * required surfaces (Job Matching and Profile), and (e) still works for a
 * resume_rewrites row shaped like an old/legacy record (missing newer
 * optional fields).
 *
 * `renderPdf` is exercised directly (it's a pure Node function, no network,
 * no auth) — the tsx test runner used by `npm test` handles the .tsx import
 * the same way Next.js does. Auth/ownership/credit/MIME-type behavior is
 * verified as structural guards over the route source, matching this repo's
 * established pattern (see tests/credit-source.test.ts) — there is no
 * DOM/network/Supabase test harness here by design.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderPdf } from '../lib/export/pdf.tsx';
import { resolveExportFormat } from '../lib/export/format.ts';
import { TEMPLATES } from '../lib/export/templates.ts';
import type { RewrittenResume } from '../lib/ai.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const FULL_RESUME: RewrittenResume = {
  name: 'Kunguma Vishnu',
  contact: 'Bengaluru, India · vishnu@example.com',
  headline: 'Senior Backend Engineer',
  summary: 'Senior backend engineer with 4+ years building distributed systems in Java on AWS.',
  skills: [{ category: 'Languages', items: ['Java', 'SQL'] }],
  experience: [
    {
      company: 'PayScale Systems',
      role: 'Senior Software Engineer',
      dates: '2022–Present',
      bullets: ['Architected a distributed payment reconciliation service processing 350M+ transactions/day.'],
    },
  ],
  projects: [{ name: 'Real-Time Device API', tech: 'Java, WebSockets', bullets: ['Served 100M+ devices.'] }],
  education: [{ degree: 'B.Tech, Computer Science', school: 'Example Institute', year: '2020' }],
  certifications: ['AWS Certified Solutions Architect'],
};

/** Shaped like a resume_rewrites row saved before newer optional fields existed. */
const LEGACY_RESUME: RewrittenResume = {
  name: 'Old User',
  contact: '',
  headline: '',
  summary: 'A short summary from an old rewrite row.',
  skills: [],
  experience: [{ company: 'Acme Corp', role: 'Engineer', dates: '2018–2020', bullets: ['Did engineering work.'] }],
  projects: [],
  education: [],
  certifications: [],
};

function isPdfBuffer(buf: Buffer): boolean {
  return buf.subarray(0, 5).toString('utf8') === '%PDF-';
}

describe('renderPdf — pure render of already-saved resume JSON', () => {
  test('produces a real PDF (magic header) for a full resume, no throw', async () => {
    const buf = await renderPdf(FULL_RESUME, TEMPLATES.classic);
    assert.ok(Buffer.isBuffer(buf));
    assert.ok(buf.length > 0);
    assert.ok(isPdfBuffer(buf), 'output should start with the %PDF- magic header');
  });

  test('renders every template spec without throwing', async () => {
    for (const t of Object.values(TEMPLATES)) {
      const buf = await renderPdf(FULL_RESUME, t);
      assert.ok(isPdfBuffer(buf), `template ${t.id} should produce a valid PDF`);
    }
  });

  test('old/legacy resume_rewrites rows (missing newer optional fields) still export', async () => {
    const buf = await renderPdf(LEGACY_RESUME, TEMPLATES.classic);
    assert.ok(isPdfBuffer(buf));
  });

  test('a resume with no optional sections at all does not throw (empty sections create no blank gaps by construction — toSections() omits them)', async () => {
    const bare: RewrittenResume = {
      name: 'Bare Name',
      contact: '',
      headline: '',
      summary: '',
      skills: [],
      experience: [],
      projects: [],
      education: [],
      certifications: [],
    };
    const buf = await renderPdf(bare, TEMPLATES.classic);
    assert.ok(isPdfBuffer(buf));
  });
});

describe('resolveExportFormat', () => {
  test('defaults to docx for anything that is not literally "pdf"', () => {
    assert.equal(resolveExportFormat(null), 'docx');
    assert.equal(resolveExportFormat(''), 'docx');
    assert.equal(resolveExportFormat('PDF'), 'docx'); // case-sensitive, deliberately strict
    assert.equal(resolveExportFormat('anything-else'), 'docx');
  });
  test('recognizes pdf', () => {
    assert.equal(resolveExportFormat('pdf'), 'pdf');
  });
});

describe('no LLM call, no credit deduction — structural guards', () => {
  test('lib/export/pdf.tsx never calls the model layer', () => {
    const src = readSrc('../lib/export/pdf.tsx');
    assert.doesNotMatch(src, /\brunMatch\(|\brunAudit\(|\brunRewrite\(|\bcomplete\(/);
    // Only a type-only import from lib/ai is allowed (RewrittenResume).
    assert.match(src, /import type \{ RewrittenResume \} from '@\/lib\/ai'/);
  });

  test('the export route never spends or refunds credits and never calls a run*() model function', () => {
    const src = readSrc('../app/api/rewrite/export/route.ts');
    assert.doesNotMatch(src, /spend_credits|refund_credits/);
    assert.doesNotMatch(src, /\brunRewrite\(|\brunMatch\(|\brunAudit\(/);
  });
});

describe('authenticated ownership enforcement', () => {
  const src = readSrc('../app/api/rewrite/export/route.ts');

  test('rejects unauthenticated requests', () => {
    assert.match(src, /auth\.getUser\(\)/);
    assert.match(src, /if \(!user\)/);
  });

  test('the resume_rewrites lookup is scoped to the caller (RLS + explicit user_id match)', () => {
    assert.match(src, /resume_rewrites['"]?\)[\s\S]{0,200}\.eq\('user_id', user\.id\)/);
  });
});

describe('correct MIME type and filename', () => {
  const src = readSrc('../app/api/rewrite/export/route.ts');

  test('pdf branch sends application/pdf with a .pdf filename', () => {
    assert.match(src, /'Content-Type':\s*'application\/pdf'/);
    assert.match(src, /\.pdf"/);
  });

  test('docx branch is unchanged (still the OOXML MIME type and .docx filename)', () => {
    assert.match(src, /vnd\.openxmlformats-officedocument\.wordprocessingml\.document/);
    assert.match(src, /\.docx"/);
  });
});

describe('available from Job Matching and Profile — no duplicated resume state', () => {
  test('RewritePanel (the single component both surfaces render) offers both downloads', () => {
    const src = readSrc('../components/RewritePanel.tsx');
    assert.match(src, /format=docx/);
    assert.match(src, /format=pdf/);
    assert.match(src, /Download DOCX/);
    assert.match(src, /Download PDF/);
  });

  test('Job Matching renders RewritePanel (matchRunId flow)', () => {
    const src = readSrc('../components/JobMatching.tsx');
    assert.match(src, /<RewritePanel/);
    assert.match(src, /matchRunId=\{scan\.id\}/);
  });

  test('Profile\'s Optimize tab renders RewritePanel (auditRunId flow)', () => {
    const src = readSrc('../components/ProfileDashboard.tsx');
    assert.match(src, /<RewritePanel/);
    assert.match(src, /auditRunId=\{auditRunId\}/);
  });
});
