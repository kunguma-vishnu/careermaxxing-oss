import Link from 'next/link';
import type { Metadata } from 'next';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import RoadmapDiagram, { type RoadmapDiagramNode } from '@/components/roadmap/RoadmapDiagram';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { PUBLIC_ALL_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';
import {
  ChevronLeftIcon,
  ArrowRightIcon,
  BookIcon,
  CoinIcon,
  GaugeIcon,
  ListIcon,
  TuneIcon,
  TrendingUpIcon,
  TargetIcon,
  BriefcaseIcon,
  SparkIcon,
  RocketIcon,
  CheckIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Financial Analyst" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'financial-analyst';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Financial Analyst: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a financial analyst: accounting, corporate finance, financial statement analysis, Excel, financial modelling, forecasting, variance analysis, valuation, data tools, business communication, and AI in finance. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Accounting fundamentals',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Accounting is the language of business, and a financial analyst has to be fluent. Everything else on this roadmap builds on understanding how the numbers are put together.',
    points: [
      {
        label: 'The three statements',
        text: 'The income statement, balance sheet, and cash flow statement, and what each one tells you.',
      },
      {
        label: 'How they connect',
        text: 'How net income flows to equity and cash, so a change in one statement moves the others. This is the core insight modelling relies on.',
      },
      {
        label: 'Accrual accounting',
        text: 'Why profit and cash are not the same thing, and why a profitable company can still run out of money.',
      },
      {
        label: 'Reading the numbers',
        text: 'Enough of debits, credits, and common line items to follow a real set of financial statements.',
      },
    ],
    callout:
      'Analysts who skip accounting fundamentals build models on sand. Understanding how the three statements link is the difference between a real analyst and someone who copies a template.',
    chips: ['Income statement', 'Balance sheet', 'Cash flow', 'Accrual accounting', 'How statements link'],
  },
  {
    step: '02',
    title: 'Corporate finance fundamentals',
    icon: <CoinIcon className={iconClass} />,
    summary:
      'Finance theory gives you the tools to compare choices about money over time. These ideas underpin almost every decision an analyst supports.',
    points: [
      {
        label: 'Time value of money',
        text: 'Why a dollar today is worth more than a dollar next year, and how to discount future cash to today.',
      },
      {
        label: 'NPV and IRR',
        text: 'Judging whether an investment creates value, the everyday tools of capital decisions.',
      },
      {
        label: 'Risk and return',
        text: 'Why riskier investments demand higher expected returns, and how that shapes required rates.',
      },
      {
        label: 'Cost of capital',
        text: 'What it costs a company to fund itself, and why that rate is the hurdle every project must clear.',
      },
    ],
    chips: ['Time value of money', 'NPV', 'IRR', 'Risk & return', 'Cost of capital'],
  },
  {
    step: '03',
    title: 'Financial statement analysis',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Reading statements is one skill; interpreting them is another. Analysis turns raw figures into a judgement about how a business is really doing.',
    points: [
      {
        label: 'Ratio analysis',
        text: 'Liquidity, profitability, efficiency, and leverage ratios, and what a healthy or worrying value looks like.',
      },
      {
        label: 'Trend analysis',
        text: 'Comparing periods to see where a business is improving or deteriorating, and asking why.',
      },
      {
        label: 'Comparisons',
        text: 'Benchmarking a company against its own history and its peers to judge performance in context.',
      },
      {
        label: 'Reading a report',
        text: 'Working through a real annual report or filing, including the notes where the important detail hides.',
      },
    ],
    chips: ['Ratios', 'Trend analysis', 'Benchmarking', 'Annual reports', 'Footnotes'],
  },
  {
    step: '04',
    title: 'Excel mastery',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Excel is where a financial analyst lives. Deep, fast, careful spreadsheet skill is one of the most valuable and testable abilities in the job.',
    points: [
      {
        label: 'Formulas & functions',
        text: 'Lookups, logical functions, and the everyday formulas that do the real work of analysis.',
      },
      {
        label: 'Pivot tables & data tools',
        text: 'Summarising and slicing data quickly, and running sensitivities with data tables.',
      },
      {
        label: 'Speed & shortcuts',
        text: 'Working efficiently with the keyboard, which matters both on the job and in timed interviews.',
      },
      {
        label: 'Clean structure',
        text: 'Laying out a workbook so it’s clear, auditable, and free of the errors that creep into messy sheets.',
      },
    ],
    callout:
      'Spreadsheet errors have caused real, expensive mistakes at large organisations. Careful structure and a habit of checking your work are as important as the formulas themselves.',
    chips: ['Formulas', 'Lookups', 'Pivot tables', 'Data tables', 'Shortcuts', 'Clean layout'],
  },
  {
    step: '05',
    title: 'Financial modelling',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Building a model that projects a company’s future is a core analyst skill. It ties the accounting, finance, and Excel work together.',
    points: [
      {
        label: 'The three-statement model',
        text: 'Linking the income statement, balance sheet, and cash flow so they move together as one connected model.',
      },
      {
        label: 'Assumptions & drivers',
        text: 'Building projections on clearly stated, sensible assumptions rather than numbers pulled from thin air.',
      },
      {
        label: 'Best practices',
        text: 'Separating inputs from calculations, keeping formulas consistent, and making a model someone else can follow.',
      },
      {
        label: 'Sensitivity analysis',
        text: 'Testing how the outcome changes when key assumptions do, since the future is a range, not a point.',
      },
    ],
    chips: ['Three-statement model', 'Assumptions', 'Model structure', 'Sensitivity analysis'],
  },
  {
    step: '06',
    title: 'Forecasting & budgeting',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Much analyst work is planning the future: what a business will earn and spend, and whether it’s on track. This is the core of financial planning and analysis.',
    points: [
      {
        label: 'Building forecasts',
        text: 'Projecting revenue and costs from real drivers rather than a flat percentage on last year.',
      },
      {
        label: 'Budgets',
        text: 'Turning plans into a budget teams are held to, and understanding how budgets are set and used.',
      },
      {
        label: 'Driver-based planning',
        text: 'Tying the forecast to the operational drivers behind it, so a plan can be understood and adjusted.',
      },
      {
        label: 'Rolling forecasts',
        text: 'Updating projections as reality unfolds instead of setting a number once a year and hoping.',
      },
    ],
    chips: ['Forecasting', 'Budgeting', 'Driver-based planning', 'Rolling forecasts', 'FP&A'],
  },
  {
    step: '07',
    title: 'Variance & cost analysis',
    icon: <TargetIcon className={iconClass} />,
    summary:
      'Plans meet reality, and the gap is where analysts add value. Explaining variances is a core, recurring part of the job.',
    points: [
      {
        label: 'Actual vs budget',
        text: 'Comparing results to plan and measuring the difference, the routine that drives most monthly reporting.',
      },
      {
        label: 'Explaining variances',
        text: 'Finding the real reasons behind a gap so leaders understand what happened, not only that it happened.',
      },
      {
        label: 'Cost analysis',
        text: 'Understanding fixed and variable costs and where money is actually going.',
      },
      {
        label: 'Actionable insight',
        text: 'Turning the analysis into a recommendation, since the point is a better decision, not a prettier table.',
      },
    ],
    chips: ['Actual vs budget', 'Variance analysis', 'Cost analysis', 'Insight'],
  },
  {
    step: '08',
    title: 'Valuation',
    icon: <CoinIcon className={iconClass} />,
    summary:
      'Putting a defensible number on what a business or asset is worth is a high-value analyst skill, common in corporate finance, investing, and strategy roles.',
    points: [
      {
        label: 'Discounted cash flow',
        text: 'Valuing a business by projecting its cash flows and discounting them to today, the foundational method.',
      },
      {
        label: 'Comparable companies',
        text: 'Valuing by comparison to similar public companies and the multiples they trade at.',
      },
      {
        label: 'Precedent transactions',
        text: 'Using what buyers actually paid for similar companies as another reference point.',
      },
      {
        label: 'Judgement',
        text: 'Knowing that valuation is a range built on assumptions, and being honest about the ones that matter most.',
      },
    ],
    callout:
      'A valuation is only as good as its assumptions. Precision in a model can hide how much the answer depends on a couple of judgement calls, so surface those rather than bury them.',
    chips: ['DCF', 'Comparable companies', 'Precedent transactions', 'Multiples', 'Assumptions'],
  },
  {
    step: '09',
    title: 'Data analysis & tools',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Finance is moving beyond the spreadsheet for larger data. Some data and automation skill makes you faster and more capable than a spreadsheet alone allows.',
    points: [
      {
        label: 'SQL basics',
        text: 'Pulling data from a database directly, so you aren’t waiting on someone else for every number.',
      },
      {
        label: 'BI & dashboards',
        text: 'Building dashboards that report key metrics clearly, often with a tool like Power BI or Tableau.',
      },
      {
        label: 'Automation',
        text: 'Reducing repetitive manual work so more time goes to analysis and judgement.',
      },
    ],
    chips: ['SQL', 'Power BI / Tableau', 'Dashboards', 'Automation'],
  },
  {
    step: '10',
    title: 'Business communication',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Numbers change nothing until someone acts on them. Communicating findings clearly to non-financial audiences is what makes an analyst influential.',
    points: [
      {
        label: 'Executive summaries',
        text: 'Leading with the conclusion and the recommendation, then the supporting detail for those who want it.',
      },
      {
        label: 'Presenting numbers',
        text: 'Explaining figures so a non-financial leader understands the story and the decision they face.',
      },
      {
        label: 'Storytelling with data',
        text: 'Building a clear narrative from the analysis rather than reciting every calculation.',
      },
      {
        label: 'Written memos',
        text: 'Crisp, well-structured writing, since a lot of finance work is delivered on the page.',
      },
    ],
    callout:
      'The gap between a good analyst and a trusted one is usually communication. A perfect model nobody understands changes nothing.',
    chips: ['Executive summaries', 'Presenting', 'Data storytelling', 'Memos'],
  },
  {
    step: '11',
    title: 'Business acumen & AI in finance',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'The best analysts understand the business behind the numbers, and more of them now use AI to work faster. Both make your judgement count for more.',
    points: [
      {
        label: 'Understanding the business',
        text: 'Knowing what drives revenue and cost in your industry, so your analysis reflects how the business really works.',
      },
      {
        label: 'Unit economics',
        text: 'The economics of a single customer or product, which is where many financial questions actually start.',
      },
      {
        label: 'AI in the workflow',
        text: 'Using AI to draft analysis, build formulas, and summarise documents, with careful checking of every number.',
      },
      {
        label: 'Verifying AI output',
        text: 'Treating AI as a fast assistant, not an authority, since a confident wrong number is worse than no number.',
      },
    ],
    callout:
      'AI can speed up the mechanics of analysis. It can’t understand the business, question the assumptions, or stand behind the recommendation for you.',
    chips: ['Business acumen', 'Unit economics', 'Industry context', 'AI for analysis', 'Verifying output'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need to be a maths genius to be a financial analyst?',
    a: 'No. The maths is mostly arithmetic, percentages, and clearly reasoned logic, not advanced mathematics. What matters far more is understanding accounting and finance concepts, careful attention to detail, and the judgement to interpret numbers honestly.',
  },
  {
    q: 'What’s the most important skill to build first?',
    a: 'Accounting fundamentals and Excel. Everything else, including modelling and valuation, rests on understanding how the financial statements connect and being able to work in a spreadsheet quickly and accurately. Those two are also the most commonly tested in interviews.',
  },
  {
    q: 'How long does it take to become a financial analyst?',
    a: 'Your background decides a lot here. Someone from a related background (accounting, economics, business) can move over faster, but the concepts and Excel skill are learnable with focused practice and a real model or two under your belt.',
  },
  {
    q: 'Do I need a finance degree or a certification like the CFA?',
    a: 'A finance or business background helps and some roles expect it, but it isn’t universal, and demonstrated skill matters a lot. Certifications like the CFA can help for certain investing and analysis roles, though they’re a serious commitment and not required to start. Judge them against the specific path you want.',
  },
  {
    q: 'What kinds of jobs does this lead to?',
    a: 'The skills here apply across financial planning and analysis, corporate finance, investment analysis, equity research, and strategy roles. The core of accounting, modelling, and communication transfers between them, so building it opens several doors rather than one.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Accounting, Excel, financial statement analysis, and modelling are the core. Valuation, data tools, and deeper corporate finance you deepen as your role demands, and the emphasis shifts a lot between, say, an FP&A role and an equity research one.',
  },
];

export default function FinancialAnalystRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Financial Analyst</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills financial analysts use on the job, from accounting and corporate
          finance through financial statement analysis, Excel, modelling, forecasting, variance analysis, valuation,
          data tools, communication, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Finance is learned by
          building models and reading real statements, so practise on actual companies as you go.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a model and a memo on a real company</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Show financial-analysis skill with a model you built and a recommendation you can defend. A worked analysis of a real, public company is the strongest thing you can bring to an interview.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Pick a public company, read its latest report, and build a simple three-statement model from the numbers.',
              'Add a forecast on clearly stated assumptions, then run a sensitivity on the ones that matter most.',
              'Do a basic valuation (a DCF or a comparables check) and note where your answer is most uncertain.',
              'Write a one-page memo: your view on the company, the key drivers, and the risks behind it.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Keep the workbook clean and be ready to walk through your assumptions. Interviewers care far more about
            your reasoning than about a fancy output.
          </p>
        </div>

        <RoadmapFaq items={FAQ_ITEMS} />
        <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

        {/* Bridge CTA into the paid Interview Ready product. */}
        <div className="panel mt-12 overflow-hidden p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-navy sm:text-2xl">
            Get a personalized plan for real interviews
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate">
            This page covers what to learn. When you’re ready to get hired, <strong className="text-ink">Interview
            Ready</strong> turns it into a personalized 30-day plan built around your resume and a specific target
            role: real practice in the right order (accounting, modelling, case studies, behavioural), a guided
            project track alongside it, and progress tracking the whole way. Start free.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:opacity-90"
            >
              Build my free plan
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/roadmap" className="text-sm font-medium text-primary hover:underline">
              Browse other roles
            </Link>
          </div>
        </div>

        {otherRoles.length > 0 && (
          <div className="mt-12">
            <h2 className="text-sm font-semibold text-navy">Other roles</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {otherRoles.map((r) => (
                <Link
                  key={r.slug}
                  href={`/roadmap/${r.slug}`}
                  className="rounded-full border border-hairline px-3 py-1.5 text-xs text-slate hover:border-primary hover:text-primary"
                >
                  {r.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
