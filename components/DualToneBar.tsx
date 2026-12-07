'use client';

/**
 * Shared dual-tone meter primitives (2026-07-31 Overview restyle) — the
 * approved "Dual Tone, inverted" treatment: darker gradient stop on the
 * LEFT, brighter on the RIGHT.
 *
 * DualToneBar — value meter for the sidebar's Resume Health / Where You
 * Stand bars. Color follows the bar's OWN value via scoreBandFor(), the
 * same 4-band system as the Score ring directly above those cards, using
 * the existing --score-<band>-from/-to token pairs (registered as colors
 * in tailwind.config.ts). The "-from" stop of every approved pair is
 * already the darker shade, so a plain bg-gradient-to-r renders the
 * inverted direction with no new color values.
 *
 * SegmentedBar — stacked count-distribution strip (ATS / Technical /
 * Leadership Breakdown summaries, Issues found). Token unification
 * (2026-07-31, part 2): the severity-meaning tones (green/blue/amber/red)
 * use the SAME --score-<band>-from/-to pairs as DualToneBar and the Score
 * ring — one color system for every chart on the Overview page, replacing
 * the earlier breakdown-* fills here. Only tones with no approved pair
 * (danger/warning for the Issues card, which must stay consistent with its
 * own SEV dot rows, and neutral mist) still derive their darker left stop
 * with color-mix(..., black) — computed from the token at paint time in
 * BOTH themes, never a new hex.
 */
import { useId, type ReactNode } from 'react';
import { scoreBandFor, type ScoreBandToken } from '@/lib/scoreBand';
import { pieWedges } from '@/lib/pieGeometry';

const BAND_GRADIENT: Record<ScoreBandToken, string> = {
  red: 'from-score-red-from to-score-red-to',
  amber: 'from-score-amber-from to-score-amber-to',
  blue: 'from-score-blue-from to-score-blue-to',
  green: 'from-score-green-from to-score-green-to',
};

const BAND_TEXT: Record<ScoreBandToken, string> = {
  red: 'text-score-red-text',
  amber: 'text-score-amber-text',
  blue: 'text-score-blue-text',
  green: 'text-score-green-text',
};

/** Band-matched text class for the numeric readout next to a DualToneBar —
 *  the -text steps are the reference sheet's darker AA-contrast variants,
 *  not the bright gradient stops. */
export function bandTextClass(value: number): string {
  return BAND_TEXT[scoreBandFor(value).token];
}

export function DualToneBar({ value }: { value: number }) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className="h-1.5 w-full rounded-full bg-hairline">
      <div
        className={`h-1.5 rounded-full bg-gradient-to-r ${BAND_GRADIENT[scoreBandFor(pct).token]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export type SegmentTone = 'green' | 'blue' | 'amber' | 'red' | 'danger' | 'warning' | 'mist';

export interface Segment {
  tone: SegmentTone;
  count: number;
  /** When present on any segment, a legend row renders under the strip. */
  label?: string;
}

/** [dark stop, bright stop] per tone — score-band tones use the approved
 *  -from/-to pairs verbatim; pairless tones derive the dark stop via
 *  color-mix. Single source for the strip fills, legend dots, AND the pie's
 *  radial gradients, so the same tone can never render two colors. */
const SEGMENT_STOPS: Record<SegmentTone, [string, string]> = {
  green: ['rgb(var(--score-green-from))', 'rgb(var(--score-green-to))'],
  blue: ['rgb(var(--score-blue-from))', 'rgb(var(--score-blue-to))'],
  amber: ['rgb(var(--score-amber-from))', 'rgb(var(--score-amber-to))'],
  red: ['rgb(var(--score-red-from))', 'rgb(var(--score-red-to))'],
  danger: ['color-mix(in srgb, rgb(var(--danger)) 72%, black)', 'rgb(var(--danger))'],
  warning: ['color-mix(in srgb, rgb(var(--warning)) 72%, black)', 'rgb(var(--warning))'],
  mist: ['color-mix(in srgb, rgb(var(--mist)) 72%, black)', 'rgb(var(--mist))'],
};

function dualToneFill(tone: SegmentTone): string {
  const [dark, bright] = SEGMENT_STOPS[tone];
  return `linear-gradient(90deg, ${dark}, ${bright})`;
}

/**
 * SegmentedPie — TRUE pie chart (solid wedges meeting at the center, no
 * hole, no center text): each visible segment is a filled sector path,
 * separated by a 2px stroke in the card surface color. Fill is a per-tone
 * RADIAL gradient (dark at the center -> bright at the rim, offsets
 * 12%/100%), chosen over a sweep-oriented linear fill because it needs no
 * >180°-sweep clamping and reads uniformly regardless of slice size. Angle
 * math lives in lib/pieGeometry.ts (pure, tested). The optional `header`
 * renders as a bold first line of the legend — a solid pie has no center
 * space for a summary value, so it lives here instead.
 */
export function SegmentedPie({
  segments,
  size = 112,
  header,
  className = '',
}: {
  segments: Segment[];
  size?: number;
  header?: ReactNode;
  className?: string;
}) {
  const uid = useId();
  const visible = segments.filter((s) => s.count > 0);
  const wedges = pieWedges(visible.map((s) => s.count));
  if (!wedges.length) return null;

  const c = size / 2;
  const r = size / 2 - 1;
  const pt = (deg: number): [number, number] => [
    c + r * Math.cos((deg * Math.PI) / 180),
    c + r * Math.sin((deg * Math.PI) / 180),
  ];
  const tones = Array.from(new Set(visible.map((s) => s.tone)));

  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-3 ${className}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="flex-none">
        <defs>
          {tones.map((tone) => {
            const [dark, bright] = SEGMENT_STOPS[tone];
            return (
              <radialGradient key={tone} id={`${uid}-${tone}`} gradientUnits="userSpaceOnUse" cx={c} cy={c} r={r}>
                <stop offset="12%" stopColor={dark} />
                <stop offset="100%" stopColor={bright} />
              </radialGradient>
            );
          })}
        </defs>
        {visible.length === 1 ? (
          // A single 360° wedge degenerates as an arc path (start == end);
          // render the full disc directly instead.
          <circle cx={c} cy={c} r={r} fill={`url(#${uid}-${visible[0].tone})`} stroke="rgb(var(--surface))" strokeWidth={2} />
        ) : (
          visible.map((s, i) => {
            const w = wedges[i];
            const [x0, y0] = pt(w.startDeg);
            const [x1, y1] = pt(w.endDeg);
            return (
              <path
                key={`${s.tone}-${i}`}
                d={`M ${c} ${c} L ${x0} ${y0} A ${r} ${r} 0 ${w.sweepDeg > 180 ? 1 : 0} 1 ${x1} ${y1} Z`}
                fill={`url(#${uid}-${s.tone})`}
                stroke="rgb(var(--surface))"
                strokeWidth={2}
                strokeLinejoin="round"
              />
            );
          })
        )}
      </svg>
      <div className="flex min-w-[140px] flex-col gap-1.5 text-[11px] text-slate">
        {header && <p className="border-b border-hairline pb-1 text-[13px] font-semibold text-ink">{header}</p>}
        {visible.map((s, i) => (
          <span key={`${s.tone}-${i}`} className="flex items-center gap-1.5">
            <span className="h-2 w-2 flex-none rounded-full" style={{ background: dualToneFill(s.tone) }} />
            <span className="min-w-0 flex-1">{s.label}</span>
            <span className="font-mono font-semibold text-ink">{s.count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Renders nothing when every segment count is 0. Zero-count segments are
 *  dropped from both the strip and the legend. */
export function SegmentedBar({ segments, className = '' }: { segments: Segment[]; className?: string }) {
  const visible = segments.filter((s) => s.count > 0);
  const total = visible.reduce((n, s) => n + s.count, 0);
  if (!total) return null;
  const hasLabels = visible.some((s) => s.label);

  return (
    <div className={className}>
      <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
        {visible.map((s) => (
          <div key={s.tone} style={{ width: `${(s.count / total) * 100}%`, background: dualToneFill(s.tone) }} />
        ))}
      </div>
      {hasLabels && (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate">
          {visible.map((s) => (
            <span key={s.tone} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 flex-none rounded-full" style={{ background: dualToneFill(s.tone) }} />
              {s.label}
              <span className="font-mono font-semibold text-ink">{s.count}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
