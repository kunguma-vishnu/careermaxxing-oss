import type { SVGProps } from 'react';
import { SearchIcon, BookIcon, ChartIcon, RouteIcon, TrophyIcon, EditIcon, ZapIcon, ShieldIcon, BriefcaseIcon } from '@/components/icons';

type IconComponent = (p: SVGProps<SVGSVGElement>) => JSX.Element;

/**
 * Interview Ready phase copy, icon-mapped onto lib/roadmap/validate.ts's real
 * MILESTONES_V4 (id/label/day-range) — the exact 5-phase structure every
 * generated Interview Sprint is validated against (validateInterviewPhaseOrder),
 * not an invented "4 equal weeks" split. Shared between the landing page's
 * #roadmap section and the /roadmap hub so both render the same real content.
 */
export const INTERVIEW_PHASE_META: Record<string, { Icon: IconComponent; description: string }> = {
  baseline_diagnosis: { Icon: SearchIcon, description: 'Diagnose your gaps and start with exact fundamentals questions.' },
  core_skill_building: { Icon: BookIcon, description: 'Role-specific questions and challenges, calibrated to your experience.' },
  applied_practice: { Icon: ChartIcon, description: 'Production trade-offs and scenario challenges, with trusted resources.' },
  target_role_simulation: {
    Icon: RouteIcon,
    description: 'Company- and role-specific challenges that mirror your actual target interview.',
  },
  final_rehearsal: { Icon: TrophyIcon, description: 'Mixed mock-interview simulation and behavioural stories.' },
};

/**
 * Build a Project doesn't have named day-boundary milestones the way
 * Interview Ready does (it runs on 5-day generation blocks instead — see
 * lib/roadmap/projectBlocks.ts) — these 4 stages are a narrative summary of
 * docs/CAREERMAXXING_MASTER_CONTEXT.md's own "Build a Project" description,
 * deliberately without invented day-range claims.
 */
export const PROJECT_STAGES: { Icon: IconComponent; title: string; description: string }[] = [
  { Icon: EditIcon, title: 'Problem & blueprint', description: 'Pick the problem, define the target user, write the PRD.' },
  { Icon: ZapIcon, title: 'Guided build', description: 'Setup and step-by-step implementation, like a mentor teaching.' },
  { Icon: ShieldIcon, title: 'Test & publish', description: 'Validate, deploy or publish, and document what you built.' },
  { Icon: BriefcaseIcon, title: 'Demo & resume bullet', description: 'A demo, an interview explanation, and the final resume bullet.' },
];
