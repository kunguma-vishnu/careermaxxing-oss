'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const supabase = createClient();
      // Supabase does not error on an unregistered email here (deliberate,
      // to avoid account enumeration) — so the same success screen is shown
      // below regardless of whether the address has an account.
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }
      setSent(true);
    } catch {
      setError('Something went wrong. Check your connection and try again.');
      setBusy(false);
    }
  }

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

  if (sent) {
    return (
      <>
        {heroBackground}
        <main className="flex items-center justify-center px-6 py-3 sm:py-10">
          <div className="w-full max-w-sm">
            <div className="panel p-3">
              <h1 className="mb-3 text-2xl font-medium">Check your email</h1>
              <p className="mb-2.5 text-sm text-slate">
                If an account exists for <strong className="text-navy">{email}</strong>, we&apos;ve sent a
                link to reset your password.
              </p>
              <p className="mb-3 text-sm text-sage">
                Nothing arriving? Check your spam folder, or make sure you typed the address correctly.
              </p>
              <p className="text-sm text-sage">
                <Link href="/login" className="text-amber hover:underline">
                  Back to log in
                </Link>
              </p>
            </div>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      {heroBackground}
      <main className="flex items-center justify-center px-6 py-3 sm:py-10">
        <div className="w-full max-w-sm">
          <div className="panel p-3">
            <h1 className="mb-3 text-2xl font-medium">Reset your password</h1>
            <p className="mb-3 text-sm text-slate">
              Enter the email address on your account and we&apos;ll send you a link to reset your password.
            </p>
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
              {error && <p className="text-sm text-terra">{error}</p>}
              <button
                type="submit"
                disabled={busy}
                className="mt-1 rounded bg-amber px-4 py-2.5 font-medium text-bg hover:brightness-110 disabled:opacity-50"
              >
                {busy ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          </div>
          <p className="mt-2 text-center text-sm text-white/80">
            <Link href="/login" className="text-amber hover:underline">
              Back to log in
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
