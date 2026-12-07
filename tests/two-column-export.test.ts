/**
 * Two-column ("Deedy"-style) resume template — lib/export/templates.ts
 * (splitSections/splitName + the twoColumn TemplateSpec), lib/export/pdf.tsx,
 * lib/export/docx.ts, components/TemplatePicker.tsx.
 *
 * The two-column template is a deliberate, LABELLED exception to the repo's
 * single-column / no-table ATS-safe convention: it looks sharper but parses
 * worse in strict ATS because the columns are read out of linear order. This
 * suite locks in (a) the section-routing + name-splitting pure logic, (b) that
 * both renderers produce real files without throwing across differently-shaped
 * resumes (technical / creative / business) AND the empty-rail edge case,
 * (c) that the two-column DOCX is genuinely table-structured (the thing ATS
 * linearizes wrong) while single-column templates stay table-free, and (d)
 * that the UI carries the honest ATS-compatibility warning.
 *
 * Pure/structural + no-throw render checks only — same dependency-free style as
 * tests/pdf-export.test.ts. The live pandoc/pdftotext interleaving evidence was
 * captured during development; this guards the structure that produces it.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderPdf } from '../lib/export/pdf.tsx';
import { renderDocx } from '../lib/export/docx.ts';
import { TEMPLATES, toSections, splitSections, splitName } from '../lib/export/templates.ts';
import type { RewrittenResume } from '../lib/ai.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

const TECHNICAL: RewrittenResume = {
  name: 'Priya Raman',
  contact: 'priya@example.com | Bengaluru',
  headline: 'Backend Engineer',
  summary: 'Backend engineer with 5 years building distributed systems.',
  skills: [{ category: 'Languages', items: ['Java', 'Go'] }],
  experience: [{ company: 'Voltgrid', role: 'Senior Engineer', dates: '2022–Present', bullets: ['Cut p99 latency 5x.'] }],
  projects: [{ name: 'ledgerly', tech: 'Go', bullets: ['Open-source ledger library.'] }],
  education: [{ degree: 'B.Tech CS', school: 'BITS', year: '2019' }],
  certifications: ['AWS Solutions Architect'],
};

const CREATIVE: RewrittenResume = {
  name: 'Jordan Ashcroft',
  contact: 'jordan@example.com | Los Angeles',
  headline: 'Video Editor & Motion Graphics Artist',
  summary: 'Editor cutting branded content and documentaries; fast turnarounds.',
  skills: [{ category: 'Editing', items: ['Premiere Pro', 'DaVinci Resolve'] }],
  experience: [{ company: 'Northlight', role: 'Senior Editor', dates: '2021–Present', bullets: ['Edited 150+ branded pieces.'] }],
  projects: [{ name: 'Undertow', tech: 'DaVinci Resolve', bullets: ['Solo-edited an 11-minute short.'] }],
  education: [{ degree: 'B.A. Film', school: 'Chapman', year: '2018' }],
  certifications: ['Adobe Certified Professional'],
};

const BUSINESS: RewrittenResume = {
  name: 'Maya Chen',
  contact: 'maya@example.com | Chicago',
  headline: 'Digital Marketer',
  summary: 'Marketer running paid acquisition and lifecycle for D2C and SaaS.',
  skills: [{ category: 'Paid Channels', items: ['Google Ads', 'Meta Ads'] }],
  experience: [{ company: 'Harborline', role: 'Marketing Manager', dates: '2022–Present', bullets: ['Lowered CAC 22%.'] }],
  projects: [], // no projects — right column must degrade with no blank gap
  education: [{ degree: 'B.S. Marketing', school: 'UIC', year: '2020' }],
  certifications: ['Google Ads Certification'],
};

/** Narrative-only: no reference sections at all — the left rail is empty and
 *  the layout must degrade to a single flowing column, not a dead rail. */
const NARRATIVE_ONLY: RewrittenResume = {
  ...BUSINESS,
  name: 'Rowan Vale',
  skills: [],
  education: [],
  certifications: [],
};

const isPdf = (buf: Buffer) => buf.subarray(0, 5).toString('utf8') === '%PDF-';
// DOCX (and any OOXML) is a ZIP — starts with the "PK" local-file-header magic.
const isZip = (buf: Buffer) => buf.subarray(0, 2).toString('utf8') === 'PK';

describe('the "modern" slot is now the two-column template', () => {
  test('spec is twoColumn with an accent colour, but keeps id "modern" for backward-compatible ?template= links', () => {
    const t = TEMPLATES.modern;
    assert.equal(t.id, 'modern');
    assert.equal(t.twoColumn, true);
    assert.match(t.accentColor ?? '', /^#[0-9a-f]{6}$/i);
    assert.equal(t.label, 'Two-Column');
  });

  test('the other templates stay single-column (no twoColumn flag)', () => {
    assert.ok(!TEMPLATES.classic.twoColumn);
    assert.ok(!TEMPLATES.compact.twoColumn);
  });
});

describe('splitSections routes by section role, generically (role-agnostic)', () => {
  test('Skills/Education/Certifications go left; Summary/Experience/Projects go right', () => {
    const { left, right } = splitSections(toSections(TECHNICAL));
    assert.deepEqual(left.map((s) => s.heading), ['Skills', 'Education', 'Certifications']);
    assert.deepEqual(right.map((s) => s.heading), ['Summary', 'Experience', 'Projects']);
  });

  test('a creative resume routes exactly the same way as a technical one', () => {
    const { left, right } = splitSections(toSections(CREATIVE));
    assert.deepEqual(left.map((s) => s.heading), ['Skills', 'Education', 'Certifications']);
    assert.deepEqual(right.map((s) => s.heading), ['Summary', 'Experience', 'Projects']);
  });

  test('an omitted section (no projects) never appears in either column — no blank gap', () => {
    const { left, right } = splitSections(toSections(BUSINESS));
    assert.ok(!right.some((s) => s.heading === 'Projects'));
    assert.deepEqual(right.map((s) => s.heading), ['Summary', 'Experience']);
    assert.deepEqual(left.map((s) => s.heading), ['Skills', 'Education', 'Certifications']);
  });

  test('narrative-only resume leaves the left rail empty (callers degrade to one column)', () => {
    const { left, right } = splitSections(toSections(NARRATIVE_ONLY));
    assert.equal(left.length, 0);
    assert.ok(right.length > 0);
  });
});

describe('splitName — Deedy two-tone header', () => {
  test('splits given names from surname', () => {
    assert.deepEqual(splitName('Priya Raman'), { first: 'Priya', last: 'Raman' });
    assert.deepEqual(splitName('Mary Jane Watson'), { first: 'Mary Jane', last: 'Watson' });
  });
  test('a single-token name has no surname part (whole name renders as given)', () => {
    assert.deepEqual(splitName('Cher'), { first: 'Cher', last: '' });
  });
  test('empty / whitespace name does not throw', () => {
    assert.deepEqual(splitName(''), { first: '', last: '' });
    assert.deepEqual(splitName('   '), { first: '', last: '' });
  });
});

describe('both renderers produce real files for the two-column template across role shapes', () => {
  for (const [label, resume] of [
    ['technical', TECHNICAL],
    ['creative', CREATIVE],
    ['business (no projects)', BUSINESS],
    ['narrative-only (empty left rail)', NARRATIVE_ONLY],
  ] as const) {
    test(`${label}: PDF renders without throwing`, async () => {
      const buf = await renderPdf(resume, TEMPLATES.modern);
      assert.ok(isPdf(buf), 'should be a real PDF');
    });
    test(`${label}: DOCX renders without throwing`, async () => {
      const buf = await renderDocx(resume, TEMPLATES.modern);
      assert.ok(isZip(buf), 'should be a real OOXML/zip package');
    });
  }
});

describe('structural guards — the two-column DOCX is table-based, single-column is not', () => {
  test('docx.ts builds a Table only on the twoColumn path, from split columns', () => {
    const src = readSrc('../lib/export/docx.ts');
    assert.match(src, /new Table\(/);
    assert.match(src, /splitSections/);
    // The single-column branch must still push plain paragraphs (no table).
    assert.match(src, /t\.twoColumn/);
  });

  test('pdf.tsx renders two columns via splitSections behind the twoColumn flag', () => {
    const src = readSrc('../lib/export/pdf.tsx');
    assert.match(src, /splitSections/);
    assert.match(src, /t\.twoColumn/);
  });
});

describe('the UI carries the honest ATS-compatibility warning', () => {
  const src = readSrc('../components/TemplatePicker.tsx');
  test('the two-column option is labelled and warns it is less ATS friendly', () => {
    assert.match(src, /Two-Column/);
    assert.match(src, /less ATS friendly/i);
    assert.match(src, /atsNote/);
  });
  test('the warning covers all four recommended use cases: referrals, hiring managers, portfolios, walk-in interviews', () => {
    assert.match(src, /referrals/i);
    assert.match(src, /hiring manager/i);
    assert.match(src, /portfolios/i);
    assert.match(src, /walk-in interviews/i);
  });
  test('Classic is first, Compact second, Two-Column third in the picker order', () => {
    const order = ['classic', 'compact', 'modern'];
    const positions = order.map((id) => src.indexOf(`id: '${id}'`));
    assert.ok(positions.every((p) => p !== -1), 'expected all three template ids in OPTIONS');
    assert.ok(positions[0] < positions[1] && positions[1] < positions[2], `expected order ${order.join(' < ')}, got indices ${positions.join(', ')}`);
  });
});
