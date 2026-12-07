import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { PortfolioContent } from '@/lib/ai';
import { renderPortfolioDocument, type PortfolioTemplateId } from '@/lib/portfolio/templates';
import { readPortfolioExtras } from '@/lib/portfolio/extras';
import { isEntitled } from '@/lib/entitlement';

export const runtime = 'nodejs';

/**
 * Download the portfolio as a standalone HTML file (paid tiers — the
 * "host it wherever you want" perk). Unbranded: no footer link.
 */
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const [{ data: profile }, { data: row }] = await Promise.all([
    supabase.from('profiles').select('tier, plan_kind, tier_renews_at').eq('id', user.id).single(),
    supabase.from('portfolios').select('slug, template, content, photo_path, extras').eq('user_id', user.id).maybeSingle(),
  ]);

  if (!isEntitled(profile)) {
    return NextResponse.json(
      { error: 'HTML download is part of the paid plans.' },
      { status: 403 }
    );
  }
  if (!row) return NextResponse.json({ error: 'No portfolio yet.' }, { status: 404 });

  const photoUrl = row.photo_path
    ? supabase.storage.from('portraits').getPublicUrl(row.photo_path).data.publicUrl
    : null;

  const html = renderPortfolioDocument(
    row.content as PortfolioContent,
    row.template as PortfolioTemplateId,
    photoUrl,
    false, // paid export is unbranded
    readPortfolioExtras(row.extras)
  );

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename="${row.slug}.html"`,
    },
  });
}
