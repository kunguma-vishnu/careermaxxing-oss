'use client';

/**
 * Adapted from kokonutui's "Smooth Tab" (https://kokonutui.com) — the sliding
 * highlight is re-measured off real button rects like the original, but
 * driven by a plain CSS transition instead of framer-motion (this project
 * has no animation library dependency, and the highlight itself is a simple
 * width/left tween), and restyled onto this project's semantic tokens
 * instead of shadcn's default bg-background/foreground set.
 */

import { useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { cn } from '@/lib/utils';

export interface SmoothTabItem {
  id: string;
  label: string;
  icon?: ComponentType<{ className?: string }>;
}

export default function SmoothTab({
  items,
  value,
  onChange,
  className,
}: {
  items: SmoothTabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [dims, setDims] = useState({ width: 0, height: 0, left: 0, top: 0 });

  // Measures the button's own rect on all four axes (not just left/width) —
  // with `flex-wrap`, the active tab isn't always on the first row, so the
  // pill's vertical position/height can't be assumed from the container.
  useLayoutEffect(() => {
    function update() {
      const btn = buttonRefs.current.get(value);
      const container = containerRef.current;
      if (!btn || !container) return;
      const btnRect = btn.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      setDims({
        width: btnRect.width,
        height: btnRect.height,
        left: btnRect.left - containerRect.left,
        top: btnRect.top - containerRect.top,
      });
    }
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [value, items]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={cn(
        'relative flex flex-wrap items-center gap-0.5 rounded-xl border border-hairline bg-surface-2 p-1 sm:gap-1',
        className
      )}
    >
      {dims.width > 0 && (
        // Scoped to the four properties that actually change, not
        // `transition-all` — `all` also tweens anything else that happens to
        // shift (colour on theme flip, for one) and costs a full style diff
        // per frame. The pill MORPHS between two on-screen positions rather
        // than entering, so it takes the in-out curve; ease-out would make it
        // leave the old tab abruptly. 220ms, not 300ms: tab switching is a
        // high-frequency action and 300ms was at the ceiling for UI motion.
        // motion-reduce drops the travel and lets it cut instantly.
        <div
          aria-hidden="true"
          className="absolute rounded-lg bg-primary transition-[left,top,width,height] duration-base ease-in-out-strong motion-reduce:transition-none"
          style={{ width: dims.width, height: dims.height, left: dims.left, top: dims.top }}
        />
      )}
      {items.map(({ id, label, icon: Icon }) => {
        const active = id === value;
        return (
          <button
            key={id}
            ref={(el) => {
              if (el) buttonRefs.current.set(id, el);
              else buttonRefs.current.delete(id);
            }}
            type="button"
            role="tab"
            aria-selected={active}
            title={label}
            onClick={() => onChange(id)}
            className={cn(
              'focus-ring relative z-[1] flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-fast ease-out-strong sm:px-3',
              // text-on-primary, not text-white: the pill behind this label is
              // a solid --primary fill, which is gold in dark mode — white on
              // it measured 2.0:1.
              active ? 'font-medium text-on-primary' : 'text-slate hover:text-ink'
            )}
          >
            {Icon && <Icon className="h-4 w-4 flex-none" />}
            <span className={active ? 'inline whitespace-nowrap' : 'hidden whitespace-nowrap md:inline'}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
