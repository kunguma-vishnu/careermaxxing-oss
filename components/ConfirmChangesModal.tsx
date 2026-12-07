'use client';

import { useEffect, useState } from 'react';
import {
  finalizeReviewedBullets,
  projectedScoreForReviewedBullets,
  type PlannedChanges,
  type ReviewDecision,
  type ReviewedBullet,
  type ReviewBulletKind,
} from '@/lib/matchPlan';

/**
 * Pre-creation confirmation: shows every change that will be applied to the
 * resume, grouped into real-experience rewrites and proposed POC bullets.
 * Every item has an explicit Accept/Edit/Reject decision. Rejected items are
 * filtered before onConfirm; edited text is the exact final wording sent to
 * generation.
 */
export default function ConfirmChangesModal({
  open,
  planned,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  planned: PlannedChanges;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (confirmed: PlannedChanges) => void;
}) {
  const [bullets, setBullets] = useState<ReviewedBullet[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);

  // Re-seed editable state each time the modal opens.
  useEffect(() => {
    if (open) {
      setBullets(planned.bullets.map((b) => ({ ...b, decision: 'accepted' })));
      setKeywords([...planned.keywords]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const realExperience = bullets.filter((bullet) => bullet.kind === 'real_experience');
  const proposedPocs = bullets.filter((bullet) => bullet.kind === 'proposed_poc');
  const hasBlankIncluded = bullets.some(
    (bullet) => bullet.decision !== 'rejected' && bullet.proposed.trim().length === 0,
  );
  const projectedScore = projectedScoreForReviewedBullets(
    planned.current_score,
    bullets,
    planned.projected_score,
  );

  function setDecision(id: string, decision: ReviewDecision) {
    setBullets((items) => items.map((item) => (item.id === id ? { ...item, decision } : item)));
  }

  function setWording(id: string, proposed: string) {
    setBullets((items) =>
      items.map((item) => (item.id === id ? { ...item, proposed, decision: 'edited' } : item)),
    );
  }

  function reviewGroup(
    kind: ReviewBulletKind,
    title: string,
    description: string,
    items: ReviewedBullet[],
  ) {
    if (items.length === 0) return null;
    const isPoc = kind === 'proposed_poc';
    return (
      <section
        className={`mb-6 rounded-xl border p-4 ${
          isPoc ? 'border-amber/40 bg-amber/5' : 'border-hairline bg-surface'
        }`}
      >
        <div className="mb-3">
          <p className={`text-sm font-semibold ${isPoc ? 'text-amber' : 'text-ink'}`}>{title}</p>
          <p className="mt-0.5 text-xs text-mist">{description}</p>
        </div>
        <div className="flex flex-col gap-4">
          {items.map((bullet) => {
            const rejected = bullet.decision === 'rejected';
            const editing = bullet.decision === 'edited';
            return (
              <article
                key={bullet.id}
                className={`rounded-xl border p-3 transition ${
                  rejected
                    ? 'border-hairline bg-surface-2 opacity-60'
                    : isPoc
                      ? 'border-amber/30 bg-surface'
                      : 'border-hairline bg-surface-2'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                      isPoc ? 'bg-amber/10 text-amber' : 'bg-primary/10 text-primary'
                    }`}
                  >
                    {bullet.kind}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['accepted', 'edited', 'rejected'] as const).map((decision) => (
                      <button
                        key={decision}
                        type="button"
                        onClick={() => setDecision(bullet.id, decision)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize ${
                          bullet.decision === decision
                            ? decision === 'rejected'
                              ? 'border-danger bg-danger/10 text-danger'
                              : decision === 'edited'
                                ? 'border-amber bg-amber/10 text-amber'
                                : 'border-success bg-success/10 text-success'
                            : 'border-hairline text-mist hover:text-ink'
                        }`}
                      >
                        {decision === 'accepted' ? 'Accept' : decision === 'edited' ? 'Edit' : 'Reject'}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="mt-3 font-mono text-[10px] uppercase tracking-wide text-mist">
                  {isPoc ? 'Existing experience this POC builds from' : 'Current wording'}
                </p>
                <p className={`mt-1 text-sm text-slate ${rejected ? 'line-through' : ''}`}>{bullet.original}</p>
                {bullet.context && <p className="mt-2 text-xs leading-relaxed text-mist">{bullet.context}</p>}

                <p className="mt-3 font-mono text-[10px] uppercase tracking-wide text-mist">
                  {isPoc ? 'Proposed POC bullet' : 'Final wording'}
                </p>
                <textarea
                  rows={3}
                  value={bullet.proposed}
                  readOnly={!editing}
                  aria-label={`${isPoc ? 'Proposed POC' : 'Real experience'} bullet wording`}
                  onChange={(event) => setWording(bullet.id, event.target.value)}
                  className={`mt-1.5 w-full resize-y rounded-lg border px-2.5 py-2 text-sm outline-none ${
                    editing
                      ? 'border-amber bg-surface text-ink focus:border-primary'
                      : 'cursor-default border-hairline bg-surface-2 text-slate'
                  } ${rejected ? 'line-through' : ''}`}
                />
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onCancel}>
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-hairline bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-hairline px-6 py-4">
          <h3 className="text-lg font-semibold text-ink">Review changes before creating your resume</h3>
          <p className="mt-1 text-sm text-slate">
            Accept, edit or reject every bullet. Proposed POCs stay separate from your employer experience.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {typeof projectedScore === 'number' && (
            <div className="mb-5 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-ink">Projected resume score</p>
                <p className="text-xl font-extrabold text-primary">{projectedScore}%</p>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate">
                {projectedScore >= (planned.target_score ?? 80)
                  ? `The selected work-bullet improvements reach the ${planned.target_score ?? 80}% target.`
                  : `This is the honest projection after the selected work-bullet improvements; it remains below the ${planned.target_score ?? 80}% target.`}
                {' '}Proposed POCs are not counted as completed evidence until you build and validate them.
              </p>
            </div>
          )}
          {bullets.length === 0 && keywords.length === 0 && (
            <p className="text-sm text-slate">
              No specific edits queued. Your resume will be cleaned up and restructured for ATS.
            </p>
          )}

          {reviewGroup(
            'real_experience',
            'Real experience rewrites',
            'These improve how work you actually performed is presented for this job.',
            realExperience,
          )}
          {reviewGroup(
            'proposed_poc',
            'Proposed project / POC bullets',
            'These are proposed standalone projects. They will not be placed under a former employer.',
            proposedPocs,
          )}

          {keywords.length > 0 && (
            <div className="mb-2">
              <p className="readout mb-2 text-mist">Keywords to weave in (only where honest)</p>
              <div className="flex flex-wrap gap-2">
                {keywords.map((k, i) => (
                  <span
                    key={i}
                    className="flex items-center gap-1.5 rounded-full border border-hairline px-2.5 py-1 font-mono text-xs text-slate"
                  >
                    {k}
                    <button
                      onClick={() => setKeywords((list) => list.filter((_, j) => j !== i))}
                      title="Don't add this keyword"
                      className="text-mist hover:text-danger"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-hairline px-6 py-4">
          <button onClick={onCancel} disabled={busy} className="text-sm text-slate hover:text-ink">
            Cancel
          </button>
          <button
            onClick={() => onConfirm({ bullets: finalizeReviewedBullets(bullets), keywords })}
            disabled={busy || hasBlankIncluded}
            className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
          >
            {busy ? 'Creating…' : 'Confirm & create resume'}
          </button>
        </div>
      </div>
    </div>
  );
}
