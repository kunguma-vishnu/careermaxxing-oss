'use client';

import { useEffect, useState } from 'react';

/**
 * A single flaggable suggestion, generalized over the flag sources this
 * modal serves:
 *  - post-generation (lib/resumeFlags.ts's ResumeFlag): the model
 *    self-flagged a remaining weakness, carries `severity`/`issue`.
 *  - pre-generation bullet/keyword (lib/preGenFlags.ts's PreGenFlag): a
 *    deterministic match of an already-generated improvement onto the
 *    original resume — no severity/rationale exists for this source, so
 *    those fields are simply omitted rather than fabricated.
 *  - missing contact field (lib/atsKeywordBreakdown.ts-derived): there is
 *    no AI-generated text to suggest — `suggested` is '' and `placeholder`
 *    prompts the user for their own real value instead.
 */
export interface FlagLike {
  path: string;
  severity?: 'critical' | 'warning';
  issue?: string;
  suggested: string;
  /** Shown in the textarea when `suggested` is blank (nothing to suggest — the user must type their own value, e.g. a missing phone number). */
  placeholder?: string;
  /** Missing-contact-field case only: the exact label already shown on the ghost chip that was clicked (e.g. "Portfolio/Website", "GitHub") — interpolated into the readout line so it names the specific field being added. */
  missingFieldLabel?: string;
}

const SEVERITY_LABEL: Record<NonNullable<FlagLike['severity']>, string> = {
  critical: 'CRITICAL',
  warning: 'WARNING',
};
const SEVERITY_CLS: Record<NonNullable<FlagLike['severity']>, string> = {
  critical: 'bg-danger/15 text-danger',
  warning: 'bg-warning/15 text-warning',
};

/**
 * Click-to-fix modal for a single resume-canvas flag (see lib/resumeFlags.ts
 * and RewritePanel.tsx's highlighted-spot rendering). Pre-fills the
 * suggested replacement (or a blank field + placeholder, for a missing
 * contact field with no AI suggestion), editable in place. Three actions:
 * Cancel (close, no change, stays pending), Accept (submits whatever's
 * currently in the textarea), Reject (explicitly dismiss — the caller
 * removes it for good, it never reappears this session). The caller (not
 * this component) owns applying accept/reject — either PATCHing
 * /api/rewrite (post-generation) or banking it in local state until
 * "Create Resume" is clicked (pre-generation).
 */
export default function ResumeFlagModal({
  open,
  flag,
  currentText,
  busy,
  onCancel,
  onAccept,
  onReject,
}: {
  open: boolean;
  flag: FlagLike | null;
  /** The text currently at the flag's path, for "before" context — omitted for a missing field, where there's nothing to show. */
  currentText?: string | null;
  busy?: boolean;
  onCancel: () => void;
  onAccept: (text: string) => void;
  onReject: () => void;
}) {
  const [edited, setEdited] = useState('');

  useEffect(() => {
    if (open && flag) setEdited(flag.suggested);
  }, [open, flag]);

  if (!open || !flag) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onCancel}>
      <div
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-hairline bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-hairline px-6 py-4">
          {flag.severity && (
            <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${SEVERITY_CLS[flag.severity]}`}>
              {SEVERITY_LABEL[flag.severity]}
            </span>
          )}
          <p className="mt-2 text-sm font-medium text-ink">{flag.issue ?? 'Suggested improvement'}</p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {currentText && (
            <div className="mb-4">
              <p className="readout mb-1 text-danger">Current</p>
              <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-slate">
                {currentText}
              </p>
            </div>
          )}
          <p className="readout mb-1 text-success">
            {flag.suggested
              ? 'Suggested replacement (edit freely)'
              : flag.missingFieldLabel
                ? `This will be added to your resume. Enter your ${flag.missingFieldLabel}.`
                : 'Your turn: enter the real value'}
          </p>
          <textarea
            rows={4}
            value={edited}
            placeholder={flag.placeholder}
            onChange={(e) => setEdited(e.target.value)}
            className="w-full resize-y rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-ink outline-none placeholder:text-mist focus:border-success"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline px-6 py-4">
          <button onClick={onCancel} disabled={busy} className="text-sm text-slate hover:text-ink">
            Cancel
          </button>
          <button
            onClick={onReject}
            disabled={busy}
            className="rounded-lg border border-danger/40 px-4 py-2 text-sm font-medium text-danger hover:bg-danger hover:text-on-primary disabled:opacity-40"
          >
            Reject
          </button>
          <button
            onClick={() => onAccept(edited)}
            disabled={busy || !edited.trim()}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
          >
            {busy ? 'Saving…' : 'Accept'}
          </button>
        </div>
      </div>
    </div>
  );
}
