import type { LoadingStage } from '@/components/AILoadingStages';
import {
  FileIcon,
  GaugeIcon,
  ChartIcon,
  BriefcaseIcon,
  SparkIcon,
  SparkleIcon,
  UserIcon,
  TargetIcon,
  BookIcon,
  RocketIcon,
  RouteIcon,
  RefreshIcon,
  CheckIcon,
  TrophyIcon,
  EditIcon,
  TuneIcon,
  AlertIcon,
  TrendingUpIcon,
  ListIcon,
  ImageIcon,
  LinkIcon,
  ShieldIcon,
} from '@/components/icons';

/**
 * Stage messages shown while a long-running AI call is in flight.
 * Each list mirrors the order of what the corresponding lib/ai.ts
 * function actually asks the model to produce — keep these two in sync
 * when a prompt's structure changes.
 */

export const AUDIT_STAGES: LoadingStage[] = [
  { message: 'Reading your resume…', minMs: 2500 },
  { message: 'Scoring your profile across 10 ATS signals…', minMs: 5000 },
  { message: 'Finding gaps and rewriting weak bullets…', minMs: 6000 },
  { message: 'Matching you to roles, companies, and pay bands…', minMs: 5000 },
  { message: 'Packaging your final report…', minMs: 8000 },
];

/**
 * One icon per AUDIT_STAGES entry, same order/length — used by LoadingRing's
 * step checklist (components/LoadingRing.tsx). Visual only; the text stays
 * exactly AUDIT_STAGES' own messages, nothing invented.
 */
export const AUDIT_STAGE_ICONS = [FileIcon, GaugeIcon, ChartIcon, BriefcaseIcon, SparkIcon] as const;

export const SCAN_STAGES: LoadingStage[] = [
  { message: 'Reading the job description…', minMs: 2500 },
  { message: 'Comparing it to your profile…', minMs: 5000 },
  { message: 'Scoring your shortlist readiness…', minMs: 5000 },
  { message: 'Finding the gaps that matter…', minMs: 4000 },
  { message: 'Writing your cover letter…', minMs: 8000 },
];

/** One icon per SCAN_STAGES entry, same order/length. */
export const SCAN_STAGE_ICONS = [FileIcon, UserIcon, GaugeIcon, ChartIcon, EditIcon] as const;

/**
 * 2026-07-26: used only for a "Run the Match" click that will actually
 * trigger a live URL fetch as part of this run (no job saved yet, a URL is
 * present, no pasted text) — see JobMatching.tsx's runMatchFlow. A pasted-
 * text run (with or without a URL alongside it) never fetches server-side,
 * so it keeps plain SCAN_STAGES unchanged.
 */
export const URL_SCAN_STAGES: LoadingStage[] = [
  { message: 'Fetching job posting…', minMs: 2000 },
  ...SCAN_STAGES,
];

/** LinkIcon for the extra "fetching" stage, then SCAN_STAGE_ICONS unchanged. */
export const URL_SCAN_STAGE_ICONS = [LinkIcon, ...SCAN_STAGE_ICONS] as const;

export const TEACH_STAGES: LoadingStage[] = [
  { message: 'Reviewing your job match…', minMs: 2500 },
  { message: 'Identifying projects to defend…', minMs: 5000 },
  { message: 'Building your interview questions…', minMs: 5000 },
  { message: 'Drawing your diagrams…', minMs: 5000 },
  { message: 'Finalizing your prep pack…', minMs: 8000 },
];

/** One icon per TEACH_STAGES entry, same order/length. */
export const TEACH_STAGE_ICONS = [BriefcaseIcon, ShieldIcon, ListIcon, ImageIcon, BookIcon] as const;

export const ROADMAP_STAGES: LoadingStage[] = [
  { message: 'Reviewing your profile and audit history…', minMs: 3000 },
  { message: 'Choosing your 30-day strategy…', minMs: 6000 },
  { message: 'Designing your interview prep track…', minMs: 6000 },
  { message: 'Building your project blueprint…', minMs: 6000 },
  { message: 'Finalizing your roadmap…', minMs: 9000 },
];

/** One icon per ROADMAP_STAGES entry, same order/length. */
export const ROADMAP_STAGE_ICONS = [UserIcon, TargetIcon, BookIcon, RocketIcon, RouteIcon] as const;

export const PROJECT_BLOCK_STAGES: LoadingStage[] = [
  { message: 'Reviewing your project blueprint…', minMs: 2000 },
  { message: 'Continuing from where you left off…', minMs: 4000 },
  { message: 'Writing day-by-day teaching content…', minMs: 5000 },
  { message: 'Adding sub-tasks and definitions of done…', minMs: 4000 },
  { message: 'Finalizing your next block…', minMs: 8000 },
];

/** One icon per PROJECT_BLOCK_STAGES entry, same order/length. */
export const PROJECT_BLOCK_STAGE_ICONS = [RocketIcon, RefreshIcon, BookIcon, CheckIcon, RouteIcon] as const;

export const PORTFOLIO_STAGES: LoadingStage[] = [
  { message: 'Reading your resume…', minMs: 2500 },
  { message: 'Writing your portfolio bio…', minMs: 5000 },
  { message: 'Highlighting your best projects…', minMs: 5000 },
  { message: 'Polishing your copy…', minMs: 8000 },
];

/** One icon per PORTFOLIO_STAGES entry, same order/length. */
export const PORTFOLIO_STAGE_ICONS = [FileIcon, EditIcon, TrophyIcon, SparkleIcon] as const;

export const REWRITE_STAGES: LoadingStage[] = [
  { message: 'Reviewing your diagnostic findings…', minMs: 2500 },
  { message: 'Rewriting your bullets to fit this role…', minMs: 6000 },
  { message: 'Optimizing keywords and formatting…', minMs: 5000 },
  { message: 'Finalizing your tailored resume…', minMs: 8000 },
];

/** One icon per REWRITE_STAGES entry, same order/length. */
export const REWRITE_STAGE_ICONS = [AlertIcon, EditIcon, TuneIcon, FileIcon] as const;

export const TARGET_STATE_STAGES: LoadingStage[] = [
  { message: 'Reviewing your recommended projects…', minMs: 2500 },
  { message: 'Projecting your resume after completion…', minMs: 6000 },
  { message: 'Writing future-state bullets…', minMs: 5000 },
  { message: 'Finalizing your resume…', minMs: 8000 },
];

/** One icon per TARGET_STATE_STAGES entry, same order/length. */
export const TARGET_STATE_STAGE_ICONS = [RocketIcon, TrendingUpIcon, EditIcon, FileIcon] as const;
