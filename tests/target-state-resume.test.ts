/**
 * Target-State Resume (added 2026-07-17) — lib/ai.ts
 * (runTargetStateResume, isTargetStateResumeEligible), app/api/rewrite/route.ts,
 * components/RewritePanel.tsx, supabase/2026-07-17-target-state-resume-variant.sql.
 *
 * Responsibility of THIS file: prove (a) generation is unavailable below
 * 50% and only available at 50%+ when valid project_transformations exist
 * (including 85%+, when meaningful transformation work still remains),
 * (b) the route re-derives eligibility SERVER-SIDE from data already stored
 * on the match run rather than trusting the client, (c) it uses only the
 * structured project_transformations already generated — it does not
 * recompute gaps/keywords/ATS or call the full match-analysis path again,
 * (d) it reuses the existing RewrittenResume schema (zero export-pipeline
 * changes), (e) the result is clearly labelled for use after completing the
 * work, (f) standard resume creation is unaffected and still available as a
 * secondary action, and (g) the two variants are stored as independent rows
 * via a `variant` column rather than colliding into one.
 *
 * Structural guards over the source (this repo has no DOM/network test
 * harness), matching the pattern in tests/job-scan-target-fit.test.ts.
 * Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  applyConfirmedPocsToResume,
  buildReviewedBulletSnapshot,
  isTargetStateResumeEligible,
  type RewrittenResume,
} from '../lib/ai.ts';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');

describe('isTargetStateResumeEligible — the single source of truth for eligibility', () => {
  test('below 50% is never eligible', () => {
    assert.equal(isTargetStateResumeEligible(49, [{ source_experience: 'x' } as never]), false);
    assert.equal(isTargetStateResumeEligible(0, [{ source_experience: 'x' } as never]), false);
  });
  test('50%+ requires a transformation or a verified-ID work improvement', () => {
    assert.equal(isTargetStateResumeEligible(55, []), false);
    assert.equal(isTargetStateResumeEligible(55, [{ source_experience: 'x' } as never]), true);
    assert.equal(
      isTargetStateResumeEligible(55, [], [{ source_bullet_id: 'exp_1', source_company: 'Walmart' } as never]),
      true,
    );
    assert.equal(isTargetStateResumeEligible(55, [], [{ source_context: 'legacy suggestion' } as never]), false);
  });
  test('85%+ can still be eligible when transformations exist (not force-disabled at the top band)', () => {
    assert.equal(isTargetStateResumeEligible(95, [{ source_experience: 'x' } as never]), true);
  });
});

describe('app/api/rewrite/route.ts — target_state branch', () => {
  const src = readSrc('../app/api/rewrite/route.ts');

  test('target_state requires a match_run_id (400 otherwise)', () => {
    assert.match(src, /targetState && !matchRunId/);
  });

  test('eligibility is re-checked server-side via isTargetStateResumeEligible, never trusting the client', () => {
    assert.match(src, /isTargetStateResumeEligible\(run\.match_score, transformations, bulletImprovements\)/);
  });

  test('runTargetStateResume is called for the target_state branch, not runRewrite', () => {
    assert.match(src, /await runTargetStateResume\(/);
    assert.match(src, /target_team:[\s\S]{0,220}\},\s*validatedConfirmed,/);
  });

  test('the target_state branch reads analysis.project_transformations rather than re-running the full match analysis', () => {
    assert.match(src, /analysis\.project_transformations/);
    // Only ONE runMatch-style full-analysis call exists in this file: none —
    // this route never imports/calls runMatch at all, it only ever reads
    // already-stored match_runs.analysis.
    assert.doesNotMatch(src, /runMatch\(/);
  });

  test('reuses the RewrittenResume schema (same type import, same export pipeline)', () => {
    assert.match(src, /runTargetStateResume/);
    assert.match(src, /type RewrittenResume/);
  });

  test('the `variant` column scopes both the existing-row lookup and the insert, so standard and target_state never collide', () => {
    assert.match(src, /\.eq\('variant', variant\)/);
    assert.match(src, /match_run_id: run\.id, variant, content: rewritten/);
  });

  test('standard resume creation (no target_state) is unaffected — runRewrite is still called for that path', () => {
    assert.match(src, /await runRewrite\(/);
  });

  test('credit cost is unchanged — still CREDIT_COSTS.resume_create for either variant, no new cost constant', () => {
    const spendMatches = src.match(/CREDIT_COSTS\.resume_create/g) ?? [];
    assert.ok(spendMatches.length >= 1);
    assert.doesNotMatch(src, /CREDIT_COSTS\.target_state/);
  });

  test('stores the reviewed bullet snapshot for either resume variant without a schema change', () => {
    assert.match(src, /rewritten\.reviewed_bullets = buildReviewedBulletSnapshot\(reviewedChanges, plannedBullets\)/);
    assert.match(src, /reviewedChanges = validatedConfirmed/);
    assert.match(src, /buildPlannedBullets\([\s\S]*run\.rewritten_bullets[\s\S]*analysis\.bullet_improvements[\s\S]*transformations/);
    const targetBranchEnd = src.indexOf('} else if (demo) {', src.indexOf('if (targetState) {'));
    const snapshotIndex = src.indexOf('rewritten.reviewed_bullets = buildReviewedBulletSnapshot');
    assert.ok(snapshotIndex > targetBranchEnd, 'snapshot assignment must be shared by standard and target_state');
  });

  test('the API strips proposed POCs from Optimized Resume changes even if a client submits them', () => {
    assert.match(src, /targetState \|\| !submittedChanges[\s\S]{0,260}submittedChanges\.bullets\?\.filter\(\(bullet\) => bullet\.kind === 'real_experience'\)/);
  });

  test('validated POCs are deterministically routed only for Tailor-made Resume', () => {
    assert.match(src, /enforceTargetStateResumeRouting\(mockRewrite\(\), validatedConfirmed\)/);
    assert.match(src, /runTargetStateResume\([\s\S]*validatedConfirmed/);
  });
});

describe('Phase 2 reviewed-bullet snapshot', () => {
  const accepted = {
    id: 'real_experience:stable',
    kind: 'real_experience' as const,
    original: 'Original real experience',
    proposed: 'Accepted final wording',
  };
  const edited = {
    id: 'proposed_poc:stable',
    kind: 'proposed_poc' as const,
    original: 'Source experience',
    proposed: 'My exact edited POC wording',
  };

  test('retains stable ID, exact final wording, kind, and accepted/edited status', () => {
    const snapshot = buildReviewedBulletSnapshot(
      { bullets: [accepted, edited] },
      [
        { id: accepted.id, proposed: accepted.proposed },
        { id: edited.id, proposed: 'Original AI proposal before the user edited it' },
      ],
    );
    assert.deepEqual(snapshot, [
      {
        id: accepted.id,
        final_wording: accepted.proposed,
        kind: 'real_experience',
        status: 'accepted',
      },
      {
        id: edited.id,
        final_wording: edited.proposed,
        kind: 'proposed_poc',
        status: 'edited',
      },
    ]);
  });

  test('rejected bullets never enter the snapshot because Phase 1 omits them from confirmed changes', () => {
    const snapshot = buildReviewedBulletSnapshot(
      { bullets: [accepted] },
      [
        { id: accepted.id, proposed: accepted.proposed },
        { id: 'proposed_poc:rejected', proposed: 'Rejected wording' },
      ],
    );
    assert.deepEqual(snapshot.map((bullet) => bullet.id), [accepted.id]);
  });
});

describe('confirmed POC resume placement', () => {
  const resume: RewrittenResume = {
    name: 'Test Candidate',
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

  test('accepted or edited POC wording is preserved exactly in a standalone project', () => {
    const result = applyConfirmedPocsToResume(resume, {
      bullets: [{
        id: 'proposed_poc:stable',
        kind: 'proposed_poc',
        original: 'Source experience',
        proposed: 'My exact edited POC wording.',
      }],
    });
    assert.deepEqual(result.projects, [{
      name: 'Independent POC',
      tech: '',
      bullets: ['My exact edited POC wording.'],
    }]);
  });

  test('a rejected POC is absent from confirmed changes and therefore absent from the resume', () => {
    const result = applyConfirmedPocsToResume(resume, { bullets: [] });
    assert.deepEqual(result.projects, []);
  });
});

describe('lib/ai.ts — runTargetStateResume does not recompute the full diagnostic', () => {
  const src = readSrc('../lib/ai.ts');

  test('the prompt explicitly forbids recomputing gaps/keywords/ATS critique', () => {
    const start = src.indexOf('const TARGET_STATE_RESUME_SYSTEM');
    const end = src.indexOf('export async function runTargetStateResume');
    const region = src.slice(start, end);
    assert.match(region, /Do NOT recompute or restate ATS gaps, keyword lists, or a general critique/);
  });

  test('reviewed real-experience wording is verbatim while proposed POCs are restricted to Personal Projects', () => {
    const start = src.indexOf('const TARGET_STATE_RESUME_SYSTEM');
    const end = src.indexOf('export async function runTargetStateResume');
    const region = src.slice(start, end);
    assert.match(region, /REAL_EXPERIENCE reviewed bullets[\s\S]*Copy every approved\/edited final bullet VERBATIM/);
    assert.match(region, /PROPOSED_POC reviewed bullets[\s\S]*Personal Projects section, creating one if needed/);
    assert.match(region, /Never place a PROPOSED_POC bullet in "experience" or under any employer/);
    assert.match(region, /A rejected bullet is absent[\s\S]*Do not recreate, paraphrase, or replace absent suggestions/);
  });

  test('does not add a post-generation proof gate or verification block', () => {
    assert.doesNotMatch(src, /assertReviewedBulletsApplied/);
    assert.doesNotMatch(src, /Reviewed bullet contract failed/);
  });

  test('reuses the RewrittenResume schema (same fields as REWRITE_SYSTEM)', () => {
    const start = src.indexOf('const TARGET_STATE_RESUME_SYSTEM');
    const end = src.indexOf('export async function runTargetStateResume');
    const region = src.slice(start, end);
    for (const field of ['"name"', '"headline"', '"experience"', '"projects"', '"education"', '"certifications"']) {
      assert.ok(region.includes(field), `expected TARGET_STATE_RESUME_SYSTEM schema to include ${field}`);
    }
  });

  test('runTargetStateResume takes reviewed changes directly, not a recomputed analysis object', () => {
    const sig = src.match(/export async function runTargetStateResume\(([\s\S]{0,600}?)\)\s*:/);
    assert.ok(sig);
    assert.match(sig![1], /transformations: ProjectTransformation\[\]/);
    assert.match(sig![1], /confirmed\?: ConfirmedChanges/);
    assert.doesNotMatch(sig![1], /gaps|keywords_missing/);
  });
});

describe('components/ConfirmChangesModal.tsx — grouped per-bullet review decisions', () => {
  const src = readSrc('../components/ConfirmChangesModal.tsx');

  test('shows real experience and proposed POC groups separately', () => {
    assert.match(src, /Real experience rewrites/);
    assert.match(src, /Proposed project \/ POC bullets/);
    assert.match(src, /bullet\.kind === 'real_experience'/);
    assert.match(src, /bullet\.kind === 'proposed_poc'/);
  });

  test('every review card exposes Accept, Edit and Reject', () => {
    assert.match(src, /'accepted', 'edited', 'rejected'/);
    assert.match(src, /decision === 'accepted' \? 'Accept'/);
    assert.match(src, /decision === 'edited' \? 'Edit' : 'Reject'/);
  });

  test('confirmed payload is finalized through the rejection filter', () => {
    assert.match(src, /finalizeReviewedBullets\(bullets\)/);
  });
});

describe('components/RewritePanel.tsx — both create actions are real buttons, both show their cost', () => {
  const src = readSrc('../components/RewritePanel.tsx');

  test('the verbatim disclaimer label is present', () => {
    assert.match(src, /Tailor-made Resume: use it after you finish and validate the recommended work/);
  });

  test('the two exact supporting labels from the spec are present', () => {
    assert.match(src, /Use after completing and validating the recommended work/);
    assert.match(src, /Based only on what your profile currently proves/);
  });

  test('both create actions are rendered via the shared CreateActionButton — a real <button>, never an <a> or underlined text link', () => {
    assert.match(src, /function CreateActionButton\(/);
    const start = src.indexOf('function CreateActionButton(');
    const end = src.indexOf('\n}\n', start);
    const body = src.slice(start, end);
    assert.match(body, /<button/);
    assert.doesNotMatch(body, /underline/);
  });

  test('both create-action buttons explicitly display their "N CREDIT" cost badge', () => {
    const start = src.indexOf('function CreateActionButton(');
    const end = src.indexOf('\n}\n', start);
    const body = src.slice(start, end);
    assert.match(body, /\{CREDIT_COSTS\.resume_create\} CREDIT/);
  });

  test('when eligible with neither variant generated, both buttons render side by side', () => {
    assert.match(src, /needsTargetState \&\& needsStandard|needsTargetState \|\| needsStandard/);
    assert.match(src, /<CreateActionButton\s+title="Create Tailor-made Resume"/);
    assert.match(src, /<CreateActionButton\s+title="Create Optimized Resume"/);
  });

  test('the ineligible-only path shows a single button with the label and an explicit "N CREDIT" cost badge', () => {
    const start = src.indexOf("'Create Optimized Resume'");
    assert.ok(start > -1, 'expected the ineligible-only button label');
    const region = src.slice(start, start + 300);
    assert.match(region, /\{CREDIT_COSTS\.resume_create\} CREDIT/);
  });

  test('accepts a targetStateEligible prop and gates the two-button layout on it', () => {
    assert.match(src, /targetStateEligible\?:\s*boolean/);
    assert.match(src, /const eligible = targetStateEligible === true;/);
  });

  test('Optimized keeps legacy rewrites while Tailor-made reviews only verified work evidence plus separately grouped POCs', () => {
    assert.match(src, /const \[confirmVariant, setConfirmVariant\] = useState<Variant \| null>/);
    assert.match(src, /const standardPlan = useMemo<PlannedChanges>/);
    assert.match(src, /plan\.bullets\.filter\(\(bullet\) => bullet\.kind === 'real_experience'\)/);
    assert.match(src, /const targetStatePlan = useMemo<PlannedChanges>/);
    assert.match(src, /bullet\.kind === 'proposed_poc' \|\| !!bullet\.source_bullet_id/);
    assert.match(src, /confirmVariant === 'target_state' \? targetStatePlan : standardConfirmPlan/);
    assert.match(src, /if \(confirmVariant\) run\(confirmVariant, confirmed, regenMode\)/);
    const requestStart = src.indexOf('function requestCreate(');
    const requestEnd = src.indexOf('\n  }', requestStart);
    const requestBody = src.slice(requestStart, requestEnd);
    assert.match(requestBody, /setConfirmVariant\(variant\)/);
    assert.doesNotMatch(requestBody, /\brun\(/);
  });

  test('accepts an `existing` prop to pre-populate already-generated resumes (0 credits, 0 requests to display them)', () => {
    assert.match(src, /existing\?:\s*\{ standard\?: ExistingResume; target_state\?: ExistingResume \}/);
    assert.match(src, /standard: existing\?\.standard \?\? null/);
    assert.match(src, /target_state: existing\?\.target_state \?\? null/);
  });
});

describe('components/RewritePanel.tsx — independent per-variant state (loading, out-of-credits, error, results)', () => {
  const src = readSrc('../components/RewritePanel.tsx');

  test('results are tracked per variant — generating one never marks the other as already generated', () => {
    assert.match(src, /Record<Variant, ExistingResume \| null>/);
    assert.match(
      src,
      /setResults\(\(prev\) => \(\{ \.\.\.prev, \[variant\]: \{ id: data\.id, resume: data\.resume, flags: data\.flags \?\? \[\] \} \}\)\)/
    );
  });

  test('busy/loading state is tracked per variant, not a single shared flag', () => {
    assert.match(src, /const \[busy, setBusy\] = useState<Record<Variant, boolean>>/);
    assert.doesNotMatch(src, /busyVariant/);
  });

  test('out-of-credits state is tracked per variant', () => {
    assert.match(src, /const \[outOfCredits, setOutOfCredits\] = useState<Record<Variant, boolean>>/);
  });

  test('error state (the modal) is tracked per variant — two independent ErrorModal instances, not one shared modal', () => {
    assert.match(src, /const \[modal, setModal\] = useState<Record<Variant, \{ kind: ErrorModalKind; detail\?: string \| null \} \| null>>/);
    const modalMatches = src.match(/<ErrorModal\b/g) ?? [];
    assert.equal(modalMatches.length, 2, 'expected two independent <ErrorModal> instances, one per variant');
  });

  test('neither create button is disabled by the OTHER variant being busy — generating one does not block the other', () => {
    // Each CreateActionButton's disabled prop reads ONLY its own variant's
    // busy flag, never a combined "any busy" flag.
    assert.doesNotMatch(src, /anyBusy/);
    const targetStateBtn = src.slice(src.indexOf('title="Create Tailor-made Resume"'), src.indexOf('title="Create Tailor-made Resume"') + 400);
    assert.match(targetStateBtn, /disabled=\{busy\.target_state\}/);
    const standardBtn = src.slice(src.indexOf('title="Create Optimized Resume"'), src.indexOf('title="Create Optimized Resume"') + 400);
    assert.match(standardBtn, /disabled=\{busy\.standard\}/);
  });

  test('each variant costs exactly CREDIT_COSTS.resume_create when first generated — no separate/new cost constant for either', () => {
    assert.doesNotMatch(src, /CREDIT_COSTS\.target_state|CREDIT_COSTS\.standard_resume/);
  });
});

describe('JobMatching.tsx / HistoryClient.tsx pass targetStateEligible through', () => {
  test('JobMatching.tsx forwards scan.target_state_resume_eligible to RewritePanel', () => {
    const src = readSrc('../components/JobMatching.tsx');
    assert.match(src, /targetStateEligible=\{scan\.target_state_resume_eligible\}/);
  });
  test('HistoryClient.tsx forwards m.analysis?.target_state_resume_eligible to RewritePanel', () => {
    const src = readSrc('../components/HistoryClient.tsx');
    assert.match(src, /targetStateEligible=\{m\.analysis\?\.target_state_resume_eligible\}/);
  });
});

describe('supabase/2026-07-17-target-state-resume-variant.sql — written, not applied', () => {
  test('the migration file exists and adds a variant column with a check constraint', () => {
    const src = readSrc('../supabase/2026-07-17-target-state-resume-variant.sql');
    assert.match(src, /add column if not exists variant text not null default 'standard'/);
    assert.match(src, /check \(variant in \('standard', 'target_state'\)\)/);
  });
});
