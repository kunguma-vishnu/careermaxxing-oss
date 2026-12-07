'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { isEntitled } from '@/lib/entitlement';
import { trackEvent } from '@/lib/analytics/client';
import { ArrowRightIcon } from '@/components/icons';

/**
 * Auth-aware CTA at the top of the public /roadmap hub. Client-only so the
 * hub stays statically prerendered (no server session read) — same island
 * pattern as components/NotFoundPrimaryAction.tsx / SiteNav.tsx.
 *
 * States:
 *  - signed out               → "Sign up" (/signup)
 *  - signed in, not entitled  → "Upgrade" (/pricing)
 *  - signed in, entitled       → "My Roadmap" (/myroadmap)
 *
 * Roadmap generation is a paid feature (lib/pricing.ts), so the copy never
 * calls the personalized plan free — the public role pages are the free part.
 */

type State =
  | { kind: 'loading' }
  | { kind: 'anon' }
  | { kind: 'free' }
  | { kind: 'paid' };

export default function RoadmapCtaBanner() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [shownLogged, setShownLogged] = useState(false);

  useEffect(() => {
    if (shownLogged) return;
    if (state.kind !== 'anon' && state.kind !== 'free') return;
    trackEvent('upgrade_prompt_shown', { surface: 'roadmap_cta_banner', state: state.kind });
    setShownLogged(true);
  }, [state.kind, shownLogged]);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function resolve() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!session) {
        setState({ kind: 'anon' });
        return;
      }
      try {
        const res = await fetch('/api/credits', { cache: 'no-store' });
        if (cancelled) return;
        if (!res.ok) {
          setState({ kind: 'free' });
          return;
        }
        const data = await res.json().catch(() => null);
        setState({ kind: isEntitled(data?.profile ?? null) ? 'paid' : 'free' });
      } catch {
        if (!cancelled) setState({ kind: 'free' });
      }
    }

    void resolve();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => void resolve());
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  // Paid users get a direct route to their plan. Everyone else gets the pitch.
  const paid = state.kind === 'paid';
  const href = paid ? '/myroadmap' : state.kind === 'free' ? '/pricing' : '/signup';
  const cta = paid ? 'My Roadmap' : state.kind === 'free' ? 'Upgrade to build my plan' : 'Sign up to build my plan';

  return (
    <div className="panel mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      {/* Measure capped at ~68ch rather than max-w-2xl: at 12px the paragraph
          ran past 100 characters per line, well beyond a comfortable read. */}
      <div className="max-w-[68ch]">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">Interview Ready</p>
        <h2 className="mt-1 text-[15px] font-semibold leading-snug text-navy">
          {paid ? 'Your personalized 30-day plan is ready to continue' : 'Turn this roadmap into a personalized 30-day plan'}
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate">
          {paid
            ? 'Pick up where you left off: role-specific interview practice in the right order, with a guided Build-a-Project track alongside it.'
            : 'Interview Ready builds a 30-day interview-prep plan around your resume and a specific target role. Real practice in the right order, plus a guided Build-a-Project track. It is a paid feature, so you get a plan made for you, not a generic checklist.'}
        </p>
      </div>
      <Link
        href={href}
        className="focus-ring pressable group/cta inline-flex flex-none items-center gap-1.5 self-start whitespace-nowrap rounded-lg bg-primary px-4 py-2 text-[13px] font-medium text-on-primary hover:bg-primary-dark sm:self-auto"
      >
        {cta}
        <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-fast ease-out-strong motion-safe:group-hover/cta:translate-x-0.5" />
      </Link>
    </div>
  );
}
