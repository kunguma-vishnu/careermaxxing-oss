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
  UserIcon,
  SparkIcon,
  TargetIcon,
  FileIcon,
  RouteIcon,
  GaugeIcon,
  TrendingUpIcon,
  RocketIcon,
  BriefcaseIcon,
  CheckIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Product Manager" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'product-manager';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Product Manager: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a product manager: product sense, user research, discovery, prioritization, strategy, specs, working with engineering, metrics, experimentation, go-to-market, stakeholder influence, and AI in product. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: what a PM actually does',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Product management is one of the most misunderstood roles. Start by understanding what it really is (and isn’t), because the job varies enormously by company.',
    points: [
      {
        label: 'The core of the role',
        text: 'A PM is responsible for the outcome of a product: figuring out what to build, why, and in what order, then getting it shipped through others, without authority over them.',
      },
      {
        label: 'What a PM is not',
        text: 'Not a “mini-CEO”, not the boss of engineers, and not a project manager or ticket-writer. Influence and judgement, not command.',
      },
      {
        label: 'How the role varies',
        text: 'PM at a startup vs big tech, B2B vs consumer, growth vs platform. The title hides very different day-to-day jobs.',
      },
      {
        label: 'The PM triad',
        text: 'Working as a trio with engineering and design, each owning their craft. This is the healthiest model for building product.',
      },
    ],
    callout:
      'PM is a role you grow into, often from engineering, design, analytics, marketing, or a domain. There’s no single path in, which is why showing product thinking matters more than a specific background.',
    chips: ['The PM role', 'Outcomes over output', 'Influence without authority', 'PM triad', 'Role variations'],
  },
  {
    step: '02',
    title: 'Product sense & user empathy',
    icon: <UserIcon className={iconClass} />,
    summary:
      'Product sense, a feel for what makes a product good and what users really need, is the core of the craft. It’s learnable through deliberate practice.',
    points: [
      {
        label: 'User problems, not features',
        text: 'Falling in love with the problem, not a solution. Features are bets on a problem being real and worth solving.',
      },
      {
        label: 'Jobs to be done',
        text: 'Understanding what “job” a user hires your product to do, a lens that keeps working for spotting real needs.',
      },
      {
        label: 'Empathy in practice',
        text: 'Getting close to users, watching them struggle, and separating what they say from what they do.',
      },
      {
        label: 'Critiquing products',
        text: 'Analysing products you use, why choices were made and what you’d change, to build the muscle.',
      },
    ],
    chips: ['Product sense', 'User problems', 'Jobs to be done', 'User empathy', 'Product critique'],
  },
  {
    step: '03',
    title: 'Discovery & validation',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Building the wrong thing well is the most expensive mistake in product. Discovery is how you reduce that risk before engineering invests.',
    points: [
      {
        label: 'Customer interviews',
        text: 'Talking to users to understand problems: asking about their world, not pitching your idea, and avoiding leading questions.',
      },
      {
        label: 'Problem validation',
        text: 'Confirming a problem is real, frequent, and painful enough that people want it solved before you build.',
      },
      {
        label: 'Opportunity assessment',
        text: 'Sizing whether an opportunity is worth pursuing, weighing demand, fit, and effort, before committing.',
      },
      {
        label: 'Assumptions & risk',
        text: 'Naming your riskiest assumptions and testing the cheapest one first, rather than building the whole thing on faith.',
      },
    ],
    callout:
      'Continuous discovery, talking to users every week rather than only at kickoff, is the difference between teams that build the right thing and teams that ship features nobody wanted.',
    chips: ['Customer interviews', 'Problem validation', 'Opportunity assessment', 'Riskiest assumptions', 'Discovery cadence'],
  },
  {
    step: '04',
    title: 'Prioritization & strategy',
    icon: <TargetIcon className={iconClass} />,
    summary:
      'A PM’s scarcest resource is the team’s time. Deciding what to do, and harder still what not to do, is where a PM adds or destroys the most value.',
    points: [
      {
        label: 'Prioritisation frameworks',
        text: 'RICE, impact/effort, MoSCoW, and others as thinking tools. They’re useful for structuring a decision, not for outsourcing judgement.',
      },
      {
        label: 'Roadmaps',
        text: 'Communicating direction and sequencing without over-promising exact dates. Outcome-oriented, not a feature-factory list.',
      },
      {
        label: 'Strategy & vision',
        text: 'A clear vision and a strategy that connects daily work to it, so trade-offs have a north star.',
      },
      {
        label: 'Saying no',
        text: 'Declining good ideas to protect focus. This is the discipline that makes a strategy real.',
      },
    ],
    chips: ['Prioritisation frameworks', 'Roadmaps', 'Strategy', 'Vision', 'Trade-offs', 'Saying no'],
  },
  {
    step: '05',
    title: 'Writing, specs & communication',
    icon: <FileIcon className={iconClass} />,
    summary:
      'PMs write constantly, and clear writing is clear thinking. Communicating what to build, and why, precisely is a foundational skill.',
    points: [
      {
        label: 'Product requirements',
        text: 'PRDs and specs that capture the problem, the solution, the why, and what’s explicitly out of scope.',
      },
      {
        label: 'User stories & acceptance criteria',
        text: 'Breaking work into clear, testable increments the team can build and verify.',
      },
      {
        label: 'Crisp writing',
        text: 'Leading with the point, cutting fluff, and writing so a busy reader gets it in one pass.',
      },
      {
        label: 'Documenting decisions',
        text: 'Recording what was decided and why, so context survives beyond the meeting.',
      },
    ],
    chips: ['PRDs', 'User stories', 'Acceptance criteria', 'Clear writing', 'Decision docs'],
  },
  {
    step: '06',
    title: 'Working with engineering & design',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'PMs ship through a team they don’t manage. How you collaborate with engineers and designers determines whether good ideas become real, well-built products.',
    points: [
      {
        label: 'Agile ways of working',
        text: 'How modern teams plan and ship (backlogs, sprints or iterations, stand-ups) as a means to flow, not a ritual to obey.',
      },
      {
        label: 'Backlog & sprint management',
        text: 'Keeping work prioritised, refined, and ready so the team always has clear, valuable next steps.',
      },
      {
        label: 'Healthy collaboration',
        text: 'Bringing engineers and designers in early, respecting their craft, and deciding together rather than dictating.',
      },
      {
        label: 'Technical literacy',
        text: 'Enough understanding of how software is built to have credible conversations and make sound trade-offs. No coding required.',
      },
    ],
    chips: ['Agile', 'Backlog management', 'Sprints', 'Collaboration', 'Technical literacy'],
  },
  {
    step: '07',
    title: 'Metrics & analytics',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'If you can’t measure whether the product is working, you’re guessing. Data literacy is now core to the PM role.',
    points: [
      {
        label: 'Choosing the right metrics',
        text: 'A north-star metric and supporting metrics that reflect real value, while avoiding vanity metrics that flatter but don’t inform.',
      },
      {
        label: 'Funnels & cohorts',
        text: 'Understanding where users drop off and how behaviour differs across groups and over time.',
      },
      {
        label: 'Instrumentation',
        text: 'Knowing what to track and ensuring it’s captured, so the data you need exists when you need it.',
      },
      {
        label: 'Reading data honestly',
        text: 'Interpreting metrics with skepticism: correlation vs causation, seasonality, and sample size.',
      },
    ],
    callout:
      'Beware the metric that goes up while the product gets worse. Good PMs pair quantitative data with qualitative insight, because numbers tell you what, not why.',
    chips: ['North-star metric', 'Funnels', 'Cohorts', 'Instrumentation', 'Analytics', 'Reading data'],
  },
  {
    step: '08',
    title: 'Experimentation',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Rather than argue about what will work, good product teams test. Understanding experimentation lets a PM make evidence-based bets.',
    points: [
      {
        label: 'Hypotheses',
        text: 'Framing a clear, testable prediction (what change, what effect, on which metric) before running anything.',
      },
      {
        label: 'A/B testing',
        text: 'Control vs treatment, randomisation, and how experiments isolate the impact of a change.',
      },
      {
        label: 'Reading results with care',
        text: 'Significance, sample size, and the traps (peeking, cherry-picking) that manufacture false wins.',
      },
      {
        label: 'When not to experiment',
        text: 'Recognising when traffic is too low or the decision too foundational for an A/B test to answer.',
      },
    ],
    chips: ['Hypotheses', 'A/B testing', 'Control vs treatment', 'Significance', 'Experiment limits'],
  },
  {
    step: '09',
    title: 'Go-to-market & the product lifecycle',
    icon: <RocketIcon className={iconClass} />,
    summary:
      'Building a feature is half the job; getting it adopted is the other half. PMs shepherd products through launch and their whole lifecycle.',
    points: [
      {
        label: 'Launches',
        text: 'Planning and coordinating a launch: readiness, rollout, and working with marketing, sales, and support.',
      },
      {
        label: 'Positioning & messaging',
        text: 'Articulating what the product does and for whom, so the right users understand why it matters.',
      },
      {
        label: 'Adoption & iteration',
        text: 'Driving usage after launch and iterating based on what real users do, not only what they said in discovery.',
      },
      {
        label: 'Lifecycle thinking',
        text: 'Managing a product from launch through growth, maturity, and eventual sunset decisions.',
      },
    ],
    chips: ['Launches', 'Positioning', 'Adoption', 'Cross-functional GTM', 'Lifecycle'],
  },
  {
    step: '10',
    title: 'Stakeholder management & influence',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'PMs get things done through people they don’t control: executives, peers, and partner teams. Senior PMs get most of their work done through influence and alignment.',
    points: [
      {
        label: 'Leading without authority',
        text: 'Building trust, framing decisions around shared goals, and getting buy-in rather than issuing orders.',
      },
      {
        label: 'Managing up',
        text: 'Keeping leadership informed and aligned, escalating well, and negotiating scope and expectations.',
      },
      {
        label: 'Alignment',
        text: 'Getting many teams pointed the same way, often the real bottleneck on large initiatives.',
      },
      {
        label: 'Handling conflict',
        text: 'Working through disagreement constructively and making the call when consensus won’t come.',
      },
    ],
    callout:
      'As you become senior, the job shifts from managing a product to aligning an organisation around it. Communication and trust, not frameworks, are what scale.',
    chips: ['Influence', 'Managing up', 'Alignment', 'Negotiation', 'Conflict resolution'],
  },
  {
    step: '11',
    title: 'Business & commercial acumen',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Product decisions are business decisions. Understanding how the company makes money makes your trade-offs sharper and your case to leadership stronger.',
    points: [
      {
        label: 'Business models',
        text: 'How the product actually makes money and what levers move revenue and cost.',
      },
      {
        label: 'Unit economics',
        text: 'The economics of acquiring and serving a customer, and how a product change flows to the bottom line.',
      },
      {
        label: 'Market & competition',
        text: 'Understanding the market, competitors, and where the product can win.',
      },
      {
        label: 'Pricing basics',
        text: 'A working grasp of how pricing and packaging shape adoption and revenue.',
      },
    ],
    chips: ['Business models', 'Unit economics', 'Market analysis', 'Competition', 'Pricing'],
  },
  {
    step: '12',
    title: 'AI & product',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is reshaping both how PMs work and what they build. Understanding what it can and can’t do is fast becoming a baseline product skill.',
    points: [
      {
        label: 'AI in the PM workflow',
        text: 'Using AI to accelerate research synthesis, drafting, and analysis, while keeping judgement and validation human.',
      },
      {
        label: 'Building AI features',
        text: 'What foundation models can and can’t do, designing for non-deterministic output, and setting realistic user expectations.',
      },
      {
        label: 'Responsible AI',
        text: 'Thinking about accuracy, bias, privacy, cost, and misuse when a product relies on AI, rather than treating it as magic.',
      },
      {
        label: 'Measuring AI products',
        text: 'Evaluating quality and value for features whose output isn’t a simple pass/fail.',
      },
    ],
    callout:
      'AI makes core product judgement worth more: user problems, prioritisation, and metrics. AI can’t decide what’s worth building or whether it works. You still have to.',
    chips: ['AI in the workflow', 'Building AI features', 'Non-deterministic UX', 'Responsible AI', 'Evaluating AI'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need to know how to code to be a product manager?',
    a: 'No. You need technical literacy, enough understanding of how software is built to collaborate credibly with engineers and make sound trade-offs, but you don’t write production code. Many excellent PMs come from non-engineering backgrounds; what matters is product judgement and communication.',
  },
  {
    q: 'How do I become a PM with no PM experience?',
    a: 'Most people transition in from an adjacent role (engineering, design, analytics, marketing, sales, or deep domain expertise) by taking on product-like responsibilities where they are, then moving over. Demonstrated product thinking (a case study, a side project, product improvements you drove) is what opens the door, since there’s no single required path.',
  },
  {
    q: 'How long does it take to become a product manager?',
    a: 'It varies widely because the entry paths differ so much. It depends on building real product judgement and getting experience shaping products. Practising the craft (discovery, prioritisation, working with a team) on real or side projects speeds it up.',
  },
  {
    q: 'Are prioritization frameworks like RICE essential?',
    a: 'They’re useful thinking tools, not rules. Frameworks help structure a decision and communicate your reasoning, but they don’t replace judgement. The inputs are estimates, and a framework will happily produce a confident-looking wrong answer. Learn a couple, and hold them loosely.',
  },
  {
    q: 'Do I need an MBA?',
    a: 'No. An MBA can help with business fundamentals and some hiring pipelines, but it’s not required and plenty of strong PMs don’t have one. Demonstrated product sense, execution, and communication carry far more weight in most interviews.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Product sense, discovery, prioritisation, working with a team, and metrics are the core. Go-to-market, deep commercial acumen, and experimentation you deepen as your role and seniority demand. The mix varies a lot by company and product.',
  },
];

export default function ProductManagerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Product Manager</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills product managers use on the job, from product sense and user
          research through discovery, prioritization, strategy, specs, working with engineering, metrics,
          go-to-market, stakeholder influence, and AI in product. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Product management is learned
          by doing, so practise these on a real or side project, because judgement only develops through actual
          decisions.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a case study — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a product case study</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You can’t interview well for PM without showing product thinking, and the best way to show it is a case
            study: a real (or realistic) product problem you worked through end to end. It’s the closest thing to
            proof you can do the job.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Pick a product you use, find a real user problem, and write a PRD proposing a solution.',
              'Talk to a handful of real users about a problem, then synthesise what you learned into an opportunity.',
              'Take a feature idea and write the prioritisation rationale, success metrics, and experiment plan.',
              'Do a teardown of a product: what works, what you’d change, and the reasoning behind each call.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Write it up clearly: the problem, your reasoning, the trade-offs, and how you’d measure success. PM
            interviews are largely about how you think, and a case study is that thinking made visible.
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
            role: real practice in the right order (product sense, execution, behavioural), a guided case-study track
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
