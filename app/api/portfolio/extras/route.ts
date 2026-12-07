import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizePortfolioExtras, readPortfolioExtras } from '@/lib/portfolio/extras';

export const runtime = 'nodejs';

/**
 * User-authored portfolio extras (hobbies, references, languages, skill and
 * tool ratings).
 *
 * Deliberately a separate route from POST /api/portfolio, which carries the
 * AI call, the credit spend, the rate limit and the generation lock. Nothing
 * here touches any of those: editing extras is free, unthrottled, involves no
 * model call, and writes only the `extras` column — so `content` (the
 * AI-generated core) can never be disturbed by a form save, and a regenerate
 * can never clobber hand-entered data.
 *
 * Free for every tier: this is the user's own data, not a paid feature.
 */

/** GET: the signed-in user's extras. Zero tokens. */
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const { data: row } = await supabase
    .from('portfolios')
    .select('extras')
    .eq('user_id', user.id)
    .maybeSingle();

  return NextResponse.json({ extras: readPortfolioExtras(row?.extras) });
}

/**
 * PATCH: replace the extras object wholesale with a sanitized version of the
 * submitted form. Replace rather than merge is intentional — the modal always
 * submits the complete set, so a merge would make removing the last hobby (or
 * the last reference) impossible.
 */
export async function PATCH(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  }

  // Total function: drops unknown keys, trims, caps lengths, clamps ratings,
  // and discards half-filled rows. A blank form legitimately yields {}.
  const extras = sanitizePortfolioExtras((body as { extras?: unknown }).extras);

  // Scoped by user_id AND by RLS ("own portfolios write"). Updating rather
  // than upserting: extras belong to an existing portfolio, and creating a
  // bare row here would violate the table's NOT NULL `content`/`slug`.
  const { data: updated, error } = await supabase
    .from('portfolios')
    .update({ extras })
    .eq('user_id', user.id)
    .select('user_id')
    .maybeSingle();

  if (error) {
    console.error('portfolio extras save failed:', error);
    return NextResponse.json({ error: 'Could not save your details.' }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json(
      { error: 'Create your portfolio first, then add these details.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ extras });
}
