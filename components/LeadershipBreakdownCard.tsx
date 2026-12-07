'use client';

/**
 * "Leadership Breakdown" card — renders AuditResult.leadership_breakdown
 * (lib/ai.ts, generated in the same runAudit() call, see
 * validateLeadershipBreakdown), PLUS a fully separate deterministic
 * career-gap check (lib/careerGapDetector.ts, zero AI — replaces the
 * earlier AI-judged career_gap field, removed 2026-07-28 after it produced
 * unreliable output). The two computations are independent: this
 * component just renders both side by side.
 *
 * career_gap and internal_promotion are icon-led rows in the same grid as
 * the standard findings (both have a detected/not-detected state that maps
 * naturally onto the same visual language). The 3 tenure entries are pure
 * facts with no band/judgment, so they stay in their own neutral-toned list
 * below the grid rather than being forced into the colored finding-row shape.
 */
import type { ComponentType, SVGProps } from 'react';
import type { LeadershipBreakdown, TenureEntry } from '@/lib/ai';
import { countBands } from '@/lib/bandDistribution';
import { SegmentedBar } from '@/components/DualToneBar';
import { detectCareerGap } from '@/lib/careerGapDetector';
import { FindingRow, UnavailablePanel } from '@/components/AiBreakdownFinding';
import { UserIcon, UsersIcon, TargetIcon, TrophyIcon, LockIcon, LinkIcon, RocketIcon, HistoryIcon, TrendingUpIcon, ClockIcon } from '@/components/icons';

type FindingKey = Exclude<
  keyof LeadershipBreakdown,
  'longest_tenure' | 'shortest_tenure' | 'most_recent_tenure' | 'internal_promotion'
>;

const FIELDS: { key: FindingKey; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { key: 'mentoring', label: 'Mentoring', Icon: UserIcon },
  { key: 'people_management_scope', label: 'People-Management Scope', Icon: UsersIcon },
  { key: 'responsibilities_scope', label: 'Responsibilities Scope', Icon: TargetIcon },
  { key: 'recent_role_achievements', label: "Most Recent Role's Achievements", Icon: TrophyIcon },
  { key: 'ownership_decision_making', label: 'Ownership & Decision-Making', Icon: LockIcon },
  { key: 'cross_functional_influence', label: 'Cross-Functional Influence', Icon: LinkIcon },
  { key: 'initiative_shown', label: 'Initiative Shown', Icon: RocketIcon },
];

function TenureLine({ label, entry }: { label: string; entry: TenureEntry | null }) {
  return (
    <div className="flex items-start gap-2.5">
      <ClockIcon className="h-4 w-4 flex-none text-mist" />
      <p className="text-xs text-slate">
        <span className="font-medium text-ink">{label}:</span>{' '}
        {entry ? `${entry.role}, ${entry.company} (${entry.duration})` : <span className="text-mist">Not enough date information in this resume.</span>}
      </p>
    </div>
  );
}

export default function LeadershipBreakdownCard({ data, rawText }: { data: LeadershipBreakdown | undefined; rawText?: string }) {
  if (!data) return <UnavailablePanel label="Leadership Breakdown" />;

  const pms = data.people_management_scope;
  const gap = detectCareerGap(rawText);

  // Dual-tone restyle 2026-07-31: distribution covers ONLY the 7 banded
  // findings — Career Gap / Internal Promotion (binary detections) and the
  // tenure fact-lines deliberately stay out of it, matching this card's
  // existing "facts aren't judgments" separation.
  const dist = countBands(FIELDS.map(({ key }) => data[key].band));

  return (
    <div className="rounded-xl border border-hairline p-4">
      <p className="text-sm font-semibold text-ink">Leadership Breakdown</p>

      <SegmentedBar
        className="mt-3"
        segments={[
          { tone: 'green', count: dist.green, label: 'Strong' },
          { tone: 'amber', count: dist.amber, label: 'Adequate' },
          { tone: 'red', count: dist.red, label: 'Weak' },
          { tone: 'mist', count: dist.neutral, label: 'Not evidenced' },
        ]}
      />

      <div className="mt-4 grid gap-2 border-t border-hairline pt-3 sm:grid-cols-2">
        {FIELDS.map(({ key, label, Icon }) => {
          if (key === 'people_management_scope') {
            return (
              <FindingRow
                key={key}
                label={pms.team_size ? `${label} (${pms.team_size})` : label}
                band={pms.band}
                evidence={pms.evidence}
                note={pms.note}
                Icon={Icon}
              />
            );
          }
          const finding = data[key];
          return <FindingRow key={key} label={label} band={finding.band} evidence={finding.evidence} note={finding.note} Icon={Icon} />;
        })}

        {/* Career gap — deterministic (lib/careerGapDetector.ts), not AI-judged.
            No description/reasoning shown by design — just the detection.
            "None detected" is neutral gray (not green success) to match the
            mockup: absence of a gap isn't framed as an achievement, same
            language as Internal Promotion's "Not evidenced" below. */}
        <div className="rounded-lg bg-surface-2 p-3">
          <div className="flex items-center gap-2.5">
            <HistoryIcon className={`h-4 w-4 flex-none ${gap.detected ? 'text-breakdown-amber' : 'text-breakdown-neutral'}`} />
            <span className="min-w-0 flex-1 text-xs font-medium leading-snug text-ink">Career Gap</span>
            <span className={`flex-none rounded-full px-2 py-0.5 text-[10px] font-semibold ${gap.detected ? 'bg-breakdown-amber-soft text-breakdown-amber' : 'bg-breakdown-neutral-soft text-breakdown-neutral'}`}>
              {gap.detected ? `~${gap.longestGapMonths}mo gap` : 'None detected'}
            </span>
          </div>
        </div>

        {/* Internal promotion — binary detection, not a band. "Not detected" is
            neutral (many good resumes have no internal promotion at all), never
            styled as a negative/weak finding. */}
        <div className="rounded-lg bg-surface-2 p-3">
          <div className="flex items-center gap-2.5">
            <TrendingUpIcon className={`h-4 w-4 flex-none ${data.internal_promotion.detected ? 'text-breakdown-green' : 'text-mist'}`} />
            <span className="min-w-0 flex-1 text-xs font-medium leading-snug text-ink">Internal Promotion</span>
            <span
              className={`flex-none rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                data.internal_promotion.detected ? 'bg-breakdown-green-soft text-breakdown-green' : 'bg-hairline/40 text-mist'
              }`}
            >
              {data.internal_promotion.detected ? 'Detected' : 'Not evidenced'}
            </span>
          </div>
          {data.internal_promotion.evidence && (
            <div className="mt-1.5 pl-[26px]">
              <p className="text-xs italic leading-relaxed text-slate">&ldquo;{data.internal_promotion.evidence}&rdquo;</p>
            </div>
          )}
        </div>
      </div>

      {/* Tenure — purely factual extraction, no band/color; distinct from the judgment-based rows above. */}
      <div className="mt-4 flex flex-col gap-2 border-t border-hairline pt-3">
        <TenureLine label="Longest tenure" entry={data.longest_tenure} />
        <TenureLine label="Shortest tenure" entry={data.shortest_tenure} />
        <TenureLine label="Most recent" entry={data.most_recent_tenure} />
      </div>
    </div>
  );
}
