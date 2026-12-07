/**
 * Navbar dropdown stacking-context fix (2026-07-26).
 *
 * Root cause: the "More" and avatar dropdown menus were rendered inline as
 * descendants of <header>, which is `position: sticky` + `z-30` — its own
 * stacking context. Cross-context ranking is decided by that single z-30
 * number, not anything set on the menu. Job Matching's "Expand all/Collapse
 * all" bar (components/JobMatching.tsx) is ALSO `sticky top-0 z-30` — a
 * sibling stacking context tied at the same z-index. Ties are broken by DOM
 * order, and that bar comes after <header> in the tree, so it painted over
 * the dropdown (observed: "Log out" partially obscured).
 *
 * Fix: both menus now portal to document.body via a shared
 * NavDropdownMenu component, `position: fixed` + `z-40`, fully detached
 * from <header>'s stacking context — no in-page z-index/DOM position can
 * contest it again, on any page. Run with: npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const readSrc = (rel: string) => readFileSync(join(here, rel), 'utf8');
const navSrc = readSrc('../components/SiteNav.tsx');

describe('NavDropdownMenu: portaled, viewport-fixed, own stacking context', () => {
  test('imports createPortal from react-dom', () => {
    assert.match(navSrc, /import \{ createPortal \} from 'react-dom';/);
  });

  test('renders via createPortal to document.body, not inline in the tree', () => {
    const start = navSrc.indexOf('function NavDropdownMenu(');
    const end = navSrc.indexOf('export default function SiteNav()', start);
    const body = navSrc.slice(start, end);
    assert.match(body, /return createPortal\(/);
    assert.match(body, /document\.body/);
  });

  test('the portaled node is `position: fixed` with a z-index higher than any known page sticky bar (z-30) but below true blocking modals (z-50)', () => {
    const start = navSrc.indexOf('function NavDropdownMenu(');
    const end = navSrc.indexOf('export default function SiteNav()', start);
    const body = navSrc.slice(start, end);
    assert.match(body, /className=\{`fixed z-40 /);
  });

  test('position is computed from the anchor button\'s real bounding rect (viewport-relative), not the old header-relative absolute/mt- offsets', () => {
    const start = navSrc.indexOf('function NavDropdownMenu(');
    const end = navSrc.indexOf('export default function SiteNav()', start);
    const body = navSrc.slice(start, end);
    assert.match(body, /getBoundingClientRect\(\)/);
    assert.match(body, /window\.addEventListener\('resize', update\)/);
    assert.match(body, /window\.addEventListener\('scroll', update, true\)/);
  });
});

describe('Both dropdowns (Free, avatar) render outside <header>\'s stacking context', () => {
  test('"Free" dropdown renders via NavDropdownMenu, not an inline absolute div', () => {
    const moreStart = navSrc.indexOf("menu === 'free' &&");
    const moreEnd = navSrc.indexOf(')}', moreStart);
    const region = navSrc.slice(moreStart, moreEnd);
    assert.match(region, /<NavDropdownMenu anchorRef=\{freeGroupRef\} align="left" widthClassName="w-48" menuRef=\{menuElRef\}>/);
  });

  test('avatar dropdown is the Radix-based ProfileDropdown (kokonutui, 2026-07-27), which portals and positions itself', () => {
    // The avatar menu no longer goes through NavDropdownMenu at all — it was
    // migrated to components/kokonutui/profile-dropdown.tsx, whose
    // DropdownMenuContent (components/ui/dropdown-menu.tsx) renders inside
    // DropdownMenuPrimitive.Portal at z-50, so it is equally immune to the
    // original <header> stacking-context bug this file guards against.
    assert.match(navSrc, /import ProfileDropdown from '@\/components\/kokonutui\/profile-dropdown';/);
    assert.match(navSrc, /<ProfileDropdown\n/);
    assert.match(navSrc, /onSignOut=\{signOut\}/);
    assert.doesNotMatch(navSrc, /menu === 'avatar'/);

    const ddSrc = readSrc('../components/ui/dropdown-menu.tsx');
    assert.match(ddSrc, /DropdownMenuPrimitive\.Portal/);
    assert.match(ddSrc, /z-50 /);
    // Label moved to content/shared/nav.json (site-content system, 2026-07-27).
    const pdSrc = readSrc('../components/kokonutui/profile-dropdown.tsx');
    assert.match(pdSrc, /\{links\.signOut\}/);
  });

  test('no dropdown menu content is still rendered as an inline `absolute ... shadow-card` div inside <header> (the old, buggy pattern)', () => {
    const headerStart = navSrc.indexOf('<header');
    const headerEnd = navSrc.indexOf('</header>', headerStart);
    const headerBody = navSrc.slice(headerStart, headerEnd);
    assert.doesNotMatch(headerBody, /className="absolute (left|right)-0[^"]*shadow-card/);
  });
});

describe('Outside-click / Escape close logic accounts for the portaled menu', () => {
  test('a shared menuElRef exists and is checked alongside barRef so clicks INSIDE the portaled menu are never treated as "outside"', () => {
    assert.match(navSrc, /const menuElRef = useRef<HTMLDivElement>\(null\);/);
    const start = navSrc.indexOf('function onDown(e: MouseEvent)');
    const end = navSrc.indexOf('function onKey(e: KeyboardEvent)', start);
    const body = navSrc.slice(start, end);
    assert.match(body, /insideBar = !!barRef\.current\?\.contains\(target\)/);
    assert.match(body, /insideMenu = !!menuElRef\.current\?\.contains\(target\)/);
    assert.match(body, /if \(!insideBar && !insideMenu\) setMenu\(null\);/);
  });

  test('Escape-to-close and route-change-to-close are unchanged', () => {
    assert.match(navSrc, /if \(e\.key === 'Escape'\) setMenu\(null\);/);
    assert.match(navSrc, /setMenu\(null\);\s*setMobileOpen\(false\);\s*\}, \[pathname\]\);/);
  });
});

describe('The colliding page element that exposed the bug is still z-30 (Job Matching\'s sticky accordion controls) — confirms the fix is general, not a downgrade of that bar', () => {
  test('components/JobMatching.tsx still has its sticky z-30 "Expand all/Collapse all" bar untouched', () => {
    const jmSrc = readSrc('../components/JobMatching.tsx');
    assert.match(jmSrc, /className="sticky top-0 z-30 -mx-6 mb-4 bg-bg\/95 px-6 py-2\.5 backdrop-blur"/);
  });

  test('the header itself keeps its existing z-30 — the fix removes the menu from that stacking context rather than escalating an app-wide z-index arms race', () => {
    assert.match(navSrc, /className="sticky top-0 z-30 w-full max-w-full/);
  });
});

describe('Mobile full-screen menu is unaffected (already the highest non-modal z-index, no dropdown involved)', () => {
  test('mobile overlay stays z-50, fixed inset-0, outside <header> — same as before this fix', () => {
    const navSrcLocal = navSrc;
    assert.match(navSrcLocal, /className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface md:hidden"/);
  });
});
