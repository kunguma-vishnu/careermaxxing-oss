'use client';

import { useEffect, useRef, useState } from 'react';
import type { LoadingStage } from '@/components/AILoadingStages';

/**
 * The "honest percentage" mechanic, extracted from components/LoadingBar.tsx
 * (2026-07-25) so LoadingRing (circular variant, Profile Analysis only) can
 * reuse the EXACT same math instead of a second hand-rolled copy that could
 * drift from it. See LoadingBar.tsx's original header comment for the full
 * rationale — unchanged here, just relocated:
 *
 *  - Reuses the SAME `stages` data (message + minMs) each flow already had.
 *  - `timeToLastStage` sums every stage's minMs EXCEPT the last one — the
 *    final stage's minMs was always dead data for timing purposes (nothing
 *    is scheduled past it), so excluding it keeps the percent honestly
 *    derived from the same clock the displayed stage message uses.
 *  - Percent climbs linearly toward CAP_PERCENT as elapsed time approaches
 *    `timeToLastStage`, then holds at CAP_PERCENT for as long as the real
 *    call is still in flight.
 *  - The caller flips `complete` to `true` the instant the real response
 *    arrives. This hook then reports 100% ("success") and calls `onDone`
 *    after SUCCESS_FLASH_MS — never a percent lower than reality, and never
 *    a fake pause at 100% before the real result is ready.
 */

export const CAP_PERCENT = 88;
export const SUCCESS_FLASH_MS = 500;
const TICK_MS = 100;

export type HonestProgressStatus = 'loading' | 'almost-done' | 'success';

export interface HonestProgress {
  percent: number;
  stageIndex: number;
  status: HonestProgressStatus;
}

export function useHonestProgress(stages: LoadingStage[], complete: boolean, onDone: () => void): HonestProgress {
  const startRef = useRef(Date.now());
  const [, forceTick] = useState(0);
  const [flashing, setFlashing] = useState(false);

  const timeToLastStage = stages.slice(0, -1).reduce((sum, s) => sum + s.minMs, 0) || 1;

  // Re-render on a fixed clock so percent/stage stay in sync with real
  // elapsed time — simpler and less error-prone than a recursive
  // setTimeout-per-stage schedule.
  useEffect(() => {
    startRef.current = Date.now();
    const interval = setInterval(() => forceTick((t) => t + 1), TICK_MS);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stages]);

  useEffect(() => {
    if (!complete) return;
    setFlashing(true);
    const timeout = setTimeout(onDone, SUCCESS_FLASH_MS);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete]);

  const elapsed = Date.now() - startRef.current;
  let cumulative = 0;
  let stageIndex = stages.length - 1;
  for (let i = 0; i < stages.length; i++) {
    if (elapsed < cumulative + stages[i].minMs || i === stages.length - 1) {
      stageIndex = i;
      break;
    }
    cumulative += stages[i].minMs;
  }

  const simulatedPercent = Math.min(CAP_PERCENT, Math.round((elapsed / timeToLastStage) * CAP_PERCENT));
  const percent = flashing ? 100 : simulatedPercent;
  const status: HonestProgressStatus = flashing
    ? 'success'
    : simulatedPercent >= CAP_PERCENT
      ? 'almost-done'
      : 'loading';

  return { percent, stageIndex, status };
}
