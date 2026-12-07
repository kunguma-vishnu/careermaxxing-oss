'use client';

import { useState } from 'react';
import type { RoadmapPlanV4 } from '@/lib/roadmap/validate';
import { validateProjectDaysV4, isBlockProjectSprint, isFullProjectSprintV4 } from '@/lib/roadmap/validate';
import { getPracticeConfig } from '@/lib/roadmap/practiceConfig';
import type { EvidenceRow } from '@/lib/roadmap/evidence';
import type { ProjectProgressState } from '@/lib/roadmap/projectSprintProgress';
import { fmtDay } from '@/components/RoadmapView';
import { Card } from './DualRoadmapView';
import InterviewSprintV4View from './InterviewSprintV4View';
import ProjectSprintV4View from './ProjectSprintV4View';
import ProjectSprintBlocksView from './ProjectSprintBlocksView';
import { RouteIcon, RocketIcon, TuneIcon, AlertIcon } from '@/components/icons';
import type { RoadmapProgress } from './types';
import { roadmapApp } from '@/content';

/**
 * Top-level v4 shell: header card + two tabs. Interview Ready and Build a
 * Project deliberately use DIFFERENT progress visualizations — Interview
 * Ready renders SprintProgressHeatmap (a compact LeetCode/GitHub-style
 * activity grid, via InterviewSprintV4View); Build a Project renders
 * ProjectProgressTracker (a phase-grouped project tracker, via
 * ProjectSprintV4View) — they are not the same component and do not share
 * layout/behavior beyond small presentational primitives. Each tab's
 * activity data also stays fully separate: Interview Ready reads
 * roadmap_evidence-derived state (lib/roadmap/contribution.ts +
 * lib/roadmap/evidence.ts); Build a Project reads progress.project_subtasks/
 * project_artefacts/project_dod (lib/roadmap/projectSprintProgress.ts).
 * Neither module imports the other.
 *
 * The Project tab renders one of THREE branches:
 *   1. blocks format (new plans) -> ProjectSprintBlocksView (blueprint
 *      overview card, always-visible outline, progressive 5-day blocks);
 *   2. valid full-30-day v4 (pre-block plans) -> ProjectSprintV4View —
 *      gated by `validateProjectDaysV4` exactly as before, so a roadmap
 *      generated before the sub-task redesign (or any otherwise-corrupt
 *      row, e.g. the old flat shape with no `subtasks`) is NEVER rendered
 *      against it (it would crash on `.subtasks.map(...)`);
 *   3. anything else -> an "older format, please regenerate" panel reusing
 *      the existing `onEdit` regeneration flow.
 */
export default function DualRoadmapViewV4({
  plan,
  progress,
  evidence,
  generatedAt,
  nextUpdateAt,
  canUpdate,
  onEdit,
  onProgressChange,
  onEvidenceSaved,
  onPlanChange,
}: {
  plan: RoadmapPlanV4;
  progress: RoadmapProgress;
  evidence: EvidenceRow[];
  generatedAt: string | null;
  nextUpdateAt: string | null;
  canUpdate: boolean;
  onEdit: () => void;
  onProgressChange: (next: RoadmapProgress) => void;
  onEvidenceSaved: (row: EvidenceRow) => void;
  /** Swaps the whole stored plan after a 5-day block generation — never
   *  called for any other reason (zero AI calls happen in this component). */
  onPlanChange: (next: RoadmapPlanV4) => void;
}) {
  const [tab, setTab] = useState<'interview' | 'project'>('interview');
  const practiceConfig = getPracticeConfig(plan.onboarding.role_id);
  const projectSprint = plan.project_sprint;
  const isBlocksProject = isBlockProjectSprint(projectSprint);
  const isProjectSprintValid =
    isBlocksProject || (isFullProjectSprintV4(projectSprint) && validateProjectDaysV4(projectSprint.days).ok);

  const progressState: ProjectProgressState = {
    subtasks: progress.project_subtasks ?? {},
    artefacts: progress.project_artefacts ?? {},
    dod: progress.project_dod ?? {},
  };

  /**
   * Concurrency-safe: the actual JSONB mutation happens atomically inside
   * the set_roadmap_progress_flag() Postgres function (one UPDATE
   * statement) — this optimistic update is purely a client-side preview,
   * reconciled with whatever the server returns as the new canonical
   * `progress` value right after.
   */
  async function toggleProjectFlag(
    topKey: 'project_subtasks' | 'project_artefacts' | 'project_dod',
    subKey: string,
    patchBody: Record<string, unknown>
  ) {
    const prevMap = progress[topKey] ?? {};
    const nextMap = { ...prevMap, [subKey]: patchBody.completed as boolean };
    const next: RoadmapProgress = { ...progress, [topKey]: nextMap };
    onProgressChange(next); // optimistic — no AI call, just a DB write below
    try {
      const res = await fetch('/api/roadmap/project-progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchBody),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error('project progress update failed');
      if (data?.progress) onProgressChange(data.progress as RoadmapProgress);
    } catch {
      onProgressChange(progress); // revert on failure
    }
  }

  function toggleSubtask(day: number, subtaskId: string, completed: boolean) {
    void toggleProjectFlag('project_subtasks', `${day}:${subtaskId}`, { day, kind: 'subtask', subtask_id: subtaskId, completed });
  }
  function toggleArtefact(day: number, completed: boolean) {
    void toggleProjectFlag('project_artefacts', String(day), { day, kind: 'artefact', completed });
  }
  function toggleDod(day: number, completed: boolean) {
    void toggleProjectFlag('project_dod', String(day), { day, kind: 'dod', completed });
  }

  const TABS = [
    { id: 'interview' as const, label: roadmapApp.sprintLabels.interviewReady, Icon: RouteIcon },
    { id: 'project' as const, label: roadmapApp.sprintLabels.buildProject, Icon: RocketIcon },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {plan.onboarding.role_label} → {plan.onboarding.target_company}
            </h2>
            <p className="mt-1 text-xs text-slate">
              Current level: {plan.onboarding.experience_level} · 2 hrs/day
              {generatedAt && <> · Generated {fmtDay(generatedAt)}</>}
              {nextUpdateAt && (canUpdate ? ' · rebuild available now' : ` · next rebuild ${fmtDay(nextUpdateAt)}`)}
            </p>
          </div>
          <button
            onClick={onEdit}
            disabled={!canUpdate}
            title={canUpdate ? 'Rebuild your roadmap' : `Available ${nextUpdateAt ? fmtDay(nextUpdateAt) : 'later'}`}
            className="flex items-center gap-1.5 rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <TuneIcon className="h-3.5 w-3.5" /> Edit inputs
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate">{plan.readiness_summary}</p>
        {plan.strategy?.rationale && (
          <p className="mt-2 text-xs leading-relaxed text-mist">
            <span className="font-medium text-slate">Why this plan: </span>
            {plan.strategy.rationale}
          </p>
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-0.5 border-b border-hairline sm:gap-1">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            title={label}
            className={`flex items-center gap-1.5 border-b-2 px-2 py-2.5 text-sm transition-colors sm:px-3 ${
              tab === id ? 'border-primary font-medium text-primary' : 'border-transparent text-slate hover:text-ink'
            }`}
          >
            <Icon className="h-4 w-4 flex-none" />
            <span className={tab === id ? 'inline whitespace-nowrap' : 'hidden whitespace-nowrap md:inline'}>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'interview' && practiceConfig && (
        <InterviewSprintV4View
          interviewSprint={plan.interview_sprint}
          practiceConfig={practiceConfig}
          generatedAt={generatedAt}
          evidence={evidence}
          onEvidenceSaved={onEvidenceSaved}
        />
      )}

      {tab === 'project' && isBlocksProject && isBlockProjectSprint(projectSprint) && (
        <ProjectSprintBlocksView
          projectSprint={projectSprint}
          generatedAt={generatedAt}
          progressState={progressState}
          onToggleSubtask={toggleSubtask}
          onToggleArtefact={toggleArtefact}
          onToggleDod={toggleDod}
          onPlanUpdated={onPlanChange}
        />
      )}

      {tab === 'project' && !isBlocksProject && isProjectSprintValid && isFullProjectSprintV4(projectSprint) && (
        <ProjectSprintV4View
          projectSprint={projectSprint}
          generatedAt={generatedAt}
          progressState={progressState}
          onToggleSubtask={toggleSubtask}
          onToggleArtefact={toggleArtefact}
          onToggleDod={toggleDod}
        />
      )}

      {tab === 'project' && !isProjectSprintValid && (
        <section className="panel border-warning/40 p-6">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            <AlertIcon className="h-4 w-4 flex-none text-warning" /> Your project plan uses an older format
          </p>
          <p className="mt-1 text-xs text-slate">
            Regenerate it to get the new step-by-step project builder.
          </p>
          <button
            onClick={onEdit}
            disabled={!canUpdate}
            title={canUpdate ? 'Rebuild your roadmap' : `Available ${nextUpdateAt ? fmtDay(nextUpdateAt) : 'later'}`}
            className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            Regenerate my roadmap
          </button>
        </section>
      )}
    </div>
  );
}
