'use client';

/**
 * Adapted from kokonutui's "Profile Dropdown" (https://kokonutui.com). The
 * original ships fixed sample content (avatar image, Model/Subscription
 * rows) built around lucide-react. This keeps its shell — a Radix
 * DropdownMenu replacing SiteNav's old hand-rolled portal/position-tracking
 * NavDropdownMenu — but takes SiteNav's real menu content as props instead
 * of hardcoding it, and uses this project's icon set + tokens.
 */

import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserIcon, CoinIcon, HistoryIcon, UsersIcon, LogOutIcon } from '@/components/icons';

export interface ProfileDropdownLinks {
  myProfile: string;
  currentPlan: string;
  history: string;
  referrals: string;
  help: string;
  signOut: string;
}

export default function ProfileDropdown({
  email,
  initial,
  balanceLabel,
  creditsLabel,
  creditsTip,
  tierName,
  entitled,
  links,
  onSignOut,
}: {
  email: string;
  initial: string;
  balanceLabel: string;
  creditsLabel: string;
  creditsTip: string;
  tierName: string;
  entitled: boolean;
  links: ProfileDropdownLinks;
  onSignOut: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={email}
          className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-semibold text-on-primary outline-none ring-offset-2 ring-offset-surface hover:ring-2 hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {initial}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="truncate" title={email}>
          {email}
        </DropdownMenuLabel>

        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserIcon className="h-4 w-4" />
            {links.myProfile}
          </Link>
        </DropdownMenuItem>

        {/* Credits — display only, not a link. */}
        <div className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-ink" title={creditsTip}>
          <span className="flex items-center gap-2">
            <CoinIcon className="h-4 w-4 text-warning" />
            {creditsLabel}
          </span>
          <span className="font-medium">{balanceLabel}</span>
        </div>

        <DropdownMenuItem asChild>
          <Link href="/pricing" className="justify-between">
            <span>{links.currentPlan}</span>
            <span className={`text-xs font-medium ${entitled ? 'text-primary' : 'text-mist'}`}>{tierName}</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/history">
            <HistoryIcon className="h-4 w-4" />
            {links.history}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/referrals">
            <UsersIcon className="h-4 w-4" />
            {links.referrals}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/help">{links.help}</Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem variant="destructive" onSelect={onSignOut}>
          <LogOutIcon className="h-4 w-4" />
          {links.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
