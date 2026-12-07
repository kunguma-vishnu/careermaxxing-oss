/**
 * Regression fixture for a real, confirmed content-loss bug (2026-07-29):
 * on the pre-generation canvas, mock_resume_call_center.txt's Teleperformance
 * entry lost its 5th bullet ("Mentor 3 new agents during OJT period"), its
 * SHIFT section vanished entirely, and "Star of the Month" got duplicated
 * into both `achievements` and its original Experience bullet.
 *
 * BUGGY_STRUCTURED and FIXED_STRUCTURED below are REAL captured Gemini
 * responses for this exact resume — BUGGY from the pre-fix schema/prompt,
 * FIXED from the current one (re-run live against the actual resume text
 * and the actual current lib/ai.ts STRUCTURE_SYSTEM/STRUCTURE_RESPONSE_SCHEMA
 * as part of building this fix) — not hand-constructed, so this pins the
 * real failure and the real fix, not an idealized guess at either. Per this
 * repo's test convention (node:test, no model calls, fixture-based), the
 * live model call itself is not repeated here.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { toSections, capToTwoPages } from '../lib/export/templates.ts';
import { dedupeListedItemsFromBullets, checkContentCoverage } from '../lib/resumeContentFidelity.ts';
import type { RewrittenResume } from '../lib/ai.ts';

const here = dirname(fileURLToPath(import.meta.url));
const RESUME_TEXT = readFileSync(join(here, '../mock_resume_call_center.txt'), 'utf8');

/** Real captured Gemini response, PRE-fix prompt/schema (no other_sections field existed; "sort into achievements" had no move-not-copy wording). */
const BUGGY_STRUCTURED: RewrittenResume = {
  name: 'MOHAMMED FAIZAL',
  contact: 'faizal.support@example.com | +91 90000 00101 | Hyderabad, Telangana',
  headline: 'Customer Support Executive',
  summary:
    'Customer support executive with 4 years experience in voice and chat process for international and domestic customers. Good at handling angry customers, meeting AHT targets and upselling. Looking for senior CSE or SME position.',
  skills: [
    {
      category: 'Skills',
      items: [
        'Inbound calls',
        'outbound calls',
        'chat support',
        'email support',
        'CRM (Salesforce, Zendesk)',
        'MS Office',
        'typing 42 WPM',
        'complaint handling',
        'upselling',
        'escalation handling',
      ],
    },
  ],
  experience: [
    {
      company: 'Teleperformance, Hyderabad',
      role: 'Senior Customer Support Executive',
      dates: 'Nov 2022 – Present',
      bullets: [
        'Handle inbound calls for a UK telecom client, 70-80 calls per day',
        'CSAT score 92% average, above team target of 85%',
        'Selected as SME backup, take escalation calls when team lead is busy',
        'Upsell broadband upgrades, achieved 110% of upsell target last 2 quarters',
        'Mentor 3 new agents during OJT period',
      ],
    },
    {
      company: 'Concentrix, Hyderabad',
      role: 'Customer Support Executive',
      dates: 'Aug 2020 – Oct 2022',
      bullets: [
        'Voice process for US e-commerce client, handled orders, refunds and returns',
        'Maintained AHT of 5.5 minutes against target of 6 minutes',
        'Got "Star of the Month" award 4 times',
        'Also worked 6 months in chat process handling 3 chats concurrently',
      ],
    },
    {
      company: 'Tech Mahindra BPS, Hyderabad',
      role: 'Customer Care Associate',
      dates: 'June 2019 – July 2020',
      bullets: [
        'Domestic telecom process (Hindi and Telugu customers)',
        'Handled billing complaints, plan changes and network issue tickets',
      ],
    },
  ],
  projects: [],
  education: [{ degree: 'B.Com', school: 'Osmania University, Hyderabad', year: '2019' }],
  certifications: [],
  achievements: ['Star of the Month award 4 times'],
  other_sections: [], // field didn't exist yet in the pre-fix schema — always empty
};

/** Real captured Gemini response, POST-fix (current STRUCTURE_SYSTEM/STRUCTURE_RESPONSE_SCHEMA, same resume, same temperature 0). */
const FIXED_STRUCTURED: RewrittenResume = {
  name: 'MOHAMMED FAIZAL',
  contact: 'faizal.support@example.com | +91 90000 00101 | Hyderabad, Telangana',
  headline: 'Customer Support Executive',
  summary:
    'Customer support executive with 4 years experience in voice and chat process for international and domestic customers. Good at handling angry customers, meeting AHT targets and upselling. Looking for senior CSE or SME position.',
  skills: [
    {
      category: 'Skills',
      items: [
        'Inbound calls',
        'outbound calls',
        'chat support',
        'email support',
        'CRM (Salesforce, Zendesk)',
        'MS Office',
        'typing 42 WPM',
        'complaint handling',
        'upselling',
        'escalation handling',
      ],
    },
  ],
  experience: [
    {
      company: 'Teleperformance, Hyderabad',
      role: 'Senior Customer Support Executive',
      dates: 'Nov 2022 – Present',
      bullets: [
        'Handle inbound calls for a UK telecom client, 70-80 calls per day',
        'CSAT score 92% average, above team target of 85%',
        'Selected as SME backup, take escalation calls when team lead is busy',
        'Upsell broadband upgrades, achieved 110% of upsell target last 2 quarters',
        'Mentor 3 new agents during OJT period',
      ],
    },
    {
      company: 'Concentrix, Hyderabad',
      role: 'Customer Support Executive',
      dates: 'Aug 2020 – Oct 2022',
      bullets: [
        'Voice process for US e-commerce client, handled orders, refunds and returns',
        'Maintained AHT of 5.5 minutes against target of 6 minutes',
        'Also worked 6 months in chat process handling 3 chats concurrently',
      ],
    },
    {
      company: 'Tech Mahindra BPS, Hyderabad',
      role: 'Customer Care Associate',
      dates: 'June 2019 – July 2020',
      bullets: [
        'Domestic telecom process (Hindi and Telugu customers)',
        'Handled billing complaints, plan changes and network issue tickets',
      ],
    },
  ],
  projects: [],
  education: [{ degree: 'B.Com', school: 'Osmania University, Hyderabad', year: '2019' }],
  certifications: [],
  achievements: ['Got "Star of the Month" award 4 times'],
  other_sections: [
    { heading: 'LANGUAGES', items: ['English (fluent), Hindi (fluent), Telugu (native), Urdu'] },
    { heading: 'SHIFT', items: ['Flexible with rotational and night shifts'] },
  ],
};

describe('Bug 1 (missing bullet) — capToTwoPages truncation, not an AI omission', () => {
  test('the model DID return all 5 Teleperformance bullets, including "Mentor 3 new agents" — confirms the bug was never in the AI response', () => {
    const tele = BUGGY_STRUCTURED.experience.find((e) => e.company.includes('Teleperformance'))!;
    assert.equal(tele.bullets.length, 5);
    assert.ok(tele.bullets.some((b) => b.includes('Mentor 3 new agents during OJT period')));
  });

  test('capToTwoPages (still correct for EXPORT) truncates the 5th bullet — this is the exact mechanism that was silently applied to the canvas', () => {
    const capped = capToTwoPages(BUGGY_STRUCTURED);
    const tele = capped.experience.find((e) => e.company.includes('Teleperformance'))!;
    assert.equal(tele.bullets.length, 4);
    assert.ok(!tele.bullets.some((b) => b.includes('Mentor 3 new agents')));
  });

  test('the fix: rendering WITHOUT capToTwoPages (the pre-gen canvas\'s "uncapped" path) preserves all 5 bullets through toSections()', () => {
    const sections = toSections(BUGGY_STRUCTURED); // uncapped — no capToTwoPages call
    const experienceSection = sections.find((s) => s.heading === 'Experience')!;
    const teleBlock = experienceSection.blocks.find((b) => b.title?.includes('Teleperformance'))!;
    assert.equal(teleBlock.bullets?.length, 5);
    assert.ok(teleBlock.bullets?.some((b) => b.includes('Mentor 3 new agents during OJT period')));
  });
});

describe('Bug 2 (missing SHIFT/LANGUAGES sections) — schema catch-all fix', () => {
  test('the BUGGY (pre-fix) response has no trace of SHIFT or LANGUAGES anywhere', () => {
    const joined = JSON.stringify(BUGGY_STRUCTURED);
    assert.doesNotMatch(joined, /rotational|night shifts/i);
    assert.doesNotMatch(joined, /fluent.*native|native.*fluent/i);
    assert.deepEqual(BUGGY_STRUCTURED.other_sections, []);
  });

  test('the FIXED response captures both sections verbatim under their own original headings', () => {
    const headings = FIXED_STRUCTURED.other_sections.map((s) => s.heading);
    assert.deepEqual(headings.sort(), ['LANGUAGES', 'SHIFT']);
    const shift = FIXED_STRUCTURED.other_sections.find((s) => s.heading === 'SHIFT')!;
    assert.deepEqual(shift.items, ['Flexible with rotational and night shifts']);
    const languages = FIXED_STRUCTURED.other_sections.find((s) => s.heading === 'LANGUAGES')!;
    assert.deepEqual(languages.items, ['English (fluent), Hindi (fluent), Telugu (native), Urdu']);
  });

  test('toSections() renders each other_sections entry as its own Section, heading taken verbatim from the data', () => {
    const sections = toSections(FIXED_STRUCTURED);
    const shiftSection = sections.find((s) => s.heading === 'SHIFT');
    const languagesSection = sections.find((s) => s.heading === 'LANGUAGES');
    assert.ok(shiftSection, 'SHIFT section missing from rendered output');
    assert.ok(languagesSection, 'LANGUAGES section missing from rendered output');
    assert.equal(shiftSection!.blocks[0].text, 'Flexible with rotational and night shifts');
  });

  test('capToTwoPages caps other_sections count/items but never drops the field entirely', () => {
    const manySection = {
      ...FIXED_STRUCTURED,
      other_sections: Array.from({ length: 5 }, (_, i) => ({ heading: `SECTION_${i}`, items: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] })),
    };
    const capped = capToTwoPages(manySection);
    assert.ok(capped.other_sections.length <= 3);
    assert.ok(capped.other_sections[0].items.length <= 6);
  });
});

describe('Bug 3 (Star of the Month duplication) — dedupeListedItemsFromBullets', () => {
  test('the BUGGY response really does have it in BOTH achievements and the Concentrix bullet', () => {
    const concentrix = BUGGY_STRUCTURED.experience.find((e) => e.company.includes('Concentrix'))!;
    assert.ok(concentrix.bullets.some((b) => b.includes('Star of the Month')));
    assert.ok(BUGGY_STRUCTURED.achievements.some((a) => a.includes('Star of the Month')));
  });

  test('dedupeListedItemsFromBullets removes it from the bullet, keeps achievements untouched — appears exactly once overall', () => {
    const fixed = dedupeListedItemsFromBullets(BUGGY_STRUCTURED);
    const concentrix = fixed.experience.find((e) => e.company.includes('Concentrix'))!;
    assert.ok(!concentrix.bullets.some((b) => b.includes('Star of the Month')));
    assert.equal(concentrix.bullets.length, 3);
    assert.deepEqual(fixed.achievements, BUGGY_STRUCTURED.achievements);
  });

  test('is a no-op on the already-fixed (real, live-reconfirmed) response — the strengthened prompt alone got it right this time, dedupe just confirms nothing is left to remove', () => {
    const concentrix = FIXED_STRUCTURED.experience.find((e) => e.company.includes('Concentrix'))!;
    assert.ok(!concentrix.bullets.some((b) => b.includes('Star of the Month')));
    const deduped = dedupeListedItemsFromBullets(FIXED_STRUCTURED);
    assert.deepEqual(deduped, FIXED_STRUCTURED);
  });

  test('never touches bullets unrelated to any achievement/certification', () => {
    const fixed = dedupeListedItemsFromBullets(BUGGY_STRUCTURED);
    const tele = fixed.experience.find((e) => e.company.includes('Teleperformance'))!;
    assert.equal(tele.bullets.length, 5); // untouched — nothing here duplicates an achievement
  });
});

describe('checkContentCoverage — the safety net', () => {
  test('flags a real gap on the BUGGY (pre-fix) structured output — SHIFT/LANGUAGES content is genuinely untraceable in it', () => {
    const gaps = checkContentCoverage(RESUME_TEXT, BUGGY_STRUCTURED);
    const flagsShift = gaps.some((g) => /rotational/i.test(g));
    const flagsLanguages = gaps.some((g) => /fluent/i.test(g));
    assert.ok(flagsShift, 'expected the SHIFT line to be flagged as a coverage gap');
    assert.ok(flagsLanguages, 'expected the LANGUAGES line to be flagged as a coverage gap');
  });

  test('reports no gap for those same lines on the FIXED structured output', () => {
    const gaps = checkContentCoverage(RESUME_TEXT, FIXED_STRUCTURED);
    assert.ok(!gaps.some((g) => /rotational/i.test(g)));
    assert.ok(!gaps.some((g) => /fluent/i.test(g)));
  });

  test('does not flag ordinary, well-covered lines as gaps (no false-positive flood)', () => {
    const gaps = checkContentCoverage(RESUME_TEXT, FIXED_STRUCTURED);
    assert.ok(!gaps.some((g) => /Handle inbound calls for a UK telecom client/i.test(g)));
    assert.ok(!gaps.some((g) => /Osmania University/i.test(g)));
  });

  test('returns [] for an empty resume rather than flagging everything', () => {
    const empty: RewrittenResume = {
      name: '',
      contact: '',
      headline: '',
      summary: '',
      skills: [],
      experience: [],
      projects: [],
      education: [],
      certifications: [],
      achievements: [],
      other_sections: [],
    };
    assert.deepEqual(checkContentCoverage(RESUME_TEXT, empty), []);
  });
});
