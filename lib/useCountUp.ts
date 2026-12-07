'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Animates a number from 0 up to `target` (2026-07-27, Profile Analysis
 * score card).
 *
 * DELIBERATELY SEPARATE from lib/useHonestProgress.ts, which is the wrong
 * tool here despite the surface similarity: that hook SIMULATES progress for
 * work of unknown duration (climb, cap below 100%, wait for the real result).
 * This one reveals a value that is already known and final — a fixed,
 * deterministic animation with no honesty problem to solve. Sharing them
 * would force one to pretend to be the other.
 *
 * `runId` controls whether an animation plays at all:
 *  - `0` means "no animation" — render `target` immediately. This is the
 *    plain-page-reload case: a stored score the user has already seen must
 *    NOT re-animate on every visit.
 *  - any non-zero value plays the animation, and CHANGING it replays. The
 *    caller (components/ProfileClient.tsx) increments a nonce in
 *    onAnalyzeDone, so exactly one animation runs per real analysis —
 *    covering both a first-ever analysis (dashboard mounts with the nonce
 *    already incremented) and a re-analysis (already mounted, nonce changes).
 *
 * Honors prefers-reduced-motion by jumping straight to `target`, matching
 * the existing treatment of .scanline-host / .loading-bar-fill in globals.css.
 *
 * `from` (default 0) is the starting value — added for
 * components/HeroJourneyCarousel.tsx, which chains several of these
 * (0 -> 33 -> overall -> potential) so each leg continues from where the
 * previous one landed instead of always starting at zero.
 */

const DURATION_MS = 900;

/** Cubic ease-out: fast start, gentle settle — reads as "landing on" a value. */
function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function useCountUp(target: number, runId: number, from: number = 0): number {
  const [value, setValue] = useState(() => (runId === 0 ? target : from));
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (runId === 0) {
      setValue(target);
      return;
    }
    const reduceMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduceMotion) {
      setValue(target);
      return;
    }

    const start = performance.now();
    setValue(from);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      // Round per-frame so the band recomputed from this value (see
      // lib/scoreBand.ts) switches on whole numbers, not fractions.
      setValue(Math.round(from + (target - from) * easeOut(t)));
      if (t < 1) frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [target, runId, from]);

  return value;
}
