'use client';

/**
 * AI-judged "Technical Breakdown" card — renders AuditResult.technical_breakdown
 * (lib/ai.ts, generated in the same runAudit() call, see
 * validateTechnicalBreakdown). Purely presentational: takes the already-
 * validated object, renders it. No computation of its own.
 */
import type { ComponentType, SVGProps } from 'react';
import type { TechnicalBreakdown } from '@/lib/ai';
import { countBands } from '@/lib/bandDistribution';
import { SegmentedBar } from '@/components/DualToneBar';
import { FindingRow, UnavailablePanel } from '@/components/AiBreakdownFinding';
import { ChartIcon, TuneIcon, TrophyIcon, ListIcon, BriefcaseIcon, SparkleIcon, RefreshIcon, LayersIcon, GaugeIcon, ShieldIcon } from '@/components/icons';

type FindingKey = Exclude<keyof TechnicalBreakdown, 'applicable' | 'not_applicable_reason'>;

const FIELDS: { key: FindingKey; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { key: 'technical_depth_breadth', label: 'Technical Depth & Breadth', Icon: ChartIcon },
  { key: 'skills_evidenced', label: 'Skills Evidenced', Icon: TuneIcon },
  { key: 'certifications_relevance', label: 'Certifications Relevance', Icon: TrophyIcon },
  { key: 'personal_projects_quality', label: 'Personal Projects Quality', Icon: ListIcon },
  { key: 'recent_role_technical_expertise', label: "Most Recent Role's Technical Expertise", Icon: BriefcaseIcon },
  { key: 'ai_modern_tooling_fluency', label: 'AI / Modern Tooling Fluency', Icon: SparkleIcon },
  { key: 'technical_currency', label: 'Technical Currency', Icon: RefreshIcon },
  { key: 'architecture_system_design_ownership', label: 'Architecture & System Design Ownership', Icon: LayersIcon },
  { key: 'complexity_of_problems_solved', label: 'Complexity of Problems Solved', Icon: GaugeIcon },
  { key: 'engineering_maturity_practices', label: 'Engineering Maturity Practices', Icon: ShieldIcon },
];

export default function TechnicalBreakdownCard({ data }: { data: TechnicalBreakdown | undefined }) {
  if (!data) return <UnavailablePanel label="Technical Breakdown" />;

  // Dual-tone restyle 2026-07-31: band-distribution summary strip over the
  // same 10 findings rendered below. countBands folds band pairs by tone
  // (strong+above_typical -> green, weak+below_typical -> red,
  // at_typical+null -> neutral), mirroring AiBreakdownFinding's BAND_META.
  const dist = data.applicable ? countBands(FIELDS.map(({ key }) => data[key].band)) : null;

  return (
    <div className="rounded-xl border border-hairline p-4">
      <p className="text-sm font-semibold text-ink">Technical Breakdown</p>

      {!data.applicable ? (
        <div className="mt-4 rounded-lg border border-hairline bg-surface-2 p-3 text-xs text-slate">
          <p className="font-medium text-ink">Not primarily a technical role</p>
          <p className="mt-1 leading-relaxed">
            {data.not_applicable_reason ?? 'This resume does not show technical/engineering work to assess.'}
          </p>
        </div>
      ) : (
        <>
          {dist && (
            <SegmentedBar
              className="mt-3"
              segments={[
                { tone: 'green', count: dist.green, label: 'Strong' },
                { tone: 'amber', count: dist.amber, label: 'Adequate' },
                { tone: 'red', count: dist.red, label: 'Weak' },
                { tone: 'mist', count: dist.neutral, label: 'Not evidenced' },
              ]}
            />
          )}
          <div className="mt-4 grid gap-2 border-t border-hairline pt-3 sm:grid-cols-2">
            {FIELDS.map(({ key, label, Icon }) => {
              const finding = data[key];
              return <FindingRow key={key} label={label} band={finding.band} evidence={finding.evidence} note={finding.note} Icon={Icon} />;
            })}
          </div>
        </>
      )}
    </div>
  );
}
