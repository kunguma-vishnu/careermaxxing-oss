/**
 * Five fixes (2026-07-26) — structural + functional guards.
 *
 * 1. LAYOUT: busy-label swaps ("Run the Match" → "Matching…") changed a
 *    trigger button's content width, and every LoadingBar sized to its
 *    button via the w-fit wrapper pattern shifted with it the instant
 *    loading started. components/StableButtonLabel.tsx stacks every label
 *    variant in one grid cell (invisible except the current one) so the
 *    button always reserves its widest variant's width. Pure CSS.
 * 2. TRANSFORMATIONS: on gemini-3.6-flash every generated
 *    project_transformation came back with future_resume_bullets silently
 *    empty — the field was never in the Gemini schema's `required`
 *    (constrained decoding treats non-required fields as freely omittable;
 *    the documented AUDIT_RESPONSE_SCHEMA bug class). NOT caused by the
 *    GAP CALIBRATION prompt change (schema byte-identical before/after it);
 *    surfaced by the 3.5→3.6 model bump. Fix: all three array fields join
 *    `required`, and the prompt says 1-2 bullets REQUIRED per
 *    transformation.
 * 3. /myroadmap LOADING: initial load showed a raw "Loading your roadmap…"
 *    text panel (now the same Spinner treatment as Job Matching's restore
 *    state), and navigate-away-return painted the idle intake form for one
 *    frame before the mount-attach effect set `busy` (now initialized from
 *    `initialGenerating`).
 * 5. RATE LIMIT: a real Gemini 429 on project-block generation was retried
 *    once after only 390ms (the generic 400ms-base jittered backoff) and
 *    then failed with a generic message, because the call's maxAttempts: 2
 *    (reasoned about DETERMINISTIC failures) also capped transient 429s.
 *    Fix: rate_limited failures get their own slower schedule (2s base,
 *    8s cap) and a raised 4-attempt budget regardless of a caller's lower
 *    cap; Google's RetryInfo retryDelay is parsed out of 429 bodies (the
 *    Retry-After header is routinely absent); the project-block route
 *    returns an honest 429 message for this category.
 *
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { AIError, parseGoogleRetryDelayMs } from '../lib/aiErrors';
import { withProviderRetry } from '../lib/aiRetry';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('1. StableButtonLabel — busy-label swaps never resize the trigger button or its LoadingBar', () => {
  const src = readSrc('../components/StableButtonLabel.tsx');

  test('every variant renders stacked in the same grid cell, invisible, nowrap — width is reserved for the widest', () => {
    assert.match(src, /variants\.map\(\(v\) => \(/);
    assert.match(src, /invisible col-start-1 row-start-1 whitespace-nowrap/);
    assert.match(src, /className="grid"/);
  });

  test('the visible label occupies the same cell and never wraps (wrapping would change height instead of width)', () => {
    assert.match(src, /<span className="col-start-1 row-start-1 whitespace-nowrap">\{current\}<\/span>/);
  });

  test('pure presentation — no state, no effects, no timers (item 4: zero timing impact)', () => {
    assert.doesNotMatch(src, /useState|useEffect|setTimeout|setInterval/);
  });

  const sites: Array<[string, string, number]> = [
    ['../components/JobMatching.tsx', 'Run the Match + Prepare me', 2],
    ['../components/roadmap/RoadmapOnboarding.tsx', 'Build/Rebuild my roadmap', 1],
    ['../components/roadmap/ProjectSprintBlocksView.tsx', 'Generate Days X–Y', 1],
    ['../components/RewritePanel.tsx', 'Create Optimized Resume + Regenerate + Save changes', 3],
    ['../components/ProfileExtras.tsx', 'Apply changes + Regenerate content + Create my portfolio', 3],
  ];
  for (const [rel, label, count] of sites) {
    test(`${rel.replace('../', '')}: ${label} use StableButtonLabel (${count} site${count === 1 ? '' : 's'})`, () => {
      const s = readSrc(rel);
      assert.match(s, /import StableButtonLabel from '@\/components\/StableButtonLabel'/);
      const uses = s.match(/<StableButtonLabel/g) ?? [];
      assert.equal(uses.length, count);
    });
  }

  test('no busy-label ternary remains directly inside the five components\' button JSX (all wrapped)', () => {
    for (const [rel] of sites) {
      const s = readSrc(rel);
      // The old pattern was a bare `{cond ? 'Busy…' : 'Idle label'}` text
      // node inside the button; every remaining ternary over these busy
      // labels must now be a StableButtonLabel `current` prop. Exemption:
      // a `flex-1` button's width is set by its flex row, not its label
      // (RewritePanel's VariantButton) — a label swap can't resize it, so
      // wrapping there would be pointless indirection.
      for (const m of s.matchAll(/\? '(?:Matching|Preparing|Creating|Saving|Regenerating|Publishing)…'/g)) {
        const before = s.slice(Math.max(0, m.index! - 700), m.index!);
        assert.match(
          before,
          /StableButtonLabel|current=\{|flex-1/,
          `${rel}: unwrapped busy-label ternary near index ${m.index}`
        );
      }
    }
  });
});

describe('2. project_transformations: future_resume_bullets can no longer be silently omitted', () => {
  const aiSrc = readSrc('../lib/ai.ts');
  const tailorSrc = readSrc('../lib/tailorMadeResume.ts');
  const schemaStart = aiSrc.indexOf('const MATCH_RESPONSE_SCHEMA = {');
  const schemaEnd = aiSrc.indexOf('const MATCH_SYSTEM =', schemaStart);
  const schema = aiSrc.slice(schemaStart, schemaEnd);

  test('all three array fields are in the transformation item\'s required list (key emission forced; empty array still expressible)', () => {
    const txStart = schema.indexOf('project_transformations: {');
    const txRegion = schema.slice(txStart, schema.indexOf('resume_positioning_potential', txStart));
    const req = txRegion.match(/required: \[[\s\S]*?\]/);
    assert.ok(req, 'expected the transformation required array');
    for (const f of ['source_experience', 'target_gap', 'recommended_extension', 'skills_to_apply', 'proof_required', 'future_resume_bullets']) {
      assert.match(req![0], new RegExp(`'${f}'`));
    }
  });

  test('the focused planner requires proposed POCs to contain future bullets and code rejects empty proposals', () => {
    assert.match(aiSrc, /Every POC must be standalone, employer-neutral, named, project_status="proposed_not_completed"/);
    assert.match(aiSrc, /future_resume_bullets: \{ type: 'ARRAY'/);
    assert.match(tailorSrc, /proposal\.future_resume_bullets\.length === 0/);
  });

  test('validateProjectTransformations is UNCHANGED — still the cross-provider backstop with the 2-per/4-total caps', () => {
    assert.match(aiSrc, /const remainingBulletBudget = Math\.max\(0, MAX_FUTURE_BULLETS_TOTAL - totalFutureBullets\);/);
  });
});

describe('3. /myroadmap loading states match the Job Matching treatment', () => {
  test('initial load: LoadingPanel is a Spinner, not raw "Loading your roadmap…" text', () => {
    const s = readSrc('../components/RoadmapClient.tsx');
    assert.match(s, /import Spinner from '@\/components\/Spinner'/);
    const start = s.indexOf('function LoadingPanel()');
    const body = s.slice(start, s.indexOf('function LockedPanel()', start));
    assert.match(body, /<Spinner className="h-8 w-8" \/>/);
    assert.doesNotMatch(body, /Loading your roadmap…/);
  });

  test('navigate-away-return: busy initializes from initialGenerating — no one-frame idle-form flash before the mount-attach effect fires', () => {
    const s = readSrc('../components/roadmap/RoadmapOnboarding.tsx');
    assert.match(s, /const \[busy, setBusy\] = useState\(!!initialGenerating\);/);
    // The attach effect itself is unchanged — still the actual poll starter.
    assert.match(s, /if \(initialGenerating\) void attachToInFlightGeneration\(\);/);
  });

  test('block-continuation is (still) on LoadingBar — confirmed present, no change needed', () => {
    const s = readSrc('../components/roadmap/ProjectSprintBlocksView.tsx');
    assert.match(s, /stages=\{PROJECT_BLOCK_STAGES\}/);
  });
});

describe('5a. parseGoogleRetryDelayMs — RetryInfo retryDelay out of a 429 body', () => {
  test('parses whole-second and fractional delays', () => {
    assert.equal(parseGoogleRetryDelayMs('{"error":{"details":[{"@type":"type.googleapis.com/google.rpc.RetryInfo","retryDelay":"13s"}]}}'), 13000);
    assert.equal(parseGoogleRetryDelayMs('"retryDelay": "1.5s"'), 1500);
    assert.equal(parseGoogleRetryDelayMs('"retryDelay":"0s"'), 0);
  });

  test('never throws on garbage — undefined for missing/malformed/empty bodies', () => {
    assert.equal(parseGoogleRetryDelayMs('Resource exhausted'), undefined);
    assert.equal(parseGoogleRetryDelayMs(''), undefined);
    assert.equal(parseGoogleRetryDelayMs(null), undefined);
    assert.equal(parseGoogleRetryDelayMs('"retryDelay": "soon"'), undefined);
  });

  test('the Gemini error path falls back to it for 429s (header first, body second, 429-only)', () => {
    const aiSrc = readSrc('../lib/ai.ts');
    assert.match(aiSrc, /parseRetryAfterMs\(res\.headers\.get\('retry-after'\)\) \?\?\s*\(res\.status === 429 \? parseGoogleRetryDelayMs\(body\) : undefined\)/);
  });
});

describe('5b. rate-limit retry schedule — slower backoff, raised attempt budget', () => {
  const retrySrc = readSrc('../lib/aiRetry.ts');

  test('dedicated constants: 2s base, 8s cap, 4 attempts', () => {
    assert.match(retrySrc, /const RATE_LIMIT_BASE_DELAY_MS = 2000;/);
    assert.match(retrySrc, /const RATE_LIMIT_MAX_BACKOFF_DELAY_MS = 8000;/);
    assert.match(retrySrc, /const RATE_LIMIT_MAX_ATTEMPTS = 4;/);
  });

  test('both retry loops judge each error against attemptCapFor, and both pass the rate-limited flag to computeDelayMs', () => {
    assert.match(retrySrc, /function attemptCapFor\(category: string, maxAttempts: number\): number \{/);
    const caps = retrySrc.match(/attempt >= attemptCapFor\(aiErr\.category, /g) ?? [];
    assert.equal(caps.length, 2, 'withProviderRetry AND withProviderFallbackRetry');
    const delays = retrySrc.match(/computeDelayMs\(attempt, aiErr\.retryAfterMs, aiErr\.category === 'rate_limited'\)/g) ?? [];
    assert.equal(delays.length, 2);
  });

  test('a 429 overrides a caller\'s LOWER maxAttempts (project-block passes 2 for deterministic failures) — 4 attempts, not 2', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderRetry({ operation: 'test_rate_limit', provider: 'gemini', model: 'test' }, async () => {
        calls++;
        throw new AIError({ category: 'rate_limited', message: '429', statusCode: 429, retryAfterMs: 1 });
      }, { maxAttempts: 2 }),
      (err: unknown) => err instanceof AIError && err.category === 'rate_limited'
    );
    assert.equal(calls, 4);
  });

  test('a deterministic failure still stops at the caller\'s cap — a mixed 429-then-malformed sequence stops the moment the deterministic error hits its budget', async () => {
    let calls = 0;
    await assert.rejects(
      withProviderRetry({ operation: 'test_mixed', provider: 'gemini', model: 'test' }, async (attempt) => {
        calls++;
        if (attempt === 1) throw new AIError({ category: 'rate_limited', message: '429', retryAfterMs: 1 });
        throw new AIError({ category: 'malformed_response', message: 'broken JSON' });
      }, { maxAttempts: 2 }),
      (err: unknown) => err instanceof AIError && err.category === 'malformed_response'
    );
    assert.equal(calls, 2, '429 on attempt 1 (retried), malformed on attempt 2 (>= its cap of 2, stop)');
  });

  test('an explicit provider signal still takes precedence over the computed schedule (Retry-After / RetryInfo, capped)', () => {
    assert.match(retrySrc, /if \(typeof retryAfterMs === 'number' && Number\.isFinite\(retryAfterMs\)\) \{\s*return Math\.min\(retryAfterMs, MAX_RETRY_AFTER_MS\);/);
  });
});

describe('5c. project-block route: honest rate-limit message', () => {
  const routeSrc = readSrc('../app/api/roadmap/project-block/route.ts');

  test('a rate_limited AIError returns 429 with an honest no-time-estimate message, not the generic 502', () => {
    assert.match(routeSrc, /err instanceof AIError && err\.category === 'rate_limited'/);
    assert.match(routeSrc, /temporarily rate-limited due to high demand/);
    assert.match(routeSrc, /\{ status: 429 \}/);
    // No promised reset time anywhere in the message.
    assert.doesNotMatch(routeSrc, /try again in \d/i);
  });

  test('every other failure keeps the existing generic 502', () => {
    assert.match(routeSrc, /Could not generate the next five days\. Try again\./);
    assert.match(routeSrc, /\{ status: 502 \}/);
  });

  test('the client surfaces the server\'s error string verbatim, so the honest message reaches the user unchanged', () => {
    const s = readSrc('../components/roadmap/ProjectSprintBlocksView.tsx');
    assert.match(s, /setGenerateError\(data\?\.error \?\? 'Could not generate the next five days\. Try again\.'\);/);
  });
});
