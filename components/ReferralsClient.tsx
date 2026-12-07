'use client';

import { useState } from 'react';
import { CheckIcon, CopyIcon, UsersIcon, CoinIcon, TargetIcon } from '@/components/icons';

/**
 * Refer & Earn client view (2026-07-28, phase 1). Pure presentation — every
 * number arrives precomputed from app/referrals/page.tsx; the only behavior
 * here is the copy-to-clipboard button.
 */
export default function ReferralsClient({
  link,
  signups,
  purchased,
  creditsEarned,
  referrerReward,
  referredReward,
}: {
  /** null = code creation transiently failed; show a retry hint, not a crash. */
  link: string | null;
  signups: number;
  purchased: number;
  creditsEarned: number;
  referrerReward: number;
  referredReward: number;
}) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be unavailable (permissions, non-secure context) — the
      // link is selectable text right next to the button, so no error state.
    }
  }

  const stats = [
    { label: 'Signed up via your link', value: signups, Icon: UsersIcon },
    { label: 'Made their first purchase', value: purchased, Icon: TargetIcon },
    { label: 'Credits earned', value: creditsEarned, Icon: CoinIcon },
  ];

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-medium text-navy">Refer &amp; Earn</h1>
      <p className="mt-1.5 text-sm text-slate">
        Share your link. When a friend signs up and makes their first purchase, you get{' '}
        <strong className="text-navy">{referrerReward} credits</strong> and they get{' '}
        <strong className="text-navy">{referredReward} bonus credits</strong> with it. No limit on
        how many friends you can refer.
      </p>

      {/* Referral link */}
      <section className="panel mt-5 p-4">
        <h2 className="readout text-sage">Your referral link</h2>
        {link ? (
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 select-all overflow-x-auto whitespace-nowrap rounded border border-hairline bg-surface px-3 py-2.5 text-sm text-ink">
              {link}
            </code>
            <button
              type="button"
              onClick={copyLink}
              className="focus-ring pressable flex flex-none items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:brightness-110"
            >
              {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate">
            Couldn&apos;t load your link just now. Refresh the page to try again.
          </p>
        )}
      </section>

      {/* Progress */}
      <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map(({ label, value, Icon }) => (
          <div key={label} className="panel flex items-center gap-3 p-4">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-md bg-primary/10 text-primary">
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-semibold text-navy">{value}</span>
              <span className="block text-xs text-slate">{label}</span>
            </span>
          </div>
        ))}
      </section>

      {/* How it works */}
      <section className="panel mt-4 p-4">
        <h2 className="readout text-sage">How it works</h2>
        <ol className="mt-2 flex flex-col gap-2.5">
          {[
            'Copy your link and share it with friends who are job hunting.',
            'They sign up through your link. You’ll see them counted here right away.',
            `When they make their first purchase (any plan or top-up), you get ${referrerReward} credits and they get ${referredReward} bonus credits. It happens automatically.`,
          ].map((step, i) => (
            <li key={step} className="flex items-start gap-3 text-sm text-slate">
              <span className="mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-mist">
          Rewards can take a while to land. They&apos;re granted the moment your friend&apos;s
          first purchase completes, not when they sign up.
        </p>
      </section>
    </main>
  );
}
