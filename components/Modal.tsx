'use client';

import { useEffect, useRef } from 'react';
import { XIcon } from '@/components/icons';

/**
 * Small, reusable accessible modal shell. Extracted out of the
 * payment-status work (components/PaymentModal.tsx) so any future dialog can
 * reuse it instead of hand-rolling another `fixed inset-0` overlay —
 * ErrorModal.tsx and ConfirmChangesModal.tsx predate this and are left as-is
 * (each already implements its own overlay correctly; not touched here to
 * avoid unrelated visual/behavioral risk).
 *
 * Accessibility:
 *  - role="dialog" + aria-modal="true" + aria-labelledby pointing at the
 *    rendered title.
 *  - Escape closes when `onClose` is provided (omit/pass null to make the
 *    dialog non-closable for the current phase).
 *  - Focus moves into the dialog panel on open and returns to whatever was
 *    focused before it opened, on close.
 *  - Visible keyboard-focus states on the close button and any
 *    caller-provided footer buttons (via focus-visible: ring utility
 *    classes — see components/PaymentModal.tsx for the pattern).
 */
const SIZES = {
  md: 'max-w-md',
  lg: 'max-w-2xl',
} as const;

export default function Modal({
  open,
  onClose,
  title,
  titleId,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  /** null/undefined = not closable right now: no X button, Escape/backdrop click are no-ops. */
  onClose?: (() => void) | null;
  title: string;
  titleId: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /**
   * 'md' (default) keeps every existing caller pixel-identical. 'lg' widens
   * the panel and lets the body scroll independently of the header/footer —
   * for long forms that would otherwise push the actions off-screen.
   */
  size?: keyof typeof SIZES;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = (document.activeElement as HTMLElement) ?? null;
    panelRef.current?.focus();
    return () => {
      previouslyFocused.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open || !onClose) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose!();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => onClose?.()}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[calc(100vh-2rem)] w-full flex-col rounded-2xl border border-hairline bg-surface p-6 shadow-xl outline-none ${SIZES[size]}`}
      >
        <div className="flex flex-none items-start justify-between gap-3">
          <h3 id={titleId} className="text-base font-semibold text-ink">
            {title}
          </h3>
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close"
              className="grid h-8 w-8 flex-none place-items-center rounded-md text-mist outline-none hover:bg-hairline/40 hover:text-ink focus-visible:ring-2 focus-visible:ring-primary"
            >
              <XIcon className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">{children}</div>

        {footer && <div className="mt-6 flex flex-none items-center justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}
