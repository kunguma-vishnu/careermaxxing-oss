/**
 * Resume-score band system (2026-07-27) — the single source of truth for
 * mapping a 0-100 score to its label, prose note, and color tokens. Drives
 * the Profile Analysis score card (components/ProfileDashboard.tsx's
 * ScoreRing): ring gradient, the big number's color, and the band label.
 *
 * Thresholds and gradients come from the approved "Resume Analysis Score
 * Color System" reference sheet:
 *
 *   0-39    red     #EF4444 -> #FB7185   "Needs improvement"
 *   40-59   amber   #F59E0B -> #FACC15   "Developing"
 *   60-74   blue    #3B82F6 -> #6366F1   "Good progress"
 *   75-89   green   #10B981 -> #84CC16   "Strong profile"
 *   90-100  green   #10B981 -> #84CC16   "Excellent"
 *
 * The 75-100 range is ONE green gradient with the label switching at the
 * 89/90 boundary — the reference's swatch table shows a single green
 * gradient for 75-100 while its "Recommended labels" table splits the label
 * text; this reconciliation was explicitly confirmed before implementation.
 *
 * NOTE — as of 2026-07-26 this is also the color/label system for the public
 * landing page's demo carousel (app/page.tsx -> HeroJourneyCarousel.tsx),
 * which previously had its own separate `band`/`bandNote` logic (85/70/55
 * thresholds) in lib/dashboard.ts. That logic has been removed — this file
 * is now the only score-band system in the codebase. The `note` prose below
 * was originally copied VERBATIM from lib/dashboard.ts's old bandNote
 * strings (re-keyed onto these five bands), so no new user-facing copy is
 * invented — the two green bands share the one note that already existed
 * for the top band.
 *
 * Colors live as CSS variables (`--score-<token>-from/-to/-text`) in
 * app/globals.css, per the project's no-raw-hex-in-components convention;
 * only the token NAME is chosen here.
 */

export type ScoreBandId = 'needs-improvement' | 'developing' | 'good-progress' | 'strong' | 'excellent';

/** CSS-variable token family: `--score-<token>-from`, `-to`, `-text`. */
export type ScoreBandToken = 'red' | 'amber' | 'blue' | 'green';

export interface ScoreBand {
  id: ScoreBandId;
  label: string;
  note: string;
  token: ScoreBandToken;
}

const NEEDS_IMPROVEMENT: ScoreBand = {
  id: 'needs-improvement',
  label: 'Needs improvement',
  note: 'Significant issues are blocking your resume right now.',
  token: 'red',
};
const DEVELOPING: ScoreBand = {
  id: 'developing',
  label: 'Developing',
  note: 'Solid base, but real gaps are costing you shortlists.',
  token: 'amber',
};
const GOOD_PROGRESS: ScoreBand = {
  id: 'good-progress',
  label: 'Good progress',
  note: "You're competitive, but leaving interviews on the table.",
  token: 'blue',
};
const STRONG: ScoreBand = {
  id: 'strong',
  label: 'Strong profile',
  note: "You're in strong shape. A few tweaks will lock it in.",
  token: 'green',
};
const EXCELLENT: ScoreBand = {
  id: 'excellent',
  label: 'Excellent',
  note: "You're in strong shape. A few tweaks will lock it in.",
  token: 'green',
};

/**
 * Band for a score. Called on EVERY frame of the count-up animation with the
 * current interpolated value (not the final target), which is what makes the
 * ring visibly sweep red -> amber -> blue -> green as the number climbs.
 * Non-finite input falls back to the lowest band rather than throwing — this
 * renders a public-facing card and must never crash on bad model data.
 */
export function scoreBandFor(score: number): ScoreBand {
  if (!Number.isFinite(score)) return NEEDS_IMPROVEMENT;
  const s = Math.max(0, Math.min(100, Math.round(score)));
  if (s < 40) return NEEDS_IMPROVEMENT;
  if (s < 60) return DEVELOPING;
  if (s < 75) return GOOD_PROGRESS;
  if (s < 90) return STRONG;
  return EXCELLENT;
}
