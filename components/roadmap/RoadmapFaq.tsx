import FaqAccordion from '@/components/FaqAccordion';

/**
 * Shared FAQ block for the public per-role roadmap preview pages. Purely
 * presentational — questions/answers are hand-authored per role in that
 * role's own page file. Delegates row rendering/interaction to the same
 * FaqAccordion used on the homepage (components/FaqAccordion.tsx) so both
 * surfaces share one collapsible visual pattern; this wrapper only supplies
 * the role-page heading and panel container.
 */
export interface RoadmapFaqItem {
  q: string;
  a: string;
}

export default function RoadmapFaq({ items }: { items: RoadmapFaqItem[] }) {
  return (
    <div className="mt-12">
      <h2 className="text-lg font-semibold text-navy">Frequently asked questions</h2>
      <div className="panel mt-4 px-5 sm:px-6">
        <FaqAccordion items={items} />
      </div>
    </div>
  );
}
