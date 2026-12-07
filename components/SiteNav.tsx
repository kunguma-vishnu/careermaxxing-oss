'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { effectiveTier, isEntitled, type EntitlementProfile } from '@/lib/entitlement';
import { resolveSpendableBalance } from '@/lib/credits/creditSource';
import { TIERS, type TierId } from '@/lib/pricing';
import ThemeToggle from '@/components/ThemeToggle';
import { nav, resolveTokens } from '@/content';
import ProfileDropdown from '@/components/kokonutui/profile-dropdown';
import {
  TargetIcon,
  RouteIcon,
  HistoryIcon,
  CoinIcon,
  LogOutIcon,
  ChevronDownIcon,
  MenuIcon,
  XIcon,
  UserIcon,
  UsersIcon,
  BookIcon,
} from '@/components/icons';

/**
 * The ONE navbar for the whole site. Rendered once in app/layout.tsx (like
 * Footer), so every route gets it without per-page wiring — this replaces the
 * old split of <NavBar> (signed-in, prop-fed) + <PublicHeader> (signed-out) +
 * the assorted inline page headers.
 *
 * STATIC-SAFE BY CONSTRUCTION. It never reads the session on the server, so
 * dropping it into the root layout does NOT force the statically-prerendered
 * public pages (/, /login, /signup, /help, /privacy, /terms, /refund-policy,
 * /roadmap + every /roadmap/[role]) into per-request rendering. Auth/plan/
 * credits are resolved on the CLIENT after mount — the same pattern as
 * components/NotFoundPrimaryAction.tsx:
 *   1. supabase.auth.getSession()  — local read, no round-trip, gives email.
 *   2. GET /api/credits            — RLS-scoped, returns { profile:{tier,
 *      plan_kind,tier_renews_at}, balance }; 401 ⇒ signed out.
 * The first client paint (and the static HTML) shows the signed-out bar; it
 * swaps to the avatar once a session is confirmed. Balance stays live via the
 * existing `careermaxxing:credits-changed` bus (lib/creditsBus.ts).
 *
 * Hidden on public portfolio pages (/p/[slug]) — the candidate's own site,
 * where our chrome doesn't belong (matches Footer).
 */

const CREDITS_TIP = resolveTokens(nav.credits.tip);

interface SignedInInfo {
  email: string;
  /** null while /api/credits is still in flight — dropdown shows a dash. */
  profile: EntitlementProfile | null;
  balance: number | null;
}

/** null = still resolving; false = signed out; object = signed in. */
type Auth = null | false | SignedInInfo;

/**
 * Shared dropdown-menu renderer for both the "More" and avatar menus
 * (2026-07-26 stacking-context fix). Root cause: the old inline
 * `<div className="absolute ...">` menus lived inside `<header>`, which is
 * `position: sticky` + `z-30` — a stacking context whose CROSS-CONTEXT
 * ranking is decided by that single z-30 number, not anything set on the
 * menu itself. Any page that ALSO has a `position: sticky/fixed` element at
 * z-30 (e.g. Job Matching's "Expand all/Collapse all" bar,
 * `components/JobMatching.tsx`) creates a sibling stacking context tied at
 * the same z-index, and ties are broken by DOM order — the page's bar comes
 * after `<header>` in the tree, so it wins and paints over the dropdown.
 * Portaling the menu to `document.body` with its own high z-index removes
 * it from `<header>`'s stacking context entirely, so no in-page z-index or
 * DOM position can ever contest it again, on any page, present or future.
 * `position: fixed` (not absolute) anchors it to the viewport regardless of
 * where in the DOM it's mounted.
 */
function NavDropdownMenu({
  anchorRef,
  align,
  widthClassName,
  menuRef,
  children,
}: {
  anchorRef: React.RefObject<HTMLElement>;
  align: 'left' | 'right';
  widthClassName: string;
  menuRef: React.RefObject<HTMLDivElement>;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    function update() {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setPos({
        top: r.bottom + 6,
        left: align === 'left' ? r.left : r.right,
      });
    }
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [anchorRef, align]);

  if (!pos || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      className={`fixed z-40 rounded-lg border border-hairline bg-surface p-1 shadow-card ${widthClassName}`}
      style={{
        top: pos.top,
        left: align === 'left' ? pos.left : undefined,
        // Right-aligned menus (avatar) position via `right` off the
        // viewport edge so the menu never runs off-screen on narrow widths.
        right: align === 'right' ? window.innerWidth - pos.left : undefined,
      }}
    >
      {children}
    </div>,
    document.body
  );
}

export default function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [auth, setAuth] = useState<Auth>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menu, setMenu] = useState<'free' | null>(null);
  const barRef = useRef<HTMLElement>(null);
  const freeGroupRef = useRef<HTMLDivElement>(null);
  // Whichever menu is open renders its portaled content here — used by the
  // outside-click check below, since portaled content is no longer a
  // descendant of `barRef` and would otherwise look like an "outside" click.
  const menuElRef = useRef<HTMLDivElement>(null);

  // ---- resolve auth/plan/credits on the client (never on the server) ----
  const loadCredits = useCallback(async (): Promise<Pick<SignedInInfo, 'profile' | 'balance'>> => {
    try {
      const res = await fetch('/api/credits', { cache: 'no-store' });
      if (!res.ok) return { profile: null, balance: null };
      const data = await res.json().catch(() => null);
      return {
        profile: (data?.profile ?? null) as EntitlementProfile | null,
        balance: data?.credits ? resolveSpendableBalance(data.credits) : data?.balance ?? null,
      };
    } catch {
      return { profile: null, balance: null };
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function load() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!session) {
        setAuth(false);
        return;
      }
      const email = session.user.email ?? '';
      // Show the avatar immediately; enrich tier/balance when /api/credits lands.
      setAuth({ email, profile: null, balance: null });
      const { profile, balance } = await loadCredits();
      if (cancelled) return;
      setAuth((prev) => (prev ? { ...prev, profile, balance } : { email, profile, balance }));
    }

    void load();

    // Live balance: re-read /api/credits whenever a spend/refund/purchase fires.
    const onCreditsChanged = () => {
      void (async () => {
        const { profile, balance } = await loadCredits();
        if (cancelled) return;
        setAuth((prev) => (prev ? { ...prev, profile, balance } : prev));
      })();
    };
    window.addEventListener('careermaxxing:credits-changed', onCreditsChanged);

    // Reflect sign-in / sign-out that happens in this tab without a full reload.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => void load());

    return () => {
      cancelled = true;
      window.removeEventListener('careermaxxing:credits-changed', onCreditsChanged);
      subscription.unsubscribe();
    };
  }, [loadCredits]);

  // Close any open dropdown on outside click / route change / Escape.
  useEffect(() => {
    if (!menu) return;
    function onDown(e: MouseEvent) {
      const target = e.target as Node;
      const insideBar = !!barRef.current?.contains(target);
      const insideMenu = !!menuElRef.current?.contains(target);
      if (!insideBar && !insideMenu) setMenu(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(null);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  useEffect(() => {
    setMenu(null);
    setMobileOpen(false);
  }, [pathname]);

  // Hidden on public portfolio pages (same rule as Footer).
  if (pathname?.startsWith('/p/')) return null;

  const signedIn = auth ? auth : null;
  const initial = (signedIn?.email?.trim()?.[0] ?? '?').toUpperCase();
  const tierId = effectiveTier(signedIn?.profile) as TierId;
  const tierName = TIERS[tierId]?.name ?? 'Free';
  const entitled = isEntitled(signedIn?.profile ?? null);
  const balanceLabel = signedIn?.balance == null ? '—' : `${signedIn.balance}`;

  async function signOut() {
    await createClient().auth.signOut();
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  }

  const isActive = (href: string) => pathname === href;

  // Signed-out visitors can't use Job Matching yet, so Pricing (useful for
  // deciding whether to sign up) takes its place. Signed-in Roadmap points at
  // the personalized /myroadmap experience; signed-out visitors get the
  // public /roadmap hub instead, but as a "Free" dropdown item (below) rather
  // than a top-level link, since they can't use the personalized product yet.
  // Shared by both the desktop bar and the mobile overlay below, since both
  // map over this same array.
  const centerLinks: { href: string; label: string; Icon: typeof TargetIcon }[] = signedIn
    ? [
        { href: '/job-matching', label: nav.links.jobMatching, Icon: TargetIcon },
        { href: '/myroadmap', label: nav.links.myRoadmap, Icon: RouteIcon },
      ]
    : [{ href: '/pricing', label: nav.links.pricing, Icon: CoinIcon }];

  return (
    <>
      <header
        ref={barRef}
        className="sticky top-0 z-30 w-full max-w-full border-b border-hairline bg-surface/90 backdrop-blur"
      >
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Left: brand → home */}
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 text-lg font-semibold tracking-tight text-navy"
          >
            <img src="/logo-mark.png" alt="" className="h-7 w-7 flex-none" />
            <span className="truncate">{nav.brand}</span>
          </Link>

          {/* Right-hand group: nav links + theme + login/avatar, clustered
              together near the right edge (logo stays pinned far left with
              the remaining space acting as a spacer via justify-between). */}
          <div className="hidden items-center gap-1 md:flex lg:gap-2">
            <nav className="flex items-center gap-1 lg:gap-2">
              {centerLinks.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={`focus-ring pressable flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm transition-colors duration-fast ease-out-strong ${
                    isActive(href)
                      ? 'bg-primary/10 font-medium text-primary'
                      : 'text-slate hover:bg-primary/5 hover:text-primary'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}

              {/* "Free" split trigger: the label navigates straight to /free
                  (the public resources hub); the adjacent chevron opens
                  NavDropdownMenu for its sub-items (the avatar menu is now a
                  Radix DropdownMenu — see ProfileDropdown — and manages its
                  own portal/positioning). A single element can't both
                  navigate away and reveal a menu on one click, so this splits
                  the two actions into two adjacent hit targets sharing one
                  visual group. */}
              <div
                ref={freeGroupRef}
                className={`focus-ring relative flex items-center rounded-md text-sm transition-colors duration-fast ease-out-strong ${
                  isActive('/free') || menu === 'free'
                    ? 'bg-primary/10 text-primary'
                    : 'text-slate hover:bg-primary/5 hover:text-primary'
                }`}
              >
                {/* One line, matching every sibling nav item. This used to be
                    a flex-col stacking Line1 over Line2, which made the item
                    43px tall against 32px siblings — the label's baseline sat
                    off the row's optical centre and the whole bar read as
                    misaligned. The two content keys are joined rather than
                    replaced so the content schema is untouched. */}
                <Link
                  href="/free"
                  className={`whitespace-nowrap py-1.5 pl-2.5 pr-1 ${isActive('/free') ? 'font-medium' : ''}`}
                >
                  {nav.links.freeResourcesLine1} {nav.links.freeResourcesLine2}
                </Link>
                <button
                  onClick={() => setMenu((m) => (m === 'free' ? null : 'free'))}
                  aria-expanded={menu === 'free'}
                  aria-haspopup="menu"
                  aria-label="Free resources menu"
                  className="py-1.5 pl-0.5 pr-2"
                >
                  <ChevronDownIcon
                    className={`h-3.5 w-3.5 transition-transform duration-base ease-out-strong ${menu === 'free' ? 'rotate-180' : ''}`}
                  />
                </button>
                {menu === 'free' && (
                  <NavDropdownMenu anchorRef={freeGroupRef} align="left" widthClassName="w-48" menuRef={menuElRef}>
                    {/* Always first: links to the public /roadmap hub. For
                        signed-in users this is deliberately distinct from the
                        top-level Roadmap link (which goes to their personal
                        /myroadmap) — this one is for browsing the general
                        role-roadmap library, not a duplicate destination. */}
                    <Link
                      href="/roadmap"
                      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-ink hover:bg-primary/5 hover:text-primary"
                    >
                      <RouteIcon className="h-4 w-4" />
                      {nav.links.roadmap}
                    </Link>
                    <div className="my-1 border-t border-hairline" />
                    {/* No Company/About route exists yet — placeholder, not a link. */}
                    <span className="flex cursor-default items-center justify-between rounded-md px-3 py-2 text-sm text-mist">
                      {nav.freeMenu.companyLabel}
                      <span className="text-[10px] uppercase tracking-wide">{nav.freeMenu.companySoonBadge}</span>
                    </span>
                    <span className="block rounded-md px-3 py-2 text-xs italic text-mist">{nav.freeMenu.moreToCome}</span>
                  </NavDropdownMenu>
                )}
              </div>
            </nav>

            <span className="mx-1 h-5 w-px bg-hairline" aria-hidden="true" />

            <ThemeToggle />

            {signedIn ? (
              <ProfileDropdown
                email={signedIn.email}
                initial={initial}
                balanceLabel={balanceLabel}
                creditsLabel={nav.credits.label}
                creditsTip={CREDITS_TIP}
                tierName={tierName}
                entitled={entitled}
                links={{
                  myProfile: nav.links.myProfile,
                  currentPlan: nav.currentPlan,
                  history: nav.links.history,
                  referrals: nav.links.referrals,
                  help: nav.links.help,
                  signOut: nav.signOut,
                }}
                onSignOut={signOut}
              />
            ) : (
              <Link
                href="/login"
                className="focus-ring pressable whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-slate hover:bg-primary/5 hover:text-primary"
              >
                {nav.login}
              </Link>
            )}
          </div>

          {/* Mobile: theme + burger */}
          <div className="flex items-center gap-1 md:hidden">
            <ThemeToggle />
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="focus-ring pressable grid h-9 w-9 flex-none place-items-center rounded-md text-slate hover:bg-primary/5 hover:text-primary"
            >
              <MenuIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile full-screen menu — OUTSIDE the blurred header (backdrop-blur
          creates a containing block that would trap position:fixed). */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface md:hidden">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <span className="flex items-center gap-2 text-lg font-semibold tracking-tight text-navy">
              <img src="/logo-mark.png" alt="" className="h-7 w-7 flex-none" />
              {nav.brand}
            </span>
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="focus-ring pressable grid h-9 w-9 place-items-center rounded-md text-slate hover:bg-primary/5 hover:text-primary"
            >
              <XIcon className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex flex-1 flex-col divide-y divide-hairline">
            {centerLinks.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-5 py-4 text-base ${
                  isActive(href) ? 'bg-primary/10 font-medium text-primary' : 'text-ink'
                }`}
              >
                <Icon className="h-5 w-5 flex-none" />
                {label}
              </Link>
            ))}

            <Link
              href="/free"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-5 py-4 text-base transition-colors duration-fast ease-out-strong ${
                isActive('/free') ? 'bg-primary/10 font-medium text-primary' : 'text-ink'
              }`}
            >
              {/* Every other row in this list leads with a 20px icon, so
                  without one this label started 32px left of its siblings and
                  broke the column. */}
              <BookIcon className="h-5 w-5 flex-none" />
              {nav.links.freeResourcesMobile}
            </Link>
            {/* Always shown: links to the public /roadmap hub, distinct from
                the personal /myroadmap link signed-in users get above. */}
            <Link
              href="/roadmap"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-5 py-4 text-base ${
                isActive('/roadmap') ? 'bg-primary/10 font-medium text-primary' : 'text-ink'
              }`}
            >
              <RouteIcon className="h-5 w-5 flex-none" />
              {nav.links.roadmap}
            </Link>

            {signedIn ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-5 py-4 text-base text-ink"
                >
                  <UserIcon className="h-5 w-5 flex-none" />
                  {nav.links.myProfile}
                </Link>
                <div className="flex items-center justify-between px-5 py-4 text-base text-ink" title={CREDITS_TIP}>
                  <span className="flex items-center gap-3">
                    <CoinIcon className="h-5 w-5 flex-none text-warning" />
                    {nav.credits.label}
                  </span>
                  <span className="font-medium">{balanceLabel}</span>
                </div>
                <Link
                  href="/pricing"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-5 py-4 text-base text-ink"
                >
                  <span>{nav.currentPlan}</span>
                  <span className={`text-sm ${entitled ? 'text-primary' : 'text-mist'}`}>{tierName}</span>
                </Link>
                <Link
                  href="/history"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-5 py-4 text-base text-ink"
                >
                  <HistoryIcon className="h-5 w-5 flex-none" />
                  {nav.links.history}
                </Link>
                <Link
                  href="/referrals"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-5 py-4 text-base text-ink"
                >
                  <UsersIcon className="h-5 w-5 flex-none" />
                  {nav.links.referrals}
                </Link>
                <Link
                  href="/help"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-5 py-4 text-base text-ink"
                >
                  {nav.links.help}
                </Link>
                <button
                  onClick={signOut}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left text-base text-danger"
                >
                  <LogOutIcon className="h-5 w-5 flex-none" />
                  {nav.signOut}
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 px-5 py-4 text-base font-medium text-primary"
              >
                {nav.login}
              </Link>
            )}

            {/* Theme toggle is also in the collapsed bar, but the open overlay
                covers it — repeat it here so it's always reachable. */}
            <div className="flex items-center justify-between px-5 py-3">
              <span className="text-base text-ink">{nav.themeLabel}</span>
              <ThemeToggle />
            </div>

            <span className="flex cursor-default items-center justify-between px-5 py-4 text-base text-mist">
              {nav.freeMenu.companyLabel}
              <span className="text-[10px] uppercase tracking-wide">{nav.freeMenu.companySoonBadge}</span>
            </span>
            <span className="px-5 py-3 text-sm italic text-mist">{nav.freeMenu.moreToCome}</span>
          </nav>
        </div>
      )}
    </>
  );
}
