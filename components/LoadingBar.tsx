'use client';

import type { LoadingStage } from '@/components/AILoadingStages';
import { CheckIcon } from '@/components/icons';
import { useHonestProgress } from '@/lib/useHonestProgress';

/**
 * Unified gradient-progress loading indicator — replaces AILoadingStages +
 * ShimmerBar for the 6 flows whose generation time is long enough to need
 * more than a spinner (Job Match, Interview Prep, Roadmap generation +
 * project-block continuation, Create/Tailor Resume, Portfolio generation).
 * Profile Analysis uses the circular LoadingRing (components/LoadingRing.tsx)
 * instead, sharing this same honest-percentage mechanic via
 * lib/useHonestProgress.ts rather than a second copy of the math.
 *
 * HONEST PERCENTAGE MECHANIC (2026-07-25, extracted into
 * lib/useHonestProgress.ts on 2026-07-26 so LoadingRing can reuse it):
 *  - Reuses the SAME `stages` data (message + minMs) each flow already had
 *    for AILoadingStages — no new/invented stage lists.
 *  - Percent climbs linearly from 0 toward CAP_PERCENT as elapsed time
 *    approaches the time-to-last-stage, then holds at CAP_PERCENT ("Almost
 *    done", a lighter tint of the same gradient) for as long as the real
 *    call is still in flight — exactly mirroring AILoadingStages holding on
 *    its final message indefinitely.
 *  - The parent flips `complete` to `true` the instant the real response
 *    arrives (see each call site). This component then jumps straight to
 *    100% ("Success", the --success token) and holds for a brief flash
 *    before calling `onDone`, which is when the parent actually clears its
 *    busy state and shows the real result. If the real call resolves
 *    faster than the simulated climb, this jump happens immediately from
 *    whatever percent was showing — never a value lower than reality.
 */

export interface LoadingBarProps {
  stages: LoadingStage[];
  /** One icon per stage (2026-07-27: was a single static icon for the whole
   *  bar; now swaps per stage, same as LoadingRing's checklist) — shown next
   *  to the current stage message, swapped for a checkmark once complete. */
  icons: readonly ((props: { className?: string }) => JSX.Element)[];
  /** Flip to true the instant the real API response arrives — never flip back to false while mounted. */
  complete: boolean;
  /** Called once the brief success flash finishes — this is when the parent should actually clear its busy state. */
  onDone: () => void;
  className?: string;
}

export default function LoadingBar({ stages, icons, complete, onDone, className = '' }: LoadingBarProps) {
  const { percent, stageIndex, status } = useHonestProgress(stages, complete, onDone);
  const currentStage = stages[stageIndex];
  const Icon = icons[stageIndex];

  const fillVariantClass =
    status === 'success' ? 'loading-bar-success' : status === 'almost-done' ? 'loading-bar-almost' : 'loading-bar-active';

  return (
    <div className={className} role="status" aria-live="polite">
      <p className={`text-2xl font-bold ${status === 'success' ? 'text-success' : 'text-ink'}`}>{percent}%</p>
      <div className="loading-bar-track mt-2 h-3 w-full overflow-hidden rounded-full">
        <div
          className={`loading-bar-fill h-full rounded-full transition-[width] duration-300 ease-out ${fillVariantClass}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate">
        {status === 'success' ? <CheckIcon className="h-3.5 w-3.5 flex-none text-success" /> : <Icon className="h-3.5 w-3.5 flex-none text-primary" />}
        {status === 'success' ? 'Done.' : currentStage.message}
      </p>
    </div>
  );
}
