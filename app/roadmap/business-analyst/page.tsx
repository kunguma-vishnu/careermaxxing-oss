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
  BriefcaseIcon,
  UserIcon,
  FileIcon,
  RouteIcon,
  ListIcon,
  GaugeIcon,
  ImageIcon,
  TuneIcon,
  RocketIcon,
  CheckIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Business Analyst" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'business-analyst';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Business Analyst: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a business analyst: domain understanding, requirements gathering and documentation, process modelling, data analysis and SQL, reporting, stakeholder communication, agile ways of working, and AI in analysis. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: what a business analyst does',
    icon: <BookIcon className={iconClass} />,
    summary:
      'A business analyst sits between the people with a problem and the people who build a solution. Start by understanding that bridge, because the role varies a lot by company.',
    points: [
      {
        label: 'The core of the role',
        text: 'Understanding a business need, defining what a solution must do, and making sure what gets built actually solves the problem.',
      },
      {
        label: 'What a BA is not',
        text: 'Not a note-taker or a ticket-writer. The value is in asking the right questions and turning fuzzy asks into clear, agreed requirements.',
      },
      {
        label: 'Where BAs work',
        text: 'IT and software, but also operations, finance, and strategy. The tools shift, the analytical thinking stays the same.',
      },
      {
        label: 'BA, product, and project roles',
        text: 'How the BA role overlaps with and differs from product managers and project managers, which matters when you apply.',
      },
    ],
    callout:
      'The BA role is defined more by a way of thinking than by a fixed toolset. People who can understand a problem deeply and communicate it clearly stay valuable across every industry.',
    chips: ['The BA role', 'Problem framing', 'Bridge role', 'Industry variations'],
  },
  {
    step: '02',
    title: 'Business & domain understanding',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'You can’t analyse a business you don’t understand. Domain knowledge is what turns a generic analyst into a trusted one.',
    points: [
      {
        label: 'How businesses operate',
        text: 'Core functions, how they make money, and how a change in one area ripples into others.',
      },
      {
        label: 'Business processes',
        text: 'Seeing work as processes with inputs, steps, and outputs, which is the lens most BA work runs through.',
      },
      {
        label: 'Metrics & KPIs',
        text: 'The measures a business actually cares about, so your analysis connects to outcomes leaders track.',
      },
      {
        label: 'Domain depth',
        text: 'Learning the specific field you work in (finance, healthcare, retail) so your recommendations reflect how it really works.',
      },
    ],
    chips: ['Business operations', 'Processes', 'Metrics & KPIs', 'Domain knowledge'],
  },
  {
    step: '03',
    title: 'Requirements gathering',
    icon: <UserIcon className={iconClass} />,
    summary:
      'The most important BA skill is drawing out what people actually need, which is often different from what they first ask for.',
    points: [
      {
        label: 'Elicitation techniques',
        text: 'Interviews, workshops, surveys, and observation, and knowing which fits a given situation.',
      },
      {
        label: 'Asking good questions',
        text: 'Open questions, probing for the why behind a request, and surfacing the assumptions nobody stated.',
      },
      {
        label: 'Functional vs non-functional',
        text: 'What a system must do versus how well it must do it (speed, security, reliability), because both matter.',
      },
      {
        label: 'Managing scope',
        text: 'Separating the essential from the nice-to-have early, before scope quietly balloons.',
      },
    ],
    callout:
      'People rarely hand you the real requirement. They describe a solution they imagined. The BA’s job is to get back to the underlying problem before anything gets built.',
    chips: ['Elicitation', 'Interviews & workshops', 'Functional vs non-functional', 'Scope management'],
  },
  {
    step: '04',
    title: 'Requirements documentation',
    icon: <FileIcon className={iconClass} />,
    summary:
      'A requirement that lives only in your head helps no one. Writing clearly and without ambiguity is a core BA skill.',
    points: [
      {
        label: 'Requirements documents',
        text: 'Business and functional requirements written so that a stakeholder, a developer, and a tester all read them the same way.',
      },
      {
        label: 'User stories & acceptance criteria',
        text: 'Breaking needs into clear, testable increments with explicit conditions for done, the common format on agile teams.',
      },
      {
        label: 'Use cases',
        text: 'Describing how a user and a system interact step by step to reach a goal, including the paths that go wrong.',
      },
      {
        label: 'Traceability',
        text: 'Linking each requirement back to a business need and forward to what was built, so nothing is lost or gold-plated.',
      },
    ],
    chips: ['BRD / FRD', 'User stories', 'Acceptance criteria', 'Use cases', 'Traceability'],
  },
  {
    step: '05',
    title: 'Process analysis & modelling',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Much of business analysis is understanding how work flows today and how it should flow instead. Modelling makes that visible and agreed.',
    points: [
      {
        label: 'As-is and to-be',
        text: 'Mapping the current process, spotting where it breaks or wastes effort, and designing the improved version.',
      },
      {
        label: 'Process notation',
        text: 'Flowcharts and BPMN to draw processes in a way everyone can read and check.',
      },
      {
        label: 'Finding improvements',
        text: 'Locating bottlenecks, duplicated work, and handoffs that cause delay, then proposing concrete change.',
      },
      {
        label: 'Root-cause analysis',
        text: 'Techniques like the five whys to get past symptoms to the actual cause of a problem.',
      },
    ],
    chips: ['As-is / to-be', 'Flowcharts', 'BPMN', 'Bottlenecks', 'Root-cause analysis'],
  },
  {
    step: '06',
    title: 'Data analysis & SQL',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Modern business analysts are expected to work with data, not only words. The ability to pull and interpret numbers makes your recommendations credible.',
    points: [
      {
        label: 'Spreadsheets',
        text: 'Formulas, pivot tables, and lookups to summarise and slice data, still the most-used analysis tool in business.',
      },
      {
        label: 'SQL basics',
        text: 'Querying a database directly with SELECT, joins, and aggregation, so you’re not dependent on someone else for every number.',
      },
      {
        label: 'Interpreting data',
        text: 'Reading trends and comparisons with a skeptical eye, and telling correlation apart from causation.',
      },
      {
        label: 'From data to insight',
        text: 'Turning a table of numbers into a clear finding a decision-maker can act on.',
      },
    ],
    chips: ['Spreadsheets', 'SQL', 'Pivot tables', 'Interpreting data', 'Insight'],
  },
  {
    step: '07',
    title: 'Reporting & data visualization',
    icon: <ImageIcon className={iconClass} />,
    summary:
      'A finding nobody can see clearly changes nothing. Presenting data well is part of the BA toolkit.',
    points: [
      {
        label: 'Choosing the right chart',
        text: 'Matching the visual to the question (comparison, trend, composition) rather than defaulting to whatever is easy.',
      },
      {
        label: 'Dashboards',
        text: 'Assembling metrics into a view stakeholders can read at a glance, often with a BI tool like Power BI or Tableau.',
      },
      {
        label: 'Clear reporting',
        text: 'Leading with the point, using honest visuals, and cutting decoration that doesn’t help the reader.',
      },
    ],
    chips: ['Chart selection', 'Dashboards', 'Power BI / Tableau', 'Clear reporting'],
  },
  {
    step: '08',
    title: 'Modelling & specification',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Beyond processes, a BA often models data and interfaces so a solution is specified precisely enough to build.',
    points: [
      {
        label: 'Data modelling basics',
        text: 'Entities, attributes, and relationships, enough to describe what data a system needs and how it connects.',
      },
      {
        label: 'Wireframes & mockups',
        text: 'Sketching screens and flows so stakeholders can react to something concrete before it’s built.',
      },
      {
        label: 'Gap analysis',
        text: 'Comparing where the business is with where it wants to be, and defining what closes the gap.',
      },
      {
        label: 'Business cases',
        text: 'Laying out the cost, benefit, and risk of a proposed change so leaders can decide with eyes open.',
      },
    ],
    chips: ['Data modelling', 'Wireframes', 'Gap analysis', 'Business case'],
  },
  {
    step: '09',
    title: 'Stakeholder management & communication',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'A BA gets things done through people they don’t manage. Communication and trust are the skills that make everything else land.',
    points: [
      {
        label: 'Managing stakeholders',
        text: 'Identifying who matters, understanding what each needs, and keeping them aligned as work progresses.',
      },
      {
        label: 'Facilitation',
        text: 'Running workshops and meetings that reach a real decision instead of drifting.',
      },
      {
        label: 'Handling conflict',
        text: 'Working through competing priorities and disagreements to a resolution people will support.',
      },
      {
        label: 'Presenting',
        text: 'Explaining findings and recommendations clearly to both technical and non-technical audiences.',
      },
    ],
    callout:
      'Two BAs can gather the same requirements and get very different results. The difference is usually communication and trust, not analytical technique.',
    chips: ['Stakeholder management', 'Facilitation', 'Conflict resolution', 'Presenting'],
  },
  {
    step: '10',
    title: 'Agile & ways of working',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Most BAs now work on agile teams. Understanding how modern delivery works lets you fit in and add value from day one.',
    points: [
      {
        label: 'Agile basics',
        text: 'How iterative delivery works (backlogs, sprints, and continuous refinement) and where a BA fits in it.',
      },
      {
        label: 'Backlog & refinement',
        text: 'Keeping requirements prioritised, refined, and ready so a team always has clear next work.',
      },
      {
        label: 'Working with product & dev',
        text: 'Collaborating with product managers, designers, and engineers rather than handing over a document and leaving.',
      },
      {
        label: 'User acceptance testing',
        text: 'Helping validate that what was built meets the requirements before it reaches real users.',
      },
    ],
    chips: ['Agile & scrum', 'Backlog', 'Refinement', 'UAT', 'Collaboration'],
  },
  {
    step: '11',
    title: 'AI & the modern analyst',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing analyst work and creating new projects to analyse. Understanding it is fast becoming part of the job.',
    points: [
      {
        label: 'AI in your workflow',
        text: 'Using AI to draft documentation, summarise research, and speed up data work, while you verify and own the result.',
      },
      {
        label: 'Analysing AI projects',
        text: 'Gathering requirements for AI features, which behave differently from deterministic software and need different expectations.',
      },
      {
        label: 'Data literacy',
        text: 'Enough understanding of data and models to ask sharp questions and spot where an AI initiative is over-promising.',
      },
    ],
    callout:
      'AI makes the core BA skills more valuable, not less. It can’t frame the right problem or explain it clearly for you.',
    chips: ['AI in the workflow', 'Requirements for AI', 'Data literacy', 'Responsible use'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need to know how to code to be a business analyst?',
    a: 'No. You need enough technical literacy to work with developers and, more often now, to query data with SQL, but you don’t write production code. The core skills are understanding problems, defining requirements, and communicating clearly.',
  },
  {
    q: 'What’s the difference between a business analyst and a product manager?',
    a: 'They overlap and the line varies by company. Broadly, product managers own what to build and why against a business strategy and are accountable for the outcome; business analysts focus on understanding needs and specifying requirements in detail, often within IT projects. The analytical and communication skills transfer between the two.',
  },
  {
    q: 'How long does it take to become a business analyst?',
    a: 'The quickest route usually starts in the job you already have. Many people move into BA roles from adjacent jobs (operations, support, QA, domain expertise) by taking on analysis work where they are, then moving over.',
  },
  {
    q: 'Do I need a specific degree or certification?',
    a: 'No specific degree is required. Certifications exist and can help pass some hiring filters, but demonstrated ability, a strong understanding of a domain, and clear communication carry more weight in interviews.',
  },
  {
    q: 'How much data analysis do I really need?',
    a: 'More than in the past. You don’t need to be a data scientist, but comfort with spreadsheets and basic SQL, plus the judgement to interpret numbers honestly, is now expected in most BA roles and makes your recommendations far more credible.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Requirements gathering, documentation, process analysis, and stakeholder communication are the core. Data modelling, deeper data analysis, and specific tools you deepen as your role demands, and the mix varies a lot by industry.',
  },
];

export default function BusinessAnalystRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Business Analyst</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills business analysts use on the job, from domain understanding and
          requirements gathering through documentation, process modelling, data analysis, reporting, stakeholder
          communication, agile ways of working, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Business analysis is learned
          by doing, so practise these on real or realistic problems, because judgement develops through actual work.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a requirements and analysis pack</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You can’t show business-analysis skill with a certificate alone. A worked example, a real or realistic
            problem taken from need to specification, is the most convincing thing you can bring to an interview.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Pick a business problem, interview a few people about it, and write up the real requirements you uncover.',
              'Map the current process as-is, then design an improved to-be version with the changes marked.',
              'Pull real or sample data on the problem and build a short dashboard that supports your recommendation.',
              'Write a one-page business case: the problem, your proposed solution, and the cost, benefit, and risk.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Write it up clearly and keep it. Being able to walk an interviewer through how you got from a vague ask
            to a clear specification is what the role is about.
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
            role: real practice in the right order (requirements, case studies, behavioural), a guided project track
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
