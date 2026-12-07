'use client';

import { useId, useState } from 'react';
import { PlusIcon } from '@/components/icons';

/**
 * Flat, independently-collapsible FAQ accordion for a single marketing page
 * (currently the homepage). Each row toggles on its own — unlike
 * CategoryFaqAccordion (components/roadmap/CategoryFaqAccordion.tsx), which
 * groups many questions under single-open categories for the 150-question
 * DSA reference. A handful of flat questions doesn't need that grouping.
 *
 * Visual pattern: a flat, divider-separated list with a circular "+" that
 * rotates 45° into a "×" on expand — deliberately reusing one PlusIcon
 * rather than swapping between two icon components. The caller wraps this
 * in a single bordered/shadowed `.panel` container (matching the imported
 * design spec) rather than the list boxing itself, so there's no outer
 * top border here — the panel's own edge serves that role.
 */
export interface FaqItem {
  q: string;
  a: string;
}

export default function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const idPrefix = useId();

  return (
    <div className="divide-y divide-hairline">
      {items.map((item, i) => {
        const isOpen = openIndex === i;
        const buttonId = `${idPrefix}-q-${i}`;
        const panelId = `${idPrefix}-a-${i}`;
        return (
          <div key={item.q}>
            <h3 className="m-0">
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 py-4 text-left"
              >
                <span className="text-[14.5px] font-semibold text-navy">{item.q}</span>
                <span
                  className={`grid h-7 w-7 flex-none place-items-center rounded-full border border-hairline text-navy transition-transform duration-200 dark:text-slate ${
                    isOpen ? 'rotate-45' : ''
                  }`}
                >
                  <PlusIcon aria-hidden className="h-3.5 w-3.5" />
                </span>
              </button>
            </h3>
            <div
              className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              }`}
            >
              <div className="overflow-hidden">
                <div id={panelId} role="region" aria-labelledby={buttonId} aria-hidden={!isOpen} className="pb-4">
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-slate">{item.a}</p>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
