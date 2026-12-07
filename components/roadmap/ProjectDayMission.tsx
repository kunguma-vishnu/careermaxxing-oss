'use client';

import type { ProjectDayV4 } from '@/lib/roadmap/validate';
import type { ProjectProgressState, ProjectPhaseId } from '@/lib/roadmap/projectSprintProgress';
import {
  projectPhaseLabel,
  isSubtaskComplete,
  isArtefactConfirmed,
  isDefinitionOfDoneConfirmed,
} from '@/lib/roadmap/projectSprintProgress';
import { CheckIcon } from '@/components/icons';

/**
 * Selected-day view for Build a Project, structured as a concrete tutorial
 * (mentor tone), not task delegation: Today's goal + first action (the
 * concrete thing produced today and the exact first step), Understand,
 * Learn, Build (numbered build_steps when present, the older prose `build`
 * otherwise), an optional code/template example (horizontally scrollable so
 * it can never break 375px), Do (the 2-5-item sub-task checklist), and
 * Verify (how to confirm, expected artefact, definition of done, and
 * "If you get stuck" blocker/fix pairs — falling back to the older prose
 * common_mistakes) — deliberately NOT a large evidence form. EVERY teaching
 * field is optional at render time: v4 rows generated before the
 * guided-teaching or concrete-tutorial upgrades simply omit those sections
 * and still render. Actual PATCH
 * calls live in the parent (ProjectSprintV4View); this component only
 * renders state and calls the toggle callbacks it's given. Uses Build a
 * Project's own phase system (lib/roadmap/projectSprintProgress.ts) —
 * never Interview Ready's milestones.
 */
function SectionHeading({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">{children}</p>;
}
export default function ProjectDayMission({
  dayPlan,
  phase,
  isToday,
  state,
  onToggleSubtask,
  onToggleArtefact,
  onToggleDod,
}: {
  dayPlan: ProjectDayV4;
  phase: ProjectPhaseId;
  isToday: boolean;
  state: ProjectProgressState;
  onToggleSubtask: (subtaskId: string, completed: boolean) => void;
  onToggleArtefact: (completed: boolean) => void;
  onToggleDod: (completed: boolean) => void;
}) {
  const completedSubtasks = dayPlan.subtasks.filter((t) => isSubtaskComplete(dayPlan.day, t.id, state)).length;
  const artefactConfirmed = isArtefactConfirmed(dayPlan.day, state);
  const dodConfirmed = isDefinitionOfDoneConfirmed(dayPlan.day, state);
  const fullyComplete = completedSubtasks === dayPlan.subtasks.length && artefactConfirmed && dodConfirmed;

  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="readout text-mist">{isToday ? "Today's Objective" : `Day ${dayPlan.day}`}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-ink">Day {dayPlan.day}</h3>
            <span className="rounded-full border border-hairline px-2.5 py-0.5 text-[11px] text-slate">
              {projectPhaseLabel(phase)}
            </span>
            <span className="text-[11px] text-mist">{dayPlan.estimated_minutes}m today</span>
          </div>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            fullyComplete ? 'bg-success/10 text-success' : 'bg-hairline text-slate'
          }`}
        >
          {fullyComplete && <CheckIcon className="h-3.5 w-3.5 flex-none" />}
          {completedSubtasks}/{dayPlan.subtasks.length} sub-tasks
        </div>
      </div>

      {dayPlan.today_goal ? (
        <div className="mt-3 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
          <SectionHeading>Today you will produce</SectionHeading>
          <p className="mt-1.5 text-sm font-medium leading-relaxed text-ink">{dayPlan.today_goal}</p>
          {dayPlan.first_action && (
            <p className="mt-2 text-xs leading-relaxed text-slate">
              <span className="font-semibold text-ink">Start here: </span>
              {dayPlan.first_action}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-ink">
          <span className="font-medium">Objective: </span>
          {dayPlan.objective}
        </p>
      )}

      {dayPlan.understand && (
        <div className="mt-4 rounded-xl border border-hairline bg-surface-2 p-3.5">
          <SectionHeading>Understand</SectionHeading>
          <p className="mt-1.5 text-xs leading-relaxed text-ink">{dayPlan.understand}</p>
        </div>
      )}

      {dayPlan.learn && (
        <div className={`${dayPlan.understand ? 'mt-3' : 'mt-4'} rounded-xl border border-hairline bg-surface-2 p-3.5`}>
          <SectionHeading>Learn</SectionHeading>
          <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-ink">{dayPlan.learn}</p>
        </div>
      )}

      {dayPlan.build_steps && dayPlan.build_steps.length > 0 ? (
        <div className="mt-3 rounded-xl border border-hairline p-3.5">
          <SectionHeading>Build it step by step</SectionHeading>
          <ol className="mt-1.5 flex flex-col gap-1.5">
            {dayPlan.build_steps.map((step, i) => (
              <li key={i} className="flex gap-2 text-xs leading-relaxed text-ink">
                <span className="flex-none font-semibold text-primary">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : dayPlan.build ? (
        <div className="mt-3 rounded-xl border border-hairline p-3.5">
          <SectionHeading>Build</SectionHeading>
          <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-ink">{dayPlan.build}</p>
        </div>
      ) : null}

      {dayPlan.code_or_template_example && (
        <div className="mt-3 rounded-xl border border-hairline bg-surface-2 p-3.5">
          <SectionHeading>Example to start from</SectionHeading>
          <pre className="mt-1.5 overflow-x-auto whitespace-pre rounded-lg bg-surface p-3 font-mono text-[11px] leading-relaxed text-ink">
            {dayPlan.code_or_template_example}
          </pre>
        </div>
      )}

      <div className="mt-4">
        <SectionHeading>Do</SectionHeading>
      </div>
      <div className="mt-2 flex flex-col gap-2">
        {dayPlan.subtasks.map((t) => {
          const done = isSubtaskComplete(dayPlan.day, t.id, state);
          return (
            <label
              key={t.id}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                done ? 'border-success/40 bg-success/5' : 'border-hairline'
              }`}
            >
              <input
                type="checkbox"
                checked={done}
                onChange={(e) => onToggleSubtask(t.id, e.target.checked)}
                className="h-4 w-4 flex-none accent-primary"
              />
              <span className={done ? 'text-slate line-through' : 'text-ink'}>{t.title}</span>
            </label>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-1.5 border-t border-hairline pt-3">
        <SectionHeading>Verify</SectionHeading>
        {dayPlan.how_to_verify && (
          <p className="text-xs leading-relaxed text-slate">
            <span className="font-medium text-ink">How to confirm it works: </span>
            {dayPlan.how_to_verify}
          </p>
        )}
        <label className="flex items-start gap-2.5 text-xs">
          <input
            type="checkbox"
            checked={artefactConfirmed}
            onChange={(e) => onToggleArtefact(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 flex-none accent-primary"
          />
          <span className="text-slate">
            <span className="font-medium text-ink">Expected artefact confirmed: </span>
            {dayPlan.expected_artefact}
          </span>
        </label>
        <label className="flex items-start gap-2.5 text-xs">
          <input
            type="checkbox"
            checked={dodConfirmed}
            onChange={(e) => onToggleDod(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 flex-none accent-primary"
          />
          <span className="text-slate">
            <span className="font-medium text-ink">Definition of done confirmed: </span>
            {dayPlan.definition_of_done}
          </span>
        </label>
        {dayPlan.if_stuck && dayPlan.if_stuck.length > 0 ? (
          <div className="mt-1.5">
            <p className="text-xs font-medium text-ink">If you get stuck:</p>
            <ul className="mt-1 flex flex-col gap-1">
              {dayPlan.if_stuck.map((item, i) => (
                <li key={i} className="text-xs leading-relaxed text-slate">
                  <span className="font-medium text-ink">{item.blocker}</span>: {item.fix}
                </li>
              ))}
            </ul>
          </div>
        ) : dayPlan.common_mistakes ? (
          <p className="text-xs leading-relaxed text-slate">
            <span className="font-medium text-ink">Common mistakes to check: </span>
            {dayPlan.common_mistakes}
          </p>
        ) : null}
      </div>
    </section>
  );
}
