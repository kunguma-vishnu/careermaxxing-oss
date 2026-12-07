'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Tracks an element's live rendered width via ResizeObserver. Used to pin a
 * sibling (e.g. a LoadingBar) to a trigger button's actual width instead of
 * letting a shared fit-content flex column size itself off whichever child
 * is wider — a longer stage message than the button's own reserved label
 * would otherwise stretch the button along with it (align-items: stretch).
 * A ref-measured width tracks the button's real content (icon + label +
 * badge) automatically, so it never goes stale if that content changes.
 *
 * IMPORTANT: the measured element itself must NOT depend on the width this
 * hook feeds back into its own ancestor (e.g. via that ancestor's
 * align-items: stretch) — give it `self-start` so it always sizes off its
 * own content. Otherwise the measurement becomes circular: the parent's
 * width gets set from the button's rect, the button (unconstrained, so it
 * stretches to match) gets squeezed to that same width, and the next
 * measurement just reads back the now-wrong constrained value — the two
 * lock onto a stable but incorrect fixed point instead of the button's true
 * natural width.
 */
export function useMeasuredWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState<number>();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Always re-read getBoundingClientRect() rather than trusting
    // ResizeObserver's own entry.contentRect — that's the content box
    // (padding/border excluded), which under-reports a padded button's
    // true rendered width. getBoundingClientRect() is the full border box,
    // matching what actually needs to be reserved for it.
    const measure = () => setWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}
