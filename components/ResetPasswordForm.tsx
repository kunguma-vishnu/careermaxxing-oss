'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

// `next=/reset-password` is only ever set on the resetPasswordForEmail
// redirectTo — no other flow in this app points here — so "a session exists
// by the time this page mounts" already means the recovery link's code
// exchange (in app/auth/callback/route.ts) succeeded. There is no separate
// PASSWORD_RECOVERY signal to check client-side: that event only fires from
// the browser SDK's own URL auto-detection, not from a session handed off
// via cookies after a server-side exchangeCodeForSession() call.
type Status = 'checking' | 'invalid' | 'ready' | 'success';

export default function ResetPasswordForm() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => {
      setStatus(data.session ? 'ready' : 'invalid');
    });
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords don’t match.');
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }
      setStatus('success');
      router.push('/profile');
      router.refresh();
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

  if (status === 'checking') {
    return (
      <>
        {heroBackground}
        <main className="flex items-center justify-center px-6 py-3 sm:py-10">
          <div className="w-full max-w-sm">
            <div className="panel p-3">
              <p className="text-sm text-slate">Checking your link…</p>
            </div>
          </div>
        </main>
      </>
    );
  }

  if (status === 'invalid') {
    return (
      <>
        {heroBackground}
        <main className="flex items-center justify-center px-6 py-3 sm:py-10">
          <div className="w-full max-w-sm">
            <div className="panel p-3">
              <h1 className="mb-3 text-2xl font-medium">Link invalid or expired</h1>
              <p className="mb-3 text-sm text-slate">
                This password reset link is no longer valid. Request a new one below.
              </p>
              <Link
                href="/forgot-password"
                className="inline-block rounded bg-amber px-4 py-2.5 font-medium text-bg hover:brightness-110"
              >
                Request a new link
              </Link>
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
            <h1 className="mb-3 text-2xl font-medium">Set a new password</h1>
            <form onSubmit={submit} className="flex flex-col gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="readout text-sage">New password</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded border border-hairline bg-surface px-3 py-2.5 outline-none focus:border-amber"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="readout text-sage">Confirm new password</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="rounded border border-hairline bg-surface px-3 py-2.5 outline-none focus:border-amber"
                />
              </label>
              {error && <p className="text-sm text-terra">{error}</p>}
              <button
                type="submit"
                disabled={busy || status === 'success'}
                className="mt-1 rounded bg-amber px-4 py-2.5 font-medium text-bg hover:brightness-110 disabled:opacity-50"
              >
                {busy || status === 'success' ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </>
  );
}
