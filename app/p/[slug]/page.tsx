import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { createServiceClient } from '@/lib/supabase/server';
import type { PortfolioContent } from '@/lib/ai';
import {
  getPortfolioCss,
  renderPortfolioBody,
  type PortfolioTemplateId,
} from '@/lib/portfolio/templates';
import { readPortfolioExtras } from '@/lib/portfolio/extras';
import { isEntitled } from '@/lib/entitlement';
import { buildPageMetadata, DEFAULT_OG_IMAGE } from '@/lib/seo';

export const dynamic = 'force-dynamic';
// force-dynamic alone did not stop Vercel's Data Cache from replaying stale
// portfolios reads on this page (2026-07-21 incident: regenerated content
// never appeared publicly). The supabase server clients now pass
// `cache: 'no-store'` on every fetch; this route-level opt-out is the
// second layer so a future client change can't silently re-enable caching.
export const fetchCache = 'force-no-store';

/**
 * Public portfolio page — a personal website for the candidate, shareable in
 * applications and bios. Free-tier portfolios carry a "Made with
 * Careermaxxing" footer (the growth loop); paid tiers are unbranded.
 * Service client: this page is public, so it can't rely on the viewer's RLS.
 */
async function loadPortfolio(slug: string) {
  const admin = createServiceClient();
  const { data: row } = await admin
    .from('portfolios')
    .select('user_id, template, content, photo_path, extras')
    .eq('slug', slug)
    .maybeSingle();
  if (!row) return null;

  const { data: owner } = await admin
    .from('profiles')
    .select('tier, plan_kind, tier_renews_at')
    .eq('id', row.user_id)
    .single();

  const photoUrl = row.photo_path
    ? admin.storage.from('portraits').getPublicUrl(row.photo_path).data.publicUrl
    : null;

  return {
    content: row.content as PortfolioContent,
    template: (row.template as PortfolioTemplateId) ?? 'aurora',
    photoUrl,
    // Legacy rows predate the column; readPortfolioExtras degrades anything
    // missing or malformed to "no extras", which every theme renders cleanly.
    extras: readPortfolioExtras(row.extras),
    branded: !isEntitled(owner),
  };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const p = await loadPortfolio(params.slug);
  if (!p) return { title: 'Portfolio' };
  // headline is optional at render time — a pre-fix legacy row (or one that
  // exhausted runPortfolioContent's retry) can have it as '' or undefined;
  // fall back to just the name rather than emit "Name — undefined".
  const title = p.content.headline ? `${p.content.name}: ${p.content.headline}` : p.content.name;
  const description = p.content.headline || p.content.name;
  // Reuse the same photo already fetched for the page body as the share
  // image when the candidate has one, instead of the generic site default.
  return buildPageMetadata({
    title,
    description,
    path: `/p/${params.slug}`,
    image: p.photoUrl || DEFAULT_OG_IMAGE,
  });
}

export default async function PortfolioPage({ params }: { params: { slug: string } }) {
  const p = await loadPortfolio(params.slug);
  if (!p) notFound();

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: getPortfolioCss(p.template) }} />
      <div
        dangerouslySetInnerHTML={{
          __html: renderPortfolioBody(p.content, p.template, p.photoUrl, p.branded, p.extras),
        }}
      />
    </>
  );
}
