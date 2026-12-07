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
  SparkIcon,
  TuneIcon,
  GaugeIcon,
  ListIcon,
  FileIcon,
  BriefcaseIcon,
  UserIcon,
  TargetIcon,
  SparkleIcon,
  RocketIcon,
  CheckIcon,
} from '@/components/icons';

/**
 * Public "How to become a Management Consultant" learning roadmap.
 *
 * Management Consultant is in the product catalog (lib/roadmap/roles.ts) and was
 * flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this
 * page ends with the standard Interview Ready signup bridge, same as every
 * published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'management-consultant';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Management Consultant: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a management consultant: what consultants do, structured problem solving, business fundamentals, quantitative analysis, research, building recommendations, slides and storylining, communication, client and project skills, case interviews, and AI. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'What management consultants do',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Management consultants are hired to solve a company’s hardest business problems from the outside. The work is about structured thinking, analysis, and persuasion, more than any single expertise.',
    points: [
      {
        label: 'The core of the job',
        text: 'Helping leaders make better decisions on strategy, operations, and organisation, backed by rigorous analysis.',
      },
      {
        label: 'Generalist problem solvers',
        text: 'Consultants move across industries and problems, so the skill that lasts is how to think, not what you already know.',
      },
      {
        label: 'The types of firms',
        text: 'Strategy, operations, and specialist firms of different sizes, each with a different focus, are worth understanding before you apply.',
      },
      {
        label: 'The reality',
        text: 'The work is intense and analytical, with real travel and hours, alongside steep learning and strong exit options.',
      },
    ],
    callout:
      'Consulting hires for how you think far more than what you know. That is why the skills on this roadmap, structured problem solving and clear communication, matter more than any specific industry background.',
    chips: ['The consultant role', 'Generalist problem solving', 'Types of firms', 'The reality'],
  },
  {
    step: '02',
    title: 'Structured problem solving',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'This is the core skill in consulting. Breaking a big, vague problem into a clear, logical structure is what everything else builds on.',
    points: [
      {
        label: 'Issue trees',
        text: 'Breaking a problem into distinct, non-overlapping parts so nothing important is missed or double-counted.',
      },
      {
        label: 'Hypothesis-driven thinking',
        text: 'Forming an early view of the answer and testing it, rather than boiling the ocean with endless analysis.',
      },
      {
        label: 'Structured frameworks',
        text: 'Using frameworks as thinking tools to organise a problem, not as templates to apply blindly.',
      },
      {
        label: 'The so-what',
        text: 'Always pushing from a fact to what it means and what to do about it.',
      },
    ],
    callout:
      'The classic consulting habit is to structure a problem before getting into detail. A clear structure turns an overwhelming question into a set of answerable pieces, which is most of the battle.',
    chips: ['Issue trees', 'Hypothesis-driven', 'MECE thinking', 'Frameworks', 'So-what'],
  },
  {
    step: '03',
    title: 'Business fundamentals',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'Consultants advise on business problems, so you need a working grasp of how businesses operate and make money. This is the shared language of the work.',
    points: [
      {
        label: 'How companies work',
        text: 'Revenue, costs, margins, and the main functions of a business and how they fit together.',
      },
      {
        label: 'Strategy basics',
        text: 'Competition, markets, and what makes a business win, enough to reason about strategic questions.',
      },
      {
        label: 'Finance and economics',
        text: 'Reading financial statements and understanding the economics behind a decision.',
      },
      {
        label: 'Operations',
        text: 'How work actually gets done in a company, since many engagements are about improving it.',
      },
    ],
    chips: ['How business works', 'Strategy', 'Finance basics', 'Economics', 'Operations'],
  },
  {
    step: '04',
    title: 'Quantitative analysis',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Consulting recommendations are backed by numbers. Comfort and speed with quantitative analysis is a core, tested skill.',
    points: [
      {
        label: 'Mental maths and estimation',
        text: 'Doing quick, sensible calculations and estimates, which comes up constantly, including in interviews.',
      },
      {
        label: 'Market sizing',
        text: 'Estimating the size of a market or opportunity from a few sensible assumptions.',
      },
      {
        label: 'Spreadsheets',
        text: 'Building clean analysis and simple models in a spreadsheet to support a recommendation.',
      },
      {
        label: 'Reading data critically',
        text: 'Interpreting numbers honestly, and knowing when a figure is solid and when it’s shaky.',
      },
    ],
    chips: ['Estimation', 'Market sizing', 'Spreadsheets', 'Modelling', 'Data interpretation'],
  },
  {
    step: '05',
    title: 'Research & gathering evidence',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Consultants get up to speed on unfamiliar topics fast and gather the evidence to back a view. Learning quickly is a survival skill.',
    points: [
      {
        label: 'Fast learning',
        text: 'Getting from knowing nothing about an industry to a useful understanding in days.',
      },
      {
        label: 'Desk research',
        text: 'Finding and judging reliable information quickly, and knowing which sources to trust.',
      },
      {
        label: 'Expert and client interviews',
        text: 'Drawing out what people know through good questions, without leading them.',
      },
      {
        label: 'Synthesising sources',
        text: 'Combining many inputs into a clear, defensible picture rather than a pile of facts.',
      },
    ],
    chips: ['Fast learning', 'Research', 'Interviews', 'Source judgement', 'Synthesis'],
  },
  {
    step: '06',
    title: 'Building the recommendation',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Analysis is only useful once it becomes a clear recommendation someone can act on. Turning findings into a defensible answer is the crux of the job.',
    points: [
      {
        label: 'From analysis to answer',
        text: 'Moving past the data to a clear, specific recommendation, not only a summary of what you found.',
      },
      {
        label: 'Weighing options',
        text: 'Laying out the choices and their trade-offs honestly, then making a clear call.',
      },
      {
        label: 'Pressure-testing',
        text: 'Challenging your own conclusion so it holds up when a sceptical client pushes on it.',
      },
      {
        label: 'Feasibility',
        text: 'Making sure the recommendation can actually be implemented, not only that it looks good on a slide.',
      },
    ],
    chips: ['Recommendations', 'Trade-offs', 'Pressure-testing', 'Feasibility'],
  },
  {
    step: '07',
    title: 'Slides & storylining',
    icon: <FileIcon className={iconClass} />,
    summary:
      'Consultants communicate mostly through decks, and the craft of building a clear, persuasive storyline is a real part of the job.',
    points: [
      {
        label: 'The storyline',
        text: 'Structuring a deck as a logical argument that leads to the recommendation, not a pile of slides.',
      },
      {
        label: 'One message per slide',
        text: 'Making each slide carry a single clear point, stated in the title, and supported by the content.',
      },
      {
        label: 'Clear exhibits',
        text: 'Building charts and visuals that make the point at a glance, without clutter.',
      },
      {
        label: 'Top-down communication',
        text: 'Leading with the answer, then the support, so a busy executive gets it fast.',
      },
    ],
    callout:
      'A consulting deck is an argument, not a document. Learning to lead with the answer and build a tight storyline is a distinctive skill that carries well beyond consulting itself.',
    chips: ['Storylining', 'One message per slide', 'Exhibits', 'Top-down', 'Slide craft'],
  },
  {
    step: '08',
    title: 'Communication & influence',
    icon: <UserIcon className={iconClass} />,
    summary:
      'A brilliant analysis changes nothing if it doesn’t land. Communicating clearly and persuading busy, sceptical leaders is what makes consulting work.',
    points: [
      {
        label: 'Clear speaking and writing',
        text: 'Getting to the point quickly and precisely, in both conversation and writing.',
      },
      {
        label: 'Persuasion',
        text: 'Building a case that convinces, and reading how an audience is responding.',
      },
      {
        label: 'Executive presence',
        text: 'Staying calm and credible in front of senior people, including under challenge.',
      },
      {
        label: 'Handling pushback',
        text: 'Responding to tough questions with composure and evidence rather than defensiveness.',
      },
    ],
    chips: ['Clear communication', 'Persuasion', 'Executive presence', 'Handling pushback'],
  },
  {
    step: '09',
    title: 'Client & project skills',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'Consulting is delivered through client relationships and tight project teams. Managing both well is what turns a good analyst into a trusted advisor.',
    points: [
      {
        label: 'Client relationships',
        text: 'Building trust with clients, managing expectations, and handling office politics with care.',
      },
      {
        label: 'Teamwork',
        text: 'Working effectively in small, high-pressure teams, and pulling your weight under deadlines.',
      },
      {
        label: 'Project management',
        text: 'Managing a workstream, scoping the work, and delivering on time.',
      },
      {
        label: 'Feedback',
        text: 'Giving and taking feedback well, since consulting cultures run on constant, direct feedback.',
      },
    ],
    chips: ['Client relationships', 'Teamwork', 'Project management', 'Feedback'],
  },
  {
    step: '10',
    title: 'Case interviews & getting in',
    icon: <TargetIcon className={iconClass} />,
    summary:
      'Consulting is famous for its case interview, which tests structured problem solving live. Preparing for it well is essential to breaking in.',
    points: [
      {
        label: 'The case interview',
        text: 'A live business problem you solve out loud, testing structure, maths, and communication together.',
      },
      {
        label: 'Practising cases',
        text: 'Working through many cases, ideally with a partner, until structured thinking becomes natural.',
      },
      {
        label: 'Fit and behavioural',
        text: 'Preparing strong stories about leadership, impact, and teamwork alongside the case skills.',
      },
      {
        label: 'Networking',
        text: 'Building genuine connections in the industry, which matters a lot for getting interviews.',
      },
    ],
    callout:
      'The case interview rewards the skills this roadmap builds: structured thinking, quick maths, and clear communication. Practising cases out loud, with feedback, is the single most effective preparation.',
    chips: ['Case interviews', 'Case practice', 'Fit stories', 'Networking'],
  },
  {
    step: '11',
    title: 'AI & the modern consultant',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing consulting work, from research to analysis to slide drafting. Used well it speeds up the grunt work; the structured thinking and judgement stay human.',
    points: [
      {
        label: 'AI for research and analysis',
        text: 'Using AI to speed up desk research, summarise material, and draft analysis, while you verify everything.',
      },
      {
        label: 'AI for drafting',
        text: 'Getting first drafts of slides and documents faster, then applying your own structure and judgement.',
      },
      {
        label: 'Advising on AI',
        text: 'Clients now often ask consultants for advice on AI, so understanding it honestly is now valuable.',
      },
      {
        label: 'Judgement over output',
        text: 'AI can generate material, but structuring the problem and standing behind the recommendation remain yours.',
      },
    ],
    callout:
      'AI can speed up the analysis. It can’t structure an ambiguous problem, make the judgement call, or persuade a client, and those are the core of consulting.',
    chips: ['AI for research', 'AI for drafting', 'Advising on AI', 'Judgement'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need a business degree or an MBA to become a management consultant?',
    a: 'No. Firms hire from a wide range of backgrounds, including engineering, science, law, and the humanities, because they value how you think over what you studied. An MBA is a common route into senior entry points and can help, but it isn’t required, and many consultants join straight from undergraduate or other careers.',
  },
  {
    q: 'What is the case interview and why does it matter so much?',
    a: 'The case interview is a live business problem you solve out loud with the interviewer. It tests structured problem solving, quantitative skill, and communication all at once, which is what the job needs. It’s central to consulting hiring, so preparing for it thoroughly, by practising many cases with feedback, is essential.',
  },
  {
    q: 'Do I need prior business experience?',
    a: 'Not necessarily. Consulting deliberately hires generalist problem solvers and trains them, so demonstrated structured thinking, analytical ability, and communication matter more than a business track record. Building the fundamentals on this roadmap is what prepares you.',
  },
  {
    q: 'Is consulting worth it given the hours and travel?',
    a: 'That’s a personal call. The work is demanding, with real hours and often travel, but it offers steep learning, exposure to many industries and senior leaders, and strong exit options into industry, strategy, and beyond. Many people do a few years and move on with a valuable skill set.',
  },
  {
    q: 'How long does it take to prepare to break into consulting?',
    a: 'Most of it is case skill and structured thinking, and those build with reps. Many candidates prepare over a few months of consistent case practice alongside developing the fundamentals here. Practising cases out loud with a partner speeds it up the most.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Structured problem solving, business fundamentals, quantitative skill, and communication are the core, and they’re what interviews test. Slide craft, client skills, and deeper specialisms develop on the job, and the mix shifts as you move from analyst to leading engagements.',
  },
];

export default function ManagementConsultantRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Management Consultant</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills management consultants use on the job, from structured problem
          solving and business fundamentals through quantitative analysis, research, building recommendations,
          slides, communication, client skills, case interviews, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Consulting skills are learned
          by practising on real problems, so structure and solve them out loud as you go, because that is what interviews and the job test.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Solve a real business problem, end to end</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Consulting skill is shown by how you structure and solve a problem. Working one all the way through, and
            presenting it, is both strong preparation and something concrete you can talk through in interviews.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Take a real business question (should a local shop launch a product, expand, or cut a line) and structure it into an issue tree.',
              'Do the quick maths: size the opportunity and estimate the costs from a few sensible assumptions.',
              'Build a short storyline that leads to a clear recommendation, with one message per slide.',
              'Practise case interviews out loud with a partner until structured thinking becomes second nature.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Keep the storyline tight and the maths honest. Being able to walk through how you structured and solved
            the problem is what a case interview looks for.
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
            role: real practice in the right order (case math and structuring, case frameworks and judgment, structured communication, client presence and fit), a guided Build-a-Project track alongside it, and
            progress tracking the whole way. Start free.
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
