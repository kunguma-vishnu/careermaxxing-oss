import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * supabase-js issues its PostgREST reads through the global `fetch`, which
 * Next.js patches with its Data Cache. On Vercel that cache persists across
 * requests AND deployments, and it was observed (2026-07-21) serving stale
 * `portfolios` rows on the public /p/[slug] page even though that route is
 * `force-dynamic`: a portfolio regeneration wrote the new content to the DB,
 * but the live page kept rendering the pre-regeneration row indefinitely.
 * Database reads must never be cached — every query goes to origin.
 */
const noStoreFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, cache: 'no-store' });

/**
 * User-scoped server client (anon key + session cookies).
 * Use this for everything that should respect RLS — including spend_credit /
 * refund_credit RPCs, which rely on auth.uid().
 */
export function createClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: noStoreFetch },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component — middleware handles refresh.
          }
        },
      },
    }
  );
}

/**
 * Service-role client. Bypasses RLS — only for server-side billing code
 * (tier changes, credit grants) after the caller's identity is verified.
 */
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false }, global: { fetch: noStoreFetch } }
  );
}
