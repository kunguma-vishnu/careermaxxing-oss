/**
 * Pure wedge-angle math for the SegmentedPie chart (components/DualToneBar.tsx).
 * Input is the already-filtered list of positive counts, in render order;
 * output is one wedge per count, starting at -90° (12 o'clock) and sweeping
 * clockwise, proportional to count/total. No gaps are subtracted here —
 * visual separation comes from the SVG stroke, not the geometry.
 */
export interface Wedge {
  startDeg: number;
  endDeg: number;
  sweepDeg: number;
}

export function pieWedges(counts: number[]): Wedge[] {
  const total = counts.reduce((n, c) => n + c, 0);
  if (total <= 0) return [];
  let angle = -90;
  return counts.map((c) => {
    const sweepDeg = 360 * (c / total);
    const w = { startDeg: angle, endDeg: angle + sweepDeg, sweepDeg };
    angle = w.endDeg;
    return w;
  });
}
