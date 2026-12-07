'use client';

import { useEffect, useRef } from 'react';

/**
 * Generic confirm/cancel modal for a NON-destructive action that still needs
 * explicit confirmation before proceeding (e.g. clearing a local workspace,
 * never deleting anything). Same visual language as ErrorModal/
 * ConfirmChangesModal (full-screen overlay, rounded-2xl border-hairline
 * bg-surface shadow-xl card, same button styles) — but additionally supports
 * Escape-to-close and focus handling (focuses the confirm action on open,
 * restores focus to whatever triggered it on close), which neither of those
 * two components has. Wording (title/body/confirmLabel) is entirely
 * caller-supplied — this component never hardcodes destructive language.
 */
export default function ConfirmModal({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    confirmButtonRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-body"
        className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="confirm-modal-title" className="text-base font-semibold text-ink">
          {title}
        </h3>
        <p id="confirm-modal-body" className="mt-1.5 text-sm text-slate">
          {body}
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button onClick={onCancel} className="text-sm text-slate hover:text-ink">
            {cancelLabel}
          </button>
          <button
            ref={confirmButtonRef}
            onClick={onConfirm}
            className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
