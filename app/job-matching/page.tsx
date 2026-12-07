import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import JobMatching from '@/components/JobMatching';
import PublicLanding from './PublicLanding';
import { resolveSpendableBalance } from '@/lib/credits/creditSource';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

// Metadata describes the public marketing view below — the only view a
// crawler (always signed out) ever sees at this URL.
export const metadata: Metadata = buildPageMetadata({
  title: 'AI Job Matching: Match Your Resume to Any Job | Careermaxxing',
  description:
    'Paste a job posting and Careermaxxing scores your resume against it: a match score out of 100, why you fit or fall short, the gaps to close, and a tailored resume when the match is strong.',
  path: '/job-matching',
});

export default async function JobMatchingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Signed-out visitors get the public marketing page instead of the old
  // /login bounce (middleware.ts no longer treats this path as protected).
  // The signed-in tool below is unchanged.
  if (!user) return <PublicLanding />;

  const [{ data: credits }, { data: profile }, { data: lastResume }] = await Promise.all([
    supabase.from('credits').select('*').eq('user_id', user.id).single(),
    supabase.from('profiles').select('tier').eq('id', user.id).single(),
    // The resume already on the user's profile — no need to re-upload it here.
    supabase
      .from('resumes')
      .select('id, filename, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <JobMatching
      email={user.email ?? ''}
      tier={profile?.tier ?? 'free'}
      initialResume={
        lastResume
          ? {
              id: lastResume.id,
              filename: lastResume.filename,
              at: new Date(lastResume.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' }),
            }
          : null
      }
      initialCredits={{ balance: resolveSpendableBalance(credits) }}
    />
  );
}
