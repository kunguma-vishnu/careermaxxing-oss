'use client';

/** Shared expandable day card for both sprint tracks. */
export default function DayCard({
  day,
  title,
  estimatedMinutes,
  completed,
  onToggle,
  children,
}: {
  day: number;
  title: string;
  estimatedMinutes: number;
  completed: boolean;
  onToggle: (next: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <details className="rounded-lg border border-hairline px-3 py-2.5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-ink">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
            {day}
          </span>
          <span className="truncate">{title}</span>
        </span>
        <span className="flex flex-none items-center gap-3">
          <span className="hidden text-[10px] text-mist sm:inline">{estimatedMinutes}m</span>
          <label
            className="flex items-center gap-1.5 text-[11px] font-normal text-slate"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => onToggle(e.target.checked)}
              className="h-3.5 w-3.5 accent-primary"
            />
            Done
          </label>
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-1.5 text-xs leading-relaxed text-slate">{children}</div>
    </details>
  );
}
