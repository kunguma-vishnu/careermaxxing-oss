'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons';

export interface PortfolioShowcaseImage {
  id: string;
  /** Literal, founder-provided static image — never regenerated/rendered. */
  src: string;
  name: string;
  description: string;
}

const AUTO_ADVANCE_MS = 3500;

/** Responsive card sizes, keeping each breakpoint's center/side aspect ratio
 *  close to the reference design's 340x440 / 250x340 (a deliberately
 *  wider-than-the-real-page crop, framed via object-position:top). */
const SIZES = {
  base: { centerW: 158, centerH: 205, sideW: 110, sideH: 143, gap: 10 },
  sm: { centerW: 224, centerH: 291, sideW: 160, sideH: 208, gap: 16 },
  lg: { centerW: 340, centerH: 440, sideW: 250, sideH: 340, gap: 24 },
};

function useCardSize() {
  const [size, setSize] = useState(SIZES.base);
  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      setSize(w >= 1024 ? SIZES.lg : w >= 640 ? SIZES.sm : SIZES.base);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return size;
}

export default function PortfolioThemeCarousel({ images }: { images: PortfolioShowcaseImage[] }) {
  const n = images.length;
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const size = useCardSize();

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const restartTimer = useCallback(() => {
    clearTimer();
    if (reducedMotion || paused) return;
    timerRef.current = setInterval(() => setCurrent((c) => (c + 1) % n), AUTO_ADVANCE_MS);
  }, [clearTimer, reducedMotion, paused, n]);

  useEffect(() => {
    restartTimer();
    return clearTimer;
  }, [restartTimer, clearTimer]);

  const goTo = useCallback(
    (i: number) => {
      setCurrent(((i % n) + n) % n);
      restartTimer();
    },
    [n, restartTimer],
  );

  const cards = [-1, 0, 1].map((offset) => {
    const i = ((current + offset) % n + n) % n;
    const isCenter = offset === 0;
    return {
      ...images[i],
      index: i,
      isCenter,
      w: isCenter ? size.centerW : size.sideW,
      h: isCenter ? size.centerH : size.sideH,
    };
  });

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onPointerDown={() => setPaused(true)}
      onPointerUp={() => setPaused(false)}
      onPointerCancel={() => setPaused(false)}
      className="relative"
    >
      <div className="mb-6 flex items-baseline justify-between border-b border-hairline pb-2.5">
        <span className="readout text-mist">Theme</span>
        <span className="text-[15px] font-semibold text-navy">
          {String(current + 1).padStart(2, '0')}
          <span className="font-normal text-mist">/{String(n).padStart(2, '0')}</span>
        </span>
      </div>

      <div className="flex items-center justify-center" style={{ gap: size.gap, height: size.centerH }}>
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-label={c.isCenter ? `${c.name} theme (current)` : `Show the ${c.name} theme`}
            onClick={() => !c.isCenter && goTo(c.index)}
            disabled={c.isCenter}
            // shadow-float, not a hardcoded rgba(15,23,42,…): that literal is
            // the light-mode --ink value baked in, so on the dark theme it was
            // tinting the shadow navy against a near-black page.
            className="relative flex-none overflow-hidden rounded-[18px] shadow-float"
            style={{
              width: c.w,
              height: c.h,
              opacity: c.isCenter ? 1 : 0.85,
              cursor: c.isCenter ? 'default' : 'pointer',
              transition: reducedMotion ? 'none' : 'width 0.35s, height 0.35s, opacity 0.35s',
            }}
          >
            <img
              src={c.src}
              alt={`${c.name} portfolio theme example`}
              className="absolute inset-0 h-full w-full object-cover object-top"
              draggable={false}
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/[0.78] to-transparent px-4 pb-3.5 pt-12 text-left">
              <p className={`m-0 font-bold leading-tight tracking-tight text-white ${c.isCenter ? 'text-xl sm:text-2xl' : 'text-sm sm:text-base'}`}>
                {c.name}
              </p>
              <p className="mt-0.5 text-[11px] text-white/75 sm:text-xs">{c.description}</p>
            </div>
          </button>
        ))}

        <button
          type="button"
          aria-label="Previous theme"
          onClick={() => goTo(current - 1)}
          className="focus-ring absolute left-0 top-1/2 z-10 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-hairline bg-surface text-slate shadow-float transition-colors duration-fast ease-out-strong hover:border-primary hover:text-primary sm:h-9 sm:w-9"
        >
          <ChevronLeftIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Next theme"
          onClick={() => goTo(current + 1)}
          className="focus-ring absolute right-0 top-1/2 z-10 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-hairline bg-surface text-slate shadow-float transition-colors duration-fast ease-out-strong hover:border-primary hover:text-primary sm:h-9 sm:w-9"
        >
          <ChevronRightIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-5 flex justify-center gap-1.5">
        {images.map((image, i) => (
          <button
            key={image.id}
            type="button"
            aria-label={`Show the ${image.name} theme`}
            onClick={() => goTo(i)}
            className="h-[5px] rounded-full transition-[width] duration-300"
            style={{ width: i === current ? 26 : 12, background: i === current ? 'rgb(var(--primary))' : 'rgb(var(--hairline))' }}
          />
        ))}
      </div>
    </div>
  );
}
