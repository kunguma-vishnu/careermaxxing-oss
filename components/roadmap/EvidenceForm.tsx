'use client';

import { useEffect, useState } from 'react';
import type { TrackConfig } from '@/lib/roadmap/practiceConfig';
import type { EvidenceRow } from '@/lib/roadmap/evidence';

function DirtyBadge({ dirty }: { dirty: boolean }) {
  if (!dirty) return null;
  return <span className="rounded-full bg-hairline px-2 py-0.5 text-[10px] font-medium text-slate">Unsaved changes</span>;
}

/**
 * Single "Your notes" form rendered entirely from a TrackConfig — no
 * per-role branching, no multi-field evidence forms (deliberately removed
 * in the 2026-07-19 UX correction). Every track has exactly one notes
 * textarea whose contextual placeholder comes from the practice config.
 *
 * Two actions: "Save notes" (always saves a draft) and "Mark complete"
 * (saves with an explicit completion intent). `status` is always whatever
 * the server last computed (lib/roadmap/evidence.ts's computeEvidenceStatus
 * + the route's explicit-intent rule); the client never decides for itself
 * that a task is complete — the Mark complete button is merely disabled
 * until the notes LOOK meaningful, the server still re-validates. Zero AI
 * calls — POST /api/roadmap/evidence is a plain DB write.
 *
 * Renders ONLY the textarea/buttons — no "Your notes" header or status
 * badge of its own. It's meant to sit inside a collapsible `<details>`
 * wrapper (see TodaysMission.tsx's MissionTaskCard) that owns the
 * collapsed/expanded summary and the at-a-glance completion status.
 */
export default function EvidenceForm({
  day,
  track,
  initial,
  onSaved,
}: {
  day: number;
  track: TrackConfig;
  initial?: EvidenceRow;
  onSaved: (row: EvidenceRow) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(initial?.fields ?? {});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset local state when the caller hands us a different day/track/row —
  // e.g. navigating to another day, or evidence reloaded after a regen.
  useEffect(() => {
    setValues(initial?.fields ?? {});
    setDirty(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, track.id, initial?.updated_at]);

  function setField(id: string, value: string) {
    setValues((v) => ({ ...v, [id]: value }));
    setDirty(true);
  }

  const looksComplete = track.evidenceFields
    .filter((f) => f.required)
    .every((f) => (values[f.id] ?? '').trim().length >= f.minLength);
  const isCompleted = initial?.status === 'completed' && !dirty;

  async function save(complete: boolean) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/roadmap/evidence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day, track_id: track.id, fields: values, complete }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.evidence) {
        setError(data?.error ?? 'Could not save. Try again.');
        return;
      }
      const row = data.evidence as EvidenceRow;
      setDirty(false);
      onSaved(row);
    } catch {
      setError('Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-hairline bg-surface-2 p-3">
      <div className="flex items-center justify-end">
        <DirtyBadge dirty={dirty} />
      </div>

      <div className="flex flex-col gap-2.5">
        {track.evidenceFields.map((f) => (
          <div key={f.id}>
            <label htmlFor={`ev-${day}-${track.id}-${f.id}`} className="mb-1 block text-[11px] text-slate">
              {f.label}
            </label>
            <textarea
              id={`ev-${day}-${track.id}-${f.id}`}
              value={values[f.id] ?? ''}
              onChange={(e) => setField(f.id, e.target.value)}
              placeholder={f.placeholder}
              rows={4}
              className="w-full rounded-lg border border-hairline bg-surface px-2.5 py-2 text-xs text-ink outline-none focus:border-primary"
            />
          </div>
        ))}
      </div>

      {error && <p className="mt-2 text-xs text-danger">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => save(false)}
          disabled={saving || !dirty}
          className="rounded-lg border border-hairline px-4 py-2 text-xs font-medium text-ink hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? 'Saving…' : 'Save notes'}
        </button>
        <button
          onClick={() => save(true)}
          disabled={saving || !looksComplete || isCompleted}
          title={looksComplete ? undefined : 'Write meaningful notes first'}
          className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-on-primary hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isCompleted ? 'Completed' : 'Mark complete'}
        </button>
      </div>
    </div>
  );
}
