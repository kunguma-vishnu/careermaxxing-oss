'use client';

import { useState, type SVGProps } from 'react';
import Link from 'next/link';
import type { PublicRoleLink } from '@/lib/roadmap/publicRoleDirectory';
import { PlusIcon, ArrowRightIcon, RouteIcon } from '@/components/icons';
import ActionSearchBar from '@/components/kokonutui/action-search-bar';

type IconProps = SVGProps<SVGSVGElement>;

function TileIcon({ children, ...p }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[13px] w-[13px]"
      aria-hidden="true"
      {...p}
    >
      {children}
    </svg>
  );
}

/**
 * One bespoke icon per published catalog role, copied from the
 * design spec (CareerMaxxing Roadmap.dc.html) so the tile grid matches
 * the mockup exactly for the 12 roles it was drawn for. Any role/resource not
 * in this map (early-access roles, DSA practice pages) falls back to the
 * shared RouteIcon — real content, just without a bespoke glyph.
 */
const ROLE_ICONS: Record<string, React.ReactNode> = {
  'backend-engineer': (
    <TileIcon>
      <rect x="3" y="4" width="18" height="6" rx="1" />
      <rect x="3" y="14" width="18" height="6" rx="1" />
      <circle cx="7" cy="7" r="1" />
      <circle cx="7" cy="17" r="1" />
    </TileIcon>
  ),
  'frontend-engineer': (
    <TileIcon>
      <path d="M8 6L2 12l6 6" />
      <path d="M16 6l6 6-6 6" />
    </TileIcon>
  ),
  'fullstack-engineer': (
    <TileIcon>
      <path d="M12 2l9 5-9 5-9-5z" />
      <path d="M3 12l9 5 9-5" />
      <path d="M3 17l9 5 9-5" />
    </TileIcon>
  ),
  'sdet-qa': (
    <TileIcon>
      <path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z" />
      <path d="M9 12l2 2 4-4" />
    </TileIcon>
  ),
  'data-analyst': (
    <TileIcon>
      <path d="M3 3v18h18" />
      <path d="M7 16v-4M12 16V8m5 8v-7" />
    </TileIcon>
  ),
  'data-engineer': (
    <TileIcon>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </TileIcon>
  ),
  'product-manager': (
    <TileIcon>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" />
    </TileIcon>
  ),
  'business-analyst': (
    <TileIcon>
      <rect x="6" y="4" width="12" height="16" rx="2" />
      <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
      <path d="M9 11h6M9 15h6" />
    </TileIcon>
  ),
  'ui-ux-designer': (
    <TileIcon>
      <circle cx="12" cy="12" r="9" />
      <circle cx="8" cy="10" r="1.1" />
      <circle cx="12" cy="8" r="1.1" />
      <circle cx="16" cy="10" r="1.1" />
      <path d="M8 15a4 4 0 0 0 8 0" />
    </TileIcon>
  ),
  'digital-marketer': (
    <TileIcon>
      <path d="M3 10v4l4 1 9 4V5L7 9z" />
      <path d="M7 15v4a2 2 0 0 0 2 2h1" />
    </TileIcon>
  ),
  'b2b-sales': (
    <TileIcon>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M2 13h20" />
    </TileIcon>
  ),
  'financial-analyst': (
    <TileIcon>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M17 7h4v4" />
    </TileIcon>
  ),
};

function roleIcon(slug: string) {
  return ROLE_ICONS[slug] ?? <RouteIcon className="h-[13px] w-[13px]" />;
}

export default function RoadmapExplorer({
  roles,
  resources,
}: {
  roles: PublicRoleLink[];
  resources: PublicRoleLink[];
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const roleMatches = q ? roles.filter((r) => r.label.toLowerCase().includes(q)) : roles;
  const resourceMatches = q ? resources.filter((r) => r.label.toLowerCase().includes(q)) : resources;
  const noResults = !!q && roleMatches.length === 0 && resourceMatches.length === 0;

  return (
    <div>
      <ActionSearchBar
        value={query}
        onChange={setQuery}
        placeholder="Search roles or resources…"
        aria-label="Search roadmaps"
        className="max-w-md"
      />

      <section className="mt-9">
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-1.5 text-[12px] font-semibold text-slate">
            <RouteIcon className="h-3 w-3" />
            Role-based roadmaps
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {roleMatches.map((role) => (
            <Link
              key={role.slug}
              href={`/roadmap/${role.slug}`}
              // Scoped transition, not Tailwind's bare `transition` shorthand
              // — that tweens 11 properties including filter and
              // backdrop-filter, none of which change here. Hover movement is
              // gated to fine pointers via motion-safe + the hover: variant so
              // a tap on touch doesn't leave the card stuck lifted.
              className="focus-ring flex items-center gap-2.5 rounded-lg border border-hairline bg-surface p-2.5 px-3 transition-[transform,border-color,box-shadow] duration-fast ease-out-strong hover:border-primary hover:shadow-card motion-safe:hover:-translate-y-px"
            >
              <span className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
                {roleIcon(role.slug)}
              </span>
              <span className="flex-1 text-[13.5px] font-semibold text-navy">{role.label}</span>
            </Link>
          ))}
          <Link
            href="/signup"
            className="focus-ring pressable flex items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-dashed border-primary/40 p-2.5 px-3 text-[13.5px] font-semibold text-primary hover:border-primary/70 hover:bg-primary/5"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Build my roadmap
          </Link>
        </div>
      </section>

      <section className="mt-9">
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-1.5 text-[12px] font-semibold text-slate">
            <ArrowRightIcon className="h-3 w-3" />
            Practice resources
          </span>
        </div>
        {/* px-2 on the list so each row can carry its own inset hover fill
            that stops short of the panel edge, instead of the row being a
            dead-looking strip of text. */}
        <div className="panel mt-4 divide-y divide-surface-2 px-2">
          {resourceMatches.map((res) => (
            <Link
              key={res.slug}
              href={`/roadmap/${res.slug}`}
              // These rows previously had no hover, focus or press state at
              // all — the only affordance was the cursor.
              className="focus-ring group/row -mx-0 flex items-center gap-3 rounded-lg px-3 py-3.5 transition-colors duration-fast ease-out-strong hover:bg-primary/5"
            >
              <p className="flex-1 text-[13.5px] font-medium text-navy transition-colors duration-fast ease-out-strong group-hover/row:text-primary">
                {res.label}
              </p>
              <span className="flex-none text-[11px] text-mist">{res.subtitle}</span>
              <ArrowRightIcon className="h-3.5 w-3.5 flex-none text-mist transition-transform duration-fast ease-out-strong motion-safe:group-hover/row:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>

      {noResults && (
        <p className="mt-8 text-center text-[13px] text-mist">No roadmaps match &ldquo;{query.trim()}&rdquo;.</p>
      )}
    </div>
  );
}
