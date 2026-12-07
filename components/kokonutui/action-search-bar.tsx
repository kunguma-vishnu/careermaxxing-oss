'use client';

/**
 * Adapted from kokonutui's "Action Search Bar" (https://kokonutui.com). The
 * original is an uncontrolled command-palette (internal query state, a
 * dropdown list of "actions", keyboard nav, ⌘K hint) built around
 * lucide-react + framer-motion. Every call site in this app is a plain
 * controlled "live-filter a list already rendered on the page" search box —
 * there's no actions dropdown to drive — so this keeps the polished input
 * chrome (icon, focus ring, clear button) and drops the command-palette
 * machinery, wired to this project's own Input/icons instead of new deps.
 */

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { SearchIcon, XIcon } from '@/components/icons';
import { cn } from '@/lib/utils';

export default function ActionSearchBar({
  value,
  onChange,
  placeholder = 'Search…',
  label,
  id,
  autoFocus,
  className,
  inputClassName,
  'aria-label': ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  id?: string;
  autoFocus?: boolean;
  className?: string;
  inputClassName?: string;
  'aria-label'?: string;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div className={cn('relative w-full', className)}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate">
          {label}
        </label>
      )}
      <div className="relative">
        <SearchIcon
          className={cn(
            'pointer-events-none absolute left-3 top-1/2 h-[15px] w-[15px] -translate-y-1/2 transition-colors',
            focused ? 'text-primary' : 'text-mist'
          )}
        />
        <Input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          aria-label={ariaLabel ?? label ?? placeholder}
          className={cn('pl-9', value.length > 0 && 'pr-8', inputClassName)}
        />
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-mist transition-colors hover:bg-surface hover:text-ink"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
