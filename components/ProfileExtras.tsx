'use client';

/**
 * The two post-roadmap Profile tabs: Job Portal (a single LinkedIn-styled
 * mockup — the former separate "LinkedIn" and "Job Portals" tabs were
 * merged into this one, then Naukri/Indeed's own fields were dropped again
 * as duplicative of the LinkedIn content; a row of platform logos plus a
 * static, platform-agnostic visibility-tips accordion communicate "reuse
 * this everywhere" instead) and Portfolio Site. The LinkedIn content itself
 * is generated automatically as part of Profile Analysis itself (the SAME
 * audit model call — see app/api/audit/route.ts and lib/ai.ts AUDIT_SYSTEM),
 * stored in profile_optimizations, and simply read here via GET
 * /api/profile-optimize — opening this tab never triggers an AI call.
 * Education/Licenses & Certifications/Honors & Awards have no equivalent AI
 * field at all — they're extracted deterministically straight from the
 * resume text instead (lib/resumeSections.ts), also zero AI calls. There is
 * deliberately no Generate/Regenerate button anymore (2026-07-16):
 * re-running Profile Analysis is the only way to refresh the LinkedIn
 * content, which also removes the double-AI-call cost that used to exist
 * alongside every audit. The portfolio is free for everyone (hosted,
 * branded footer on Free; paid = unbranded + downloadable), with content
 * reused unless explicitly regenerated.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ProfileOptimizeResult, PortfolioContent, AuditResult } from '@/lib/ai';
import { extractResumeTextSection, extractHonorsAwardsText, extractExperienceBullets } from '@/lib/resumeSections';
import { CREDIT_COSTS, creditBadgeLabel } from '@/lib/pricing';
import { notifyCreditsChanged } from '@/lib/creditsBus';
import { trackEvent } from '@/lib/analytics/client';
import { SITE_URL as SITE_ORIGIN } from '@/lib/site';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';
import PortfolioExtrasModal from '@/components/PortfolioExtrasModal';
import { PORTFOLIO_TEMPLATES, type PortfolioTemplateId } from '@/lib/portfolio/templates';
import { EMPTY_EXTRAS, hasAnyExtras, type PortfolioExtras } from '@/lib/portfolio/extras';
import LoadingBar from '@/components/LoadingBar';
import Spinner from '@/components/Spinner';
import StableButtonLabel from '@/components/StableButtonLabel';
import FileUpload from '@/components/kokonutui/file-upload';
import { PORTFOLIO_STAGES, PORTFOLIO_STAGE_ICONS } from '@/lib/aiLoadingStages';
import {
  CheckIcon,
  CopyIcon,
  GlobeIcon,
  ImageIcon,
  LinkIcon,
  DownloadIcon,
  TuneIcon,
  SparkIcon,
  MapPinIcon,
  MailIcon,
  PhoneIcon,
  LinkedinIcon,
  GithubIcon,
  BriefcaseIcon,
  BookIcon,
  TrophyIcon,
  ShieldIcon,
  RocketIcon,
  ZapIcon,
  UserIcon,
  UsersIcon,
} from '@/components/icons';

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`panel p-6 ${className}`}>{children}</section>;
}

/* ================= shared: paid teaser + copy field ================= */

export function PaidTeaser({ title, blurb }: { title: string; blurb: string }) {
  return (
    <Card className="relative overflow-hidden">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm text-slate">{blurb}</p>
      <div className="mt-4 select-none blur-sm" aria-hidden>
        {[1, 2, 3].map((i) => (
          <div key={i} className="mb-3 rounded-xl border border-hairline p-4">
            <div className="h-2.5 w-1/4 rounded bg-hairline" />
            <div className="mt-2 h-2.5 w-11/12 rounded bg-hairline" />
            <div className="mt-1.5 h-2.5 w-4/5 rounded bg-hairline" />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-gradient-to-t from-surface via-surface/95 to-transparent px-6 pb-6 pt-16 text-center">
        <p className="text-sm font-medium text-ink">Available in paid plans</p>
        <Link
          href="/pricing"
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
        >
          Upgrade
        </Link>
      </div>
    </Card>
  );
}

/**
 * Copy-to-clipboard, shared by every card in the Job Portal tab (whole-card
 * click-to-copy, matching the "Careermaxxing Job Portal" design — clicking
 * anywhere on a card, or its explicit Copy button, copies that card's full
 * text as one block).
 */
function useCopyState() {
  const [copied, setCopied] = useState(false);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }
  return { copied, copy };
}

/** One whole-card copy unit: icon + label + optional meta (char/slot count)
 *  + a Copy button, with the entire card also clickable. `text` is the exact
 *  string that gets copied. */
function CopyCard({
  icon: Icon,
  label,
  meta,
  text,
  dashed = false,
  children,
}: {
  icon: (p: { className?: string }) => React.ReactElement;
  label: string;
  meta?: React.ReactNode;
  text: string;
  dashed?: boolean;
  children: React.ReactNode;
}) {
  const { copied, copy } = useCopyState();
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => copy(text)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          copy(text);
        }
      }}
      className={`cursor-pointer rounded-2xl border p-6 transition-colors ${
        dashed ? 'border-dashed border-hairline' : 'border-hairline hover:border-primary/40'
      }`}
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-[9px] bg-primary/10 text-primary">
          <Icon className="h-[15px] w-[15px]" />
        </span>
        <span className="readout flex-1 text-mist">{label}</span>
        {meta}
        <button
          onClick={(e) => {
            e.stopPropagation();
            copy(text);
          }}
          className="flex flex-none items-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 text-xs font-bold text-primary hover:border-primary/40 hover:bg-primary/10"
        >
          {copied ? <CheckIcon className="h-3 w-3 text-success" /> : <CopyIcon className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {children}
    </div>
  );
}

/** A role's card inside the Experience group — same whole-card copy pattern
 *  as CopyCard, but without its own icon/label header (the group header
 *  above already carries those) since each role is one of several sibling
 *  cards, not a standalone section. */
function ExperienceRoleCard({ text, children }: { text: string; children: React.ReactNode }) {
  const { copied, copy } = useCopyState();
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => copy(text)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          copy(text);
        }
      }}
      className="cursor-pointer rounded-2xl border border-hairline p-5 transition-colors hover:border-primary/40 hover:bg-primary/5"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            copy(text);
          }}
          className="flex flex-none items-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 text-xs font-bold text-primary hover:border-primary/40 hover:bg-primary/10"
        >
          {copied ? <CheckIcon className="h-3 w-3 text-success" /> : <CopyIcon className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

/** Placeholder shown inside a dashed CopyCard when a section has no data
 *  available (nothing found in the resume text, or the audit's technical
 *  breakdown didn't judge it). */
function CardEmptyState({ children }: { children: React.ReactNode }) {
  return <div className="text-sm leading-relaxed text-mist">{children}</div>;
}

/** Portal links — colored-letter badges (simple initials in each platform's
 *  brand color, not real logo art) that open that portal's real site in a
 *  new tab. Purely navigational: there is no "active" portal, since this
 *  tool's content is identical regardless of which portal you paste into. */
const PORTAL_PICKS: { name: string; mark: string; bg: string; href: string }[] = [
  { name: 'LinkedIn', mark: 'in', bg: '#0A66C2', href: 'https://www.linkedin.com' },
  { name: 'Naukri', mark: 'N', bg: '#4A90E2', href: 'https://www.naukri.com' },
  { name: 'Indeed', mark: 'I', bg: '#2164F3', href: 'https://www.indeed.com' },
  { name: 'Instahyre', mark: 'Ih', bg: '#25272B', href: 'https://www.instahyre.com' },
  { name: 'Glassdoor', mark: 'G', bg: '#0CAA41', href: 'https://www.glassdoor.com' },
  { name: 'Monster', mark: 'M', bg: '#6E46AE', href: 'https://www.monster.com' },
];

function PortalPicker() {
  return (
    <div className="flex flex-wrap gap-2">
      {PORTAL_PICKS.map((p) => (
        <a
          key={p.name}
          href={p.href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-full border-[1.5px] border-hairline py-2 pl-[9px] pr-3.5 text-xs font-bold text-slate transition-colors hover:border-primary/40"
        >
          <span
            className="grid h-[22px] w-[22px] flex-none place-items-center rounded-md text-[10.5px] font-extrabold text-white"
            style={{ background: p.bg }}
          >
            {p.mark}
          </span>
          {p.name}
        </a>
      ))}
    </div>
  );
}

/** Static, non-AI, non-audit advice, grouped by platform. Each group opens
 *  independently (not single-open — multiple can be expanded at once) and
 *  each tip has a checkbox you can tick off as done, matching the design
 *  exactly. */
const VISIBILITY_TIP_GROUPS: { key: string; heading: string; badge: React.ReactNode; items: string[] }[] = [
  {
    key: 'linkedin',
    heading: 'LinkedIn',
    badge: (
      <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-md bg-[#0A66C2] text-white">
        <LinkedinIcon className="h-3.5 w-3.5" />
      </span>
    ),
    items: [
      'Complete more relevant LinkedIn certifications. Several are free under LinkedIn Learning/Premium.',
      'Add links to your personal projects.',
      'Add your Connected Apps.',
      'Add Honors & Awards.',
      'Post about your achievements, awards, certifications, project demos, architecture and design trade-offs and analytics, matched to your role.',
      'Create content about what you learned, the problem you faced, and how you solved it.',
      'Give recommendations to others, and ask others for recommendations in return.',
      'Actively job searching? Turn on "Open to Work" and post that you\'re looking.',
    ],
  },
  {
    key: 'naukri',
    heading: 'Naukri',
    badge: (
      <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-md bg-[#4A90E2] text-[11px] font-extrabold text-white">
        N
      </span>
    ),
    items: [
      'Update your profile weekly. Recruiter search ranks recently active profiles first.',
      'Fill the Key Skills field with all of your skills. It is what most recruiter filters match on.',
      'Set current CTC, expected CTC and notice period. Blank fields get filtered out.',
      'Re-upload your resume after every change so the parsed profile stays in sync.',
    ],
  },
  {
    key: 'all',
    heading: 'All job portals',
    badge: (
      <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-md bg-surface-2 text-slate">
        <GlobeIcon className="h-3.5 w-3.5" />
      </span>
    ),
    items: [
      'Keep the same headline everywhere. Recruiters cross-check profiles.',
      "Paste as plain text, then re-apply bullets in the portal's own editor.",
      'Use one email and one phone number across every portal so applications get matched.',
      'Re-run Profile Analysis after each resume update to refresh these blocks.',
    ],
  },
];

function VisibilityTips() {
  const [open, setOpen] = useState<Record<string, boolean>>({ linkedin: true, naukri: false, all: false });
  const [done, setDone] = useState<Set<string>>(new Set());

  function toggleDone(tipKey: string) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(tipKey)) next.delete(tipKey);
      else next.add(tipKey);
      return next;
    });
  }

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-6">
      <div className="mb-1 flex items-center gap-3">
        <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-[9px] bg-warning-soft text-warning">
          <SparkIcon className="h-[15px] w-[15px]" />
        </span>
        <span className="text-[17px] font-extrabold text-ink">Stay visible to recruiters</span>
      </div>
      <p className="mb-5 ml-[42px] text-xs text-mist">Tick items off as you do them. Pasting the profile is only half the work.</p>

      <div className="flex flex-col gap-3">
        {VISIBILITY_TIP_GROUPS.map((group) => {
          const isOpen = open[group.key];
          return (
            <div key={group.key} className="overflow-hidden rounded-2xl border border-hairline">
              <button
                type="button"
                onClick={() => setOpen((s) => ({ ...s, [group.key]: !s[group.key] }))}
                className={`flex w-full items-center gap-3 px-[18px] py-4 text-left ${isOpen ? 'bg-primary/5' : 'bg-surface hover:bg-primary/5'}`}
              >
                {group.badge}
                <span className="flex-1 text-sm font-extrabold text-ink">{group.heading}</span>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
                  {group.items.length} tips
                </span>
                <span className="text-lg font-normal text-mist">{isOpen ? '–' : '+'}</span>
              </button>
              {isOpen && (
                <div className="flex flex-col px-[18px] pb-[18px] pt-1.5">
                  {group.items.map((item, i) => {
                    const tipKey = `${group.key}:${i}`;
                    const isDone = done.has(tipKey);
                    return (
                      <div
                        key={tipKey}
                        onClick={() => toggleDone(tipKey)}
                        role="checkbox"
                        aria-checked={isDone}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleDone(tipKey);
                          }
                        }}
                        className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-[11px] hover:bg-primary/5"
                      >
                        <span
                          className={`mt-0.5 grid h-[18px] w-[18px] flex-none place-items-center rounded-[5px] border-[1.5px] ${
                            isDone ? 'border-primary bg-primary' : 'border-hairline bg-surface'
                          }`}
                        >
                          <CheckIcon className={`h-[11px] w-[11px] text-on-primary ${isDone ? 'opacity-100' : 'opacity-0'}`} />
                        </span>
                        <span className={`text-sm leading-relaxed ${isDone ? 'text-mist line-through' : 'text-slate'}`}>
                          {item}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ================= profile optimize (LinkedIn + Naukri) ================= */

interface PoState {
  paid: boolean;
  content: ProfileOptimizeResult | null;
  generated_at: string | null;
}

/**
 * Read-only: fetches whatever profile_optimizations content the last Profile
 * Analysis generated. No POST, no AI call — opening either tab never spends
 * a model request. See the file header comment for why the old generate()
 * action was removed.
 */
function usePo() {
  const [po, setPo] = useState<PoState | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/profile-optimize')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && d && setPo(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return { po };
}

/** Shown when the user has never run Profile Analysis since this feature shipped. */
function EmptyOptimizeState({ what }: { what: string }) {
  return (
    <Card>
      <p className="text-sm text-slate">
        No {what} content yet. This is generated automatically as part of Profile Analysis, so{' '}
        <Link href="/profile" className="font-medium text-primary hover:underline">
          run Profile Analysis
        </Link>{' '}
        (or re-run it if you last analyzed your resume before this feature shipped) and it will
        appear here.
      </p>
    </Card>
  );
}

export function LinkedInTab({
  paid,
  header,
  technicalBreakdown,
  rawText,
}: {
  paid: boolean;
  header?: AuditResult['header'];
  technicalBreakdown?: AuditResult['technical_breakdown'];
  /** Raw resume text — feeds the deterministic Education/Certifications/
   *  Honors extraction below (lib/resumeSections.ts), zero AI calls. */
  rawText?: string;
}) {
  const { po } = usePo();
  // Called unconditionally, before any early return below — React requires
  // every hook to run in the same order on every render, and this component
  // has several early returns (unpaid/loading/empty) that would otherwise
  // skip this call on some renders but not others ("Rendered more hooks
  // than during the previous render").
  const { copied: copiedAll, copy: copyAll } = useCopyState();

  if (!paid) {
    return (
      <PaidTeaser
        title="Your job portal profiles, rewritten field by field"
        blurb="Headline, About, every experience description, and your skills, written from your resume and ready to copy-paste into LinkedIn, Naukri, Indeed and more."
      />
    );
  }
  if (po === null) return <Card><div className="flex items-center justify-center py-20"><Spinner className="h-8 w-8" /></div></Card>;

  const li = po.content?.linkedin;
  if (!li) return <EmptyOptimizeState what="job portal" />;

  const h = header ?? {};
  const projectEvidence =
    technicalBreakdown?.applicable && technicalBreakdown.personal_projects_quality?.evidence
      ? technicalBreakdown.personal_projects_quality.evidence
      : null;
  const educationText = extractResumeTextSection(rawText, 'education');
  const certificationsText = extractResumeTextSection(rawText, 'certifications');
  const honorsText = extractHonorsAwardsText(rawText);

  const contactLine = [h.location, h.email, h.phone, h.linkedin].filter(Boolean).join(' · ');
  const headlineContactText = [h.name, li.headline, contactLine].filter(Boolean).join('\n');
  const aboutText = li.about;
  const experienceEntryTexts = (li.experience ?? []).map((e) => {
    const bullets = extractExperienceBullets(rawText, e.company, li.experience ?? []);
    const body = bullets.length > 0 ? bullets.map((b) => `• ${b}`).join('\n') : e.description;
    return `${e.role} · ${e.company}\n${body}`;
  });
  const skillsText = (li.skills ?? []).join(', ');
  const honorsCardText = honorsText || '';
  const certificationsCardText = certificationsText || '';

  const allSectionTexts = [
    headlineContactText,
    aboutText,
    ...experienceEntryTexts,
    educationText,
    projectEvidence ?? '',
    skillsText,
    honorsCardText,
    certificationsCardText,
  ].filter(Boolean);

  const contactItems: { key: string; icon: typeof MailIcon; value: string }[] = [
    h.email ? { key: 'email', icon: MailIcon, value: h.email } : null,
    h.phone ? { key: 'phone', icon: PhoneIcon, value: h.phone } : null,
    h.linkedin ? { key: 'linkedin', icon: LinkedinIcon, value: h.linkedin } : null,
    h.github ? { key: 'github', icon: GithubIcon, value: h.github } : null,
    h.website ? { key: 'website', icon: GlobeIcon, value: h.website } : null,
  ].filter((x): x is { key: string; icon: typeof MailIcon; value: string } => x !== null);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      {/* ---------- hero banner ---------- */}
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-[20px] bg-gradient-to-br from-ink to-primary-dark p-7 text-white">
        <div className="min-w-[280px] flex-1">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-white/80">
            Copy &amp; paste ready
          </div>
          <div className="mb-2 text-xl font-extrabold tracking-tight">Your portal-ready profile</div>
          <p className="max-w-lg text-sm leading-relaxed text-white/70">
            Click any block to copy it, then paste straight into the matching section on the portal.
            Everything refreshes automatically the next time you re-run Profile Analysis.
          </p>
        </div>
        <div className="flex min-w-[210px] flex-col items-stretch gap-2.5">
          <button
            onClick={() => copyAll(allSectionTexts.join('\n\n'))}
            className="flex items-center justify-center gap-2 rounded-xl bg-white px-[18px] py-3 text-sm font-extrabold text-ink hover:bg-primary/10"
          >
            {copiedAll ? <CheckIcon className="h-3.5 w-3.5 text-success" /> : <CopyIcon className="h-3.5 w-3.5" />}
            {copiedAll ? 'Copied' : 'Copy full profile'}
          </button>
          <div className="text-center text-[11.5px] text-white/60">
            {allSectionTexts.length} sections · {(li.skills ?? []).length} skills · plain text
          </div>
        </div>
      </div>

      {/* ---------- pasting into ---------- */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-hairline bg-surface p-5">
        <div>
          <p className="readout mb-1 text-mist">Pasting into</p>
          <p className="text-xs text-slate">Open a portal to paste your profile straight in.</p>
        </div>
        <PortalPicker />
      </div>

      {/* ---------- headline & contact ---------- */}
      <CopyCard icon={UserIcon} label="Headline & contact" text={headlineContactText}>
        <div className="flex items-start gap-4">
          <div className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-2xl border border-hairline bg-primary/10 text-lg font-extrabold text-primary">
            {h.name?.trim()?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="min-w-0">
            <div className="mb-1.5 text-lg font-extrabold tracking-tight text-ink">{h.name}</div>
            {li.headline && <div className="mb-3 text-sm font-semibold text-slate">{li.headline}</div>}
            <div className="flex flex-wrap gap-2">
              {h.location && (
                <span className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-slate">
                  <MapPinIcon className="h-3.5 w-3.5 text-mist" />
                  {h.location}
                </span>
              )}
              {contactItems.map(({ key, icon: Icon, value }) => (
                <span key={key} className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-slate">
                  <Icon className="h-3.5 w-3.5 text-mist" />
                  {value}
                </span>
              ))}
            </div>
          </div>
        </div>
      </CopyCard>

      {/* ---------- about ---------- */}
      <CopyCard icon={UsersIcon} label="About" text={aboutText}>
        <div className="whitespace-pre-line text-sm leading-relaxed text-slate">{aboutText}</div>
      </CopyCard>

      {/* ---------- experience ---------- */}
      <div>
        <div className="mb-1 flex items-center gap-3">
          <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-[9px] bg-primary/10 text-primary">
            <BriefcaseIcon className="h-[15px] w-[15px]" />
          </span>
          <span className="readout flex-1 text-mist">Experience · {(li.experience ?? []).length} roles</span>
          <button
            onClick={() => copyAll(experienceEntryTexts.join('\n\n'))}
            className="flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 text-xs font-bold text-primary hover:border-primary/40 hover:bg-primary/10"
          >
            <CopyIcon className="h-3 w-3" />
            Copy all
          </button>
        </div>
        <p className="mb-4 ml-[42px] text-xs text-mist">Paste one role at a time. Portals create a separate entry for each.</p>
        <div className="flex flex-col gap-3">
          {(li.experience ?? []).map((e, i) => (
            <ExperienceRoleCard key={i} text={experienceEntryTexts[i]}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-extrabold text-ink">{e.role}</span>
                <span className="h-1 w-1 rounded-full bg-mist" />
                <span className="text-sm font-bold text-primary">{e.company}</span>
              </div>
              {(() => {
                const bullets = extractExperienceBullets(rawText, e.company, li.experience ?? []);
                return bullets.length > 0 ? (
                  <ul className="flex flex-col gap-1.5">
                    {bullets.map((b, j) => (
                      <li key={j} className="text-sm leading-relaxed text-slate">
                        {b}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm leading-relaxed text-slate">{e.description}</p>
                );
              })()}
            </ExperienceRoleCard>
          ))}
        </div>
      </div>

      {/* ---------- education + personal projects ---------- */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <CopyCard icon={BookIcon} label="Education" text={educationText} dashed={!educationText}>
          {educationText ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate">{educationText}</p>
          ) : (
            <CardEmptyState>Not Available</CardEmptyState>
          )}
        </CopyCard>

        <CopyCard icon={RocketIcon} label="Personal projects" text={projectEvidence ?? ''} dashed={!projectEvidence}>
          {projectEvidence ? (
            <p className="text-sm leading-relaxed text-slate">{projectEvidence}</p>
          ) : (
            <CardEmptyState>Not Available</CardEmptyState>
          )}
        </CopyCard>
      </div>

      {/* ---------- skills ---------- */}
      <CopyCard
        icon={ZapIcon}
        label={`Skills · ${(li.skills ?? []).length}`}
        text={skillsText}
        meta={
          <span className="rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-bold text-success">
            {(li.skills ?? []).length} / 50 slots used
          </span>
        }
      >
        <div className="flex flex-wrap gap-2">
          {(li.skills ?? []).map((s, i) => (
            <span key={i} className="rounded-full border border-hairline bg-surface-2 px-3.5 py-1.5 text-xs font-semibold text-slate">
              {s}
            </span>
          ))}
        </div>
      </CopyCard>

      {/* ---------- honors & awards + licenses & certifications ---------- */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <CopyCard icon={TrophyIcon} label="Honors & awards" text={honorsCardText} dashed={!honorsCardText}>
          {honorsText ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate">{honorsText}</p>
          ) : (
            <CardEmptyState>Not Available</CardEmptyState>
          )}
        </CopyCard>

        <CopyCard icon={ShieldIcon} label="Licenses & certifications" text={certificationsCardText} dashed={!certificationsText}>
          {certificationsText ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate">{certificationsText}</p>
          ) : (
            <CardEmptyState>
              <p className="mb-3">
                Not part of your resume yet.
                {technicalBreakdown?.applicable && technicalBreakdown.certifications_relevance?.band === 'weak'
                  ? ' Certifications are the fastest way to lift your Certifications Relevance score from weak.'
                  : ''}
              </p>
            </CardEmptyState>
          )}
        </CopyCard>
      </div>

      {/* ---------- featured section ideas (existing content, kept) ---------- */}
      {li.featured?.length ? (
        <div className="rounded-2xl border border-hairline bg-surface p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid h-[30px] w-[30px] flex-none place-items-center rounded-[9px] bg-primary/10 text-primary">
              <SparkIcon className="h-[15px] w-[15px]" />
            </span>
            <span className="readout text-mist">Worth pinning in your Featured section</span>
          </div>
          <ul className="flex flex-col gap-1.5">
            {li.featured.map((f, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate">
                <CheckIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-success" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* ---------- recommendations: static visibility tips accordion ---------- */}
      <VisibilityTips />
    </div>
  );
}

/* ================= portfolio ================= */

interface PortfolioState {
  paid: boolean;
  portfolio: {
    slug: string;
    template: PortfolioTemplateId;
    content: PortfolioContent;
    photo_url: string | null;
    extras?: PortfolioExtras | null;
    role_id?: string | null;
    updated_at: string;
  } | null;
}

/** Miniature webpage previews so users see each template before choosing. */
function SiteThumb({ id }: { id: PortfolioTemplateId }) {
  // Photo on a gradient accent block + "Hello, I'm" intro, then a skill-bar
  // rail beside a profile column.
  if (id === 'aurora') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-md border border-hairline bg-[#f6f8fc] p-2">
        <div className="flex items-center gap-2">
          <div className="relative h-9 w-8 flex-none">
            <div className="absolute left-1 top-1 h-8 w-7 rounded bg-gradient-to-br from-[#2e6dc5] to-[#5b4bc4]" />
            <div className="absolute left-0 top-0 h-8 w-7 rounded bg-[#c9d6ea]" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="h-1 w-8 rounded bg-[#2e6dc5]" />
            <div className="h-1.5 w-14 rounded bg-[#16213a]" />
          </div>
        </div>
        <div className="mt-2 flex gap-2">
          <div className="flex flex-1 flex-col gap-1 rounded bg-white p-1 shadow-sm">
            <div className="h-1 w-6 rounded bg-[#2e6dc5]" />
            <div className="h-1 w-full rounded-full bg-gradient-to-r from-[#2e6dc5] to-[#5b4bc4]" />
            <div className="h-1 w-4/5 rounded-full bg-gradient-to-r from-[#2e6dc5] to-[#5b4bc4]" />
          </div>
          <div className="flex flex-[1.4] flex-col gap-1 rounded bg-white p-1 shadow-sm">
            <div className="h-1 w-6 rounded bg-[#2e6dc5]" />
            <div className="h-1 w-full rounded bg-[#dbe4f3]" />
            <div className="h-1 w-full rounded bg-[#dbe4f3]" />
            <div className="h-1 w-3/5 rounded bg-[#dbe4f3]" />
          </div>
        </div>
      </div>
    );
  }
  // Oversized stacked serif name, two-column body with dot ratings, and a
  // faint giant "Portfolio" wordmark along the bottom.
  if (id === 'mono') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-md border border-hairline bg-[#faf8f4] p-2">
        <div className="flex flex-col gap-0.5 border-b border-[#1c1c1c] pb-1">
          <div className="h-2.5 w-14 rounded-sm bg-[#1c1c1c]" />
          <div className="h-2.5 w-10 rounded-sm bg-[#1c1c1c]" />
          <div className="mt-0.5 h-0.5 w-16 bg-[#8a6d3b]" />
        </div>
        <div className="mt-1.5 flex gap-2">
          <div className="flex flex-[1.3] flex-col gap-1">
            <div className="h-1 w-full rounded bg-[#d8d3c8]" />
            <div className="h-1 w-full rounded bg-[#d8d3c8]" />
            <div className="h-1 w-3/5 rounded bg-[#d8d3c8]" />
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <div className="h-6 w-full rounded-sm bg-[#3a4258]" />
            {[4, 3].map((n, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="h-1 w-5 rounded bg-[#5c5c5c]" />
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((d) => (
                    <div key={d} className={`h-1 w-1 rounded-full ${d <= n ? 'bg-[#8a6d3b]' : 'bg-[#d8d3c8]'}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 flex justify-end">
          <div className="h-2 w-12 rounded-sm bg-[#e2ded6]" />
        </div>
      </div>
    );
  }
  // Dark header with a dominant portrait beside a bold name, then a bar-rated
  // skills card and a year-marked experience card.
  if (id === 'slate') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-md border border-hairline bg-[#0f1420] p-2">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-0.5">
            <div className="h-2 w-10 rounded-sm bg-white" />
            <div className="h-2 w-8 rounded-sm bg-white" />
            <div className="mt-0.5 h-1 w-12 rounded bg-[#4da3ff]" />
          </div>
          <div className="h-11 w-9 rounded bg-[#3a4258]" />
        </div>
        <div className="mt-1.5 flex gap-1.5">
          <div className="flex flex-1 flex-col gap-1 rounded bg-[#171e2e] p-1">
            <div className="h-1 w-full rounded-full bg-gradient-to-r from-[#3f7fd6] to-[#4da3ff]" />
            <div className="h-1 w-4/5 rounded-full bg-gradient-to-r from-[#3f7fd6] to-[#4da3ff]" />
          </div>
          <div className="flex flex-[1.3] flex-col gap-1 rounded bg-[#171e2e] p-1">
            <div className="flex gap-1">
              <div className="h-1 w-4 rounded bg-[#4da3ff]" />
              <div className="h-1 flex-1 rounded bg-white/25" />
            </div>
            <div className="flex gap-1">
              <div className="h-1 w-4 rounded bg-[#4da3ff]" />
              <div className="h-1 flex-1 rounded bg-white/25" />
            </div>
          </div>
        </div>
      </div>
    );
  }
  // Twin rails with the giant rotated label standing between them.
  if (id === 'timeline') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-md border border-hairline bg-[#120F1A] p-2">
        <div className="flex items-center gap-1.5">
          <div className="h-4 w-4 rounded-full border border-[#FF5D8F] bg-[#2A1F35]" />
          <div>
            <div className="h-1 w-10 rounded bg-white/80" />
            <div className="mt-0.5 h-1 w-8 rounded bg-[#FF5D8F]" />
          </div>
        </div>
        <div className="mt-1.5 flex gap-1 rounded bg-gradient-to-br from-[#1D1729] to-[#4A2044] p-1.5">
          <div className="flex flex-1 flex-col gap-1 border-l border-white/25 pl-1">
            <div className="h-1 w-8 rounded bg-[#4FD8C4]" />
            <div className="h-1 w-full rounded bg-white/25" />
            <div className="h-1 w-4/5 rounded bg-white/25" />
          </div>
          <div className="w-1.5 rounded-sm bg-white/70" />
          <div className="flex flex-1 flex-col gap-1 border-l border-white/25 pl-1">
            <div className="h-1 w-8 rounded bg-[#4FD8C4]" />
            <div className="h-1 w-full rounded bg-white/25" />
            <div className="h-1 w-3/5 rounded bg-white/25" />
          </div>
        </div>
      </div>
    );
  }
  // Cream band + tilted frame over an espresso body.
  if (id === 'spotlight') {
    return (
      <div className="h-28 w-full overflow-hidden rounded-md border border-hairline bg-[#191411]">
        <div className="relative h-11 bg-[#F2EDE4] px-2 pt-2">
          <div className="h-2 w-14 rounded bg-[#221C17]" />
          <div className="mt-1 h-2 w-20 rounded bg-[#E2653F]" />
          <div className="absolute right-3 top-2 h-12 w-9 rotate-[-6deg] border border-black/10 bg-white p-0.5 shadow-md">
            <div className="h-full w-full bg-[#C9BDB2]" />
          </div>
        </div>
        <div className="mt-3 flex gap-2 px-2">
          <div className="flex flex-1 flex-col gap-1">
            <div className="h-1 w-8 rounded bg-[#E2653F]" />
            <div className="h-1 w-full rounded bg-white/20" />
            <div className="h-1 w-4/5 rounded bg-white/20" />
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <div className="h-1 w-8 rounded bg-[#E2653F]" />
            <div className="h-1 w-full rounded bg-white/20" />
            <div className="h-1 w-3/5 rounded bg-white/20" />
          </div>
        </div>
      </div>
    );
  }
  // Forest field with a floating ivory centre card.
  return (
    <div className="flex h-28 w-full gap-1 overflow-hidden rounded-md border border-hairline bg-[#123A31] p-1.5">
      <div className="flex flex-1 flex-col gap-1 pt-3">
        <div className="h-1 w-6 rounded bg-[#D98E5A]" />
        <div className="h-1 w-full rounded bg-white/25" />
        <div className="flex gap-0.5 pt-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className={`h-1 w-1 rounded-full ${n <= 3 ? 'bg-[#D98E5A]' : 'bg-white/25'}`} />
          ))}
        </div>
      </div>
      <div className="relative flex-[1.3] rounded-sm bg-[#FCFAF5] px-1 shadow-lg">
        <div className="mx-auto -mt-1 h-6 w-6 rounded-full border-2 border-[#FCFAF5] bg-[#C9BDB2]" />
        <div className="mx-auto mt-1 h-1 w-8 rounded bg-[#1B2420]" />
        <div className="mt-1.5 h-2.5 w-full rounded-sm bg-[#0C2A23]" />
      </div>
      <div className="flex flex-1 flex-col gap-1 pt-3">
        <div className="h-1 w-6 rounded bg-[#D98E5A]" />
        <div className="h-1 w-full rounded bg-white/25" />
        <div className="h-1 w-3/5 rounded bg-white/25" />
      </div>
    </div>
  );
}

export function PortfolioTab({ paid }: { paid: boolean }) {
  const [state, setState] = useState<PortfolioState | null>(null);
  const [template, setTemplate] = useState<PortfolioTemplateId>('aurora');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Flips true right when save() succeeds — LoadingBar's success flash
  // (complete={saveComplete}) clears `busy` via onDone once it finishes;
  // reset at the start of every save() so a second run starts fresh.
  const [saveComplete, setSaveComplete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [modal, setModal] = useState<{ kind: ErrorModalKind; detail?: string | null } | null>(null);
  // User-authored extras, kept beside the AI content rather than inside it —
  // saved through its own free, no-AI endpoint (see PortfolioExtrasModal).
  const [extras, setExtras] = useState<PortfolioExtras>(EMPTY_EXTRAS);
  const [extrasOpen, setExtrasOpen] = useState(false);

  useEffect(() => {
    trackEvent('feature_opened', { feature: 'portfolio' });
  }, []);

  useEffect(() => {
    let alive = true;
    fetch('/api/portfolio')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PortfolioState | null) => {
        if (alive && d) {
          setState(d);
          if (d.portfolio) {
            setTemplate(d.portfolio.template);
            setExtras(d.portfolio.extras ?? EMPTY_EXTRAS);
          }
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  function pickPhoto(f: File) {
    setPhotoFile(f);
    setPhotoPreview(URL.createObjectURL(f));
  }

  async function save(regenerate: boolean) {
    setBusy(regenerate ? 'regen' : 'save');
    setSaveComplete(false);
    try {
      const form = new FormData();
      form.append('template', template);
      form.append('regenerate', String(regenerate));
      if (photoFile) form.append('photo', photoFile);
      // No portfolio row exists yet, so any extras filled in before this,
      // the very first creation, have nowhere to live except this request —
      // PATCH /api/portfolio/extras (the normal edit path) requires a row to
      // already exist. Once created, extras are only ever edited via that
      // PATCH route.
      if (!pf && hasAnyExtras(extras)) form.append('extras', JSON.stringify(extras));
      const res = await fetch('/api/portfolio', { method: 'POST', body: form });
      // Never let a non-JSON response (killed function, network drop) throw
      // uncaught — that would skip `setBusy(null)` below and leave the
      // "Regenerating…" state stuck forever.
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        if (res.status === 402) {
          setModal({ kind: 'credits' });
        } else if (res.status === 429 && data?.message) {
          // Rate-limit responses (paid regen resubmits, and the new free
          // apply-changes daily cap) carry their own specific, friendly
          // `message` — show it verbatim rather than the generic "our
          // service is temporarily failing" 'server' copy, which would bury
          // it under a mismatched headline and a raw-code detail line.
          setModal({ kind: 'generic', detail: data.message });
        } else {
          setModal({ kind: 'server', detail: data?.error ?? null });
        }
        if (regenerate) notifyCreditsChanged(); // may have been spent-then-refunded
        setBusy(null);
        return;
      }
      // POST only deals with template/photo/AI content, so carry the extras
      // and the detected role forward rather than letting the narrower
      // response blank them out in local state.
      setState((s) => ({
        paid: s?.paid ?? paid,
        portfolio: {
          ...data.portfolio,
          extras: s?.portfolio?.extras ?? extras,
          role_id: s?.portfolio?.role_id ?? null,
        },
      }));
      setPhotoFile(null);
      if (regenerate) notifyCreditsChanged();
      // Leave `busy` set — LoadingBar's success flash clears it via onDone.
      setSaveComplete(true);
    } catch {
      setModal({ kind: 'server' });
      if (regenerate) notifyCreditsChanged();
      setBusy(null);
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  if (state === null) return <Card><div className="flex items-center justify-center py-20"><Spinner className="h-8 w-8" /></div></Card>;

  const pf = state.portfolio;
  const liveUrl = pf ? `${SITE_ORIGIN}/p/${pf.slug}` : null;
  const currentPhoto = photoPreview ?? pf?.photo_url ?? null;
  // A portrait is required before we'll generate a portfolio at all — not
  // just for the first-ever creation, but for any regeneration too (an
  // existing portfolio always has a photo already, so this only blocks the
  // cases that actually lack one).
  const hasPhoto = !!currentPhoto;
  // "Apply changes" is free but capped at 1/24h server-side, so don't let a
  // click waste that budget when there's nothing to actually save.
  const hasChanges = !!pf && (template !== pf.template || !!photoFile);

  const extrasFilled = hasAnyExtras(extras);
  const extrasSummary = [
    extras.skill_ratings?.length ? `${extras.skill_ratings.length} skills` : '',
    extras.tool_ratings?.length ? `${extras.tool_ratings.length} tools` : '',
    extras.languages?.length ? `${extras.languages.length} languages` : '',
    extras.hobbies?.length ? `${extras.hobbies.length} interests` : '',
    extras.references?.length ? `${extras.references.length} references` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col gap-6">
      <ErrorModal
        open={!!modal}
        kind={modal?.kind ?? 'server'}
        detail={modal?.detail}
        onClose={() => setModal(null)}
      />
      <PortfolioExtrasModal
        open={extrasOpen}
        onClose={() => setExtrasOpen(false)}
        initialExtras={extras}
        detectedRoleId={pf?.role_id ?? null}
        hasPortfolio={!!pf}
        onSaved={setExtras}
      />
      <Card>
        <h2 className="text-lg font-semibold text-ink">Your portfolio website</h2>
        <p className="mt-1 text-sm text-slate">
          A personal site built from your analyzed resume. Share the link in applications, your
          email signature, and your LinkedIn bio. Your first portfolio is free.
          {!paid && ' Free plan sites include a small "Made with Careermaxxing" footer. Paid plans remove it and can download the site to host anywhere.'}
        </p>

        {/* portrait */}
        <p className="readout mt-5 text-mist">1 · Portrait (required)</p>
        <div className="mt-2 flex items-center gap-4">
          {currentPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={currentPhoto} alt="Portrait preview" className="h-20 w-20 rounded-full object-cover ring-2 ring-hairline" />
          ) : (
            <span className="grid h-20 w-20 place-items-center rounded-full bg-primary/10 text-primary">
              <ImageIcon className="h-7 w-7" />
            </span>
          )}
          <div>
            <FileUpload
              variant="compact"
              accept="image/jpeg,image/png,image/webp"
              label={currentPhoto ? 'Change photo' : 'Upload a portrait'}
              onFileSelected={pickPhoto}
              buttonClassName="flex items-center gap-2 rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-on-primary"
            />
            <p className="mt-1.5 text-xs text-mist">Plain background, face clearly visible, under 5 MB.</p>
            {!hasPhoto && (
              <p className="mt-1 text-xs font-medium text-warning">
                Required before you can generate your portfolio.
              </p>
            )}
          </div>
        </div>

        {/* template */}
        <p className="readout mt-6 text-mist">2 · Template</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
          {PORTFOLIO_TEMPLATES.map((t) => (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                template === t.id ? 'border-primary ring-1 ring-primary/40' : 'border-hairline hover:border-mist'
              }`}
            >
              <SiteThumb id={t.id} />
              <p className={`mt-2 text-sm font-medium ${template === t.id ? 'text-primary' : 'text-ink'}`}>
                {t.label}
              </p>
              <p className="mt-0.5 text-xs text-slate">{t.hint}</p>
            </button>
          ))}
        </div>

        {/* extra details — user-authored, never AI-generated */}
        <p className="readout mt-6 text-mist">3 · Extra details (optional)</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            onClick={() => setExtrasOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-slate hover:border-primary hover:text-primary"
          >
            <TuneIcon className="h-4 w-4" />
            {extrasFilled ? 'Edit extra details' : 'Add extra details'}
          </button>
          <p className="text-xs text-mist">
            {extrasFilled
              ? `${extrasSummary}. Written by you, not generated.`
              : 'Skills ratings, tools, languages, interests and references. Written by you, not generated.'}
          </p>
        </div>

        {/* actions */}
        <p className="readout mt-6 text-mist">4 · {pf ? 'Update' : 'Create'}</p>
        {pf ? (
          <>
            {/* Two distinct actions so a template/photo tweak can never be
                mistaken for — or accidentally trigger — a credit charge:
                "Apply changes" only ever sends regenerate=false (free, capped
                at 1/24h server-side); "Regenerate content" always sends
                regenerate=true (paid, unlimited beyond the credit cost). */}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => save(false)}
                disabled={busy !== null || !hasPhoto || !hasChanges}
                title={
                  !hasPhoto
                    ? 'Upload a portrait photo first. You need one to generate your portfolio.'
                    : !hasChanges
                      ? 'Change the template or upload a new photo to apply changes.'
                      : undefined
                }
                className="flex items-center gap-2 rounded-lg border border-primary px-5 py-2.5 text-sm font-medium text-primary hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:border-hairline disabled:text-mist disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-mist"
              >
                <GlobeIcon className="h-4 w-4" />
                <StableButtonLabel current={busy === 'save' ? 'Saving…' : 'Apply changes'} variants={['Saving…', 'Apply changes']} />
              </button>
              <span className="text-[11px] font-semibold text-success">Free: template &amp; photo only</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                onClick={() => save(true)}
                disabled={busy !== null || !hasPhoto}
                title={!hasPhoto ? 'Upload a portrait photo first. You need one to generate your portfolio.' : undefined}
                className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                <SparkIcon className="h-4 w-4" />
                <StableButtonLabel
                  current={busy === 'regen' ? 'Regenerating…' : 'Regenerate content'}
                  variants={['Regenerating…', 'Regenerate content']}
                />
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                  {creditBadgeLabel(CREDIT_COSTS.portfolio_regen)}
                </span>
              </button>
            </div>
          </>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={() => save(false)}
              disabled={busy !== null || !hasPhoto}
              title={!hasPhoto ? 'Upload a portrait photo first. You need one to generate your portfolio.' : undefined}
              className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              <GlobeIcon className="h-4 w-4" />
              <StableButtonLabel
                current={busy !== null ? 'Publishing…' : 'Create my portfolio (free)'}
                variants={['Publishing…', 'Create my portfolio (free)']}
              />
            </button>
          </div>
        )}
        {!hasPhoto && (
          <p className="mt-2 text-sm text-warning">
            Upload a portrait photo above before you can generate your portfolio.
          </p>
        )}
        {busy !== null ? (
          <LoadingBar
            stages={PORTFOLIO_STAGES}
            icons={PORTFOLIO_STAGE_ICONS}
            complete={saveComplete}
            onDone={() => setBusy(null)}
            className="mt-2 w-72 max-w-full"
          />
        ) : (
          pf && <p className="mt-2 text-xs text-mist">Made from your current profile details.</p>
        )}
      </Card>

      {pf && liveUrl && (
        <Card>
          <h2 className="text-lg font-semibold text-ink">Your site is live</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <a
              href={liveUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-lg border border-hairline bg-surface-2 px-4 py-2 font-mono text-sm text-primary hover:border-primary"
            >
              <LinkIcon className="h-4 w-4" /> {liveUrl.replace('https://', '')}
            </a>
            <button
              onClick={() => copyLink(liveUrl)}
              className="flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-sm text-slate hover:border-primary hover:text-primary"
            >
              {copied ? <CheckIcon className="h-4 w-4 text-success" /> : <CopyIcon className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
            {paid && (
              <a
                href="/api/portfolio/export"
                className="flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-sm text-slate hover:border-primary hover:text-primary"
              >
                <DownloadIcon className="h-4 w-4" /> Download HTML (host anywhere)
              </a>
            )}
          </div>
          {!paid && (
            <p className="mt-3 text-xs text-mist">
              Upgrade to remove the &quot;Made with Careermaxxing&quot; footer and download the site as a
              single HTML file you can host anywhere.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
