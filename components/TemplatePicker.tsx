'use client';

/**
 * Visual template picker: Classic / Two-Column / Compact rendered as miniature
 * CSS "pages" so users see the layout difference instead of reading about it.
 * Pure divs — no image assets, nothing generated.
 */
export type TemplateChoice = 'classic' | 'modern' | 'compact';

// `atsNote` is an optional honest caveat shown under the hint — currently only
// the two-column template carries one (its layout looks sharper but parses
// worse in strict ATS). The id stays 'modern' for backward-compatible
// ?template= links even though the label is now "Two-Column".
const OPTIONS: { id: TemplateChoice; label: string; hint: string; atsNote?: string }[] = [
  { id: 'classic', label: 'Classic', hint: 'Serif, centered header. Traditional and safe' },
  { id: 'compact', label: 'Compact', hint: 'Tight spacing, fits more on one page' },
  {
    id: 'modern',
    label: 'Two-Column',
    hint: 'Two-column layout. Looks good, but less ATS friendly',
    atsNote:
      'Best for direct referrals, sending straight to a hiring manager, portfolios, or walk-in interviews. Not for online application portals, which may read the columns out of order.',
  },
];

/** A row of grey "text" lines standing in for body copy. */
function Lines({ n, h = 'h-[3px]', gap = 'gap-[3px]', w = ['w-full', 'w-11/12', 'w-4/5'] }: {
  n: number;
  h?: string;
  gap?: string;
  w?: string[];
}) {
  return (
    <div className={`flex flex-col ${gap}`}>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className={`${h} rounded-sm bg-mist/40 ${w[i % w.length]}`} />
      ))}
    </div>
  );
}

function Thumb({ id }: { id: TemplateChoice }) {
  if (id === 'classic') {
    return (
      <div className="flex h-24 w-full flex-col gap-1.5 rounded-md border border-hairline bg-surface p-2">
        {/* centered serif-style header */}
        <div className="mx-auto h-[5px] w-1/2 rounded-sm bg-ink/70" />
        <div className="mx-auto h-[3px] w-2/3 rounded-sm bg-mist/50" />
        <div className="mt-1 h-[3px] w-1/4 rounded-sm bg-primary/60" />
        <Lines n={3} />
        <div className="h-[3px] w-1/4 rounded-sm bg-primary/60" />
        <Lines n={2} />
      </div>
    );
  }
  if (id === 'modern') {
    return (
      <div className="flex h-24 w-full flex-col gap-1.5 rounded-md border border-hairline bg-surface p-2">
        {/* two-tone name header spanning both columns */}
        <div className="flex items-center gap-1">
          <div className="h-[6px] w-1/4 rounded-sm bg-ink/80" />
          <div className="h-[6px] w-1/5 rounded-sm bg-primary/70" />
        </div>
        {/* narrow left rail + wide right column, divided by a hairline */}
        <div className="flex flex-1 gap-2">
          <div className="flex w-1/3 flex-col gap-1 border-r border-hairline pr-1.5">
            <div className="h-[3px] w-3/4 rounded-sm bg-primary/60" />
            <Lines n={2} h="h-[2px]" gap="gap-[2px]" />
            <div className="mt-0.5 h-[3px] w-3/4 rounded-sm bg-primary/60" />
            <Lines n={1} h="h-[2px]" gap="gap-[2px]" />
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <div className="h-[3px] w-1/3 rounded-sm bg-primary/60" />
            <Lines n={2} h="h-[2px]" gap="gap-[2px]" />
            <div className="mt-0.5 h-[3px] w-1/3 rounded-sm bg-primary/60" />
            <Lines n={2} h="h-[2px]" gap="gap-[2px]" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-24 w-full flex-col gap-[3px] rounded-md border border-hairline bg-surface p-2">
      {/* dense: small header, many tight lines */}
      <div className="h-[4px] w-1/3 rounded-sm bg-ink/70" />
      <div className="h-[2px] w-1/4 rounded-sm bg-primary/60" />
      <Lines n={4} h="h-[2px]" gap="gap-[2px]" />
      <div className="h-[2px] w-1/4 rounded-sm bg-primary/60" />
      <Lines n={4} h="h-[2px]" gap="gap-[2px]" />
    </div>
  );
}

export default function TemplatePicker({
  value,
  onChange,
}: {
  value: TemplateChoice;
  onChange: (t: TemplateChoice) => void;
}) {
  return (
    <div className="grid gap-2 md:grid-cols-3">
      {OPTIONS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          // flex-col: the grid stretches every card to the tallest one (the
          // two-column card, which carries the extra ATS note). A <button>
          // vertically centers its content by default, which would leave the
          // shorter cards' thumbnails floating out of line with it — stacking
          // from the top keeps all three thumbnails aligned.
          className={`flex flex-col rounded-lg border p-3 text-left transition-colors ${
            value === t.id ? 'border-primary ring-1 ring-primary/40' : 'border-hairline hover:border-mist'
          }`}
        >
          <Thumb id={t.id} />
          <p className={`mt-2 text-sm font-medium ${value === t.id ? 'text-primary' : 'text-ink'}`}>
            {t.label}
          </p>
          <p className="mt-0.5 text-xs text-slate">{t.hint}</p>
          {t.atsNote && (
            <p className="mt-1.5 flex gap-1 rounded border border-amber/30 bg-amber/5 px-1.5 py-1 text-[11px] leading-snug text-slate">
              <span aria-hidden className="text-amber">⚠</span>
              <span>{t.atsNote}</span>
            </p>
          )}
        </button>
      ))}
    </div>
  );
}
