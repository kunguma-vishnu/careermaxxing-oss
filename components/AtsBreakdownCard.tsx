'use client';

/**
 * Compact, purely deterministic "Resume ATS Breakdown" checklist — replaces
 * the old Top Strength / Biggest Weakness / Opportunity grid inside
 * Executive Summary. Self-contained computation: lib/atsKeywordBreakdown.ts
 * (rawText + filename + years_experience/level, all role-blind) +
 * lib/roleDigitalPresence.ts (rawText + the audit's raw profile.domain/
 * top_roles — the only role-aware piece). Zero AI calls. Zero imports from
 * lib/dashboard.ts's OUTPUT — both this component and lib/dashboard.ts
 * independently call the same pure classifyRoleFamily() on the same raw
 * AuditResult.profile fields, so a bug in one's computation can't
 * propagate into the other.
 *
 * Unified 4-color checklist: green = critical+present, red = critical+
 * missing, blue = optional+present, amber = optional+missing — using the
 * `breakdown-*` tokens (globals.css), matched 2026-07-29 to the
 * "Overview screen visual redesign" mockup and scoped to just this
 * card + AiBreakdownFinding, not the app-wide success/warning/danger/info
 * tokens. Every item below is one ChecklistChip — no more mixed formats
 * (chip rows / count lines / muted lines) from earlier rounds.
 */
import type { ComponentType, SVGProps } from 'react';
import { SegmentedPie } from '@/components/DualToneBar';
import { computeAtsBreakdown, computeFileFormatCheck } from '@/lib/atsKeywordBreakdown';
import { computeDigitalPresence } from '@/lib/roleDigitalPresence';
import {
  MailIcon,
  PhoneIcon,
  LinkedinIcon,
  MapPinIcon,
  GithubIcon,
  GlobeIcon,
  ImageIcon,
  BriefcaseIcon,
  BookIcon,
  TuneIcon,
  FileIcon,
  ListIcon,
  TrophyIcon,
  GaugeIcon,
  EditIcon,
  SparkleIcon,
  ZapIcon,
  ChartIcon,
  CheckIcon,
  XIcon,
} from '@/components/icons';

type ChipStatus = 'critical-present' | 'critical-missing' | 'optional-present' | 'optional-missing';

const STATUS_STYLES: Record<ChipStatus, string> = {
  'critical-present': 'border-breakdown-green/30 bg-breakdown-green-soft text-breakdown-green',
  'critical-missing': 'border-breakdown-red/30 bg-breakdown-red-soft text-breakdown-red',
  'optional-present': 'border-breakdown-blue/30 bg-breakdown-blue-soft text-breakdown-blue',
  'optional-missing': 'border-breakdown-amber/30 bg-breakdown-amber-soft text-breakdown-amber',
};

/** Standard (non-inverted) mapping: present is always the "good" state.
 *  Do NOT use this for first-person pronouns below — that one is inverted. */
function statusFor(critical: boolean, present: boolean): ChipStatus {
  if (critical) return present ? 'critical-present' : 'critical-missing';
  return present ? 'optional-present' : 'optional-missing';
}

interface ChipProps {
  status: ChipStatus;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  dashed?: boolean;
  tooltip?: string;
}

function ChecklistChip({ status, label, Icon, dashed, tooltip }: ChipProps) {
  const good = status === 'critical-present' || status === 'optional-present';
  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
        dashed ? 'border-dashed' : ''
      } ${STATUS_STYLES[status]}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
      {good ? <CheckIcon className="h-3 w-3" /> : <XIcon className="h-3 w-3" />}
    </span>
  );
}

const DIGITAL_PRESENCE_ICON: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  github: GithubIcon,
  dribbble: ImageIcon,
  behance: ImageIcon,
  portfolio: GlobeIcon,
};

export default function AtsBreakdownCard({
  rawText,
  domain,
  topRoles,
  filename,
  yearsExperience,
  level,
}: {
  rawText: string;
  /** Audit's raw profile fields — only used to independently derive the
   *  role-aware 5th contact slot below. Not a dependency on any other
   *  Overview section's computed state. */
  domain?: string;
  topRoles?: string[];
  filename?: string;
  yearsExperience?: string;
  level?: string;
}) {
  const b = computeAtsBreakdown(rawText, yearsExperience, level);
  const presence = computeDigitalPresence(rawText, domain, topRoles);
  const fileFormat = computeFileFormatCheck(filename);

  const hasCore = (label: string) => b.sections.core.found.includes(label);
  const hasBonus = (label: string) => b.sections.bonus.found.includes(label);

  const quantifiedLabel =
    b.quantifiedAchievements.percentage !== null
      ? `Quantified Achievements (${b.quantifiedAchievements.percentage}%)`
      : `Quantified Achievements (${b.quantifiedAchievements.quantifiedBullets})`;

  // INVERTED: presence of "I"/"my"/etc. is the BAD state here (yellow),
  // absence is good (blue) — deliberately not statusFor(), which always
  // treats "present" as good.
  const firstPersonStatus: ChipStatus = b.firstPersonPronouns.present ? 'optional-missing' : 'optional-present';

  // Chips as data (dual-tone restyle 2026-07-31) so the summary strip's
  // counts are derived from the EXACT list being rendered — a chip added or
  // removed later can't drift out of the distribution. Order and props are
  // unchanged from the previous inline JSX.
  const criticalChips: ChipProps[] = [
    { status: statusFor(true, b.contact.email), label: 'Email', Icon: MailIcon },
    { status: statusFor(true, b.contact.phone), label: 'Phone', Icon: PhoneIcon },
    { status: statusFor(true, b.contact.linkedin), label: 'LinkedIn', Icon: LinkedinIcon },
    { status: statusFor(true, hasCore('Experience')), label: 'Experience', Icon: BriefcaseIcon },
    { status: statusFor(true, hasCore('Education')), label: 'Education', Icon: BookIcon },
    { status: statusFor(true, hasCore('Skills')), label: 'Skills', Icon: TuneIcon },
    { status: statusFor(true, hasCore('Summary/Objective')), label: 'Summary', Icon: FileIcon },
    {
      status: statusFor(true, fileFormat.isSafe),
      label: `File Format${fileFormat.extension ? ` (.${fileFormat.extension})` : ''}`,
      Icon: FileIcon,
    },
  ];
  const optionalChips: ChipProps[] = [
    {
      status: statusFor(false, b.contact.location),
      label: 'Location',
      Icon: MapPinIcon,
      dashed: true,
      tooltip: 'Best-effort guess, not as reliable as the other checks.',
    },
    ...presence.map((p) => ({
      status: statusFor(false, p.present),
      label: p.label,
      Icon: DIGITAL_PRESENCE_ICON[p.linkType],
    })),
    { status: statusFor(false, hasBonus('Projects')), label: 'Projects', Icon: ListIcon },
    { status: statusFor(false, hasBonus('Certifications')), label: 'Certifications', Icon: TrophyIcon },
    { status: statusFor(false, hasBonus('Achievements')), label: 'Achievements', Icon: TrophyIcon },
    {
      status: statusFor(false, b.length.withinRange),
      label: `Resume Length (~${b.length.estimatedPages}p)`,
      Icon: GaugeIcon,
    },
    { status: firstPersonStatus, label: 'First-Person Pronouns', Icon: EditIcon },
    { status: statusFor(false, b.headlinePresent), label: 'Headline/Bio', Icon: SparkleIcon },
    { status: statusFor(false, b.keywordUsage.strong), label: `Action Keywords (${b.keywordUsage.count})`, Icon: ZapIcon },
    { status: statusFor(false, b.quantifiedAchievements.strong), label: quantifiedLabel, Icon: ChartIcon },
  ];

  const countOf = (status: ChipStatus) =>
    criticalChips.filter((c) => c.status === status).length + optionalChips.filter((c) => c.status === status).length;

  return (
    <div className="rounded-xl border border-hairline p-4">
      <p className="text-sm font-semibold text-ink">Resume ATS Breakdown</p>

      {/* Summary pie chart — the same 4-status system as the chips below,
          in the app-wide score-band gradient pairs (token unification
          2026-07-31: charts use score-*, matching the Score ring and Resume
          Health bars; the chips below keep the scoped breakdown-* palette).
          True solid pie (approved over the earlier strip/donut): radial
          dark-center -> bright-rim fill per wedge; the found-count summary
          lives in the legend header since a solid pie has no center space. */}
      <SegmentedPie
        className="mt-4"
        size={112}
        header={
          <>
            <span className="font-mono">{countOf('critical-present') + countOf('optional-present')}</span> of{' '}
            <span className="font-mono">{criticalChips.length + optionalChips.length}</span> found
          </>
        }
        segments={[
          { tone: 'green', count: countOf('critical-present'), label: 'Critical found' },
          { tone: 'blue', count: countOf('optional-present'), label: 'Optional found' },
          { tone: 'amber', count: countOf('optional-missing'), label: 'Optional missing' },
          { tone: 'red', count: countOf('critical-missing'), label: 'Critical missing' },
        ]}
      />

      <div className="mt-4 border-t border-hairline pt-3">
        <p className="text-xs font-medium text-slate">Critical</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {criticalChips.map((c) => (
            <ChecklistChip key={c.label} {...c} />
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-hairline pt-3">
        <p className="text-xs font-medium text-slate">Optional</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {optionalChips.map((c) => (
            <ChecklistChip key={c.label} {...c} />
          ))}
        </div>
      </div>
    </div>
  );
}
