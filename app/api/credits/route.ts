import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { resolveSpendableBalance } from '@/lib/credits/creditSource';

export const runtime = 'nodejs';
// This endpoint is the authoritative, live credit balance polled by
// useLiveCredits (lib/creditsBus.ts). It must never be served stale: force
// dynamic rendering so Next.js can't cache the route, and set no-store so no
// browser/CDN layer can either. Without this, a cached response could report a
// pre-spend balance and re-introduce the "credits look restored" bug.
export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  const [{ data: credits }, { data: profile }] = await Promise.all([
    supabase.from('credits').select('*').eq('user_id', user.id).single(),
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
  ]);

  // `balance` is the authoritative spendable value (credits.balance, with the
  // legacy-column fallback centralized in one place). Returned alongside the
  // raw row so existing readers (e.g. PricingClient's data.credits.balance)
  // keep working unchanged.
  return NextResponse.json(
    { credits, profile, balance: resolveSpendableBalance(credits) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
