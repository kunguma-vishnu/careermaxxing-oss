/**
 * Repeat-analysis guard + system-generated resume signatures (2026-07-25):
 * lib/resumeSignature.ts, app/api/audit/route.ts, app/api/rewrite/route.ts,
 * app/api/resume/from-rewrite/route.ts,
 * supabase/2026-07-25-repeat-analysis-guard.sql.
 *
 * Responsibility of THIS file:
 *  (a) the signature is stable across cosmetic re-encodings (bullet glyphs,
 *      whitespace, smart quotes, case) and changes on real content changes;
 *  (b) the "update profile from this resume" path is exact: the canonical
 *      text written to resumes.raw_text hashes to the stored signature;
 *  (c) the EXPORT ROUND-TRIP matrix is what we claim: render the resume to
 *      DOCX/PDF with each template, re-extract it the same way the upload
 *      route does, and check whether the signature still matches. Documented
 *      results (asserted below so a silent behavior change is caught):
 *        - DOCX classic:   MATCH (free short-circuit)
 *        - DOCX compact:   MATCH
 *        - DOCX two-column (modern): NO MATCH — table cells extract rail-first,
 *          reordering sections; falls through to the Part-3 always-blocked repeat notice.
 *        - PDF classic:    MATCH (requires the inline-bullet-glyph pre-pass
 *          in computeTextSignature — unpdf keeps '•' mid-line)
 *        - PDF compact:    MATCH
 *        - PDF two-column: NO MATCH (same section-reorder cause as DOCX)
 *  (d) structural guards over the route sources (this repo's established
 *      no-network-harness pattern, see tests/credit-source.test.ts):
 *      the audit route runs both hash checks before any credit spend, and
 *      the from-rewrite route never touches AI or credits.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  rewrittenResumeToPlainText,
  computeTextSignature,
  computeResumeSignature,
} from '../lib/resumeSignature.ts';
import { renderDocx } from '../lib/export/docx.ts';
import { renderPdf } from '../lib/export/pdf.tsx';
import { TEMPLATES } from '../lib/export/templates.ts';
import type { RewrittenResume } from '../lib/ai.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const auditRouteSrc = readFileSync(join(root, 'app/api/audit/route.ts'), 'utf8');
const rewriteRouteSrc = readFileSync(join(root, 'app/api/rewrite/route.ts'), 'utf8');
const fromRewriteRouteSrc = readFileSync(join(root, 'app/api/resume/from-rewrite/route.ts'), 'utf8');

/** Mirror of app/api/resume/route.ts's private cleanExtractedText — the
 *  round-trip must simulate the REAL upload pipeline, not a friendlier one. */
function cleanExtractedText(raw: string): string {
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[-]/g, '')
    .replace(/�/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

const fixture: RewrittenResume = {
  name: 'Anita Rao',
  contact: 'anita.rao@example.com | +91 90000 00000 | Bengaluru | linkedin.com/in/anitarao',
  headline: 'Backend Engineer — Distributed Systems',
  summary:
    'Backend engineer with 4 years of experience building payment and ledger services. Cut settlement latency by 38% and led the migration of 12 services to event-driven architecture.',
  skills: [
    { category: 'Languages', items: ['Go', 'Python', 'SQL'] },
    { category: 'Infrastructure', items: ['Kubernetes', 'Kafka', 'Postgres'] },
  ],
  experience: [
    {
      company: 'Finlay Systems',
      role: 'Senior Backend Engineer',
      dates: 'Jan 2023 – Present',
      bullets: [
        'Designed an idempotent settlement pipeline processing 2M transactions/day.',
        'Reduced p99 API latency from 900ms to 210ms via query and cache tuning.',
      ],
    },
    {
      company: 'Cartwheel',
      role: 'Backend Engineer',
      dates: '2021 – 2023',
      bullets: ['Built the order-reconciliation service used by 40+ merchants.'],
    },
  ],
  projects: [
    { name: 'LedgerLite', tech: 'Go, Postgres', bullets: ['Open-source double-entry ledger with 1.2k stars.'] },
  ],
  education: [{ degree: 'B.E. Computer Science', school: 'RV College of Engineering', year: '2021' }],
  certifications: ['CKA — Certified Kubernetes Administrator'],
};

describe('signature stability (cosmetic re-encodings)', () => {
  const canonical = rewrittenResumeToPlainText(fixture);

  test('re-styled bullets, whitespace, and smart punctuation hash identically', () => {
    const restyled = canonical
      .split('\n')
      .map((line) => (line.startsWith('- ') ? `  •  ${line.slice(2)}` : line))
      .join('\r\n')
      .replace(/'/g, '’')
      .replace(/—/g, '–')
      .replace(/  +/g, ' ')
      .toUpperCase();
    assert.equal(computeTextSignature(restyled), computeTextSignature(canonical));
  });

  test('inline bullet glyphs (PDF-extraction shape) hash identically', () => {
    // unpdf returns list bullets mid-line, not at line starts — the exact
    // failure the INLINE_BULLET_GLYPHS pre-pass exists for.
    const inline = canonical.replace(/\n- /g, ' • ');
    assert.equal(computeTextSignature(inline), computeTextSignature(canonical));
  });

  test('a real content change produces a different hash', () => {
    const changed = canonical.replace('38%', '39%');
    assert.notEqual(computeTextSignature(changed), computeTextSignature(canonical));
  });

  test('a dash is NOT treated as an inline bullet glyph', () => {
    // '2021 - 2023' vs '2021 2023' is a real content difference.
    const dashless = canonical.replace('2021 – 2023', '2021 2023');
    assert.notEqual(computeTextSignature(dashless), computeTextSignature(canonical));
  });
});

describe('update-profile path exactness', () => {
  test('canonical text written by from-rewrite hashes to the stored signature', () => {
    assert.equal(computeTextSignature(rewrittenResumeToPlainText(fixture)), computeResumeSignature(fixture));
  });

  test('from-rewrite route inserts exactly rewrittenResumeToPlainText output', () => {
    assert.match(fromRewriteRouteSrc, /rewrittenResumeToPlainText\(content\)/);
    assert.match(fromRewriteRouteSrc, /raw_text: rawText/);
  });
});

describe('export round-trip matrix (the documented match/fall-through behavior)', () => {
  // Expected signature-match results per template/format — see file header.
  const expected: Record<string, { docx: boolean; pdf: boolean }> = {
    classic: { docx: true, pdf: true },
    modern: { docx: false, pdf: false }, // two-column: rail-first extraction reorders sections
    compact: { docx: true, pdf: true },
  };

  for (const t of Object.values(TEMPLATES)) {
    test(`DOCX [${t.id}] round-trip ${expected[t.id].docx ? 'matches (free short-circuit)' : 'falls through to the always-blocked repeat notice'}`, async () => {
      const mammoth = await import('mammoth');
      const buffer = await renderDocx(fixture, t);
      const { value } = await mammoth.extractRawText({ buffer });
      const extractedSig = computeTextSignature(cleanExtractedText(value));
      assert.equal(extractedSig === computeResumeSignature(fixture), expected[t.id].docx);
    });

    test(`PDF [${t.id}] round-trip ${expected[t.id].pdf ? 'matches (free short-circuit)' : 'falls through to the always-blocked repeat notice'}`, async () => {
      const { extractText, getDocumentProxy } = await import('unpdf');
      const buffer = await renderPdf(fixture, t);
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const result = await extractText(pdf, { mergePages: true });
      const extractedSig = computeTextSignature(cleanExtractedText(result.text));
      assert.equal(extractedSig === computeResumeSignature(fixture), expected[t.id].pdf);
    });
  }
});

describe('structural guards over the routes', () => {
  test('audit route runs both hash checks BEFORE the pending lock and credit spend', () => {
    const signatureCheck = auditRouteSrc.indexOf("from('resume_rewrites')");
    const repeatCheck = auditRouteSrc.indexOf("'repeat_analysis'");
    const pendingLock = auditRouteSrc.indexOf("status: 'pending'");
    const spend = auditRouteSrc.indexOf("rpc('spend_credits'");
    assert.ok(signatureCheck > 0 && repeatCheck > 0 && pendingLock > 0 && spend > 0);
    assert.ok(signatureCheck < pendingLock, 'signature check must precede the pending lock');
    assert.ok(repeatCheck < pendingLock, 'repeat block must precede the pending lock');
    assert.ok(pendingLock < spend, 'pending lock still precedes the spend (unchanged ordering)');
  });

  test('audit route: both lookups use selectSingleWithRetry (no swallowed-error mischarge)', () => {
    assert.match(auditRouteSrc, /selectSingleWithRetry/);
    assert.match(auditRouteSrc, /audit system-resume signature lookup/);
    assert.match(auditRouteSrc, /audit repeat-analysis lookup/);
  });

  test('audit route: demo resumes skip both checks entirely', () => {
    assert.match(auditRouteSrc, /demo \? null : computeTextSignature\(resume\.raw_text\)/);
  });

  test('audit route: a detected repeat is ALWAYS blocked — no confirm_repeat override exists (2026-07-25 removal)', () => {
    // The route's doc comment mentions "confirm_repeat" in prose (explaining
    // it was removed and must not return) — assert no CODE reference reads
    // or branches on it, not that the substring never appears anywhere.
    assert.doesNotMatch(auditRouteSrc, /body\?\.confirm_repeat/);
    assert.doesNotMatch(auditRouteSrc, /confirmRepeat/);
    assert.doesNotMatch(auditRouteSrc, /confirm_repeat === true/);
    // The repeat branch must be an unconditional `if (prior?.content)` with
    // no boolean flag gating whether it runs.
    const repeatIdx = auditRouteSrc.indexOf("error: 'repeat_analysis'");
    const before = auditRouteSrc.slice(Math.max(0, repeatIdx - 300), repeatIdx);
    assert.match(before, /if \(prior\?\.content\) \{/);
  });

  test('rewrite route writes the signature on create, regenerate, and manual PATCH edits', () => {
    const writes = rewriteRouteSrc.match(/content_hash/g) ?? [];
    assert.ok(writes.length >= 4, `expected content_hash on all write paths, found ${writes.length}`);
    assert.match(rewriteRouteSrc, /computeResumeSignature\(content\)/); // PATCH
    assert.match(rewriteRouteSrc, /computeResumeSignature\(rewritten\)/); // POST
  });

  test('from-rewrite route is a pure data copy: no AI, no credits', () => {
    assert.doesNotMatch(fromRewriteRouteSrc, /spend_credits|refund_credits|runRewrite|runAudit|runTargetStateResume/);
    // Only a type import from lib/ai is allowed.
    assert.match(fromRewriteRouteSrc, /import type \{ RewrittenResume \} from '@\/lib\/ai'/);
    assert.doesNotMatch(fromRewriteRouteSrc, /^import \{[^}]*\} from '@\/lib\/ai'/m);
  });
});

describe('post-optimization flow (2026-07-25 bug-report fixes: stale dashboard + banner lost on reload)', () => {
  const profileClientSrc = readFileSync(join(root, 'components/ProfileClient.tsx'), 'utf8');
  const profilePageSrc = readFileSync(join(root, 'app/profile/page.tsx'), 'utf8');

  test('adopting an update-profile resume immediately auto-runs the (free, short-circuiting) analysis', () => {
    const adoptStart = profileClientSrc.indexOf('function adoptCreatedResume(');
    assert.ok(adoptStart > -1);
    const adoptBody = profileClientSrc.slice(adoptStart, adoptStart + 800);
    assert.match(adoptBody, /run\(row\.id, row\.filename, \{ auto: true \}\)/);
  });

  test('the auto-run is tracked separately, keeping analyze_clicked a real-click metric', () => {
    assert.match(profileClientSrc, /analyze_auto_after_profile_update/);
  });

  test('the profile page derives the system-resume banner server-side so it survives reloads', () => {
    assert.match(profilePageSrc, /computeTextSignature\(latestResume\.raw_text\)/);
    assert.match(profilePageSrc, /initialSystemNotice=\{systemNotice\}/);
    // Best-effort: a lookup failure (e.g. migration not applied) must degrade
    // to "no banner", never a thrown/broken page — so no .single(), and the
    // notice starts null.
    assert.match(profilePageSrc, /systemNotice: \{ generatedAt: string; kind: 'audit' \| 'match' \} \| null = null/);
    assert.doesNotMatch(profilePageSrc.slice(profilePageSrc.indexOf("from('resume_rewrites')")), /\.single\(\)/);
  });

  test('the server-side banner check is read-only: no AI import, no credit RPCs in the page', () => {
    assert.doesNotMatch(profilePageSrc, /spend_credits|refund_credits|runAudit|runRewrite/);
  });
});

describe('"potential" score suppressed on the signature short-circuit view only (2026-07-25 follow-up)', () => {
  // lib/dashboard.ts's potential formula always manufactures 6-16 points of
  // apparent upside by construction — contradicting the short-circuit
  // banner's "wording-level optimization is exhausted" message when both are
  // shown together. Fix is a single conditional in the ONE place the
  // score/potential pair renders (ProfileDashboard.tsx's sidebar "Score after
  // fixes" block) — the formula itself, and its two OTHER call sites
  // (the Overview action card, "Where You Stand"), are untouched.
  const dashboardSrc = readFileSync(join(root, 'components/ProfileDashboard.tsx'), 'utf8');
  const dashboardLibSrc = readFileSync(join(root, 'lib/dashboard.ts'), 'utf8');

  test('lib/dashboard.ts formula is byte-for-byte unchanged', () => {
    assert.match(
      dashboardLibSrc,
      /const potential = Math\.min\(100, Math\.max\(overall \+ 5, Math\.round\(overall \+ \(100 - overall\) \* 0\.6\)\)\);/
    );
  });

  test('the sidebar score/potential pair is gated on systemNotice — short-circuit copy vs the normal potential number', () => {
    // Anchored on the systemNotice conditional itself rather than a
    // fixed-size window after "Resume score" — the score card gained a
    // busy-state ring swap (2026-07-27) whose own `? (` / `) : (` sit
    // between the two, so both a byte-count window and a naive `) : (`
    // search became wrong. This slices the exact conditional instead.
    const scoreCardIdx = dashboardSrc.indexOf('Resume score');
    const condIdx = dashboardSrc.indexOf('{systemNotice ? (', scoreCardIdx);
    assert.ok(condIdx > -1, 'expected a systemNotice conditional in the score card');
    const region = dashboardSrc.slice(condIdx);
    assert.match(region.slice(0, 1800), /Wording ceiling reached/);
    // The short-circuit branch must not render a potential number; the
    // normal (else) branch must.
    const elseIdx = region.indexOf(') : (');
    const shortCircuitBranch = region.slice(0, elseIdx);
    const normalBranch = region.slice(elseIdx, elseIdx + 1200);
    assert.doesNotMatch(shortCircuitBranch, /d\.potential/);
    assert.match(normalBranch, /d\.potential/, 'the normal branch must still render d.potential');
  });

  test('the remaining d.potential call site (sidebar normal-branch reference) is NOT gated — unaffected on every screen', () => {
    // Was 2 (this sidebar "Score after fixes" reference + the Overview
    // "Next Steps" list's "Raise your score up to {d.potential}" line).
    // "Next Steps" (and "3 Issues Costing You Interviews") were removed
    // 2026-07-28 as redundant with ATS/Technical/Leadership Breakdown — its
    // d.potential reference went with it. This sidebar occurrence, tested
    // above by the systemNotice-gating tests, is the one that must remain.
    const occurrences = [...dashboardSrc.matchAll(/d\.potential/g)];
    assert.equal(occurrences.length, 1, 'expected exactly the sidebar normal-branch reference');
  });

  test('d.standPotential no longer appears anywhere — the "With improvements" summary was removed when Where You Stand moved to the sidebar', () => {
    // History: was 2 (sidebar "With improvements" row + the Executive
    // Summary "Opportunity" card), then 1 after the Opportunity card was
    // replaced by the deterministic ATS Breakdown panel (2026-07-27). Now 0:
    // 2026-07-28, Where You Stand moved into the persistent sidebar
    // (compact, under Resume health) and dropped the "With improvements"
    // callout to match that sidebar's terse style — its last standPotential/
    // standCurrent reference went with it, so both fields were also removed
    // from lib/dashboard.ts's Dashboard type (dead code, not used anywhere).
    const occurrences = dashboardSrc.match(/d\.standPotential/g) ?? [];
    assert.equal(occurrences.length, 0);
  });
});
