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
  ListIcon,
  GaugeIcon,
  TuneIcon,
  ImageIcon,
  BriefcaseIcon,
  SparkIcon,
  TrendingUpIcon,
  RouteIcon,
  RocketIcon,
  CheckIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Data Analyst" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'data-analyst';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Data Analyst: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a data analyst: spreadsheets, SQL, statistics, data cleaning, visualization, business understanding, storytelling, a programming language, experimentation, and AI-assisted analysis. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: how analysts think',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Data analysis is a way of thinking before it’s a set of tools. Start with what the job actually is: turning messy data into decisions someone acts on.',
    points: [
      {
        label: 'The analysis lifecycle',
        text: 'Question, gather, clean, analyse, visualise, communicate. Almost every project follows this loop.',
      },
      {
        label: 'Asking the right question',
        text: 'The most valuable skill: translating a vague business ask into a precise, answerable question. A perfect answer to the wrong question is worthless.',
      },
      {
        label: 'Analytical reasoning',
        text: 'Thinking in comparisons, trends, and segments, and staying skeptical of a number until you understand how it was produced.',
      },
      {
        label: 'Types of analysis',
        text: 'Descriptive (what happened), diagnostic (why), predictive (what might), and prescriptive (what to do), and knowing which one a question needs.',
      },
    ],
    callout:
      'Tools change; the reasoning doesn’t. Analysts who can frame a question and interrogate a number stay valuable regardless of which software is fashionable.',
    chips: ['Analysis lifecycle', 'Framing questions', 'Analytical reasoning', 'Descriptive vs diagnostic', 'Skepticism'],
  },
  {
    step: '02',
    title: 'Spreadsheets: Excel & Google Sheets',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Spreadsheets are still the most-used analysis tool in the world. Strong spreadsheet skill sets you apart. It isn’t a beginner’s crutch.',
    points: [
      {
        label: 'Formulas & functions',
        text: 'Lookups, conditional logic, aggregation, and text and date functions: the workhorses of everyday analysis.',
      },
      {
        label: 'Pivot tables',
        text: 'Summarising and slicing data quickly, often the fastest path from raw rows to an answer.',
      },
      {
        label: 'Cleaning in spreadsheets',
        text: 'Deduplicating, splitting and combining columns, and fixing inconsistent data by hand when that’s the right tool.',
      },
      {
        label: 'Charts',
        text: 'Building clear charts directly, and knowing a spreadsheet’s limits so you graduate to SQL and BI tools at the right time.',
      },
    ],
    chips: ['Formulas', 'Lookups', 'Pivot tables', 'Conditional logic', 'Data cleaning', 'Charts'],
  },
  {
    step: '03',
    title: 'SQL: the core analyst skill',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'SQL is the single most important technical skill for a data analyst. Almost all real business data lives in databases, and SQL is how you get it.',
    points: [
      {
        label: 'Querying fundamentals',
        text: 'SELECT, WHERE, ORDER BY, and filtering, to retrieve exactly the rows you need.',
      },
      {
        label: 'Joins',
        text: 'Combining data across tables. This is the concept that makes real analysis possible, since business data is spread across many tables.',
      },
      {
        label: 'Aggregation & grouping',
        text: 'GROUP BY, aggregate functions, and HAVING to summarise data into metrics.',
      },
      {
        label: 'Advanced querying',
        text: 'Subqueries, CTEs, and window functions for running totals, rankings, and period-over-period comparisons.',
      },
    ],
    callout:
      'If you learn one technical skill deeply, make it SQL. It’s the most requested skill in data-analyst roles and it transfers across every database and BI tool.',
    chips: ['SELECT & filtering', 'Joins', 'GROUP BY & aggregates', 'Subqueries & CTEs', 'Window functions'],
  },
  {
    step: '04',
    title: 'Statistics & analytical reasoning',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Statistics is the difference between real analysis and pulling numbers. You don’t need a maths degree. You need the practical concepts that stop you from drawing wrong conclusions.',
    points: [
      {
        label: 'Descriptive statistics',
        text: 'Mean, median, spread, and distributions, and why the median often tells the truer story than the average.',
      },
      {
        label: 'Correlation vs causation',
        text: 'The single most important idea in analysis: two things moving together doesn’t mean one causes the other.',
      },
      {
        label: 'Sampling & bias',
        text: 'How data is collected shapes what it can tell you: survivorship bias, selection bias, and unrepresentative samples.',
      },
      {
        label: 'Significance, carefully',
        text: 'The idea of statistical significance and confidence, enough to avoid over-reading noise as a real signal.',
      },
    ],
    chips: ['Descriptive stats', 'Distributions', 'Correlation vs causation', 'Sampling & bias', 'Significance'],
  },
  {
    step: '05',
    title: 'Data cleaning & preparation',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Analysts spend a large share of their time cleaning data, and the quality of that work sets a ceiling on every conclusion that follows.',
    points: [
      {
        label: 'Messy real-world data',
        text: 'Inconsistent formats, duplicates, typos, and mixed types: what real data always looks like before it’s useful.',
      },
      {
        label: 'Missing values',
        text: 'Spotting missing data and deciding how to handle it (drop, fill, flag) without distorting the result.',
      },
      {
        label: 'Types & consistency',
        text: 'Getting dates, numbers, and categories into consistent, correct types so analysis behaves.',
      },
      {
        label: 'Validation',
        text: 'Sanity-checking totals and ranges to catch errors before they become wrong conclusions.',
      },
    ],
    callout:
      '“Garbage in, garbage out” is the analyst’s law. A beautiful dashboard built on dirty data is worse than no dashboard, because it’s confidently wrong.',
    chips: ['Messy data', 'Deduplication', 'Missing values', 'Type consistency', 'Validation'],
  },
  {
    step: '06',
    title: 'Data visualization',
    icon: <ImageIcon className={iconClass} />,
    summary:
      'A chart is how most people will ever experience your analysis. Choosing and designing visuals well is a skill that lasts: the tools change, the principles don’t.',
    points: [
      {
        label: 'Choosing the right chart',
        text: 'Matching chart type to the question (comparison, trend, distribution, composition, relationship) instead of defaulting to a pie.',
      },
      {
        label: 'Design principles',
        text: 'Clarity over decoration, honest axes, meaningful colour, and removing everything that doesn’t help the reader.',
      },
      {
        label: 'Dashboards',
        text: 'Assembling visuals into a coherent view that answers a set of questions at a glance, with BI tools like Tableau, Power BI, or Looker.',
      },
      {
        label: 'Interactivity',
        text: 'Filters and drill-downs that let stakeholders explore without needing you for every question.',
      },
    ],
    chips: ['Chart selection', 'Design principles', 'Dashboards', 'Tableau / Power BI / Looker', 'Interactivity'],
  },
  {
    step: '07',
    title: 'Business & domain understanding',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'The best analysts understand the business as well as the data. Context is what turns a query result into a recommendation someone acts on.',
    points: [
      {
        label: 'Metrics & KPIs',
        text: 'What the key business metrics are, how they’re defined, and how they connect: revenue, retention, conversion, and the like.',
      },
      {
        label: 'Unit economics',
        text: 'The basic economics of the business: what drives cost and value, and how a metric moves the bottom line.',
      },
      {
        label: 'Domain knowledge',
        text: 'Learning the specific field you work in (e-commerce, finance, healthcare) so your analysis reflects how it actually operates.',
      },
    ],
    chips: ['Metrics & KPIs', 'Unit economics', 'Funnels', 'Domain knowledge'],
  },
  {
    step: '08',
    title: 'Storytelling & communication',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'An insight nobody understands or acts on is wasted. Communicating findings clearly and persuasively to non-technical people is what makes an analyst influential.',
    points: [
      {
        label: 'Narrative structure',
        text: 'Leading with the “so what”, then supporting it, rather than walking through every query you ran.',
      },
      {
        label: 'Presenting to stakeholders',
        text: 'Tailoring depth and language to the audience, and answering the decision they actually face.',
      },
      {
        label: 'Written communication',
        text: 'Crisp summaries, clear recommendations, and captions that make a chart’s point explicit.',
      },
      {
        label: 'Honesty about uncertainty',
        text: 'Being clear about caveats and confidence so decisions rest on an honest picture.',
      },
    ],
    callout:
      'The gap between a good analyst and a great one is usually communication, not technical depth. The insight only matters if it changes a decision.',
    chips: ['Narrative', 'Stakeholder communication', 'Executive summaries', 'Data storytelling', 'Uncertainty'],
  },
  {
    step: '09',
    title: 'A programming language: Python or R',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Beyond spreadsheets and SQL, a programming language opens up bigger data, automation, and repeatable analysis. Python (with dataframes) is the common default; R is strong in stats-heavy fields.',
    points: [
      {
        label: 'Language basics',
        text: 'Variables, control flow, and functions, enough to manipulate data programmatically.',
      },
      {
        label: 'Dataframes',
        text: 'Loading, cleaning, transforming, and aggregating data in a dataframe library, the analyst’s power tool beyond the spreadsheet.',
      },
      {
        label: 'Automation & reproducibility',
        text: 'Turning a one-off analysis into a repeatable script or notebook others can rerun and trust.',
      },
      {
        label: 'Charting in code',
        text: 'Producing visualisations programmatically for analyses too large or repetitive for a BI tool.',
      },
    ],
    chips: ['Python or R', 'Dataframes', 'Data wrangling', 'Notebooks', 'Reproducibility'],
  },
  {
    step: '10',
    title: 'Experimentation & A/B testing basics',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Analysts are often asked to help run and read experiments. Understanding the basics keeps a team from shipping changes on the strength of noise.',
    points: [
      {
        label: 'Hypotheses',
        text: 'Framing a clear, testable hypothesis before looking at results, rather than fishing for a story afterward.',
      },
      {
        label: 'Control vs treatment',
        text: 'Why comparison groups matter and how randomisation isolates the effect of a change.',
      },
      {
        label: 'Reading results honestly',
        text: 'Significance, sample size, and the traps (peeking, multiple comparisons) that produce false wins.',
      },
    ],
    chips: ['Hypotheses', 'Control vs treatment', 'A/B testing', 'Sample size', 'Reading results'],
  },
  {
    step: '11',
    title: 'How data is stored: modelling & warehousing',
    icon: <ListIcon className={iconClass} />,
    summary:
      'A little understanding of where your data comes from makes you faster and more self-sufficient, and it’s the bridge toward analytics-engineering work if you want it.',
    points: [
      {
        label: 'Databases & warehouses',
        text: 'The difference between operational databases and analytics warehouses, and why analysts mostly query the latter.',
      },
      {
        label: 'Data models',
        text: 'Tables, keys, and the idea of fact and dimension tables (the star schema) that structure most analytics data.',
      },
      {
        label: 'ETL awareness',
        text: 'How raw data becomes clean, queryable tables, enough to know where numbers come from and where they can go wrong.',
      },
    ],
    chips: ['Databases vs warehouses', 'Fact & dimension tables', 'Star schema', 'ETL awareness', 'Data lineage'],
  },
  {
    step: '12',
    title: 'AI-assisted analysis',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing analyst work, helping write queries, summarise findings, and explore data faster. Used well it saves hours. Used carelessly it produces confident nonsense.',
    points: [
      {
        label: 'AI for querying & code',
        text: 'Using AI to draft SQL, write dataframe code, and explain unfamiliar data, with your review, since it can get joins and logic subtly wrong.',
      },
      {
        label: 'Summarising & exploring',
        text: 'Accelerating first-pass exploration and narrative drafts, while you verify every number against the source.',
      },
      {
        label: 'Judgement stays human',
        text: 'AI can compute, but framing the question, checking the data, and standing behind the conclusion remain yours.',
      },
    ],
    callout:
      'AI makes the mechanical parts faster. It can’t ask the right question, pick the data to trust, or own the recommendation. That part is still you.',
    chips: ['AI-drafted SQL', 'Summarisation', 'Verifying output', 'Analytical judgement'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need to be good at maths to be a data analyst?',
    a: 'You need practical, applied statistics (averages, distributions, correlation vs causation, sampling, and enough about significance to avoid over-reading noise) far more than advanced or theoretical maths. Most day-to-day analysis is careful reasoning about data, not heavy computation.',
  },
  {
    q: 'What’s the most important skill to learn first?',
    a: 'SQL. It’s the most requested technical skill in data-analyst roles because nearly all business data lives in databases. Spreadsheets and clear communication matter enormously too, but if you’re prioritising one technical skill, make it SQL.',
  },
  {
    q: 'How long does it take to become a data analyst?',
    a: 'Months, not weeks, for most people. With focused effort on SQL, spreadsheets, statistics, and visualization, plus a couple of end-to-end analysis projects, many people reach entry-level readiness in a matter of months. The exact time varies widely by background.',
  },
  {
    q: 'Do I need a degree or a specific certification?',
    a: 'No specific degree is required, and this field is strongly portfolio-driven. Analyses you’ve done yourself, with a clear write-up, carry more weight than most certificates. A degree or certification can help pass some hiring filters, but demonstrated ability is what interviews test.',
  },
  {
    q: 'Do I need to learn Python or R?',
    a: 'Not to start. You can get a long way and land roles with strong SQL, spreadsheets, statistics, and a BI tool. A programming language becomes valuable as you handle bigger data, automate repetitive work, and move toward more technical or analytics-engineering roles.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. SQL, spreadsheets, statistics, data cleaning, visualization, and communication are the core. Experimentation, a programming language, and data-warehousing awareness you deepen as your role demands. Nobody is equally strong across all of it.',
  },
];

export default function DataAnalystRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Data Analyst</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills data analysts use on the job, from spreadsheets and SQL through
          statistics, data cleaning, visualization, business understanding, storytelling, a programming language,
          and AI-assisted analysis. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Aim for working competence
          and analyse real data as you go, because the technical skills only click once you’ve used them to answer
          an actual question.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Do a real end-to-end analysis</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            The best proof that you can analyse data is an analysis you did yourself. One complete project, from a messy dataset to a clear recommendation, should be the centrepiece of your portfolio. Interviewers will dig into it.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Take a public dataset, clean it, query it with SQL, and build a dashboard that answers a real question.',
              'Write a short business narrative: the question, what you found, and what you’d recommend.',
              'Analyse something you personally care about, because your own data makes for a more convincing story.',
              'Reproduce a company metric (e.g. monthly active users, conversion) from raw data end to end.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Publish it: a dashboard link plus a written narrative of your reasoning. The write-up matters as much as
            the chart, because it shows how you think, which is what a hiring manager is really buying.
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
            role: real practice in the right order (SQL, case studies, behavioural), a guided project track
            alongside it, and progress tracking the whole way. Start free.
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
