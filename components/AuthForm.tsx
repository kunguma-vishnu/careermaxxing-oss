'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { trackEvent } from '@/lib/analytics/client';
import { normalizeReferralCode, REFERRAL_COOKIE } from '@/lib/referral';

/**
 * Referral code captured by middleware into the (deliberately not-httpOnly)
 * REFERRAL_COOKIE. Stashed into signup user metadata so the attribution in
 * app/auth/callback/route.ts still works when the email-confirmation link is
 * opened in a DIFFERENT browser, where the cookie doesn't exist.
 */
function referralCodeFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${REFERRAL_COOKIE}=`));
  return normalizeReferralCode(match ? decodeURIComponent(match.slice(REFERRAL_COOKIE.length + 1)) : null);
}

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Signup requires actively agreeing to Terms/Privacy — gates BOTH the email
  // form and the OAuth buttons (an OAuth "Continue with…" on this page is
  // account creation too, so a passive footer link isn't enough for either).
  const [agreed, setAgreed] = useState(false);
  // Set when signUp() succeeded but Supabase issued no session — i.e. the
  // project's "Confirm email" setting is ON and the account is pending email
  // confirmation. Renders the check-your-inbox screen instead of the form.
  // Note: for an already-registered address Supabase also returns a user with
  // no session (deliberately obfuscated to prevent account enumeration), so
  // that case lands on the same screen — which is exactly what we want.
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);

  // Surface OAuth failures. Two sources:
  //  - ?error=<message> set by our own /auth/callback route when the code
  //    exchange fails server-side.
  //  - a #error=...&error_description=... hash fragment that Supabase
  //    attaches directly when ITS OWN exchange with the provider (Google)
  //    fails, before our app ever sees a request — hash fragments
  //    are client-only, so this has to be read here, not on the server.
  useEffect(() => {
    const qpError = searchParams.get('error');
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    if (hash.includes('error')) {
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      const desc = params.get('error_description');
      setError(
        desc
          ? decodeURIComponent(desc.replace(/\+/g, ' '))
          : params.get('error_code') ?? 'Sign-in failed.'
      );
      // Clean the hash out of the address bar so a refresh doesn't re-show it.
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } else if (qpError && qpError !== 'oauth_provider') {
      setError(qpError);
    } else if (qpError === 'oauth_provider') {
      setError('Sign-in with the provider failed. Try again, or use email below.');
    }
  }, [searchParams]);

  async function oauth(provider: 'google') {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${location.origin}/auth/callback?next=/profile` },
    });
    if (error) setError(error.message);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const referralCode = mode === 'signup' ? referralCodeFromCookie() : null;
      const { data, error } =
        mode === 'signup'
          ? await supabase.auth.signUp({
              email,
              password,
              // The confirmation email's link round-trips through Supabase's
              // /auth/v1/verify and lands back on our existing OAuth callback
              // with a ?code= to exchange — same PKCE path as Google/GitHub.
              options: {
                emailRedirectTo: `${location.origin}/auth/callback?next=/profile`,
                ...(referralCode ? { data: { referral_code: referralCode } } : {}),
              },
            })
          : await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(
          error.message === 'Email not confirmed'
            ? 'Your email address hasn’t been confirmed yet. Click the link in the confirmation email we sent you, then log in.'
            : error.message
        );
        setBusy(false);
        return;
      }
      if (mode === 'signup') {
        trackEvent('signup_complete', { method: 'email' });
        // No session means the project requires email confirmation before
        // sign-in (supabase-js contract: user non-null, session null when
        // "Confirm email" is ON). Don't redirect to /profile — middleware
        // would just bounce the sessionless visitor back to /login with no
        // explanation. Show the check-your-inbox screen instead.
        if (!data.session) {
          setConfirmationEmail(email);
          setBusy(false);
          return;
        }
      }
      // Success: deliberately leave `busy` true while navigating away.
      router.push('/profile');
      router.refresh();
    } catch {
      // A thrown network failure must never leave the button stuck on "Authenticating…".
      setError('Sign-in failed. Check your connection and try again.');
      setBusy(false);
    }
  }

  // Fixed to the viewport (not scoped to <main>) so it also shows through
  // behind the site nav and the footer — components/Footer.tsx switches to a
  // light palette on these two routes for exactly this reason.
  const heroBackground = (
    <>
      <img
        src="/roadmap-hero-bg.png"
        alt=""
        className="fixed inset-0 -z-10 h-full w-full object-cover"
      />
      <div className="fixed inset-0 -z-10 bg-gradient-to-b from-black/60 to-black/85" />
    </>
  );

  if (confirmationEmail) {
    return (
      <>
        {heroBackground}
        <main className="flex items-center justify-center px-6 py-3 sm:py-10">
          <div className="w-full max-w-sm">
            <div className="panel p-3">
              <h1 className="mb-3 text-2xl font-medium">Check your email</h1>
              <p className="mb-2.5 text-sm text-slate">
                We sent a confirmation link to <strong className="text-navy">{confirmationEmail}</strong>.
                Click it to activate your account. It signs you in automatically.
              </p>
              <p className="mb-3 text-sm text-sage">
                Nothing arriving? Check your spam folder, or make sure you typed the address correctly and
                sign up again.
              </p>
              <p className="text-sm text-sage">
                Already confirmed?{' '}
                <Link href="/login" className="text-amber hover:underline">
                  Log in
                </Link>
              </p>
            </div>
          </div>
        </main>
      </>
    );
  }

  const consentPending = mode === 'signup' && !agreed;

  return (
    <>
      {heroBackground}
      <main className="flex items-center justify-center px-6 py-3 sm:py-10">
        <div className="w-full max-w-sm">
          <div className="panel p-3">
            <h1 className="mb-3 text-2xl font-medium">
              {mode === 'signup' ? 'Create your account' : 'Log in'}
            </h1>
            {mode === 'signup' && (
              <label className="mb-3 flex items-start gap-2.5 text-sm text-slate">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 flex-none accent-amber"
                />
                <span>
                  I agree to the{' '}
                  <Link href="/terms" className="text-amber hover:underline">
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link href="/privacy" className="text-amber hover:underline">
                    Privacy Policy
                  </Link>
                </span>
              </label>
            )}
            <div className="mb-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => oauth('google')}
                disabled={consentPending}
                className="rounded border border-hairline bg-surface px-4 py-2.5 text-sm hover:border-amber disabled:opacity-50 disabled:hover:border-hairline"
              >
                Continue with Google
              </button>
            </div>
            <div className="mb-3 flex items-center gap-3">
              <div className="h-px flex-1 bg-hairline" />
              <span className="readout text-sage">or email</span>
              <div className="h-px flex-1 bg-hairline" />
            </div>
            <form onSubmit={submit} className="flex flex-col gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="readout text-sage">Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded border border-hairline bg-surface px-3 py-2.5 outline-none focus:border-amber"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="readout text-sage">Password</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded border border-hairline bg-surface px-3 py-2.5 outline-none focus:border-amber"
                />
              </label>
              {mode === 'login' && (
                <Link href="/forgot-password" className="self-end text-sm text-amber hover:underline">
                  Forgot password?
                </Link>
              )}
              {error && <p className="text-sm text-terra">{error}</p>}
              <button
                type="submit"
                disabled={busy || consentPending}
                className="mt-1 rounded bg-amber px-4 py-2.5 font-medium text-bg hover:brightness-110 disabled:opacity-50"
              >
                {busy ? 'Authenticating…' : mode === 'signup' ? 'Sign up' : 'Log in'}
              </button>
            </form>
          </div>
          <p className="mt-2 text-center text-sm text-white/80">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <Link href="/login" className="text-amber hover:underline">
                  Log in
                </Link>
              </>
            ) : (
              <>
                New here?{' '}
                <Link href="/signup" className="text-amber hover:underline">
                  Sign up for a free profile analysis
                </Link>
              </>
            )}
          </p>
        </div>
      </main>
    </>
  );
}
