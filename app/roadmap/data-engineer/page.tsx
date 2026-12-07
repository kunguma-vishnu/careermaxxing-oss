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
  RouteIcon,
  TuneIcon,
  ZapIcon,
  GlobeIcon,
  CheckIcon,
  GaugeIcon,
  ShieldIcon,
  TrendingUpIcon,
  RocketIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Data Engineer" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'data-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Data Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a data engineer: programming, SQL and data modelling, warehousing, ETL and pipelines, distributed processing, streaming, cloud platforms, orchestration, data quality, governance, and AI data work. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Programming & software foundations',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Data engineering is software engineering applied to data. Before any platform, get comfortable writing real code and working like an engineer.',
    points: [
      {
        label: 'Python',
        text: 'The default language for data work. Learn data structures, control flow, error handling, and working with files and APIs.',
      },
      {
        label: 'Software engineering habits',
        text: 'Version control, testing, code review, and clean code. Pipelines are software, and they rot without these.',
      },
      {
        label: 'The command line & Linux',
        text: 'Processes, permissions, environment variables, and reading logs, because most data infrastructure runs on Linux.',
      },
      {
        label: 'How the web moves data',
        text: 'HTTP, APIs, and JSON, since a lot of a pipeline is pulling data from and pushing it to services.',
      },
    ],
    callout:
      'Data engineers who can only click through a UI hit a ceiling fast. The ones who can write, test, and debug real code are the ones who build systems that hold up.',
    chips: ['Python', 'Git & testing', 'Linux CLI', 'APIs & JSON', 'Clean code'],
  },
  {
    step: '02',
    title: 'Databases & SQL, deeply',
    icon: <ListIcon className={iconClass} />,
    summary:
      'SQL is the single most-used skill in data engineering. You will read and write it every day, so get good at it.',
    points: [
      {
        label: 'Core SQL',
        text: 'SELECT, joins, aggregation, grouping, and filtering to answer real questions from data.',
      },
      {
        label: 'Advanced SQL',
        text: 'Window functions, CTEs, subqueries, and set operations for the transformations pipelines actually need.',
      },
      {
        label: 'How databases work',
        text: 'Indexes, query plans, transactions, and why a query is slow, so you can make it fast.',
      },
      {
        label: 'Relational and beyond',
        text: 'Postgres and MySQL as the defaults, plus an awareness of NoSQL stores and when each fits.',
      },
    ],
    chips: ['Core SQL', 'Window functions', 'CTEs', 'Indexes & query plans', 'Transactions', 'Postgres / MySQL'],
  },
  {
    step: '03',
    title: 'Data modelling & warehousing',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'How you structure data decides whether analysis is fast and correct or slow and wrong. Modelling is a core data-engineering craft.',
    points: [
      {
        label: 'OLTP vs OLAP',
        text: 'The difference between systems built for transactions and systems built for analysis, and why they’re modelled differently.',
      },
      {
        label: 'Normalization vs dimensional',
        text: 'Normalised models for operational data, and dimensional models (star schemas, facts and dimensions) for analytics.',
      },
      {
        label: 'The data warehouse',
        text: 'What a warehouse is, how it differs from an operational database, and why analytics workloads live there.',
      },
      {
        label: 'Lakes and lakehouses',
        text: 'Data lakes for raw and semi-structured data, and the lakehouse pattern that blends lake and warehouse.',
      },
    ],
    callout:
      'A clean dimensional model saves every downstream analyst hours and prevents a class of wrong numbers. Time spent on modelling is rarely wasted.',
    chips: ['OLTP vs OLAP', 'Star schema', 'Facts & dimensions', 'Warehouse', 'Data lake', 'Lakehouse'],
  },
  {
    step: '04',
    title: 'ETL, ELT & building pipelines',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'The core of the job is moving data reliably from sources to where it’s useful. This is what a data engineer is paid to build.',
    points: [
      {
        label: 'Extract, transform, load',
        text: 'The stages of a pipeline, and the modern ELT shift where you load raw data first and transform it in the warehouse.',
      },
      {
        label: 'Batch pipelines',
        text: 'Scheduled jobs that process data in chunks, the workhorse pattern for most analytics.',
      },
      {
        label: 'Idempotency & reprocessing',
        text: 'Designing jobs so rerunning them is safe, and so you can backfill history without creating duplicates.',
      },
      {
        label: 'Incremental loads',
        text: 'Processing only what changed instead of everything, which is what keeps pipelines affordable at scale.',
      },
    ],
    chips: ['ETL vs ELT', 'Batch processing', 'Idempotency', 'Backfills', 'Incremental loads'],
  },
  {
    step: '05',
    title: 'Big data & distributed processing',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'Once data outgrows a single machine, you process it across many. Understanding distributed computing is the difference between a data engineer and someone who writes scripts.',
    points: [
      {
        label: 'Why distributed',
        text: 'What breaks when data no longer fits on one machine, and how splitting work across a cluster solves it.',
      },
      {
        label: 'Partitioning & shuffles',
        text: 'How data is split across nodes, and why moving it between them (the shuffle) is the expensive part.',
      },
      {
        label: 'The processing engines',
        text: 'Distributed engines like Spark, plus the older MapReduce ideas they build on, for large-scale transformation.',
      },
      {
        label: 'File formats',
        text: 'Columnar formats like Parquet and how partitioning and compression make large scans fast and cheap.',
      },
    ],
    chips: ['Distributed compute', 'Partitioning', 'Shuffles', 'Spark', 'Parquet', 'Compression'],
  },
  {
    step: '06',
    title: 'Streaming & real-time data',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Not all data can wait for the nightly batch. Streaming handles events as they happen, and more and more teams need it.',
    points: [
      {
        label: 'Batch vs streaming',
        text: 'When periodic batch jobs are enough, and when a use case needs data processed within seconds.',
      },
      {
        label: 'Event streaming',
        text: 'Message brokers and logs like Kafka that carry events between systems reliably and in order.',
      },
      {
        label: 'Stream processing',
        text: 'Transforming and aggregating data in motion, including windows and handling late-arriving events.',
      },
      {
        label: 'Delivery guarantees',
        text: 'At-least-once, at-most-once, and exactly-once, and why the guarantee you choose shapes the whole design.',
      },
    ],
    callout:
      'Streaming is powerful but adds real operational complexity. Reach for it when the business needs fresh data, not because it sounds impressive.',
    chips: ['Batch vs streaming', 'Kafka', 'Event logs', 'Windowing', 'Exactly-once'],
  },
  {
    step: '07',
    title: 'Cloud data platforms',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'Almost all data engineering now happens in the cloud. Learn the building blocks rather than memorising one vendor’s buttons.',
    points: [
      {
        label: 'Object storage',
        text: 'Cheap, durable storage (S3 and its peers) that acts as the foundation of most data lakes.',
      },
      {
        label: 'Cloud warehouses',
        text: 'Managed analytics warehouses like Snowflake, BigQuery, and Redshift that separate storage from compute.',
      },
      {
        label: 'Managed services',
        text: 'How cloud platforms provide pipelines, streaming, and orchestration so you run less infrastructure yourself.',
      },
      {
        label: 'Cost awareness',
        text: 'Cloud data costs scale with what you scan and store, so designing for cost is part of the engineering.',
      },
    ],
    chips: ['Object storage', 'Snowflake / BigQuery / Redshift', 'Storage vs compute', 'Managed services', 'Cost control'],
  },
  {
    step: '08',
    title: 'Orchestration & workflow management',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Real data platforms run hundreds of interdependent jobs. Orchestration is how you schedule them, order them, and recover when one fails.',
    points: [
      {
        label: 'DAGs',
        text: 'Modelling pipelines as directed graphs of tasks with clear dependencies, so the right things run in the right order.',
      },
      {
        label: 'Scheduling & triggers',
        text: 'Running jobs on a schedule or in response to events, and handling dependencies between them.',
      },
      {
        label: 'Retries & recovery',
        text: 'Automatic retries, alerting on failure, and re-running just the failed part rather than everything.',
      },
      {
        label: 'Orchestrators',
        text: 'Tools like Airflow and its peers that manage all of this, plus the concepts that apply whichever you use.',
      },
    ],
    chips: ['DAGs', 'Scheduling', 'Dependencies', 'Retries', 'Airflow & peers'],
  },
  {
    step: '09',
    title: 'Data quality, testing & observability',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'A pipeline that runs but produces wrong data is worse than one that fails loudly. Trust in the data is the real product.',
    points: [
      {
        label: 'Testing data',
        text: 'Validating schemas, ranges, uniqueness, and freshness, and catching bad data before it reaches a dashboard.',
      },
      {
        label: 'Data contracts',
        text: 'Agreements with upstream teams about the shape and meaning of data, so a source change doesn’t silently break you.',
      },
      {
        label: 'Lineage',
        text: 'Tracing where a number came from and what feeds it, which is essential for debugging and trust.',
      },
      {
        label: 'Observability',
        text: 'Monitoring freshness, volume, and quality so you find out about a problem before a stakeholder does.',
      },
    ],
    callout:
      'The fastest way to lose a data team’s credibility is a wrong number in an executive report. Quality checks are not optional polish; they’re the job.',
    chips: ['Data validation', 'Data contracts', 'Lineage', 'Freshness monitoring', 'Alerting'],
  },
  {
    step: '10',
    title: 'Reliability, scaling & governance',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'As a platform grows, keeping it reliable, affordable, and compliant becomes the harder half of the job.',
    points: [
      {
        label: 'Reliability',
        text: 'SLAs on freshness and uptime, graceful failure, and pipelines that recover on their own where possible.',
      },
      {
        label: 'Performance & cost',
        text: 'Partitioning, pruning, and right-sizing compute so pipelines stay fast without an unbounded bill.',
      },
      {
        label: 'Security & privacy',
        text: 'Access control, encryption, and handling personal data carefully, because you often hold the whole company’s data.',
      },
      {
        label: 'Governance',
        text: 'Cataloguing, ownership, and compliance so data is discoverable and used responsibly.',
      },
    ],
    chips: ['SLAs', 'Performance tuning', 'Cost control', 'Access control', 'PII', 'Governance'],
  },
  {
    step: '11',
    title: 'Data engineering for AI & ML',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI and ML run on data, and data engineers now build a lot of the plumbing behind them. This is a fast-growing part of the role.',
    points: [
      {
        label: 'Data for machine learning',
        text: 'Preparing clean, reliable training and feature data, since model quality is capped by data quality.',
      },
      {
        label: 'Feature stores',
        text: 'Serving consistent features to both training and production so models see the same data in both.',
      },
      {
        label: 'Data for LLM apps',
        text: 'Building the retrieval pipelines behind AI features: chunking, embedding, and loading data into vector stores.',
      },
      {
        label: 'Using AI tools',
        text: 'AI assistants speed up writing SQL, transformations, and tests, but you own reviewing what ships.',
      },
    ],
    callout:
      'The fundamentals in this roadmap matter more as AI grows, not less. Every AI system depends on reliable pipelines and clean data.',
    chips: ['ML data prep', 'Feature stores', 'Vector stores', 'Retrieval pipelines', 'AI tooling'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between a data engineer, a data analyst, and a data scientist?',
    a: 'Roughly: data engineers build and maintain the pipelines and platforms that make data available and trustworthy; data analysts query that data to answer business questions; data scientists build models and run experiments. Data engineering is the most software-heavy of the three, which is why programming and systems skills sit at the centre of it.',
  },
  {
    q: 'Do I need to be a strong programmer?',
    a: 'Yes, more than for most data roles. Data engineering is software engineering applied to data, so real coding, testing, and debugging ability is the foundation. If you enjoy building reliable systems, that instinct matters more here than deep statistics.',
  },
  {
    q: 'How long does it take to become a data engineer?',
    a: 'Your starting point decides most of it. Someone with a software or analytics background can move over faster than someone starting from zero programming. Building a real end-to-end pipeline speeds it up.',
  },
  {
    q: 'Do I need to learn every tool on this roadmap?',
    a: 'No. SQL, Python, data modelling, and pipeline building are the non-negotiable core. Streaming, specific cloud warehouses, and orchestration tools you pick up as roles demand them, and the concepts transfer across whichever vendor a company uses.',
  },
  {
    q: 'Do I need a computer science degree?',
    a: 'No, though the systems and programming fundamentals a CS background provides do help. Plenty of data engineers come from analytics, software, or self-taught paths. A portfolio with a real, documented pipeline carries a lot of weight.',
  },
  {
    q: 'Is data engineering just ETL?',
    a: 'ETL and ELT are the core, but the role is broader: data modelling, distributed processing, reliability, cost, quality, and more and more the data plumbing behind AI. The judgement of how to design a system that stays correct and affordable at scale is what makes it engineering.',
  },
];

export default function DataEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Data Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills data engineers use on the job, from programming and SQL through
          data modelling, warehousing, pipelines, distributed processing, streaming, cloud platforms, orchestration,
          quality, and the data work behind AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Aim for working competence
          and build real pipelines as you go, because these skills only click once you’ve moved real data with them.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a real end-to-end pipeline</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            A pipeline that runs is the best proof of data-engineering skill. Make a project that ingests, transforms, and serves real data the centrepiece of your portfolio, because interviewers will dig into it.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Pull data from a public API on a schedule, load it to a warehouse, and model it into clean analytics tables.',
              'Build the same pipeline as batch first, then add an incremental load so it only processes what changed.',
              'Add data-quality tests and a freshness check, and make one job fail on purpose to prove the alerting works.',
              'Orchestrate several dependent jobs as a DAG, and document the schema and design decisions you made.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Put it on GitHub with a README that explains the architecture, the schema, and the trade-offs. Being
            able to walk through why you designed it that way is what interviewers dig into.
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
            role: real practice in the right order (SQL, data modelling, system design, behavioural), a guided
            Build-a-Project track alongside it, and progress tracking the whole way. Start free.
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
