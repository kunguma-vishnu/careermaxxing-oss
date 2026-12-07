import Link from 'next/link';
import type { Metadata } from 'next';
import { buildPageMetadata, SITE_NAME } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import JsonLd from '@/components/JsonLd';
import {
  UserIcon,
  SparkIcon,
  BriefcaseIcon,
  RouteIcon,
  UploadIcon,
  ArrowRightIcon,
  TargetIcon,
  BookIcon,
  GoogleLogoIcon,
  SearchIcon,
  EditIcon,
  FileIcon,
  LockIcon,
  CheckIcon,
  TrendingUpIcon,
  GlobeIcon,
  ListIcon,
  ChartIcon,
  TrophyIcon,
  RocketIcon,
  ZapIcon,
  ShieldIcon,
} from '@/components/icons';
import FaqAccordion, { type FaqItem } from '@/components/FaqAccordion';
import PortfolioThemeCarousel, { type PortfolioShowcaseImage } from '@/components/PortfolioThemeCarousel';
import HeroJourneyCarousel, { type HeroDashboardData } from '@/components/HeroJourneyCarousel';
import { PORTFOLIO_TEMPLATES, type PortfolioTemplateId } from '@/lib/portfolio/templates';
import { buildDashboard } from '@/lib/dashboard';
import { mockAudit } from '@/lib/mockData';
import { computeMatchBand } from '@/lib/ai';
import { MILESTONES_V4 } from '@/lib/roadmap/validate';
import { SUPPORTED_ROLES } from '@/lib/roadmap/roles';
import { INTERVIEW_PHASE_META, PROJECT_STAGES } from '@/lib/roadmap/phaseContent';
import { home, resolveTokens } from '@/content';

export const metadata: Metadata = buildPageMetadata({
  title: 'Careermaxxing: AI Career, Resume & Job Search Platform for India',
  description:
    'Careermaxxing is an AI career platform built for India: get a free ATS resume analysis, match your resume to real job postings, create a tailored resume, and prepare for interviews with role-specific practice.',
  path: '',
});

// Organization and SoftwareApplication JSON-LD already render site-wide from
// app/layout.tsx — only the WebSite entity is homepage-specific, so it's the
// only one added here rather than duplicating the other two per-page.
const WEBSITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
};

// Real demo-fixture data — the SAME buildDashboard(mockAudit()) the actual
// signed-in Profile dashboard renders from (components/ProfileDashboard.tsx).
// Nothing in the hero carousel is invented: every score, issue, and
// before/after bullet below is this real computed output, labeled as an
// example (see HeroJourneyCarousel's own doc comment).
function heroDashboardData(): HeroDashboardData {
  const audit = mockAudit();
  const d = buildDashboard(audit);
  return {
    overall: d.overall,
    potential: d.potential,
    gain: d.gain,
    subScores: (audit.scores ?? [])
      .filter((s) => !s.name.toLowerCase().startsWith('overall'))
      .map((s) => ({ name: s.name, score: s.score })),
    issues: d.issues,
    improvement: d.improvement ? { before: d.improvement.before, after: d.improvement.after } : null,
  };
}

// Illustrative before/after bullet rewrites — NOT a real user's resume, and
// NOT tied to the mockAudit()/mockMatch() fixtures (those are used elsewhere
// on this page, e.g. the hero carousel and Job Match glimpse below). These
// three specific pairs — team leadership, customer complaints, SQL query —
// are the founder-approved examples for this section.
const REWRITE_EXAMPLES = [
  {
    before: 'Responsible for managing a team and improving processes.',
    after: 'Led a team of 8, and cut project delays by 30% by changing how we planned weekly work.',
    tags: ['Shows ownership', 'Quantifies scale', 'Highlights impact'],
  },
  {
    before: 'Handled customer complaints and resolved issues.',
    after:
      'Resolved 40+ customer complaints a month, and cut repeat complaints by half by fixing the most common root cause.',
    tags: ['Quantifies results', 'Highlights impact'],
  },
  {
    before: 'Improved SQL query.',
    after: 'Rewrote slow SQL queries, cutting page load time from 3 seconds to under half a second.',
    tags: ['Quantifies scale', 'Improves readability'],
  },
];

// Job Match glimpse — same fixture persona as above (lib/mockData.ts
// mockMatch()), not a real user's job match result. Company swapped from the
// fixture's "Roku" to "Google" for the landing page, shown with its logo.
const JOB_MATCH_EXAMPLE = {
  role: 'Backend Engineer',
  company: 'Google',
  score: 82,
  summary: 'Strong alignment on distributed systems, Java microservices, and AWS.',
  gap: 'Protobuf and WebSockets are listed as skills but not shown in an actual project.',
};

// Real 5-band shortlist-readiness system from lib/ai.ts's computeMatchBand
// (<30 role_mismatch, <50 not_ready, <75 viable, <85 strong, else apply_now)
// — segment widths below are those exact thresholds expressed as percentages
// of 0-100, not arbitrary, so they stay in code (docs/plans/
// SITE_CONTENT_SYSTEM_PLAN.md section 5, wave 2 caveat). Labels come from
// content/public/home.json and mirror components/MatchResultView.tsx's
// BAND_LABELS verbatim, the real copy shown in the actual product.
const MATCH_BANDS: { id: string; label: string; width: number }[] = [
  { id: 'role_mismatch', label: home.jobMatch.bands.roleMismatch, width: 30 },
  { id: 'not_ready', label: home.jobMatch.bands.notReady, width: 20 },
  { id: 'viable', label: home.jobMatch.bands.viable, width: 25 },
  { id: 'strong', label: home.jobMatch.bands.strong, width: 10 },
  { id: 'apply_now', label: home.jobMatch.bands.applyNow, width: 15 },
];

// Interview Prep glimpse — sourced from lib/mockData.ts mockTeach()[0] (the
// hld/tradeoffs text) and mockMatch()'s "350M+ transactions/day" bullet, same
// fixture persona, not a real user's project. Questions and the architecture
// flow below are grounded in that same fixture's actual described design
// (Kafka ingest, append-only ledger, idempotency keys), not invented tech.
const PREP_EXAMPLE = {
  project: 'Distributed Payment Reconciliation Service',
  note: 'Ingest transaction events from Kafka, reconcile against an append-only ledger, and expose a REST API for status.',
  tradeoff: 'Chose an append-only ledger over in-place updates for auditability; trades storage for correctness.',
  questions: [
    'How did you design for 350M+ transactions per day?',
    'Why an append-only ledger instead of in-place updates?',
    'How do you keep reconciliation idempotent when events replay?',
  ],
  defend: {
    question: 'Why an append-only ledger instead of in-place updates?',
    answer:
      'Chose an append-only ledger over in-place updates for auditability. It trades storage space for correctness. Every change is provable after the fact.',
  },
};

// The diagram flow below — client, API, Kafka, the reconciliation service,
// and the ledger — mirrors mockTeach()[0]'s own hld/api_contracts/db_schema
// text (Kafka ingest -> reconcile -> ledger, REST API for status).
const PREP_DIAGRAM_FLOW = [
  { key: 'client', label: 'Client', kind: 'client' as const, edgeLabel: 'submit transaction' },
  { key: 'api', label: 'API', kind: 'service' as const, edgeLabel: 'publish event' },
  { key: 'kafka', label: 'Kafka', kind: 'queue' as const, edgeLabel: 'consume' },
  { key: 'recsvc', label: 'Reconciliation Service', kind: 'service' as const, edgeLabel: 'append entry' },
  { key: 'ledger', label: 'Ledger', kind: 'database' as const, edgeLabel: null },
];

// Interview Ready / Build a Project phase copy (INTERVIEW_PHASE_META,
// PROJECT_STAGES) now lives in lib/roadmap/phaseContent.ts, imported below —
// shared with the /roadmap hub's own "Two 30-day roadmaps" teaser so both
// pages render the same real content instead of drifting copies.

// Literal, founder-provided static screenshots (public/11.png-66.png) — NOT
// live-rendered, NOT regenerated, NOT reinterpreted. Order is the specified
// circular sequence 11 -> 22 -> 33 -> 44 -> 55 -> 66 -> back to 11, so 11.png
// (Spotlight) is index 0 and lands center on initial load, before any
// auto-advance tick. Name reuses PORTFOLIO_TEMPLATES' real label; description
// is the same real hint text, trimmed to just its last sentence
// (e.g. "Big name, framed portrait. Bold and personal" -> "Bold and personal")
// so it fits the "short one-line description" card format. Not invented
// copy, just the existing descriptor's short half.
const PORTFOLIO_CAROUSEL_ORDER: { id: PortfolioTemplateId; file: string }[] = [
  { id: 'spotlight', file: '/11.png' },
  { id: 'timeline', file: '/22.png' },
  { id: 'split', file: '/33.png' },
  { id: 'aurora', file: '/44.png' },
  { id: 'mono', file: '/55.png' },
  { id: 'slate', file: '/66.png' },
];
const PORTFOLIO_SHOWCASE_IMAGES: PortfolioShowcaseImage[] = PORTFOLIO_CAROUSEL_ORDER.map(({ id, file }) => {
  const t = PORTFOLIO_TEMPLATES.find((x) => x.id === id)!;
  const tail = t.hint.split('. ').pop()!;
  const shortDescription = tail.charAt(0).toUpperCase() + tail.slice(1);
  return { id: t.id, src: file, name: t.label, description: shortDescription };
});

// Real questions about how the product actually works — copy lives in
// content/public/home.json (faq.items), editable via /admin/content;
// {{credits.match}} resolves the live credit cost so the FAQ can't drift
// from lib/pricing.ts.
const FAQ_ITEMS: FaqItem[] = [
  { q: home.faq.items.free.q, a: home.faq.items.free.a },
  { q: home.faq.items.jobMatch.q, a: resolveTokens(home.faq.items.jobMatch.a) },
  { q: home.faq.items.interviewPrep.q, a: home.faq.items.interviewPrep.a },
  { q: home.faq.items.roadmap.q, a: home.faq.items.roadmap.a },
  { q: home.faq.items.credits.q, a: home.faq.items.credits.a },
  { q: home.faq.items.refund.q, a: home.faq.items.refund.a },
];

// The real free-analysis flow, in order. Icons/order stay in code (JSX can't
// round-trip through content JSON); text comes from content/public/home.json.
const HOW_IT_WORKS_STEPS = [
  { Icon: UploadIcon, title: home.howItWorks.steps.upload.title, description: home.howItWorks.steps.upload.description },
  { Icon: SearchIcon, title: home.howItWorks.steps.analyze.title, description: home.howItWorks.steps.analyze.description },
  { Icon: EditIcon, title: home.howItWorks.steps.fix.title, description: home.howItWorks.steps.fix.description },
  { Icon: TargetIcon, title: home.howItWorks.steps.match.title, description: home.howItWorks.steps.match.description },
];

// Icon badge + label for one PREP_DIAGRAM_FLOW node — shared between the
// mobile vertical chain and the desktop horizontal flow below so the
// icon-selection logic isn't duplicated across both layouts.
function DiagramNodeBadge({ node }: { node: (typeof PREP_DIAGRAM_FLOW)[number] }) {
  return (
    <span
      className={`grid h-[38px] w-[38px] place-items-center rounded-[11px] ${
        node.key === 'ledger'
          ? 'bg-primary text-on-primary'
          : node.key === 'kafka'
            ? 'bg-warning-soft text-warning'
            : 'bg-primary/10 text-primary'
      }`}
    >
      {node.kind === 'client' && <UserIcon className="h-4 w-4" />}
      {node.key === 'api' && <GlobeIcon className="h-4 w-4" />}
      {node.key === 'kafka' && <ListIcon className="h-4 w-4" />}
      {node.key === 'recsvc' && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
          <circle cx="6" cy="19" r="2.5" />
          <circle cx="18" cy="5" r="2.5" />
          <path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5" />
        </svg>
      )}
      {node.key === 'ledger' && <BookIcon className="h-4 w-4" />}
    </span>
  );
}

function DiagramNodeLabel({ node }: { node: (typeof PREP_DIAGRAM_FLOW)[number] }) {
  return (
    <>
      <p className="text-xs font-semibold leading-tight text-navy">{node.label}</p>
      <p className="readout text-[9px] text-mist">{node.kind}</p>
    </>
  );
}

// A small header row shared by every "feature glimpse" panel below: an icon,
// a plain-spoken title and hint, and a tag marking the content as an example.
function GlimpseHeader({
  Icon,
  title,
  hint,
}: {
  Icon: (p: { className?: string }) => JSX.Element;
  title: string;
  hint: string;
}) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <p className="font-medium text-navy">{title}</p>
        <p className="text-xs text-mist dark:text-slate">{hint}</p>
      </div>
    </div>
  );
}

// Statically prerendered: signed-in visitors are redirected to /profile by
// middleware.ts (same pattern as /login and /signup), so this page never
// needs to read the session itself.
export default function Landing() {
  const heroData = heroDashboardData();
  const matchBand = computeMatchBand(JOB_MATCH_EXAMPLE.score);
  const matchBandLabel = MATCH_BANDS.find((b) => b.id === matchBand)?.label ?? '';
  return (
    <main className="mx-auto max-w-5xl px-6 pt-8">
      <JsonLd data={WEBSITE_JSON_LD} />
      <section className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
        <div>
          <span className="readout inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-primary">
            <SparkIcon className="h-3.5 w-3.5" /> {home.hero.badge}
          </span>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight text-navy md:text-5xl">
            {/* sr-only: keeps "Careermaxxing" in the h1's text content for
                SEO/accessibility without changing the visible conversion
                headline below, which stays exactly as designed. */}
            <span className="sr-only">Careermaxxing: Maximize Your Career Potential. </span>
            {home.hero.headline}
            <span className="text-primary">{home.hero.headlineAccent}</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-[16.5px] leading-relaxed text-slate">{home.hero.subhead}</p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <Link
              href="/signup"
              className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-[15px] font-semibold text-on-primary shadow-[0_6px_20px_rgb(var(--primary)/0.25)] hover:bg-primary-dark"
            >
              <UploadIcon className="h-4 w-4" />
              {home.hero.primaryCta}
            </Link>
            <Link href="/login" className="flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark">
              {home.hero.secondaryCta} <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap gap-2.5">
            {[
              { Icon: FileIcon, label: home.hero.chipPdf },
              { Icon: LockIcon, label: home.hero.chipPrivate },
              { Icon: SparkIcon, label: home.hero.chipFree },
            ].map(({ Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-slate"
              >
                <Icon className="h-3.5 w-3.5 text-primary" />
                {label}
              </span>
            ))}
          </div>
        </div>

        <HeroJourneyCarousel data={heroData} />
      </section>

      {/* What is Careermaxxing: two short paragraphs — the practice, then the
          platform. SEO/definitional section, not a product-feature glimpse,
          so it gets plain prose in a single panel rather than a card grid. */}
      <section id="what-is-careermaxxing" className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">{home.whatIsIt.heading}</h2>
        <div className="panel mx-auto mt-8 max-w-2xl p-6 sm:p-7">
          <p className="text-[14.5px] leading-relaxed text-slate">{home.whatIsIt.paragraph1}</p>
          <p className="mt-4 text-[14.5px] leading-relaxed text-slate">{home.whatIsIt.paragraph2}</p>
          <Link
            href="/what-is-careermaxxing"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark"
          >
            Read the complete Careermaxxing guide <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* How it works: the real free-analysis flow, four steps, as a card grid
          (one column on mobile, four across on tablet/desktop). */}
      <section id="how" className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">{home.howItWorks.heading}</h2>
        <p className="mt-2.5 text-center text-sm text-slate">{home.howItWorks.subheading}</p>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((step, i) => (
            <div
              key={step.title}
              className="panel flex flex-col items-center gap-3 p-5 text-center"
            >
              <span className="grid h-6 w-6 flex-none place-items-center self-start rounded-full bg-primary/10 text-xs font-bold text-primary">
                {i + 1}
              </span>
              <span className="grid h-[54px] w-[54px] flex-none place-items-center rounded-full bg-primary/10 text-primary">
                <step.Icon className="h-[22px] w-[22px]" />
              </span>
              <div>
                <p className="font-semibold text-navy">{step.title}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Indian job market relevance: one body paragraph plus scannable
          chips, mirroring the hero's chip style (border-hairline, bg-surface,
          text-xs). Short by design — a few lines, not a feature glimpse. */}
      <section id="indian-job-market" className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">{home.indianMarket.heading}</h2>
        <div className="panel mx-auto mt-8 max-w-2xl p-6 sm:p-7">
          <p className="text-[14.5px] leading-relaxed text-slate">{home.indianMarket.body}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {[home.indianMarket.chipFreshers, home.indianMarket.chipTransitions, home.indianMarket.chipCompanies, home.indianMarket.chipCities].map(
              (label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-2 text-xs text-slate"
                >
                  {label}
                </span>
              )
            )}
          </div>
          <Link
            href="/careermaxxing-india"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark"
          >
            Careermaxxing in India, in depth <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Resume Tailoring glimpse: three founder-approved bullet rewrites,
          before/after/why-it's-stronger. */}
      <section className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">{home.rewrite.heading}</h2>
        <p className="mt-2.5 text-center text-sm text-slate">{home.rewrite.subheading}</p>
        <div className="panel mt-8 flex flex-col gap-5 p-6">
          {REWRITE_EXAMPLES.map((ex, i) => (
            <div key={ex.before}>
              {i > 0 && <div className="mb-5 h-px bg-surface-2" />}
              <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_28px_1.15fr_190px] md:gap-4">
                <div className="rounded-[10px] bg-danger-soft px-4 py-3.5">
                  <p className="readout mb-1.5 text-danger">{home.rewrite.beforeLabel}</p>
                  <p className="text-[13.5px] leading-relaxed text-ink">{ex.before}</p>
                </div>
                <ArrowRightIcon className="mx-auto h-5 w-5 rotate-90 text-mist md:rotate-0" />
                <div className="rounded-[10px] bg-success-soft px-4 py-3.5">
                  <p className="readout mb-1.5 text-success">{home.rewrite.afterLabel}</p>
                  <p className="text-[13.5px] leading-relaxed text-ink">{ex.after}</p>
                </div>
                <div className="flex flex-col gap-1.5">
                  {ex.tags.map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1.5 text-xs text-slate">
                      <CheckIcon className="h-3.5 w-3.5 flex-none text-success" />
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
          <Link
            href="/resume-tailoring"
            className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary hover:text-primary-dark"
          >
            How resume tailoring works <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Job Match glimpse: a real score readout against a real-shaped job,
          on a dark panel so it reads as its own distinct "product moment". */}
      <section id="match" className="mt-16">
        <div className="rounded-[18px] bg-ink px-6 py-8 sm:px-8">
          <h2 className="text-xl font-semibold tracking-tight text-bg sm:text-2xl">{home.jobMatch.heading}</h2>
          <p className="mt-2 text-sm text-bg/70">{home.jobMatch.subheading}</p>

          <div className="mt-5 grid gap-6 rounded-[13px] bg-surface p-6 sm:grid-cols-[230px_1fr]">
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-[44px] font-extrabold leading-none tracking-tight text-primary">
                  {JOB_MATCH_EXAMPLE.score}
                </span>
                <span className="text-[15px] font-medium text-mist">/100</span>
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                {JOB_MATCH_EXAMPLE.role}
                <GoogleLogoIcon className="h-[15px] w-[15px] flex-none" />
                {JOB_MATCH_EXAMPLE.company}
              </p>
              <span className="mt-3 inline-flex rounded-full bg-success-soft px-2.5 py-1 text-[11.5px] font-semibold text-success">
                {matchBandLabel}
              </span>
            </div>

            <div className="min-w-0">
              <p className="readout mb-1.5 text-mist">{home.jobMatch.bandReadout}</p>
              <div className="relative pt-1.5">
                <span
                  className="absolute top-0 h-[22px] w-0.5 -translate-x-1/2 rounded bg-ink"
                  style={{ left: `${JOB_MATCH_EXAMPLE.score}%` }}
                />
                <div className="flex gap-[3px]">
                  {MATCH_BANDS.map((b) => (
                    <div
                      key={b.id}
                      className={`h-[9px] rounded-[5px] ${b.id === matchBand ? 'bg-primary' : 'bg-surface-2'}`}
                      style={{ width: `${b.width}%` }}
                    />
                  ))}
                </div>
                {/* Hidden below lg: the sm:grid-cols-[230px_1fr] split still
                    only leaves ~220-360px for this column up to 1023px wide
                    — nowhere near enough for narrow 10%/15% segments like
                    "Strong candidate" or "Apply now" to wrap without
                    colliding with their neighbor. Only lg (1024px, where this
                    section's own max-w-5xl container gives the right column
                    ~600px) has real room. The band pill next to the score
                    already names the exact band, so the bar + marker alone
                    still carry the full picture below that. */}
                <div className="mt-1.5 hidden gap-[3px] text-[10.5px] text-mist lg:flex">
                  {MATCH_BANDS.map((b) => (
                    <span key={b.id} style={{ width: `${b.width}%` }}>
                      {b.label}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-4 rounded-[10px] border border-hairline bg-bg px-3.5 py-3">
                <p className="text-[13.5px] leading-relaxed text-ink">{JOB_MATCH_EXAMPLE.summary}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate">
                  <span className="font-semibold text-danger">{home.jobMatch.gapLabel}</span> {JOB_MATCH_EXAMPLE.gap}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <TrendingUpIcon className="mt-0.5 h-4 w-4 flex-none text-indigo" />
              <p className="text-[13px] leading-relaxed text-bg/70">{home.jobMatch.footnote1}</p>
            </div>
            <div className="flex items-start gap-2.5">
              <FileIcon className="mt-0.5 h-4 w-4 flex-none text-indigo" />
              <p className="text-[13px] leading-relaxed text-bg/70">{home.jobMatch.footnote2}</p>
            </div>
          </div>
          <Link
            href="/job-matching"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-indigo hover:underline"
          >
            How job matching works <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Interview Prep glimpse: real notes for a project you'd actually be asked about,
          plus the architecture diagram generated alongside it. */}
      <section className="mt-16">
        <GlimpseHeader
          Icon={BookIcon}
          title={home.interviewPrep.heading}
          hint={home.interviewPrep.hint}
        />
        <div className="panel grid gap-7 p-6 sm:grid-cols-2 sm:p-7">
          <div>
            <span className="readout inline-flex rounded-md bg-primary/[0.08] px-2.5 py-1 text-primary">
              {home.interviewPrep.projectPickedBadge}
            </span>
            <p className="mt-3 text-base font-semibold text-navy">{PREP_EXAMPLE.project}</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate">{PREP_EXAMPLE.note}</p>
            <div className="mt-3.5 rounded-[10px] bg-primary/[0.06] px-3.5 py-3">
              <p className="readout text-primary">{home.interviewPrep.tradeoffLabel}</p>
              <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-primary">{PREP_EXAMPLE.tradeoff}</p>
            </div>
          </div>

          <div>
            <p className="mb-3 text-[13.5px] font-semibold text-primary">{home.interviewPrep.promptsLabel}</p>
            <div className="flex flex-col gap-2.5">
              {PREP_EXAMPLE.questions.map((q) => (
                <div key={q} className="flex items-start gap-2">
                  <SparkIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-primary" />
                  <p className="text-[13.5px] leading-relaxed text-ink">{q}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-mist">{home.interviewPrep.footnote}</p>
            <Link
              href="/interview-preparation"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark"
            >
              How interview prep works <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>

          {/* Architecture diagram: the actual flow described in the fixture's
              own hld/api_contracts/db_schema text, rendered as icon-badge
              nodes and labeled connectors. Below `sm` this renders as a
              vertical node -> down-arrow -> node chain (the old flex-wrap
              flow broke here: fixed-width node blocks and flexible edge
              blocks wrapped independently, so an arrow could land on its
              own line pointing at nothing). `sm` and up keeps the original
              horizontal flow untouched. */}
          <div className="col-span-full border-t border-surface-2 pt-5">
            <span className="readout inline-flex rounded-md bg-primary/[0.08] px-2.5 py-1 text-primary">
              {home.interviewPrep.diagramBadge}
            </span>

            {/* Mobile (<sm): vertical chain. */}
            <div className="mt-5 flex flex-col items-center sm:hidden">
              {PREP_DIAGRAM_FLOW.map((node) => (
                <div key={node.key} className="flex flex-col items-center">
                  <div className="flex w-[104px] flex-none flex-col items-center gap-1.5 text-center">
                    <DiagramNodeBadge node={node} />
                    <DiagramNodeLabel node={node} />
                  </div>
                  {node.edgeLabel && (
                    <div className="flex flex-col items-center gap-1 py-1.5">
                      <span className="whitespace-nowrap font-mono text-[9.5px] text-mist">{node.edgeLabel}</span>
                      <div className="flex flex-col items-center">
                        <span className="h-4 w-px bg-hairline" />
                        <ArrowRightIcon className="-mt-1 h-2.5 w-2.5 rotate-90 text-mist" />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* sm and up: original horizontal flow, unchanged. */}
            <div className="mt-5 hidden items-start gap-x-1 gap-y-6 overflow-x-auto sm:flex">
              {PREP_DIAGRAM_FLOW.map((node) => (
                <div key={node.key} className="contents">
                  <div className="flex w-[104px] flex-none flex-col items-center gap-1.5 text-center">
                    <DiagramNodeBadge node={node} />
                    <DiagramNodeLabel node={node} />
                  </div>
                  {node.edgeLabel && (
                    <div className="mb-6 flex flex-1 flex-none flex-col items-center gap-1 self-center px-1.5 min-w-[64px]">
                      <span className="whitespace-nowrap font-mono text-[9.5px] text-mist">{node.edgeLabel}</span>
                      <div className="flex w-full items-center">
                        <span className="h-px flex-1 bg-hairline" />
                        <ArrowRightIcon className="-ml-0.5 h-2.5 w-2.5 flex-none text-mist" />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-col items-center sm:items-start">
              <div className="h-4 w-0.5 bg-primary sm:ml-[67px]" />
              <ArrowRightIcon className="h-3 w-3 -translate-y-0.5 rotate-90 text-primary sm:ml-[62px]" />
              <div className="w-full max-w-[430px] rounded-[11px] border border-primary/[0.14] bg-primary/[0.06] px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="readout text-primary">{home.interviewPrep.defendLabel}</span>
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">Ledger</span>
                </div>
                <p className="mt-2 text-[13px] font-semibold text-navy">&#8220;{PREP_EXAMPLE.defend.question}&#8221;</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate">{PREP_EXAMPLE.defend.answer}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Roadmap: the two parallel 30-day tracks, sourced from the real
          MILESTONES_V4 phase structure (Interview Ready) and a narrative
          summary of the real Build a Project flow, plus the live 12-role
          catalog from lib/roadmap/roles.ts. */}
      <section id="roadmap" className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">
          {home.roadmap.heading}
          <span className="text-primary">{home.roadmap.headingAccent}</span>
          {home.roadmap.headingSuffix}
        </h2>
        <p className="mt-2.5 text-center text-sm text-slate">{home.roadmap.subheading}</p>

        <div className="panel mt-8 p-6 sm:p-7">
          {/* Interview Ready */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
            <div className="flex flex-row items-center gap-3 lg:w-[168px] lg:flex-none lg:flex-col lg:items-start lg:gap-2.5">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
                <TargetIcon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[14.5px] font-bold text-navy">{home.roadmap.interviewReadyTitle}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate">{home.roadmap.interviewReadyDescription}</p>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {MILESTONES_V4.map((m) => {
                const meta = INTERVIEW_PHASE_META[m.id];
                return (
                  <div key={m.id} className="rounded-[11px] border border-hairline bg-bg p-3.5">
                    <span className="grid h-[26px] w-[26px] place-items-center rounded-lg bg-primary/10 text-primary">
                      <meta.Icon className="h-3.5 w-3.5" />
                    </span>
                    <p className="mt-2.5 text-[13px] font-semibold leading-snug text-navy">{m.label}</p>
                    <p className="readout mt-1 text-mist">
                      Days {m.firstDay}&#8211;{m.lastDay}
                    </p>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate">{meta.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="my-6 h-px bg-surface-2" />

          {/* Build a Project */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
            <div className="flex flex-row items-center gap-3 lg:w-[168px] lg:flex-none lg:flex-col lg:items-start lg:gap-2.5">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-success-soft text-success">
                <RocketIcon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[14.5px] font-bold text-navy">{home.roadmap.buildProjectTitle}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate">{home.roadmap.buildProjectDescription}</p>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {PROJECT_STAGES.map((stage) => (
                <div key={stage.title} className="rounded-[11px] border border-hairline bg-bg p-3.5">
                  <span className="grid h-[26px] w-[26px] place-items-center rounded-lg bg-success-soft text-success">
                    <stage.Icon className="h-3.5 w-3.5" />
                  </span>
                  <p className="mt-2.5 text-[13px] font-semibold leading-snug text-navy">{stage.title}</p>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate">{stage.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-surface-2 pt-5">
            <p className="text-xs text-mist">{home.roadmap.moreRolesNote}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {SUPPORTED_ROLES.map((r) => (
                <span key={r.id} className="rounded-full bg-surface-2 px-2.5 py-1 text-[11.5px] text-slate">
                  {r.label}
                </span>
              ))}
            </div>
          </div>
          <p className="mt-4 text-xs text-mist">{home.roadmap.paidPlansNote}</p>
        </div>
      </section>

      {/* Portfolio theme showcase: literal static screenshots (not
          live-rendered) — 3-card counter carousel, arrows/dots to
          navigate manually. */}
      <section id="portfolio" className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">{home.portfolio.heading}</h2>
        <p className="mt-2.5 text-center text-sm text-slate">{home.portfolio.subheading}</p>
        <div className="mt-6">
          <PortfolioThemeCarousel images={PORTFOLIO_SHOWCASE_IMAGES} />
        </div>
      </section>

      {/* FAQs — real FAQ about how the product works. */}
      <section id="faq" className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">{home.faq.heading}</h2>
        <div className="panel mx-auto mt-6 max-w-2xl px-5 sm:px-6">
          <FaqAccordion items={FAQ_ITEMS} />
        </div>
      </section>

      {/* Final CTA: a full-bleed banner (public/cta-banner.png, founder-
          provided) with just the "Start free" button overlaid, per the
          design's latest revision — replaces the earlier accent-tinted
          text panel now that the design uses a real graphic here instead. */}
      <section id="cta" className="mt-16">
        <div className="relative flex aspect-[1672/941] items-center justify-end overflow-hidden rounded-[18px] px-6 sm:px-10 lg:px-14">
          {/* aspect-ratio matches the real image's native 1672x941 exactly, so
              object-cover has zero left/right (or top/bottom) to crop — a
              full, uncropped fit rather than the design's own 1680/1010 box,
              which was narrower than this actual image and trimmed the sides. */}
          <img src="/cta-banner.png" alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
          <Link
            href="/signup"
            className="relative flex flex-none items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary shadow-lg hover:bg-primary-dark sm:px-7 sm:py-3.5 sm:text-[15px]"
          >
            {home.finalCta.buttonLabel} <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
