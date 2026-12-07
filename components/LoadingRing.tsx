'use client';

import type { LoadingStage } from '@/components/AILoadingStages';
import { CheckIcon } from '@/components/icons';
import { useHonestProgress } from '@/lib/useHonestProgress';

/**
 * Circular counterpart to LoadingBar — Profile Analysis ONLY (upload,
 * analysis, re-analysis). Every other long-running flow (Job Match,
 * Interview Prep, Roadmap, Create/Tailor Resume, Portfolio) keeps the
 * horizontal LoadingBar; don't reuse this component there without a
 * deliberate decision, same rule LoadingBar.tsx already documents in
 * reverse.
 *
 * Shares LoadingBar's exact honest-percentage mechanic via
 * lib/useHonestProgress.ts (climb via real stage timing, cap below 100%,
 * hold until the real API response arrives via `complete`, then jump to
 * 100% and call `onDone`) — no separate progress-simulation logic.
 *
 * Ring gradient reuses the same --progress-from/-to/-end tokens
 * (app/globals.css) as LoadingBar's fill, at a ~135deg diagonal — same
 * family, not a forked color system. The stroke stays the gradient even at
 * 100% (matching .loading-bar-success): the green "done" signal lives in
 * the percent text/checkmark, not the ring color.
 *
 * `size="default"` (wide, standalone contexts — the first-ever-analysis
 * EmptyState) shows the ring plus a step checklist built from
 * `stages`/`icons` (both drawn straight from lib/aiLoadingStages.ts — no
 * invented copy). `size="score"` (the 260px sidebar score card) shows only
 * the ring and the current stage's message, and is sized to EXACTLY match
 * the static ScoreRing it temporarily replaces — see SCORE_RING_GEOMETRY.
 */

/**
 * Geometry of the score card's ring, shared verbatim with
 * ProfileDashboard's static ScoreRing so the swap between "analyzing" and
 * "final score" is seamless — no jump in ring size, stroke weight, or
 * footprint. `radius` is explicit rather than derived because ScoreRing's
 * long-standing look draws a 52px-radius ring inside a 140px box (i.e.
 * deliberately inset), which (diameter - stroke) / 2 would not reproduce.
 */
export const SCORE_RING_GEOMETRY = { diameter: 140, stroke: 10, radius: 52 } as const;

const SIZE_CONFIG = {
  // radius values here match the previous (diameter - stroke) / 2 derivation
  // exactly, so making it explicit changed nothing about how these render.
  default: { diameter: 168, stroke: 10, radius: 79, percentClass: 'text-3xl' },
  score: { ...SCORE_RING_GEOMETRY, percentClass: 'text-3xl' },
} as const;

export interface LoadingRingProps {
  stages: LoadingStage[];
  /** One icon per stage, same order/length as `stages`. Only rendered for size="default". */
  icons: readonly ((props: { className?: string }) => JSX.Element)[];
  /** Flip to true the instant the real API response arrives — never flip back to false while mounted. */
  complete: boolean;
  /** Called once the brief success flash finishes — this is when the parent should actually clear its busy state. */
  onDone: () => void;
  size?: 'default' | 'score';
  className?: string;
}

export default function LoadingRing({
  stages,
  icons,
  complete,
  onDone,
  size = 'default',
  className = '',
}: LoadingRingProps) {
  const { percent, stageIndex, status } = useHonestProgress(stages, complete, onDone);
  const currentStage = stages[stageIndex];
  const { diameter, stroke, radius, percentClass } = SIZE_CONFIG[size];
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - percent / 100);
  const gradientId = `loading-ring-gradient-${size}`;

  const ring = (
    <div
      className="relative flex-none"
      style={{
        width: diameter,
        height: diameter,
        borderRadius: '9999px',
      }}
    >
      <svg width={diameter} height={diameter} viewBox={`0 0 ${diameter} ${diameter}`} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgb(var(--progress-from))" />
            <stop offset="50%" stopColor="rgb(var(--progress-to))" />
            <stop offset="100%" stopColor="rgb(var(--progress-end))" />
          </linearGradient>
        </defs>
        <circle
          cx={diameter / 2}
          cy={diameter / 2}
          r={radius}
          fill="none"
          stroke="rgb(var(--progress-from) / 0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={diameter / 2}
          cy={diameter / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-[800ms] ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className={`font-bold ${percentClass} ${status === 'success' ? 'text-success' : 'text-ink'}`}>
          {percent}%
        </span>
      </div>
    </div>
  );

  const statusLine = (
    <p className="flex items-center gap-1.5 text-xs text-slate">
      {status === 'success' ? (
        <CheckIcon className="h-3.5 w-3.5 flex-none text-success" />
      ) : (
        <span className="h-1.5 w-1.5 flex-none rounded-full bg-primary" />
      )}
      {status === 'success' ? 'Done.' : currentStage.message}
    </p>
  );

  if (size === 'score') {
    const CurrentIcon = icons[stageIndex];
    return (
      <div className={`flex flex-col items-center gap-2 ${className}`} role="status" aria-live="polite">
        {ring}
        <p className="flex items-start gap-1.5 text-center text-xs text-slate">
          {status === 'success' ? (
            <CheckIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-success" />
          ) : (
            <CurrentIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-primary" />
          )}
          {status === 'success' ? 'Done.' : currentStage.message}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-center sm:gap-8 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3">
        {ring}
        {statusLine}
      </div>
      <ul className="flex w-full max-w-xs flex-col gap-2 sm:w-60">
        {stages.map((stage, i) => {
          const Icon = icons[i];
          const rowStatus = i < stageIndex || status === 'success' ? 'done' : i === stageIndex ? 'active' : 'pending';
          return (
            <li
              key={stage.message}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors duration-300 ${
                rowStatus === 'active' ? 'bg-primary/5' : ''
              }`}
            >
              <span
                className={`grid h-6 w-6 flex-none place-items-center rounded-full transition-colors duration-300 ${
                  rowStatus === 'done'
                    ? 'bg-success/10 text-success'
                    : rowStatus === 'active'
                      ? 'bg-primary/10 text-primary'
                      : 'bg-surface-2 text-mist'
                }`}
              >
                {rowStatus === 'done' ? <CheckIcon className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
              </span>
              <span
                className={`text-xs leading-snug transition-colors duration-300 ${
                  rowStatus === 'pending' ? 'text-mist' : rowStatus === 'active' ? 'font-medium text-ink' : 'text-slate'
                }`}
              >
                {stage.message}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
