/**
 * capToTwoPages (lib/export/templates.ts) truncates a resume's summary to
 * MAX_SUMMARY_CHARS before DOCX/PDF export. It used to cut with a raw
 * `.slice()`, landing mid-word whenever the cut point fell inside a word
 * (e.g. "...clean microservice architecture for payment and reco…"). Fixed
 * to cut at the last word boundary at or before the limit. Both
 * lib/export/docx.ts and lib/export/pdf.tsx call capToTwoPages, so a fix
 * here covers both export formats.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { capToTwoPages } from '../lib/export/templates.ts';
import type { RewrittenResume } from '../lib/ai.ts';

const BASE: RewrittenResume = {
  name: 'Test Candidate',
  contact: '',
  headline: '',
  summary: '',
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
};

describe('capToTwoPages — summary truncation', () => {
  test('a summary under the char limit is left untouched', () => {
    const resume = { ...BASE, summary: 'Short summary well under the cap.' };
    assert.equal(capToTwoPages(resume).summary, resume.summary);
  });

  test('a summary over the char limit is cut at a word boundary, never mid-word', () => {
    const word = 'reconciliation ';
    const summary = 'Senior backend engineer specializing in clean microservice architecture for payment and '.padEnd(
      520,
      word
    );
    const result = capToTwoPages({ ...BASE, summary }).summary!;
    assert.ok(result.endsWith('…'));
    const withoutEllipsis = result.slice(0, -1).trim();
    const lastWord = withoutEllipsis.split(/\s+/).pop()!;
    // The last word before the ellipsis must be a whole word from the
    // original text, not a fragment created by cutting mid-word.
    assert.ok(
      summary.includes(` ${lastWord} `) || summary.startsWith(`${lastWord} `),
      `expected "${lastWord}" to be a whole word from the original summary`
    );
  });

  test('regression: the exact reported truncation point never splits a word', () => {
    const summary =
      'Backend engineer with proven experience designing clean microservice architecture for payment ' +
      'and reconciliation systems at scale, focused on reliability, observability, and correctness under load.'.repeat(
        3
      );
    const result = capToTwoPages({ ...BASE, summary }).summary!;
    assert.ok(!result.includes('reco…'), 'must not cut off mid-word before the ellipsis');
  });
});
