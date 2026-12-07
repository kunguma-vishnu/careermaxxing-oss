'use client';

/**
 * Shared presentational row for AI-judged GroundedFinding fields — used by
 * both TechnicalBreakdownCard and LeadershipBreakdownCard, since both render
 * the exact same {band, evidence, note} shape from the SAME runAudit() call.
 * Not a cross-feature isolation concern like ATS Breakdown's role-classifier
 * sharing — this is one rendering component reused by two AI-judged cards
 * that already share their data source.
 *
 * Icon-led compact layout (2026-07-28 redesign): [icon] label [band badge],
 * evidence quote + note only when a band is present. Color uses the
 * `breakdown-*` tokens (globals.css) — matched 2026-07-29 to the
 * "Overview screen visual redesign" mockup, and scoped to just this
 * component + AtsBreakdownCard rather than the app-wide
 * success/warning/danger tokens used elsewhere (Resume Health bars, etc.).
 * "at_typical" is deliberately its own neutral gray tone, not amber like
 * "adequate" — the mockup treats "typical" as a non-judgmental fact, not a
 * problem to flag. band=null collapses to a single dimmed row (muted icon +
 * "Not evidenced" badge, no evidence line, no explanatory sentence) so
 * absence of evidence is never conflated with a negative "weak" finding.
 */
import type { ComponentType, SVGProps } from 'react';
import type { FindingBand, SeniorityRelativeBand } from '@/lib/ai';

type AnyBand = FindingBand | SeniorityRelativeBand;
type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;
type Tone = 'green' | 'amber' | 'red' | 'neutral';

const BAND_META: Record<AnyBand, { text: string; tone: Tone }> = {
  strong: { text: 'Strong', tone: 'green' },
  adequate: { text: 'Adequate', tone: 'amber' },
  weak: { text: 'Weak', tone: 'red' },
  above_typical: { text: 'Above Typical', tone: 'green' },
  at_typical: { text: 'At Typical', tone: 'neutral' },
  below_typical: { text: 'Below Typical', tone: 'red' },
};

const TONE_ICON: Record<Tone, string> = {
  green: 'text-breakdown-green',
  amber: 'text-breakdown-amber',
  red: 'text-breakdown-red',
  neutral: 'text-breakdown-neutral',
};
const TONE_BADGE: Record<Tone, string> = {
  green: 'bg-breakdown-green-soft text-breakdown-green',
  amber: 'bg-breakdown-amber-soft text-breakdown-amber',
  red: 'bg-breakdown-red-soft text-breakdown-red',
  neutral: 'bg-breakdown-neutral-soft text-breakdown-neutral',
};

export function FindingRow({
  label,
  band,
  evidence,
  note,
  Icon,
}: {
  label: string;
  band: AnyBand | null;
  evidence: string | null;
  note: string | null;
  Icon: IconComponent;
}) {
  const meta = band ? BAND_META[band] : null;

  return (
    <div className="rounded-lg bg-surface-2 p-3">
      <div className="flex items-center gap-2.5">
        <Icon className={`h-4 w-4 flex-none ${meta ? TONE_ICON[meta.tone] : 'text-mist'}`} />
        <span className="min-w-0 flex-1 text-xs font-medium leading-snug text-ink">{label}</span>
        {meta ? (
          <span className={`flex-none rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE_BADGE[meta.tone]}`}>{meta.text}</span>
        ) : (
          <span className="flex-none rounded-full bg-hairline/40 px-2 py-0.5 text-[10px] font-semibold text-mist">Not evidenced</span>
        )}
      </div>
      {evidence && (
        <div className="mt-1.5 pl-[26px]">
          <p className="text-xs italic leading-relaxed text-slate">&ldquo;{evidence}&rdquo;</p>
          {note && <p className="mt-1 text-[11px] leading-relaxed text-mist">{note}</p>}
        </div>
      )}
    </div>
  );
}

export function UnavailablePanel({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-hairline p-4 text-xs text-mist">
      {label} isn&apos;t available for this analysis. Re-run your analysis to see it.
    </div>
  );
}
