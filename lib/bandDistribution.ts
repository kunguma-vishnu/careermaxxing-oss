/**
 * Pure fold of AI-judged finding bands (Technical/Leadership Breakdown) into
 * the 4 distribution tones shown by those cards' summary strips
 * (components/DualToneBar.tsx's SegmentedBar). Deliberately mirrors
 * AiBreakdownFinding.tsx's BAND_META tone mapping, including its two
 * non-obvious rules: "at_typical" is neutral (being typical is a fact, not a
 * problem to flag) and a null band ("Not evidenced") is neutral, never red.
 */
import type { FindingBand, SeniorityRelativeBand } from '@/lib/ai';

export type AnyBand = FindingBand | SeniorityRelativeBand;

export interface BandDistribution {
  green: number;
  amber: number;
  red: number;
  neutral: number;
}

export function countBands(bands: (AnyBand | null)[]): BandDistribution {
  const dist: BandDistribution = { green: 0, amber: 0, red: 0, neutral: 0 };
  for (const b of bands) {
    if (b === 'strong' || b === 'above_typical') dist.green++;
    else if (b === 'adequate') dist.amber++;
    else if (b === 'weak' || b === 'below_typical') dist.red++;
    else dist.neutral++;
  }
  return dist;
}
