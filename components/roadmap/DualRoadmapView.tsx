'use client';

import { useState } from 'react';
import type { RoadmapPlanV3, InterviewDay, ProjectDay, CompanyFact, SourceCategory } from '@/lib/roadmap/validate';
import { WEEK_LABELS_V3 } from '@/lib/roadmap/validate';
import { fmtDay } from '@/components/RoadmapView';
import DayCard from './DayCard';
import { RouteIcon, RocketIcon, TuneIcon, CheckIcon } from '@/components/icons';
import type { RoadmapProgress } from './types';

/** Exported (not just used internally) so DualRoadmapViewV4 can render the
 *  Project Sprint tab with byte-for-byte the same UI — Project Sprint is
 *  unchanged, so this is a reuse export, not a redesign. */
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`panel p-6 ${className}`}>{children}</section>;
}

export function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full max-w-[10rem] overflow-hidden rounded-full bg-hairline">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="whitespace-nowrap text-[11px] text-mist">
        {done}/{total} done
      </span>
    </div>
  );
}

function factBadgeLabel(category: SourceCategory): string {
  switch (category) {
    case 'verified':
      return 'Verified';
    case 'reported':
      return 'Reported';
    case 'common_industry':
      return 'Common industry prep';
    default:
      return 'AI-inferred';
  }
}

function factBadgeClass(category: SourceCategory): string {
  switch (category) {
    case 'verified':
      return 'bg-success/10 text-success';
    case 'reported':
      return 'bg-warning-soft text-warning';
    default:
      return 'bg-hairline text-slate';
  }
}

/** Renders a single sourced company fact. Not used today (facts are always
 *  empty — see company_intel below) but kept ready for when a future public
 *  sourcing system populates it, so an unsourced claim can never render as
 *  "Verified"/"Reported" (lib/roadmap/validate.ts sanitizeSourceMeta already
 *  guarantees that server-side; this is a defense-in-depth UI mirror). */
function CompanyFactRow({ fact }: { fact: CompanyFact }) {
  const { claim, meta } = fact;
  return (
    <div className="rounded-lg border border-hairline p-2.5 text-xs">
      <div className="flex items-start justify-between gap-2">
        <p className="text-ink">{claim}</p>
        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${factBadgeClass(meta.category)}`}>
          {factBadgeLabel(meta.category)}
        </span>
      </div>
      {(meta.source_label || meta.last_verified) && (
        <p className="mt-1 text-[10px] text-mist">
          {meta.source_url ? (
            <a href={meta.source_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              {meta.source_label ?? 'Source'}
            </a>
          ) : (
            meta.source_label
          )}
          {meta.last_verified && <> · Last verified {meta.last_verified}</>}
        </p>
      )}
    </div>
  );
}

function CompanyIntelCard({ intel }: { intel: RoadmapPlanV3['interview_sprint']['company_intel'] }) {
  return (
    <div className="mb-4 rounded-lg border border-dashed border-hairline p-3">
      <p className="text-xs font-medium text-ink">Company-specific interview intel</p>
      <p className="mt-1 text-xs text-slate">{intel.note}</p>
      {intel.facts.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          {intel.facts.map((f, i) => (
            <CompanyFactRow key={i} fact={f} />
          ))}
        </div>
      )}
    </div>
  );
}

export function groupByWeek<T extends { week: 1 | 2 | 3 | 4 }>(days: T[]): [1 | 2 | 3 | 4, T[]][] {
  const weeks: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
  return weeks.map((w) => [w, days.filter((d) => d.week === w)]);
}

function InterviewDayCard({
  d,
  completed,
  onToggle,
}: {
  d: InterviewDay;
  completed: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <DayCard day={d.day} title={d.learn} estimatedMinutes={d.estimated_minutes} completed={completed} onToggle={onToggle}>
      <p>
        <span className="font-medium text-ink">Practice: </span>
        {d.practice}
      </p>
      <p>
        <span className="font-medium text-ink">Where: </span>
        {d.where_to_practice}
      </p>
      <p>
        <span className="font-medium text-ink">Exercises: </span>
        {d.exercises.join(' · ')}
      </p>
      <p>
        <span className="font-medium text-ink">Expected output: </span>
        {d.expected_output}
      </p>
      <p className="text-mist">
        <span className="font-medium">Done when: </span>
        {d.completion_criteria}
      </p>
    </DayCard>
  );
}

export function ProjectDayCard({
  d,
  completed,
  onToggle,
}: {
  d: ProjectDay;
  completed: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <DayCard day={d.day} title={d.build} estimatedMinutes={d.estimated_minutes} completed={completed} onToggle={onToggle}>
      <p>
        <span className="font-medium text-ink">Learn: </span>
        {d.learn}
      </p>
      <p>
        <span className="font-medium text-ink">Why it matters: </span>
        {d.why_it_matters}
      </p>
      <p>
        <span className="font-medium text-ink">Design decision: </span>
        {d.design_decisions}
      </p>
      <p>
        <span className="font-medium text-ink">Deliverable: </span>
        {d.deliverable}
      </p>
      {d.tools.length > 0 && (
        <p>
          <span className="font-medium text-ink">Tools: </span>
          {d.tools.join(', ')}
        </p>
      )}
      <p className="text-mist">
        <span className="font-medium">Done when: </span>
        {d.completion_criteria}
      </p>
      <p className="rounded bg-primary/5 px-2 py-1 font-mono text-[10px] text-primary">$ git commit -m &quot;{d.suggested_commit}&quot;</p>
      {d.visibility_action && (
        <p className="flex items-center gap-1 text-primary">
          <CheckIcon className="h-3 w-3 flex-none" /> {d.visibility_action}
        </p>
      )}
    </DayCard>
  );
}

export default function DualRoadmapView({
  plan,
  progress,
  generatedAt,
  nextUpdateAt,
  canUpdate,
  onEdit,
  onProgressChange,
}: {
  plan: RoadmapPlanV3;
  progress: RoadmapProgress;
  generatedAt: string | null;
  nextUpdateAt: string | null;
  canUpdate: boolean;
  onEdit: () => void;
  onProgressChange: (next: RoadmapProgress) => void;
}) {
  const [tab, setTab] = useState<'interview' | 'project'>('interview');

  async function toggleDay(track: 'interview' | 'project', day: number, completed: boolean) {
    const prevTrack = progress[track] ?? {};
    const nextTrack = { ...prevTrack };
    if (completed) nextTrack[String(day)] = true;
    else delete nextTrack[String(day)];
    const next: RoadmapProgress = { ...progress, [track]: nextTrack };
    onProgressChange(next); // optimistic — no AI call, just a DB write below
    try {
      const res = await fetch('/api/roadmap', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track, day, completed }),
      });
      if (!res.ok) throw new Error('progress update failed');
    } catch {
      onProgressChange(progress); // revert on failure
    }
  }

  const interviewDone = Object.keys(progress.interview ?? {}).length;
  const projectDone = Object.keys(progress.project ?? {}).length;

  const TABS = [
    { id: 'interview' as const, label: 'Interview-Ready Sprint', Icon: RouteIcon, done: interviewDone },
    { id: 'project' as const, label: 'Upskilling Project Sprint', Icon: RocketIcon, done: projectDone },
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

      {tab === 'interview' && (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="readout text-mist">30-Day Interview-Ready Sprint</p>
            <ProgressBar done={interviewDone} total={plan.interview_sprint.days.length} />
          </div>
          <CompanyIntelCard intel={plan.interview_sprint.company_intel} />
          <div className="flex flex-col gap-5">
            {groupByWeek(plan.interview_sprint.days).map(([week, days]) => (
              <div key={week}>
                <p className="mb-2 text-xs font-semibold text-primary">
                  Week {week}: {WEEK_LABELS_V3[week]}
                </p>
                <div className="flex flex-col gap-2">
                  {days.map((d) => (
                    <InterviewDayCard
                      key={d.day}
                      d={d}
                      completed={!!progress.interview?.[String(d.day)]}
                      onToggle={(next) => toggleDay('interview', d.day, next)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'project' && (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="readout text-mist">30-Day Upskilling Project Sprint</p>
            <ProgressBar done={projectDone} total={plan.project_sprint.days.length} />
          </div>
          <Card className="mb-1">
            <h3 className="text-sm font-semibold text-ink">{plan.project_sprint.project_title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate">{plan.project_sprint.project_summary}</p>
            {plan.project_sprint.stack.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {plan.project_sprint.stack.map((s) => (
                  <span key={s} className="rounded-full border border-hairline px-2.5 py-1 text-[11px] text-slate">
                    {s}
                  </span>
                ))}
              </div>
            )}
          </Card>
          <div className="flex flex-col gap-5">
            {groupByWeek(plan.project_sprint.days).map(([week, days]) => (
              <div key={week}>
                <p className="mb-2 text-xs font-semibold text-primary">
                  Week {week}: {WEEK_LABELS_V3[week]}
                </p>
                <div className="flex flex-col gap-2">
                  {days.map((d) => (
                    <ProjectDayCard
                      key={d.day}
                      d={d}
                      completed={!!progress.project?.[String(d.day)]}
                      onToggle={(next) => toggleDay('project', d.day, next)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
