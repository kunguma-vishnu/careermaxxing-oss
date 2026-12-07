/**
 * Job Scan cover letter (added 2026-07-16, length/style requirements
 * tightened same day) — lib/ai.ts (validateCoverLetter, stripMarkdownSymbols,
 * MATCH_SYSTEM) and its consumers (app/api/scan/route.ts,
 * components/MatchResultView.tsx, components/HistoryClient.tsx).
 *
 * Responsibility of THIS file: prove the cover letter (a) is generated in the
 * SAME runMatch() call as the rest of the match — never a second AI request —
 * (b) never changes Job Scan's credit cost, (c) is validated defensively so a
 * malformed/mislengthed/generic-sounding block degrades to "no cover letter
 * shown" rather than breaking the match result, (d) the prompt actually
 * carries the final writing spec (120-160 target / 180 hard max / <=5 short
 * paragraphs / no paragraph over 2 sentences / evidence-backed trait /
 * upskilling mention / specific reason for applying / banned generic
 * phrases), and (e) old match rows / the copy UI are wired correctly.
 *
 * Pure-logic tests run the actual exported validator; everything about
 * "only one model call" / "still 1 credit" / "prompt contains X" / "copy
 * button exists" is a structural guard over the source, matching the pattern
 * already used in tests/credit-source.test.ts and tests/payment-attempt.test.ts
 * — this repo has no DOM/React/network test harness by design.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  validateCoverLetter,
  stripMarkdownSymbols,
  trimCoverLetterText,
  normalizeSignoffSpacing,
  normalizeCoverLetterSpacing,
  type CoverLetter,
} from '../lib/ai.ts';
import { CREDIT_COSTS } from '../lib/pricing.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

/** 113 body words / 128 full-letter words (with greeting+closing) — inside the current 120-160 target, mirrors lib/mockData.ts's demo letter. */
const GOOD_BODY =
  "I'm applying for the Backend Engineer role at Roku. I've spent the last few years building distributed systems in Java on AWS, most recently a payment reconciliation service that processes 350M+ transactions a day across multiple regions.\n\nI tend to obsess over correctness under load — the reconciliation service uses idempotent consumers and an append-only ledger because I couldn't accept a double-processed payment, even under retries or a partial outage.\n\nI recently earned my AWS Solutions Architect certification on my own time, mainly to push my infrastructure knowledge past what my day-to-day work required.\n\nRoku's device-scale streaming infrastructure is exactly the kind of high-throughput, latency-sensitive problem I want to keep working on next.";

function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function goodLetter(overrides: Partial<CoverLetter> = {}): unknown {
  return {
    greeting: 'Dear Hiring Manager,',
    body: GOOD_BODY,
    closing: "I'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu",
    full_text: `Dear Hiring Manager,\n\n${GOOD_BODY}\n\nI'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu`,
    ...overrides,
  };
}

describe('fixture sanity — GOOD_BODY reflects the current 120-160 word target', () => {
  test('the shared good-letter fixture lands inside the target range', () => {
    const letter = goodLetter() as CoverLetter;
    const words = wordCount(letter.full_text);
    assert.ok(words >= 120 && words <= 180, `expected 120-180 words, got ${words}`);
  });
});

describe('stripMarkdownSymbols', () => {
  test('removes bold/italic/heading/quote/code markers', () => {
    const out = stripMarkdownSymbols('**Dear** _Hiring_ #Manager > quoted `code`');
    assert.doesNotMatch(out, /[*_#>`]/);
  });

  test('removes fenced code blocks entirely', () => {
    const out = stripMarkdownSymbols('before ```const x = 1;``` after');
    assert.doesNotMatch(out, /```/);
    assert.match(out, /before/);
    assert.match(out, /after/);
  });

  test('collapses runs of extra whitespace left behind by stripping', () => {
    const out = stripMarkdownSymbols('a **  ** b');
    assert.doesNotMatch(out, /  /);
  });
});

describe('validateCoverLetter — length guardrails (target 120-160, hard max 180)', () => {
  test('a well-formed, on-target letter passes through, markdown-stripped', () => {
    const result = validateCoverLetter(goodLetter({ full_text: `**Dear Hiring Manager,**\n\n${GOOD_BODY}\n\nI'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu` }));
    assert.ok(result);
    assert.doesNotMatch(result!.full_text, /[*_#>`]/);
    assert.match(result!.full_text, /Roku/);
  });

  test('rejects near-empty/garbage body (well under the floor)', () => {
    const result = validateCoverLetter(goodLetter({ full_text: 'Dear Hiring Manager, I want this job. Sincerely, X' }));
    assert.equal(result, null);
  });

  test('does NOT flakily reject a letter a bit under the 120-160 target (generous floor, not exactly 120)', () => {
    const shortButReal =
      "Dear Hiring Manager,\n\nI'm applying for the Backend Engineer role at Roku. I've built distributed systems in Java on AWS, most recently a payment reconciliation service processing 350M+ transactions a day, where I obsess over correctness under load — every consumer is idempotent because a double-processed payment isn't acceptable, even under retries. I recently earned an AWS Solutions Architect certification on my own time to deepen my infrastructure knowledge, and Roku's device-scale streaming infrastructure is exactly the kind of high-throughput problem I want to work on next.\n\nSincerely,\nKunguma Vishnu";
    const words = wordCount(shortButReal);
    assert.ok(words >= 60 && words < 120, `fixture should be between the floor (60) and the target (120) for this test to be meaningful, got ${words}`);
    const result = validateCoverLetter(goodLetter({ full_text: shortButReal }));
    assert.ok(result, 'a genuine letter a little short of the 120-word target should still be accepted');
  });

  test('omits (never trims) a letter so far over length that trimming would gut it', () => {
    const tooLong = Array(300).fill('word').join(' ');
    const result = validateCoverLetter(goodLetter({ full_text: `Dear Hiring Manager,\n\n${tooLong}\n\nSincerely,\nKunguma Vishnu` }));
    assert.equal(result, null);
  });

  test('deterministically TRIMS (does not reject) a letter modestly over the 180 hard max, down to <= 180 words', () => {
    const slightlyOver = Array(190).fill('word').join(' ');
    const result = validateCoverLetter(goodLetter({ full_text: `Dear Hiring Manager,\n\n${slightlyOver}\n\nSincerely,\nKunguma Vishnu` }));
    assert.ok(result, 'a letter modestly over 180 words should be trimmed, not silently dropped');
    assert.ok(wordCount(result!.full_text) <= 180, `trimmed letter should be <= 180 words, got ${wordCount(result!.full_text)}`);
  });

  test('a trimmed letter still ends with the original sign-off (closing paragraph preserved)', () => {
    const slightlyOver = Array(190).fill('word').join(' ');
    const result = validateCoverLetter(goodLetter({ full_text: `Dear Hiring Manager,\n\n${slightlyOver}\n\nSincerely,\nKunguma Vishnu` }));
    assert.ok(result);
    assert.match(result!.full_text, /Sincerely,\nKunguma Vishnu$/);
    assert.match(result!.full_text, /^Dear Hiring Manager,/);
  });
});

describe('trimCoverLetterText — deterministic, paragraph-safe trimming', () => {
  test('returns the text unchanged in spirit — greeting, some body, and closing — under the word budget', () => {
    const text = 'Greeting line.\n\nFirst body paragraph here.\n\nSecond body paragraph here.\n\nClosing,\nName';
    const trimmed = trimCoverLetterText(text, 100);
    assert.ok(trimmed);
    assert.match(trimmed!, /^Greeting line\./);
    assert.match(trimmed!, /Closing,\nName$/);
  });

  test('drops later body paragraphs first to fit the budget, keeping greeting + closing', () => {
    const text = [
      'Dear Hiring Manager,',
      Array(20).fill('alpha').join(' '),
      Array(20).fill('beta').join(' '),
      Array(20).fill('gamma').join(' '),
      'Sincerely,\nName',
    ].join('\n\n');
    // Budget only large enough for greeting + one body paragraph + closing.
    const trimmed = trimCoverLetterText(text, 30);
    assert.ok(trimmed);
    assert.match(trimmed!, /^Dear Hiring Manager,/);
    assert.match(trimmed!, /Sincerely,\nName$/);
    assert.doesNotMatch(trimmed!, /gamma/, 'later paragraphs should be dropped before earlier ones');
  });

  test('returns null when even the greeting + closing alone exceed the budget (nothing safe to keep)', () => {
    const text = `${Array(50).fill('word').join(' ')}\n\nSincerely,\n${Array(50).fill('name').join(' ')}`;
    assert.equal(trimCoverLetterText(text, 10), null);
  });

  test('returns null for unstructured text (no paragraph breaks to trim safely)', () => {
    assert.equal(trimCoverLetterText('one giant paragraph with no breaks at all', 3), null);
  });
});

describe('no second corrective LLM call — trimming is pure, local code', () => {
  test('validateCoverLetter and trimCoverLetterText never call the model layer', () => {
    const src = readSrc('../lib/ai.ts');
    const start = src.indexOf('export function trimCoverLetterText');
    const end = src.indexOf('// ---- target-fit');
    const region = src.slice(start, end);
    assert.ok(region.length > 0, 'expected to find the trim/validate region');
    assert.doesNotMatch(region, /\bcomplete\(|\bwithAIRetry\(/);
  });
});

describe('validateCoverLetter — grounded-writing / anti-generic rules', () => {
  test('rejects a bracketed placeholder like "[Hiring Manager Name]"', () => {
    const result = validateCoverLetter(
      goodLetter({
        greeting: 'Dear [Hiring Manager Name],',
        full_text: `Dear [Hiring Manager Name],\n\n${GOOD_BODY}\n\nSincerely,\nKunguma Vishnu`,
      })
    );
    assert.equal(result, null);
  });

  for (const phrase of [
    'I am excited to apply for this role.',
    'I have a real passion for innovation.',
    'I would be a valuable asset to your team.',
    'I look forward to helping contribute to your success.',
    'I bring strong skills and knowledge to this role.',
    'I believe I am a great fit for this position.',
  ]) {
    test(`rejects a letter containing the banned generic phrase: "${phrase}"`, () => {
      const result = validateCoverLetter(goodLetter({ full_text: `Dear Hiring Manager,\n\n${GOOD_BODY} ${phrase}\n\nSincerely,\nKunguma Vishnu` }));
      assert.equal(result, null);
    });
  }

  test('a genuine letter containing none of the banned phrases is accepted', () => {
    assert.ok(validateCoverLetter(goodLetter()));
  });

  test('rejects non-object input', () => {
    assert.equal(validateCoverLetter(null), null);
    assert.equal(validateCoverLetter(undefined), null);
    assert.equal(validateCoverLetter('a string'), null);
    assert.equal(validateCoverLetter(42), null);
  });

  test('rejects an object missing required string fields', () => {
    assert.equal(validateCoverLetter({ greeting: 'Dear Hiring Manager,' }), null);
    assert.equal(validateCoverLetter({ ...goodLetter(), full_text: undefined }), null);
  });

  test('(malformed optional field) a broken cover_letter never throws — always null, never an exception', () => {
    assert.doesNotThrow(() => validateCoverLetter({ full_text: 123 }));
    assert.doesNotThrow(() => validateCoverLetter([1, 2, 3]));
  });
});

describe('MATCH_SYSTEM carries the final writing spec — prompt-content guards', () => {
  const src = readSrc('../lib/ai.ts');

  test('states the 120-160 word target and the 180 hard maximum', () => {
    assert.match(src, /120-160 words/);
    assert.match(src, /HARD MAXIMUM 180 words/);
  });

  test('states the paragraph-structure limits', () => {
    assert.match(src, /at most 5 short paragraphs/i);
    assert.match(src, /[Nn]o paragraph.*2 sentences/);
  });

  test('requires one evidence-backed personality trait', () => {
    assert.match(src, /evidence-backed personality trait/);
  });

  test('requires mentioning relevant personal learning/upskilling from the resume', () => {
    assert.match(src, /(personal )?learning, upskilling/i);
  });

  test('requires one specific reason for applying to the company/team', () => {
    assert.match(src, /specific.*reason for applying/i);
  });

  test('explicitly lists the banned generic-AI phrases', () => {
    for (const phrase of [
      'I am excited to apply',
      'passion for innovation',
      'valuable asset',
      'contribute to your success',
      'skills and knowledge',
      'I believe I am a great fit',
    ]) {
      assert.ok(src.includes(phrase), `expected MATCH_SYSTEM to name-check the banned phrase: "${phrase}"`);
    }
  });

  test('requires a transition narrative when the candidate\'s domain differs from the target role', () => {
    assert.match(src, /transition narrative/i);
  });
});

describe('cover-letter upskilling wording (revised 2026-07-17) — deliberate, role-targeted, evidence-backed', () => {
  const src = readSrc('../lib/ai.ts');

  test('frames upskilling as DELIBERATE preparation for the target role, not a narrow retelling of one old project', () => {
    assert.match(src, /DELIBERATE preparation for THIS role/);
    assert.match(src, /deliberately upskilled in the modern technologies\/skills this role requires/);
  });

  test('carries the example phrasing style from the spec ("I have deliberately upskilled...")', () => {
    assert.match(src, /I have deliberately upskilled in the modern technologies this role requires/);
  });

  test('explicitly discourages the old narrow style ("my experience developing X has prepared me")', () => {
    assert.match(src, /avoid narrow phrasing like "my experience developing X has prepared me to contribute to Y"/);
  });

  test('requires skills to be ones the resume\\/profile\\/completed learning evidence actually supports — no unsupported technologies', () => {
    assert.match(src, /only the specific skills the resume\/profile\/completed learning evidence actually supports/);
  });

  test('still no second model call — this is prompt-text only, no new validator or fetch introduced', () => {
    assert.doesNotMatch(src, /runCoverLetterUpskilling|generateUpskilling/);
  });
});

describe('cover letter is generated for every match at 50% or above (not gated to 75%+)', () => {
  test('MATCH_SYSTEM states the 50% threshold explicitly for cover_letter', () => {
    const src = readSrc('../lib/ai.ts');
    assert.match(src, /ONLY when current_evidence_score is 50 or above/);
  });

  test('applyMatchBandPolicy includes cover_letter at viable (50-74%), not just strong\\/apply_now', async () => {
    const { applyMatchBandPolicy } = await import('../lib/ai.ts');
    const letter = { greeting: 'g', body: 'b', closing: 'c', full_text: 'f' };
    const result = applyMatchBandPolicy(
      {
        match_score: 60,
        bullets: [],
        bullet_improvements: [],
        cover_letter: letter,
        target_fit_analysis: null,
        proof_assignments: [],
        project_transformations: [],
        resume_positioning_potential: 70,
        capability_potential_after_proof: 80,
      },
      'viable'
    );
    assert.deepEqual(result.cover_letter, letter);
  });
});

describe('one model call, one credit — structural guards on app/api/scan/route.ts', () => {
  const src = readSrc('../app/api/scan/route.ts');

  test('runMatch is called exactly once (no second AI call for the cover letter)', () => {
    const matches = src.match(/\bawait runMatch\(/g) ?? [];
    assert.equal(matches.length, 1, 'expected exactly one `await runMatch(` call site');
  });

  test('no separate cover-letter-generation function is imported or called', () => {
    assert.doesNotMatch(src, /runCoverLetter|generateCoverLetter/);
  });

  test('the route spends CREDIT_COSTS.match, not a new/separate cost constant', () => {
    assert.match(src, /spend_credits.*CREDIT_COSTS\.match/s);
    assert.doesNotMatch(src, /cover_letter.*CREDIT_COSTS/i);
  });

  test('Job Scan is still exactly 1 credit', () => {
    assert.equal(CREDIT_COSTS.match, 1);
  });

  test('cover_letter is threaded into the same analysis blob that is stored and returned', () => {
    assert.match(src, /cover_letter:\s*result\.cover_letter/);
  });
});

describe('old match rows and malformed cover letters degrade gracefully', () => {
  test('MatchRow.analysis.cover_letter is optional in HistoryClient (old rows have none)', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /cover_letter\?:\s*CoverLetter/);
  });

  test('MatchResultView only renders the cover letter section when present', () => {
    const src = readSrc('../components/MatchResultView.tsx');
    assert.match(src, /result\.cover_letter\s*&&/);
  });
});

describe('copy UI', () => {
  const src = readSrc('../components/MatchResultView.tsx');

  test('the cover letter section has a clipboard-copy affordance', () => {
    assert.match(src, /navigator\.clipboard\.writeText/);
    // Renamed CoverLetterSection -> CoverLetterCard as part of the Job
    // Matching redesign (its own standalone collapsible card, id="cover"),
    // same underlying letter/copy behavior.
    assert.match(src, /CoverLetterCard/);
  });

  test('the letter text is rendered in an editable, selectable field', () => {
    assert.match(src, /<textarea/);
  });
});

describe('normalizeSignoffSpacing — sign-off separated from the preceding sentence', () => {
  test('inserts a blank line before a run-together sign-off', () => {
    const result = normalizeSignoffSpacing("I'd welcome the chance to talk through the details.\nSincerely,\nKunguma Vishnu");
    assert.equal(result, "I'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu");
  });

  test('is a no-op when the sign-off is already blank-line-separated', () => {
    const already = "I'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu";
    assert.equal(normalizeSignoffSpacing(already), already);
  });

  test('recognizes common sign-off words (Best regards, Regards, Thanks, etc.)', () => {
    for (const word of ['Best regards', 'Regards', 'Thanks', 'Warmly', 'Best']) {
      const result = normalizeSignoffSpacing(`See you soon.\n${word},\nName`);
      assert.match(result, /\n\n/, `expected a blank line inserted before "${word}," sign-off`);
    }
  });

  test('leaves text with no recognizable sign-off untouched, never mangling real content', () => {
    const noSignoff = 'This is just a closing sentence with no sign-off line at all.';
    assert.equal(normalizeSignoffSpacing(noSignoff), noSignoff);
  });

  test('never throws on a single-line or empty closing', () => {
    assert.doesNotThrow(() => normalizeSignoffSpacing('Name'));
    assert.doesNotThrow(() => normalizeSignoffSpacing(''));
  });
});

describe('normalizeCoverLetterSpacing — guaranteed blank lines at greeting/body/closing boundaries', () => {
  test('inserts a blank line after the greeting when the model ran it into the body', () => {
    const closing = 'Sincerely,\nName';
    const fullText = `Dear Hiring Manager,\nSome body text here.\n\n${closing}`;
    const result = normalizeCoverLetterSpacing(fullText, 'Dear Hiring Manager,', closing, closing);
    assert.match(result, /^Dear Hiring Manager,\n\nSome body text/);
  });

  test('inserts a blank line before the closing when the model ran it into the body', () => {
    const closing = 'Sincerely,\nName';
    const fullText = `Dear Hiring Manager,\n\nSome body text here.${closing}`;
    const result = normalizeCoverLetterSpacing(fullText, 'Dear Hiring Manager,', closing, closing);
    assert.match(result, /Some body text here\.\n\nSincerely,\nName$/);
  });

  test('collapses 3+ consecutive newlines down to exactly one blank line', () => {
    const closing = 'Sincerely,\nName';
    const fullText = `Dear Hiring Manager,\n\n\n\nBody.\n\n\n${closing}`;
    const result = normalizeCoverLetterSpacing(fullText, 'Dear Hiring Manager,', closing, closing);
    assert.doesNotMatch(result, /\n{3,}/);
  });

  test('is a no-op on text that is already correctly spaced', () => {
    const closing = 'Sincerely,\nName';
    const fullText = `Dear Hiring Manager,\n\nBody paragraph one.\n\nBody paragraph two.\n\n${closing}`;
    const result = normalizeCoverLetterSpacing(fullText, 'Dear Hiring Manager,', closing, closing);
    assert.equal(result, fullText);
  });

  test('never throws when the greeting/closing do not appear verbatim in the text (defensive no-op)', () => {
    assert.doesNotThrow(() => normalizeCoverLetterSpacing('unrelated text', 'Dear Hiring Manager,', 'Sincerely,\nName', 'Sincerely,\nName'));
  });
});

describe('validateCoverLetter — the accepted letter always has guaranteed blank-line structure (never one continuous block)', () => {
  test('a letter where the model ran the greeting into the body is still returned with a blank line separating them', () => {
    const runTogetherFullText = `Dear Hiring Manager,\n${GOOD_BODY}\n\nI'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu`;
    const result = validateCoverLetter(
      goodLetter({ greeting: 'Dear Hiring Manager,', full_text: runTogetherFullText })
    );
    assert.ok(result);
    assert.match(result!.full_text, /^Dear Hiring Manager,\n\n/, 'greeting must be blank-line separated from the body, even if the model ran them together');
  });

  test('greeting, body, and closing/sign-off are each their own blank-line-separated block in the final output', () => {
    const result = validateCoverLetter(goodLetter());
    assert.ok(result);
    const paragraphs = result!.full_text.split(/\n{2,}/).filter(Boolean);
    // At minimum: greeting, at least one body paragraph, and a closing block — never collapsed into one.
    assert.ok(paragraphs.length >= 3, `expected at least 3 blank-line-separated blocks (greeting/body/closing), got ${paragraphs.length}`);
    assert.equal(paragraphs[0], 'Dear Hiring Manager,');
    assert.match(paragraphs[paragraphs.length - 1], /Sincerely,\nKunguma Vishnu$/);
  });

  test('blank lines are never counted as words toward the 120-160/180 target', () => {
    const withExtraBlankLines = goodLetter({
      full_text: `Dear Hiring Manager,\n\n\n\n${GOOD_BODY}\n\n\n\nI'd welcome the chance to talk through the details.\n\nSincerely,\nKunguma Vishnu`,
    });
    const result = validateCoverLetter(withExtraBlankLines);
    assert.ok(result);
    const words = wordCount(result!.full_text);
    // Should match the same count as the tightly-spaced fixture — extra blank lines contribute zero words either way.
    const tight = validateCoverLetter(goodLetter());
    assert.equal(words, wordCount(tight!.full_text));
  });

  test('the returned `closing` field itself has the sign-off separated from the invite sentence', () => {
    const result = validateCoverLetter(
      goodLetter({ closing: "I'd welcome the chance to talk through the details.\nSincerely,\nKunguma Vishnu" })
    );
    assert.ok(result);
    assert.match(result!.closing, /\n\nSincerely,\nKunguma Vishnu$/);
  });

  test('a trimmed (over-180-word) letter still preserves guaranteed greeting/closing spacing', () => {
    const slightlyOver = Array(190).fill('word').join(' ');
    const result = validateCoverLetter(goodLetter({ full_text: `Dear Hiring Manager,\n\n${slightlyOver}\n\nSincerely,\nKunguma Vishnu` }));
    assert.ok(result);
    assert.match(result!.full_text, /^Dear Hiring Manager,\n\n/);
    assert.match(result!.full_text, /\n\nSincerely,\nKunguma Vishnu$/);
  });
});

describe('MATCH_SYSTEM prompt — explicit paragraph-spacing instructions (defense in depth)', () => {
  const src = readSrc('../lib/ai.ts');

  test('instructs blank-line separation between body paragraphs', () => {
    assert.match(src, /separate every distinct paragraph inside "body" with a full blank line/);
  });

  test('instructs blank-line separation between the closing sentence and the sign-off', () => {
    assert.match(src, /separate the invite-to-next-steps sentence from the sign-off.*blank line/);
  });

  test('instructs full_text to separate greeting/body/closing with blank lines, never one dense block', () => {
    assert.match(src, /never one dense run-on block/);
  });
});
