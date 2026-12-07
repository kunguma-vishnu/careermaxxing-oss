import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import HistoryClient from '@/components/HistoryClient';
import { resolveSpendableBalance } from '@/lib/credits/creditSource';
import type { PurchaseRow } from '@/lib/purchases';

export const dynamic = 'force-dynamic';

export default async function HistoryPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [
    { data: credits },
    { data: profile },
    { data: matches },
    { data: teaches },
    { data: audits },
    rewritesResult,
    { data: roadmap },
    { data: creditEvents },
    { data: purchases },
  ] = await Promise.all([
    supabase.from('credits').select('*').eq('user_id', user.id).single(),
    supabase.from('profiles').select('tier').eq('id', user.id).single(),
    supabase
      .from('match_runs')
      .select(
        'id, match_score, summary, rewritten_bullets, analysis, created_at, job_descriptions(title, company, source_url), resumes(filename)'
      )
      .order('created_at', { ascending: false })
      .limit(50),
    // Deliberately does NOT filter on the `status` column added by
    // supabase/2026-07-17-teach-idempotency.sql — that migration may not be
    // applied yet in every environment, and querying a column that doesn't
    // exist would break History entirely. A 'pending' row (generation in
    // flight) always has content=null; HistoryClient filters those out by
    // checking `content` is a non-empty array, which is correct with or
    // without the migration applied.
    supabase
      .from('teach_runs')
      .select('id, content, match_run_id, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('audit_runs')
      .select('id, content, created_at, resumes(filename)')
      .order('created_at', { ascending: false })
      .limit(50),
    // `variant` was added by supabase/2026-07-17-target-state-resume-variant.sql
    // and `flags` by supabase/2026-07-28-resume-rewrite-flags.sql — either
    // may not be applied yet in every environment. Selecting a column that
    // doesn't exist fails the WHOLE query, so this is queried optimistically
    // and falls back below if it errors, rather than breaking existing
    // (standard) resume history until both migrations are run.
    supabase
      .from('resume_rewrites')
      .select('id, content, flags, match_run_id, audit_run_id, variant, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('roadmaps').select('target_company, generated_at').eq('user_id', user.id).maybeSingle(),
    // Append-only ledger — every spend for upsert-stored actions (LinkedIn &
    // Job Portals, Portfolio) survives here even after the content is overwritten.
    supabase
      .from('credit_events')
      .select('id, action, label, amount, meta, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100),
    // Purchase History section, below the AI-activity feed — real payments
    // only (created/failed/expired abandoned-order rows never show).
    supabase
      .from('credit_purchases')
      .select(
        'id, kind, purchase_type, reference_id, amount_inr, amount_paise, credits_to_grant, status, razorpay_payment_id, created_at, paid_at'
      )
      .in('status', ['paid', 'refunded'])
      .order('created_at', { ascending: false }),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let rewrites: any = rewritesResult.data;
  if (rewritesResult.error) {
    const fallback = await supabase
      .from('resume_rewrites')
      .select('id, content, match_run_id, audit_run_id, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    rewrites = fallback.data;
  }

  // JSON round-trip returns `any`, which is what the typed client props expect
  // (Supabase types nested relations as arrays; at runtime these FK joins are
  // single objects/null — same pattern the rest of the app uses).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clean = (v: unknown): any => JSON.parse(JSON.stringify(v ?? null));

  return (
    <HistoryClient
      email={user.email ?? ''}
      tier={profile?.tier ?? 'free'}
      credits={{ balance: resolveSpendableBalance(credits) }}
      matches={clean(matches ?? [])}
      teaches={clean(teaches ?? [])}
      audits={clean(audits ?? [])}
      rewrites={clean(rewrites ?? [])}
      purchases={(purchases ?? []) as PurchaseRow[]}
      roadmap={clean(roadmap)}
      creditEvents={clean(creditEvents ?? [])}
    />
  );
}
