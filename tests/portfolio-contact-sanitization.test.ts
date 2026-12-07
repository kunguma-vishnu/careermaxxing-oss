/**
 * Bug fix: for a resume with no contact info, runPortfolioContent's model
 * call was observed leaking its own reasoning into contact.email instead of
 * leaving it empty — e.g. "N/A (not provided in resume, please update if
 * available)... Note that your contact section requires these fields per
 * schema requirements... (Note: Leaving these empty strings as requested by
 * prompt logic)." That text then rendered verbatim in every theme's public
 * Contact section via lib/portfolio/themes/shared.ts's contactEntries().
 *
 * sanitizeContactField/sanitizeContactLinks (lib/portfolio/contactSanitize.ts)
 * are the runtime backstop: applied both when a generation is first parsed
 * (runPortfolioContent in lib/ai.ts) and again at render time
 * (contactEntries()) so a portfolio row saved before this fix still renders
 * clean.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { sanitizeContactField, sanitizeContactLinks, verifyContactGrounding } from '../lib/portfolio/contactSanitize';

// The actual leaked text from the observed bug (trimmed slightly for the fixture).
const REAL_LEAKED_REASONING =
  'N/A (not provided in resume, please update if available). Use email or direct message if applicable to your platform settings/portfolio site structure requirement for clarity. Note that your contact section requires these fields per schema requirements, but they were not in the provided text. Setting them to placeholder or null to maintain valid structure while respecting your instruction to only ground in provided data: please verify your contact preference if you would like me to generate fields differently for the final output, otherwise this structure ensures compliance with the expected schema format. (Note: Leaving these empty strings as requested by prompt logic).';

test('sanitizeContactField strips the real observed reasoning-leak text to empty', () => {
  assert.equal(sanitizeContactField(REAL_LEAKED_REASONING), '');
});

test('sanitizeContactField: a resume with no contact info yields a clean empty string, never reasoning text', () => {
  // Simulates the exact bug scenario: model asked for contact.email on a
  // resume with no email at all.
  const noContactInfoOutputs = [
    REAL_LEAKED_REASONING,
    'Not provided in the resume.',
    'N/A — please update once available.',
    'Note: this field was left blank per the schema requirements.',
    '',
    undefined,
    null,
  ];
  for (const raw of noContactInfoOutputs) {
    const cleaned = sanitizeContactField(raw as string | undefined | null);
    assert.equal(cleaned, '', `expected empty string for: ${JSON.stringify(raw)}`);
    // The one non-negotiable requirement: never a long, sentence-like blob.
    assert.ok(cleaned.length <= 80, 'sanitized value must never be a reasoning-length string');
  }
});

test('sanitizeContactField keeps real, legitimate contact values untouched', () => {
  assert.equal(sanitizeContactField('vishnu@example.com'), 'vishnu@example.com');
  assert.equal(sanitizeContactField('+91 90000 00000'), '+91 90000 00000');
  assert.equal(sanitizeContactField('  vishnu@example.com  '), 'vishnu@example.com');
});

test('sanitizeContactField rejects an implausibly long value even without a matched phrase', () => {
  const longButPhraseless = 'x'.repeat(200);
  assert.equal(sanitizeContactField(longButPhraseless), '');
});

test('sanitizeContactLinks drops bad/reasoning entries but keeps real links', () => {
  const links = sanitizeContactLinks([
    'github.com/example',
    REAL_LEAKED_REASONING,
    'linkedin.com/in/example',
    '',
    'Links: none found in provided resume text.',
  ]);
  assert.deepEqual(links, ['github.com/example', 'linkedin.com/in/example']);
});

test('sanitizeContactLinks tolerates non-array/malformed input', () => {
  assert.deepEqual(sanitizeContactLinks(undefined), []);
  assert.deepEqual(sanitizeContactLinks(null), []);
  assert.deepEqual(sanitizeContactLinks('not-an-array'), []);
  assert.deepEqual(sanitizeContactLinks([1, null, 'github.com/example', {}]), ['github.com/example']);
});

/**
 * verifyContactGrounding — the fix for a real observed failure mode distinct
 * from the reasoning-leak above: an INVENTED phone number appearing, and real
 * LinkedIn/GitHub links being DROPPED. A hallucinated value is often short
 * and clean (passes sanitizeContactField easily), so the phrase-based
 * backstop can't catch it — this checks the value actually occurs in the
 * source resume text.
 */
const REAL_RESUME_TEXT = `Arjun Mehta
Senior Software Engineer
Chennai, India
Email: arjun.mehta@example.com
Phone: +91 90000 12345
LinkedIn: linkedin.com/in/arjun-mehta-example
GitHub: github.com/arjun-mehta-example
Site: arjun-mehta-example.github.io

EXPERIENCE
Senior Software Engineer, PayScale Systems (2022-Present)
- Architected a 350M+ txn/day reconciliation service.
`;

const REAL_CONTACT = {
  email: 'arjun.mehta@example.com',
  phone: '+91 90000 12345',
  linkedin: 'linkedin.com/in/arjun-mehta-example',
  github: 'github.com/arjun-mehta-example',
  links: ['arjun-mehta-example.github.io'],
};

test('verifyContactGrounding keeps a real email/phone/linkedin/github/link verbatim', () => {
  assert.deepEqual(verifyContactGrounding(REAL_RESUME_TEXT, REAL_CONTACT), REAL_CONTACT);
});

test('verifyContactGrounding drops a fabricated phone number not present in the resume', () => {
  const result = verifyContactGrounding(REAL_RESUME_TEXT, { ...REAL_CONTACT, phone: '+91 99999 11111' });
  assert.equal(result.phone, '');
  // everything else grounded stays untouched
  assert.equal(result.email, REAL_CONTACT.email);
  assert.equal(result.linkedin, REAL_CONTACT.linkedin);
});

test('verifyContactGrounding drops a LinkedIn/GitHub URL not present in the resume', () => {
  const result = verifyContactGrounding(REAL_RESUME_TEXT, {
    ...REAL_CONTACT,
    linkedin: 'linkedin.com/in/someone-else-entirely',
    github: 'github.com/not-this-person',
  });
  assert.equal(result.linkedin, '');
  assert.equal(result.github, '');
});

test('verifyContactGrounding drops a fabricated email not present in the resume', () => {
  const result = verifyContactGrounding(REAL_RESUME_TEXT, { ...REAL_CONTACT, email: 'invented@example.com' });
  assert.equal(result.email, '');
});

test('verifyContactGrounding filters an "other links" array entry-by-entry', () => {
  const result = verifyContactGrounding(REAL_RESUME_TEXT, {
    ...REAL_CONTACT,
    links: ['arjun-mehta-example.github.io', 'behance.net/fabricated-portfolio'],
  });
  assert.deepEqual(result.links, ['arjun-mehta-example.github.io']);
});

test('verifyContactGrounding keeps a real phone number even when formatted differently (dashes, no spaces, with country code)', () => {
  // Resume prints "+91 90000 12345"; model echoes it back reformatted —
  // still the same real number, just different punctuation/spacing.
  const differentlyFormatted = { ...REAL_CONTACT, phone: '91-9000012345' };
  const result = verifyContactGrounding(REAL_RESUME_TEXT, differentlyFormatted);
  assert.equal(result.phone, '91-9000012345');
});

test('verifyContactGrounding keeps a real LinkedIn URL even when the model adds a scheme/www the resume omits', () => {
  const result = verifyContactGrounding(REAL_RESUME_TEXT, {
    ...REAL_CONTACT,
    linkedin: 'https://www.linkedin.com/in/arjun-mehta-example',
  });
  assert.equal(result.linkedin, 'https://www.linkedin.com/in/arjun-mehta-example');
});

test('verifyContactGrounding leaves genuinely empty fields empty (no resume contact info at all)', () => {
  const empty = { email: '', phone: '', linkedin: '', github: '', links: [] };
  assert.deepEqual(verifyContactGrounding(REAL_RESUME_TEXT, empty), empty);
});
