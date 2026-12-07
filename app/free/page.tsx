import Link from 'next/link';
import type { Metadata } from 'next';
import { PUBLIC_ROLE_LINKS, PUBLIC_EARLY_ACCESS_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';
import { RouteIcon, ArrowRightIcon, ListIcon } from '@/components/icons';
import { free } from '@/content';

/**
 * Public, unauthenticated resources hub — the landing target for the navbar's
 * "Free" item (components/SiteNav.tsx). Deliberately a lightweight index into
 * existing free content rather than a re-implementation of it: the full
 * role-roadmap grid already lives at /roadmap (RoadmapExplorer), and the two
 * DSA pages are already standalone. This page just surfaces them one level up
 * so "Free" has somewhere real to land, without duplicating that content.
 *
 * Counts are computed from lib/roadmap/publicRoleDirectory.ts (the single
 * source of truth for published public pages) rather than hardcoded, so this
 * page can't drift out of sync with what's actually live.
 */
export const metadata: Metadata = {
  title: 'Free Career Resources | Careermaxxing',
  description:
    'Free, no-signup career resources: role-specific "how to become a…" roadmaps and DSA interview practice.',
  alternates: { canonical: '/free' },
};

const roleCount = PUBLIC_ROLE_LINKS.length + PUBLIC_EARLY_ACCESS_ROLE_LINKS.length;

export default function FreeResourcesPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <h1 className="mt-6 text-3xl font-semibold text-navy">{free.heading}</h1>
      <p className="mt-2 text-slate">{free.subheading}</p>

      <div className="mt-8 flex flex-col gap-4">
        <Link
          href="/roadmap"
          className="panel panel-interactive focus-ring flex items-center gap-4 p-5"
        >
          <span className="grid h-11 w-11 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
            <RouteIcon className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-base font-semibold text-navy">{free.roadmapsCard.title}</span>
            <span className="mt-0.5 block text-sm text-slate">
              {roleCount}
              {free.roadmapsCard.descriptionSuffix}
            </span>
          </span>
          <ArrowRightIcon className="h-4 w-4 flex-none text-mist" />
        </Link>

        <Link
          href="/roadmap/dsa-75"
          className="panel panel-interactive focus-ring flex items-center gap-4 p-5"
        >
          <span className="grid h-11 w-11 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
            <ListIcon className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-base font-semibold text-navy">{free.dsa75Card.title}</span>
            <span className="mt-0.5 block text-sm text-slate">{free.dsa75Card.description}</span>
          </span>
          <ArrowRightIcon className="h-4 w-4 flex-none text-mist" />
        </Link>

        <Link
          href="/roadmap/dsa-faq-150"
          className="panel panel-interactive focus-ring flex items-center gap-4 p-5"
        >
          <span className="grid h-11 w-11 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
            <ListIcon className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-base font-semibold text-navy">{free.dsaFaqCard.title}</span>
            <span className="mt-0.5 block text-sm text-slate">{free.dsaFaqCard.description}</span>
          </span>
          <ArrowRightIcon className="h-4 w-4 flex-none text-mist" />
        </Link>
      </div>

      <p className="mt-10 text-center text-sm text-mist">
        {free.footerPrompt}{' '}
        <Link href="/signup" className="text-primary hover:underline">
          {free.footerCta}
        </Link>
        .
      </p>
    </main>
  );
}
