/**
 * Swap-safe button label (2026-07-26 layout fix): a trigger button's label
 * changes while busy ("Run the Match" → "Matching…"), which changes the
 * button's content width — and every LoadingBar sized to its button via the
 * w-fit wrapper pattern shifted with it the instant loading started. This
 * renders every label variant stacked in the same grid cell, all invisible
 * except the current one, so the button always reserves the width of its
 * WIDEST variant and never resizes on a swap. Pure CSS — adds no timing,
 * no state, no effects.
 */
export default function StableButtonLabel({
  current,
  variants,
}: {
  /** The label to actually display right now. */
  current: string;
  /** Every label this button can ever show (including `current`). */
  variants: readonly string[];
}) {
  return (
    <span className="grid">
      {variants.map((v) => (
        <span key={v} aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-nowrap">
          {v}
        </span>
      ))}
      <span className="col-start-1 row-start-1 whitespace-nowrap">{current}</span>
    </span>
  );
}
