import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ProfileClient from '@/components/ProfileClient';
import { isEntitled } from '@/lib/entitlement';
import { resolveSpendableBalance } from '@/lib/credits/creditSource';
import { computeTextSignature } from '@/lib/resumeSignature';
import { selectSingleWithRetry, isJwtClockSkewError } from '@/lib/dbRetry';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Everything the header + the persisted-profile view needs, in parallel.
  const loadPageData = () =>
    Promise.all([
      supabase.from('credits').select('*').eq('user_id', user.id).single(),
      supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
      supabase
        .from('resumes')
        .select('id, filename, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
      // The most recent analysis persists as the user's profile until they re-run.
      supabase
        .from('audit_runs')
        .select('id, content, created_at, resumes(filename, raw_text)')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      // Latest resume TEXT (separate from the list select — raw_text is heavy,
      // only the newest row needs it): used below to decide whether the user's
      // current resume is a system-generated one, so the "already optimized"
      // banner survives reloads instead of living only in client session state.
      supabase
        .from('resumes')
        .select('raw_text')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      // Existence check for the Optimize tab's "you don't have a portfolio
      // yet" nudge (components/RewritePanel.tsx) — also doubles as the source
      // for the Optimize sidebar's Portfolio link section (`slug` builds the
      // live `/p/[slug]` URL without a second, heavier `/api/portfolio` fetch
      // that would also pull the full JSONB content). Retried like the other
      // create-vs-reuse lookups (2026-07-22 swallowed-error fix) — a transient
      // failure here must not silently look like "no portfolio" for a user
      // who has one.
      selectSingleWithRetry<{ user_id: string; slug: string }>(
        () => supabase.from('portfolios').select('user_id, slug').eq('user_id', user.id).maybeSingle(),
        { label: 'profile page portfolio existence check' }
      ),
    ]);

  let results = await loadPageData();
  // "JWT issued at future" (see isJwtClockSkewError): a token the middleware
  // refreshed moments ago is rejected by PostgREST until its clock catches
  // up. Every query above shares that token, and the five unguarded ones
  // fail SILENTLY (data: null) — without this re-run, a skew event renders
  // the page as a free-tier user with no credits and no history. The error
  // heals with wall-clock time, so one delayed re-run of the whole batch is
  // the fix; if it still fails, the existing degraded rendering applies.
  if (results.some((r) => isJwtClockSkewError(r.error))) {
    console.warn('profile page: JWT clock-skew detected — retrying data batch once in 2s');
    await new Promise((resolve) => setTimeout(resolve, 2000));
    results = await loadPageData();
  }
  const [
    { data: credits },
    { data: profile },
    { data: resumes },
    { data: lastAudit },
    { data: latestResume },
    { data: portfolioRow, error: portfolioError },
  ] = results;

  // Best-effort: on persistent failure, leave hasPortfolio undefined rather
  // than false, so the nudge (which only fires on a confirmed `false`) never
  // fires on a lookup we don't actually trust.
  if (portfolioError) {
    console.error('profile page portfolio lookup failed:', portfolioError);
  }

  // Signature check against resume_rewrites.content_hash
  // (supabase/2026-07-25-repeat-analysis-guard.sql). Read-only, zero-AI, one
  // sha256 + one indexed lookup. Strictly best-effort: any error (including
  // the migration not being applied yet) degrades to "no banner", never a
  // broken page.
  let systemNotice: { generatedAt: string; kind: 'audit' | 'match' } | null = null;
  if (latestResume?.raw_text) {
    const { data: signed } = await supabase
      .from('resume_rewrites')
      .select('created_at, audit_run_id, match_run_id')
      .eq('user_id', user.id)
      .eq('content_hash', computeTextSignature(latestResume.raw_text))
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (signed) {
      systemNotice = { generatedAt: signed.created_at, kind: signed.audit_run_id ? 'audit' : 'match' };
    }
  }

  return (
    <ProfileClient
      email={user.email ?? ''}
      tier={profile?.tier ?? 'free'}
      paid={isEntitled(profile)}
      hasPortfolio={portfolioError ? undefined : !!portfolioRow}
      portfolioUrl={!portfolioError && portfolioRow ? `${SITE_URL}/p/${portfolioRow.slug}` : undefined}
      credits={{ balance: resolveSpendableBalance(credits) }}
      resumes={resumes ?? []}
      initialAudit={lastAudit ? JSON.parse(JSON.stringify(lastAudit)) : null}
      initialAuditRawText={(lastAudit?.resumes as unknown as { raw_text?: string } | null)?.raw_text ?? undefined}
      freeAnalysisUsed={!!lastAudit}
      initialSystemNotice={systemNotice}
    />
  );
}
