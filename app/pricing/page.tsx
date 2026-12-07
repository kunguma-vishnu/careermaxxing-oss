import { createClient } from '@/lib/supabase/server';
import PricingClient from '@/components/PricingClient';
import { effectiveTier } from '@/lib/entitlement';
import { planButtons, PlanConfigError, type PlanButton } from '@/lib/billing/planChange';
import {
  withEarlyBirdPricing,
  withEarlyBirdTopUp,
  type EarlyBirdPlanButton,
  type EarlyBirdTopUp,
} from '@/lib/billing/earlyBird';
import { TOP_UPS, type TierId } from '@/lib/pricing';
import { resolveSpendableBalance } from '@/lib/credits/creditSource';
import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Pricing: Plans, Passes & Credit Top-ups | Careermaxxing',
  description:
    'Careermaxxing pricing: a free first resume analysis, one-time 30-day passes, and credit top-ups for job matching, tailored resumes, interview prep, and roadmaps. No subscription required.',
  path: '/pricing',
});

export default async function PricingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let currentTier: string | null = null;
  let effective: TierId = 'free';
  let credits: { balance: number } | undefined;
  let alreadyEarlyBird = false;
  if (user) {
    // Same shape as app/profile/page.tsx / app/roadmap/page.tsx — needed here
    // now that Pricing renders the shared NavBar (credits balance) for
    // signed-in visitors instead of its old minimal custom header. Plan-state
    // fields (plan_kind, tier_renews_at, subscription_status) drive the
    // server-derived plan buttons (Buy / Extend / Upgrade / Included).
    const [{ data: profile }, { data: creditsRow }] = await Promise.all([
      supabase
        .from('profiles')
        .select('tier, plan_kind, tier_renews_at, subscription_status, early_bird')
        .eq('id', user.id)
        .single(),
      supabase.from('credits').select('*').eq('user_id', user.id).single(),
    ]);
    currentTier = profile?.tier ?? null;
    effective = effectiveTier(profile) as TierId;
    credits = { balance: resolveSpendableBalance(creditsRow) };
    alreadyEarlyBird = profile?.early_bird === true;
  }

  // Early-bird promo (see lib/billing/earlyBird.ts): closed to new users —
  // only a user who already locked it in on a past purchase (alreadyEarlyBird)
  // still sees/gets the discount. The checkout route enforces this exact same
  // rule, so the price shown here always matches what gets charged.
  const earlyBirdEligible = alreadyEarlyBird;

  // Server-authoritative plan buttons. The amount shown on an Upgrade button
  // comes from here (lib/billing/planChange.ts) — the client never recomputes
  // the upgrade price. A broken price hierarchy fails safe: no buttons, and the
  // client shows a "temporarily unavailable" notice.
  let buttons: PlanButton[] = [];
  let catalogError = false;
  try {
    buttons = planButtons(effective);
  } catch (err) {
    if (err instanceof PlanConfigError) {
      console.error('pricing page: plan catalog misconfigured:', err);
      catalogError = true;
    } else {
      throw err;
    }
  }
  const earlyBirdButtons: EarlyBirdPlanButton[] = buttons.map((b) => withEarlyBirdPricing(b, earlyBirdEligible));
  const earlyBirdTopUps: EarlyBirdTopUp[] = TOP_UPS.map((t) => withEarlyBirdTopUp(t, earlyBirdEligible));

  return (
    <PricingClient
      signedIn={!!user}
      currentTier={currentTier}
      email={user?.email ?? undefined}
      name={
        (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
        (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name) ||
        undefined
      }
      credits={credits}
      planButtons={earlyBirdButtons}
      catalogError={catalogError}
      earlyBird={{ userLockedIn: alreadyEarlyBird }}
      topUps={earlyBirdTopUps}
    />
  );
}
