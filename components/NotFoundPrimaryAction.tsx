'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { notFound } from '@/content';

/**
 * Primary action for app/not-found.tsx. Renders "Go Home" in the static
 * prerender, then swaps to "Go to Profile" after mount if a session exists.
 * The check is client-side on purpose: reading the auth cookie on the server
 * (the old approach) forced the 404 boundary — and with it every route in
 * the app — into dynamic rendering. getSession() only reads local storage/
 * cookies, no network round-trip.
 */
export default function NotFoundPrimaryAction() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    createClient()
      .auth.getSession()
      .then(({ data: { session } }) => {
        if (!cancelled && session) setSignedIn(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Link
      href={signedIn ? '/profile' : '/'}
      className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
    >
      {signedIn ? notFound.goToProfile : notFound.goHome}
    </Link>
  );
}
