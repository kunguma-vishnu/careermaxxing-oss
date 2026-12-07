'use client';

import { useId, useState } from 'react';
import { ChevronDownIcon } from '@/components/icons';

/**
 * Grouped, single-open accordion for long Q&A reference content (currently
 * only app/roadmap/dsa-faq-150/page.tsx). Distinct from RoadmapFaq (a short
 * flat FAQ list) because 150 items rendered flat would be a wall of text —
 * this collapses to category headers by default so only one category's
 * questions are visible at once, matching the progressive-disclosure pattern
 * SkillTimeline already uses for role pages. Content stays in the DOM (no
 * unmounting), so it's still fully crawlable/indexable when collapsed.
 */
export interface CategoryFaqItem {
  q: string;
  a: string;
}

export interface CategoryFaqSection {
  id: string;
  title: string;
  items: CategoryFaqItem[];
}

export default function CategoryFaqAccordion({ sections }: { sections: CategoryFaqSection[] }) {
  const [openId, setOpenId] = useState<string | null>(sections[0]?.id ?? null);
  const idPrefix = useId();

  return (
    <div className="mt-8 flex flex-col gap-3">
      {sections.map((section) => {
        const isOpen = openId === section.id;
        const buttonId = `${idPrefix}-header-${section.id}`;
        const panelId = `${idPrefix}-panel-${section.id}`;
        return (
          <div
            key={section.id}
            className={`panel overflow-hidden transition-colors ${isOpen ? 'border-primary/50' : ''}`}
          >
            <h3 className="m-0">
              <button
                type="button"
                id={buttonId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : section.id)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left sm:p-5"
              >
                <span className="text-sm font-semibold text-navy sm:text-base">{section.title}</span>
                <span className="flex flex-none items-center gap-2">
                  <span className="readout text-mist">{section.items.length} questions</span>
                  <ChevronDownIcon
                    aria-hidden
                    className={`h-4 w-4 flex-none text-mist transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
            </h3>

            <div
              className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              }`}
            >
              <div className="overflow-hidden">
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  aria-hidden={!isOpen}
                  className="flex flex-col gap-4 px-4 pb-5 sm:px-5"
                >
                  {section.items.map((item, i) => (
                    <div key={i} className="border-t border-hairline pt-4 first:border-t-0 first:pt-0">
                      <p className="text-sm font-semibold text-ink">{item.q}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate">{item.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
