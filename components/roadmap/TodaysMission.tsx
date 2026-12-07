'use client';

import type { InterviewDayV4, InterviewTaskV4 } from '@/lib/roadmap/validate';
import { milestoneLabel, type MilestoneId } from '@/lib/roadmap/validate';
import type { RolePracticeConfig } from '@/lib/roadmap/practiceConfig';
import { getTrackConfig } from '@/lib/roadmap/practiceConfig';
import type { EvidenceRow } from '@/lib/roadmap/evidence';
import { completedTrackCountForDay } from '@/lib/roadmap/evidence';
import { getResource } from '@/lib/roadmap/curriculum';
import { CheckIcon, ChevronRightIcon } from '@/components/icons';
import EvidenceForm from './EvidenceForm';

function evidenceSummaryLabel(status: EvidenceRow['status'] | undefined): string {
  if (status === 'completed') return 'Completed';
  if (status === 'draft') return 'Notes saved';
  return 'Add your notes';
}

const DIFFICULTY_CLASS: Record<string, string> = {
  Easy: 'bg-success/10 text-success',
  Medium: 'bg-warning-soft text-warning',
  Hard: 'bg-danger-soft text-danger',
};

function MissionTaskCard({
  day,
  task,
  practiceConfig,
  evidence,
  onEvidenceSaved,
}: {
  day: number;
  task: InterviewTaskV4;
  practiceConfig: RolePracticeConfig;
  evidence?: EvidenceRow;
  onEvidenceSaved: (row: EvidenceRow) => void;
}) {
  const track = getTrackConfig(practiceConfig.roleId, task.track_id);
  if (!track) return null;
  const resource = task.resource_id ? getResource(task.resource_id) : undefined;

  return (
    <div className="rounded-xl border border-hairline p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
              {track.label}
            </span>
            <span className="inline-block rounded-full border border-hairline px-2 py-0.5 text-[10px] font-medium text-slate">
              {task.topic}
            </span>
            {task.difficulty && (
              <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${DIFFICULTY_CLASS[task.difficulty] ?? 'bg-hairline text-slate'}`}>
                {task.difficulty}
              </span>
            )}
          </div>
          <h4 className="mt-1.5 text-sm font-semibold text-ink">{task.title}</h4>
        </div>
        <span className="flex-none whitespace-nowrap text-[11px] text-mist">{task.estimated_minutes}m</span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-ink">{task.question}</p>

      {resource && (
        <p className="mt-1.5 text-xs">
          {resource.url ? (
            <a href={resource.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              Practice: {resource.title} ↗
            </a>
          ) : (
            <span className="text-mist">Reference: {resource.title}</span>
          )}
        </p>
      )}

      {(task.expected_time_complexity || task.expected_space_complexity) && (
        <p className="mt-1.5 text-xs text-slate">
          <span className="font-medium">Expected complexity: </span>
          {[task.expected_time_complexity && `${task.expected_time_complexity} time`, task.expected_space_complexity && `${task.expected_space_complexity} space`]
            .filter(Boolean)
            .join(', ')}
        </p>
      )}

      <p className="mt-1.5 text-xs leading-relaxed text-mist">
        <span className="font-medium">Why it's asked: </span>
        {task.why_asked}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-mist">
        <span className="font-medium">Done when: </span>
        {task.completion_criteria}
      </p>

      {task.hint && (
        <details className="mt-2">
          <summary className="cursor-pointer text-[11px] font-medium text-primary">Show hint</summary>
          <p className="mt-1 text-xs text-slate">{task.hint}</p>
        </details>
      )}

      <details className="group mt-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-ink">
          <span className="flex items-center gap-1.5">
            <ChevronRightIcon className="h-3 w-3 flex-none text-mist transition-transform group-open:rotate-90" />
            Your notes
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              evidence?.status === 'completed' ? 'bg-success/10 text-success' : 'bg-hairline text-slate'
            }`}
          >
            {evidenceSummaryLabel(evidence?.status)}
          </span>
        </summary>
        <div className="mt-2">
          <EvidenceForm day={day} track={track} initial={evidence} onSaved={onEvidenceSaved} />
        </div>
      </details>
    </div>
  );
}

/**
 * Selected-day view for Interview Ready. Shows the selected day's
 * milestone and tasks, each with one collapsed "Your notes" form, plus a
 * factual day-completion summary. Completion is entirely derived from
 * saved notes (lib/roadmap/evidence.ts + the route's explicit Mark-complete
 * intent) — never a standalone checkbox. Zero AI calls: this component
 * only reads props and renders forms.
 */
export default function TodaysMission({
  dayPlan,
  milestone,
  practiceConfig,
  evidence,
  isToday,
  onEvidenceSaved,
}: {
  dayPlan: InterviewDayV4;
  milestone: MilestoneId;
  practiceConfig: RolePracticeConfig;
  evidence: EvidenceRow[];
  isToday: boolean;
  onEvidenceSaved: (row: EvidenceRow) => void;
}) {
  const trackIds = Array.from(new Set(dayPlan.tasks.map((t) => t.track_id)));
  const completedCount = completedTrackCountForDay(trackIds, evidence, dayPlan.day);
  const fullyComplete = trackIds.length > 0 && completedCount === trackIds.length;
  const evidenceByTrack = new Map(
    evidence.filter((e) => e.day === dayPlan.day).map((e) => [e.track_id, e] as const)
  );

  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="readout text-mist">{isToday ? "Today's Mission" : `Day ${dayPlan.day}`}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-ink">Day {dayPlan.day}</h3>
            <span className="rounded-full border border-hairline px-2.5 py-0.5 text-[11px] text-slate">
              {milestoneLabel(milestone)}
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
          {completedCount}/{trackIds.length} tracks completed
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {dayPlan.tasks.map((t, i) => (
          <MissionTaskCard
            key={`${t.track_id}-${i}`}
            day={dayPlan.day}
            task={t}
            practiceConfig={practiceConfig}
            evidence={evidenceByTrack.get(t.track_id)}
            onEvidenceSaved={onEvidenceSaved}
          />
        ))}
      </div>
    </section>
  );
}
