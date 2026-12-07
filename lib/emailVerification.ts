/**
 * Server-side email-verification gate for credit-spending routes.
 *
 * Defense-in-depth alongside the Supabase dashboard "Confirm email" toggle:
 * even if that toggle is ever switched off again, routes that spend free
 * credits refuse to run for an email/password account whose address was
 * never confirmed. While the toggle is ON this check is a no-op for normal
 * users (Supabase won't issue a session before confirmation); while the
 * toggle is OFF, Supabase autoconfirms at signup (`email_confirmed_at` is
 * set immediately), so existing accounts are never retroactively locked out.
 *
 * OAuth accounts (Google/GitHub) pass regardless of `email_confirmed_at`:
 * their address is asserted by the provider, and the abuse vector this
 * guards against — inventing throwaway addresses to farm free credits —
 * only exists for the `email` provider.
 */

/**
 * Structural subset of Supabase's `User` — kept dependency-free so this
 * module stays a pure, `node --test`-able unit like the rest of `lib/`.
 */
export type VerifiableUser = {
  email_confirmed_at?: string | null;
  app_metadata?: {
    provider?: string;
    providers?: string[];
  };
};

export function isEmailVerified(user: VerifiableUser): boolean {
  if (user.email_confirmed_at) return true;
  const meta = user.app_metadata ?? {};
  const providers =
    meta.providers && meta.providers.length > 0
      ? meta.providers
      : meta.provider
        ? [meta.provider]
        : [];
  return providers.some((p) => p && p !== 'email');
}

/** Stable machine-readable code carried alongside the human message. */
export const EMAIL_UNCONFIRMED_CODE = 'email_unconfirmed';

/**
 * Human-facing text — clients render the `error` field of a failed response
 * directly (see components/ProfileClient.tsx / JobMatching.tsx), so the
 * message itself goes in `error`, with `code` for programmatic checks.
 */
export const EMAIL_UNCONFIRMED_BODY = {
  error:
    'Confirm your email address to use this feature. Click the link in the confirmation email we sent you, then try again.',
  code: EMAIL_UNCONFIRMED_CODE,
} as const;
