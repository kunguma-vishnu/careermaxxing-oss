'use client';

/**
 * Adapted from kokonutui's "File Upload" (https://kokonutui.com). The
 * original is self-contained: it "uploads" by simulating a fake progress bar
 * on a setTimeout, then reports success — there's no real request. Every
 * upload site in this app already owns a real upload (fetch/FormData, error
 * modals, credit-spend side effects), so this keeps the drag-and-drop
 * dropzone chrome and hands the picked File straight to the caller via
 * onFileSelected, with `busy`/`disabled` reflecting the caller's real
 * in-flight state instead of a fake percentage. Restyled onto this project's
 * tokens; uses the existing Spinner instead of a new progress illustration.
 */

import { useCallback, useRef, useState, type DragEvent } from 'react';
import { UploadIcon } from '@/components/icons';
import Spinner from '@/components/Spinner';
import { cn } from '@/lib/utils';

interface FileUploadProps {
  accept: string;
  onFileSelected: (file: File) => void;
  disabled?: boolean;
  busy?: boolean;
  label?: string;
  busyLabel?: string;
  hint?: string;
  /** 'dropzone' = full drag-and-drop panel; 'compact' = small inline trigger button (still drop-target). */
  variant?: 'dropzone' | 'compact';
  className?: string;
  /** compact only: fully replaces the default trigger button classes, for call sites embedding it into an existing, precisely-sized layout. */
  buttonClassName?: string;
}

export default function FileUpload({
  accept,
  onFileSelected,
  disabled = false,
  busy = false,
  label = 'Upload a file',
  busyLabel = 'Working…',
  hint,
  variant = 'dropzone',
  className,
  buttonClassName,
}: FileUploadProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isDisabled = disabled || busy;

  const pick = useCallback(
    (file: File | undefined | null) => {
      if (!file || isDisabled) return;
      onFileSelected(file);
    },
    [onFileSelected, isDisabled]
  );

  const onDragOver = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isDisabled) setDragging(true);
    },
    [isDisabled]
  );

  const onDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  }, []);

  const onDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragging(false);
      pick(e.dataTransfer.files?.[0]);
    },
    [pick]
  );

  const trigger = useCallback(() => {
    if (isDisabled) return;
    inputRef.current?.click();
  }, [isDisabled]);

  const hiddenInput = (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      className="sr-only"
      disabled={isDisabled}
      onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );

  if (variant === 'compact') {
    return (
      <div className={cn('inline-flex', className)} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
        <button
          type="button"
          onClick={trigger}
          disabled={isDisabled}
          className={
            buttonClassName ??
            cn(
              'flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              dragging
                ? 'border-primary bg-primary/5 text-primary'
                : 'border-primary text-primary hover:bg-primary hover:text-on-primary'
            )
          }
        >
          {busy ? <Spinner className="h-4 w-4" /> : <UploadIcon className="h-4 w-4" />}
          {busy ? busyLabel : label}
        </button>
        {hiddenInput}
      </div>
    );
  }

  return (
    <div className={cn('w-full', className)}>
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors',
          dragging ? 'border-primary bg-primary/5' : 'border-hairline bg-surface-2/60'
        )}
      >
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
          {busy ? <Spinner className="h-5 w-5" /> : <UploadIcon className="h-5 w-5" />}
        </span>
        <p className="mt-3 text-sm font-medium text-ink">{busy ? busyLabel : 'Drag and drop or'}</p>
        {hint && !busy && <p className="mt-1 text-xs text-mist">{hint}</p>}
        <button
          type="button"
          onClick={trigger}
          disabled={isDisabled}
          className="mt-4 flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Spinner className="h-4 w-4" /> : <UploadIcon className="h-4 w-4" />}
          {busy ? busyLabel : label}
        </button>
        {!busy && <p className="mt-2 text-xs text-mist">or drag and drop your file here</p>}
      </div>
      {hiddenInput}
    </div>
  );
}
