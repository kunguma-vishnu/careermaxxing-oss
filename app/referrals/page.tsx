import { redirect } from 'next/navigation';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import ReferralsClient from '@/components/ReferralsClient';
import { buildReferralLink, generateReferralCode } from '@/lib/referral';
import { REFERRAL_REWARDS } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

/**
 * Refer & Earn (2026-07-28, phase 1). Zero-AI, zero-credit, read-mostly page:
 * shows the user's referral link and live progress (signups / purchases /
 * credits earned). The only write is the lazy one-time code creation below.
 */

/**
 * Get-or-create this user's referral code. Service role: codes are generated
 * server-side only (no client-supplied vanity codes), the caller's identity
 * is already established by auth.getUser() in the page, and referral_codes
 * deliberately has no insert policy. Uniqueness is arbitrated by the DB
 * unique constraint — a 23505 can mean either a code collision (regenerate)
 * or a concurrent request already created this user's row (read it back).
 */
async function ensureReferralCode(userId: string): Promise<string | null> {
  const admin = createServiceClient();

  const { data: existing, error: readError } = await admin
    .from('referral_codes')
    .select('code')
    .eq('user_id', userId)
    .maybeSingle<{ code: string }>();
  if (readError) {
    console.error('referral code read failed:', readError);
    return null;
  }
  if (existing?.code) return existing.code;

  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateReferralCode();
    const { error: insertError } = await admin
      .from('referral_codes')
      .insert({ user_id: userId, code });
    if (!insertError) return code;
    if ((insertError as { code?: string }).code === '23505') {
      const { data: raced } = await admin
        .from('referral_codes')
        .select('code')
        .eq('user_id', userId)
        .maybeSingle<{ code: string }>();
      if (raced?.code) return raced.code; // concurrent request won — use its code
      continue; // code collision — regenerate and retry
    }
    console.error('referral code insert failed:', insertError);
    return null;
  }
  console.error('referral code generation exhausted retries for user', userId);
  return null;
}

export default async function ReferralsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [code, { data: referralRows, error: referralsError }] = await Promise.all([
    ensureReferralCode(user.id),
    // User-scoped client: the "own referrals as referrer select" RLS policy
    // is the authorization boundary here.
    supabase
      .from('referrals')
      .select('status, referrer_credits, created_at')
      .eq('referrer_user_id', user.id),
  ]);
  if (referralsError) {
    console.error('referrals stats read failed:', referralsError);
  }

  const rows = referralRows ?? [];
  const signups = rows.length;
  const purchased = rows.filter((r) => r.status === 'rewarded').length;
  const creditsEarned = rows.reduce((sum, r) => sum + (r.referrer_credits ?? 0), 0);

  return (
    <ReferralsClient
      link={code ? buildReferralLink(code) : null}
      signups={signups}
      purchased={purchased}
      creditsEarned={creditsEarned}
      referrerReward={REFERRAL_REWARDS.referrer}
      referredReward={REFERRAL_REWARDS.referred}
    />
  );
}
