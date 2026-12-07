import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isEntitled } from '@/lib/entitlement';
import RoadmapClient from '@/components/RoadmapClient';
import { resolveSpendableBalance } from '@/lib/credits/creditSource';

export const dynamic = 'force-dynamic';

export default async function RoadmapPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Server-fetched fresh on every navigation (force-dynamic, no client cache
  // of this data) — the roadmap always builds from whichever audit is
  // currently on the user's profile, never a stale one carried over from a
  // previous resume/profile state.
  const [{ data: credits }, { data: profile }, { data: lastAudit }] = await Promise.all([
    supabase.from('credits').select('*').eq('user_id', user.id).single(),
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
    supabase
      .from('audit_runs')
      .select('content, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <RoadmapClient
      email={user.email ?? ''}
      tier={profile?.tier ?? 'free'}
      paid={isEntitled(profile)}
      credits={{ balance: resolveSpendableBalance(credits) }}
      audit={lastAudit ? JSON.parse(JSON.stringify(lastAudit.content)) : null}
    />
  );
}
