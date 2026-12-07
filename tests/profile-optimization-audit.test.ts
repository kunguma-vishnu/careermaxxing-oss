/**
 * LinkedIn + Job Portals content generated inside Profile Analysis (added
 * 2026-07-16) — lib/ai.ts (validateAuditProfileOptimizations, AUDIT_SYSTEM),
 * app/api/audit/route.ts, components/ProfileClient.tsx, components/ProfileExtras.tsx.
 *
 * Responsibility of THIS file: prove profile_optimizations (a) comes out of
 * the SAME runAudit() call as the rest of the audit — the standalone
 * runLinkedInOptimize/runPortalsOptimize calls are no longer wired to any
 * live call site — (b) never changes the audit's credit cost, (c) upserts
 * both platforms atomically on every successful audit, (d) degrades safely
 * (never destroys the audit) when malformed, and (e) the UI no longer offers
 * a way to trigger AI from these tabs.
 *
 * Pure-logic tests run the actual exported validator; everything else is a
 * structural guard over the source, matching tests/credit-source.test.ts and
 * tests/cover-letter.test.ts — this repo has no DOM/network test harness.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateAuditProfileOptimizations } from '../lib/ai.ts';
import { CREDIT_COSTS } from '../lib/pricing.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

function goodLinkedIn() {
  return {
    headline: 'Senior Backend Engineer | Java, AWS, Kafka',
    about: 'I build backend systems at scale.',
    experience: [{ company: 'Acme', role: 'Engineer', description: 'Built things.' }],
    skills: ['Java', 'AWS'],
    featured: ['A write-up'],
  };
}
function goodPortals() {
  return {
    naukri: {
      resume_headline: 'Senior Backend Engineer – Java, AWS, Kafka',
      key_skills: ['Java', 'AWS'],
      profile_summary: 'Senior backend engineer.',
      projects: [{ name: 'Reconciliation service', description: 'Processes payments.' }],
    },
    indeed: {
      headline: 'Senior Backend Engineer',
      summary: 'Senior backend engineer.',
      skills: ['Java'],
      experience: [{ company: 'Acme', role: 'Engineer', description: 'Built things.' }],
    },
  };
}

describe('validateAuditProfileOptimizations — pure validation', () => {
  test('a fully valid block passes through with both sections intact', () => {
    const result = validateAuditProfileOptimizations({ linkedin: goodLinkedIn(), portals: goodPortals() });
    assert.ok(result);
    assert.equal(result!.linkedin.headline, goodLinkedIn().headline);
    assert.equal(result!.portals.naukri.resume_headline, goodPortals().naukri.resume_headline);
  });

  test('enforces LinkedIn platform hard limits (headline 220, about 2600)', () => {
    const result = validateAuditProfileOptimizations({
      linkedin: { ...goodLinkedIn(), headline: 'x'.repeat(300), about: 'y'.repeat(3000) },
      portals: goodPortals(),
    });
    assert.ok(result);
    assert.equal(result!.linkedin.headline.length, 220);
    assert.equal(result!.linkedin.about.length, 2600);
  });

  test('enforces Naukri resume_headline hard limit (250 chars)', () => {
    const result = validateAuditProfileOptimizations({
      linkedin: goodLinkedIn(),
      portals: { ...goodPortals(), naukri: { ...goodPortals().naukri, resume_headline: 'z'.repeat(400) } },
    });
    assert.ok(result);
    assert.equal(result!.portals.naukri.resume_headline.length, 250);
  });

  test('all-or-nothing: valid linkedin + malformed portals rejects the WHOLE block', () => {
    const result = validateAuditProfileOptimizations({ linkedin: goodLinkedIn(), portals: { naukri: {} } });
    assert.equal(result, null);
  });

  test('all-or-nothing: malformed linkedin + valid portals rejects the WHOLE block', () => {
    const result = validateAuditProfileOptimizations({ linkedin: { headline: '' }, portals: goodPortals() });
    assert.equal(result, null);
  });

  test('(malformed optional field does not destroy the audit) never throws on garbage input', () => {
    assert.doesNotThrow(() => validateAuditProfileOptimizations(null));
    assert.doesNotThrow(() => validateAuditProfileOptimizations(undefined));
    assert.doesNotThrow(() => validateAuditProfileOptimizations('garbage'));
    assert.doesNotThrow(() => validateAuditProfileOptimizations({ linkedin: 1, portals: [] }));
    assert.equal(validateAuditProfileOptimizations('garbage'), null);
  });

  test('missing profile_optimizations entirely (audits from before this feature) resolves to null, not an error', () => {
    assert.equal(validateAuditProfileOptimizations(undefined), null);
  });
});

describe('generated in the same audit LLM request — structural guards', () => {
  const src = readSrc('../app/api/audit/route.ts');

  test('runAudit is called exactly once', () => {
    const matches = src.match(/runAudit\(/g) ?? [];
    assert.equal(matches.length, 1, 'expected exactly one runAudit( call site');
  });

  test('no separate runLinkedInOptimize/runPortalsOptimize call from this route', () => {
    assert.doesNotMatch(src, /runLinkedInOptimize\(|runPortalsOptimize\(/);
  });

  test('audit credit cost is unchanged', () => {
    assert.equal(CREDIT_COSTS.profile_analyze, 1);
    assert.match(src, /CREDIT_COSTS\.profile_analyze/);
  });

  test('a successful audit upserts profile_optimizations, guarded by presence (best-effort, never fails the audit response)', () => {
    assert.match(src, /if \(result\.profile_optimizations\)/);
    assert.match(src, /\.from\('profile_optimizations'\)\.upsert\(/);
  });

  test('every new audit REFRESHES (overwrites) the stored content — single row per user, not append-only', () => {
    assert.match(src, /onConflict:\s*'user_id'/);
  });
});

describe('no separate LinkedIn/portal model calls fire from the client anymore', () => {
  test('ProfileClient no longer POSTs to /api/profile-optimize after a successful audit', () => {
    const src = readSrc('../components/ProfileClient.tsx');
    assert.doesNotMatch(src, /\/api\/profile-optimize/);
  });
});

describe('Generate/Regenerate buttons removed; opening the tab does not invoke AI', () => {
  const src = readSrc('../components/ProfileExtras.tsx');
  // Scoped to LinkedInTab (the merged "Job Portal" tab — LinkedIn, Naukri,
  // Indeed and the static visibility tips all render from this one
  // component now) up to the next component. PortfolioTab is a different
  // feature further down the same file and, as of the free/paid
  // portfolio-action split, legitimately has its own unrelated "Regenerate
  // content" button — this guard is specifically about the old
  // LinkedIn/Portals buttons never coming back, not that literal string
  // appearing anywhere in the file.
  const linkedInTabSrc = src.match(/export function LinkedInTab[\s\S]*?(?=\nfunction SiteThumb)/)?.[0] ?? '';

  test('the old Generate/Regenerate button labels are gone', () => {
    assert.ok(linkedInTabSrc, 'expected to find the LinkedInTab source region');
    assert.doesNotMatch(linkedInTabSrc, /Generate my content|Regenerate content/);
  });

  test('there is no POST call inside the Job Portal tab\'s read hook (GET only)', () => {
    // usePo() is the only client-side caller of /api/profile-optimize now —
    // isolate its body and assert it contains no POST.
    const match = src.match(/function usePo\(\)[\s\S]*?\n}\n/);
    assert.ok(match, 'expected to find the usePo() function body');
    assert.doesNotMatch(match![0], /method:\s*['"]POST['"]/);
    assert.match(match![0], /fetch\('\/api\/profile-optimize'\)/);
  });

  test('old users with no saved content see an empty state directing them to re-run Profile Analysis', () => {
    assert.match(src, /EmptyOptimizeState/);
    assert.match(src, /run Profile Analysis/);
  });

  test('copy functionality is preserved (whole-card CopyCard/ExperienceRoleCard click-to-copy)', () => {
    assert.match(src, /<CopyCard/);
    assert.match(src, /<ExperienceRoleCard/);
  });
});

describe('existing entitlement rules unchanged', () => {
  test('the Job Portal tab still gates on the paid prop with PaidTeaser', () => {
    const src = readSrc('../components/ProfileExtras.tsx');
    assert.match(src, /export function LinkedInTab\(\{\s*paid,\s*header,\s*technicalBreakdown,\s*rawText,?\s*\}: \{/);
    assert.match(src, /if \(!paid\)[\s\S]{0,80}<PaidTeaser/);
  });

  test('GET /api/profile-optimize still computes paid via isEntitled (untouched)', () => {
    const src = readSrc('../app/api/profile-optimize/route.ts');
    assert.match(src, /isEntitled\(profile\)/);
  });
});
