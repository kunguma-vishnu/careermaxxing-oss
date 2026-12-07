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
  GithubIcon,
  ListIcon,
  TuneIcon,
  SparkIcon,
  ZapIcon,
  UserIcon,
  CheckIcon,
  RouteIcon,
  BriefcaseIcon,
  RocketIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Forward Deployed Engineer" learning roadmap.
 *
 * Forward Deployed Engineer is in the product catalog (lib/roadmap/roles.ts,
 * Phase 1 role expansion) and was flipped to PUBLISHED_CATALOG_SLUGS on
 * 2026-07-29 after live-verified product support, so this page ends with the
 * standard Interview Ready signup bridge, same as every published catalog
 * role. Content hand-authored directly in this file; the shared
 * <RoadmapDiagram> supplies only the node-graph/sidebar chrome. Zero
 * Supabase/AI calls. Prose follows the house style (no AI writing tics,
 * sparing em-dashes).
 */
const SLUG = 'forward-deployed-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Forward Deployed Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a forward deployed engineer: what the role really is, software engineering, data and integration, product depth, problem discovery, rapid solution building, customer-facing communication, deployment, and AI. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'What a Forward Deployed Engineer actually is',
    icon: <BookIcon className={iconClass} />,
    summary:
      'A forward deployed engineer (FDE) is a customer-facing engineer who embeds with a client, learns their problem in depth, and builds a working solution on top of the company’s product. It sits between software engineering, solutions consulting, and support, and it’s a newer title that different companies define differently.',
    points: [
      {
        label: 'Embedded with the customer',
        text: 'FDEs work closely with a client, sometimes on-site, so they see the real problem and real data rather than a written spec.',
      },
      {
        label: 'A real engineer, not a salesperson',
        text: 'The job is to build. FDEs write code, wire up integrations, and ship working software rather than only advising or demoing.',
      },
      {
        label: 'Translating product into a solution',
        text: 'They turn a general product’s capabilities into a specific implementation that solves this customer’s problem.',
      },
      {
        label: 'A two-way bridge',
        text: 'They carry the customer’s reality back to the core product and engineering teams, shaping what gets built next.',
      },
    ],
    callout:
      'The role rewards strong engineers who also enjoy working with customers. Neither half is optional. That combination is rare, which is why the title exists and why it pays well.',
    chips: ['Customer-facing', 'Embedded delivery', 'Product implementation', 'Engineering + consulting'],
  },
  {
    step: '02',
    title: 'Strong software engineering foundations',
    icon: <GithubIcon className={iconClass} />,
    summary:
      'Everything else rests on being a capable engineer. You cannot bluff building working software in front of a customer, so this is the foundation.',
    points: [
      {
        label: 'A primary language',
        text: 'Real fluency in at least one language (Python and JavaScript/TypeScript are common) so you can build quickly.',
      },
      {
        label: 'Software engineering habits',
        text: 'Version control, testing, and clean code, because your prototypes often become something the customer depends on.',
      },
      {
        label: 'Breadth over narrow depth',
        text: 'Comfort across frontend, backend, and glue code, since an FDE has to build whatever the solution needs.',
      },
      {
        label: 'Debugging under pressure',
        text: 'Reading unfamiliar code and systems and fixing them fast, often with the customer watching.',
      },
    ],
    chips: ['A primary language', 'Full-stack range', 'Git & testing', 'Debugging'],
  },
  {
    step: '03',
    title: 'Data wrangling & integration',
    icon: <ListIcon className={iconClass} />,
    summary:
      'A huge part of the job is meeting the customer’s data and systems where they are, which is usually messy. Integration is where FDE work often lives.',
    points: [
      {
        label: 'Messy real-world data',
        text: 'Loading, cleaning, and reshaping data that arrives in whatever state the customer has it in.',
      },
      {
        label: 'APIs & integration',
        text: 'Connecting the product to the customer’s existing systems over APIs, files, and databases.',
      },
      {
        label: 'SQL & data stores',
        text: 'Querying and moving data confidently, since most customer problems touch a database somewhere.',
      },
      {
        label: 'Pipelines',
        text: 'Building reliable flows so data keeps moving after you leave, not only during the demo.',
      },
    ],
    chips: ['Data wrangling', 'APIs', 'Integration', 'SQL', 'Pipelines'],
  },
  {
    step: '04',
    title: 'Deep product knowledge',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'You represent and extend a specific product, so you have to know it cold, including where it stops. Customers trust an FDE who knows the honest limits.',
    points: [
      {
        label: 'The product’s capabilities',
        text: 'Knowing what the platform can do well, so you build on its strengths instead of fighting it.',
      },
      {
        label: 'The product’s limits',
        text: 'Being honest about what it can’t do, since over-promising in the field breaks trust fast.',
      },
      {
        label: 'Extending it',
        text: 'Configuring, scripting, and building around the product to reach what the customer actually needs.',
      },
      {
        label: 'Staying current',
        text: 'Keeping up as the product evolves, because your solutions depend on what it can do this month.',
      },
    ],
    chips: ['Product depth', 'Capabilities & limits', 'Extending the product', 'Configuration'],
  },
  {
    step: '05',
    title: 'Problem discovery & domain immersion',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'The customer rarely hands you the real problem. Discovering it, and learning their domain fast, is the difference between a good FDE and a code monkey.',
    points: [
      {
        label: 'Finding the real problem',
        text: 'Asking questions and watching how people actually work, rather than building the first thing requested.',
      },
      {
        label: 'Learning a domain fast',
        text: 'Getting up to speed in an unfamiliar industry quickly enough to be useful within days, not months.',
      },
      {
        label: 'Prioritising',
        text: 'Working out which problem, solved first, creates the most value for the customer.',
      },
      {
        label: 'Managing scope',
        text: 'Separating the essential from the nice-to-have so you can ship something real quickly.',
      },
    ],
    callout:
      'A perfectly built solution to the wrong problem is a failed deployment. FDEs earn their keep by understanding the customer better than a spec ever could.',
    chips: ['Problem discovery', 'Domain immersion', 'Prioritisation', 'Scoping'],
  },
  {
    step: '06',
    title: 'Rapid solution building & prototyping',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'FDEs build fast, often under real time pressure, and iterate with the customer in the loop. Shipping something usable this week beats a perfect system next quarter.',
    points: [
      {
        label: 'Prototyping',
        text: 'Standing up a working version quickly so the customer can react to something real rather than a slide.',
      },
      {
        label: 'Iterating with the customer',
        text: 'Refining in short loops based on feedback, since needs become clear only when people use something.',
      },
      {
        label: 'Pragmatism over polish',
        text: 'Choosing the solution that works and ships, and knowing when good enough really is enough.',
      },
      {
        label: 'Building to last where it matters',
        text: 'Knowing which parts are throwaway and which will run in production, and engineering each accordingly.',
      },
    ],
    chips: ['Rapid prototyping', 'Iteration', 'Pragmatism', 'MVPs'],
  },
  {
    step: '07',
    title: 'Customer-facing communication',
    icon: <UserIcon className={iconClass} />,
    summary:
      'This is the half that makes an FDE different from a regular engineer. You have to build trust with a customer and translate fluently between technical and business worlds.',
    points: [
      {
        label: 'Translating both ways',
        text: 'Explaining technical trade-offs to business people and business goals to engineers, clearly and honestly.',
      },
      {
        label: 'Building trust',
        text: 'Being reliable, honest about limits, and easy to work with, because you represent the whole company on-site.',
      },
      {
        label: 'Managing stakeholders',
        text: 'Handling different people at the customer, from end users to executives, and keeping them aligned.',
      },
      {
        label: 'Demos & presentations',
        text: 'Showing progress in a way that lands, tailored to what each audience cares about.',
      },
    ],
    callout:
      'A strong engineer who can’t communicate with a customer will struggle in this role. The customer relationship is part of the job, not a distraction from it.',
    chips: ['Translation', 'Trust', 'Stakeholders', 'Demos'],
  },
  {
    step: '08',
    title: 'Deployment, adoption & handover',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'A solution only counts once it’s running and being used. Getting it into production at the customer, and making sure it sticks, is where value is realised.',
    points: [
      {
        label: 'Getting to production',
        text: 'Deploying into the customer’s real environment, with its own constraints, security, and quirks.',
      },
      {
        label: 'Driving adoption',
        text: 'Helping people actually use what you built, since an unused tool delivers nothing.',
      },
      {
        label: 'Documentation & handover',
        text: 'Leaving behind enough that the customer or a colleague can run and extend the solution without you.',
      },
      {
        label: 'Reliability',
        text: 'Making sure it keeps working after you move on, not only during the engagement.',
      },
    ],
    chips: ['Production deployment', 'Adoption', 'Handover', 'Documentation'],
  },
  {
    step: '09',
    title: 'Closing the loop with product & engineering',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'FDEs are the eyes and ears in the field. Feeding what you learn back into the product is a big part of the role’s value to the company.',
    points: [
      {
        label: 'Surfacing real needs',
        text: 'Turning recurring customer pain into clear signals for what the core product should build.',
      },
      {
        label: 'Reusable patterns',
        text: 'Spotting when a custom solution should become a product feature so the next customer gets it for free.',
      },
      {
        label: 'Working with core engineering',
        text: 'Collaborating with the product teams, not only consuming their work, and contributing back where you can.',
      },
    ],
    chips: ['Product feedback', 'Reusable patterns', 'Cross-team work'],
  },
  {
    step: '10',
    title: 'Consulting mindset & thriving in ambiguity',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'FDEs often work alone, in unfamiliar situations, with unclear requirements. Comfort with ambiguity and a consulting instinct are what keep you effective.',
    points: [
      {
        label: 'Owning ambiguity',
        text: 'Making progress with incomplete information instead of waiting for someone to hand you certainty.',
      },
      {
        label: 'Managing expectations',
        text: 'Being clear about what’s possible and by when, so trust survives contact with reality.',
      },
      {
        label: 'Scoping & project sense',
        text: 'Breaking a vague engagement into achievable steps with visible wins along the way.',
      },
      {
        label: 'Judgement',
        text: 'Deciding what to build, what to skip, and when to push back, often without a manager in the room.',
      },
    ],
    chips: ['Ambiguity', 'Expectation management', 'Scoping', 'Judgement'],
  },
  {
    step: '11',
    title: 'AI & the modern Forward Deployed Engineer',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'FDE roles are growing fast, especially around AI products, where customers need help turning a powerful but general model into something that solves their specific problem.',
    points: [
      {
        label: 'AI coding tools',
        text: 'Using AI assistants to build and integrate faster, which matters when you’re shipping under time pressure.',
      },
      {
        label: 'Deploying AI products',
        text: 'Helping customers apply AI to their data and workflows, including retrieval, prompting, and evaluation.',
      },
      {
        label: 'Setting honest expectations',
        text: 'Being clear about what AI can and can’t do reliably, since managing that gap is much of the work.',
      },
    ],
    callout:
      'AI has made the FDE role more common, not less needed. A capable model still has to be wired into a messy real business, and that translation work is what an FDE does.',
    chips: ['AI coding tools', 'Deploying AI', 'Retrieval & prompting', 'Honest expectations'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between a forward deployed engineer and a regular software engineer?',
    a: 'A regular software engineer mostly builds the core product from an internal backlog. A forward deployed engineer works directly with a specific customer, learns their problem in depth, and builds a solution on top of the product for them, on the customer’s timeline and in their environment. It combines real engineering with customer-facing and consulting work.',
  },
  {
    q: 'Is a forward deployed engineer just a solutions engineer or sales engineer?',
    a: 'They overlap but differ. Sales and solutions engineers focus heavily on the pre-sale, running demos and proofs of concept to help win a deal. Forward deployed engineers lean toward building and delivering the real solution after the sale, writing production code and integrating with the customer’s systems. The line varies by company, and some roles blend both.',
  },
  {
    q: 'Do I need to be a strong programmer to be an FDE?',
    a: 'Yes. This is an engineering role first. You build working software in front of customers, so real coding, debugging, and integration ability is non-negotiable. The customer-facing skills sit on top of that foundation, not in place of it.',
  },
  {
    q: 'What background do FDEs usually come from?',
    a: 'Commonly software engineering, with the extra ingredient of enjoying customers and ambiguity. Some come from solutions or consulting backgrounds and level up their engineering. There’s no single path, because the role is newer and defined differently across companies, which makes demonstrated range matter more than a specific title.',
  },
  {
    q: 'How long does it take to become a forward deployed engineer?',
    a: 'You need both engineering range and comfort with customers, so it varies a lot. Someone already strong at full-stack building can move in by adding the customer-facing and discovery skills. Projects where you built something end to end for a real user are the most convincing preparation.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Strong engineering, integration, and customer communication are the core. Deep product knowledge is specific to wherever you land, and consulting judgement grows with experience. The defining trait is being good at both building and working with people.',
  },
];

export default function ForwardDeployedEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Forward Deployed Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills forward deployed engineers use on the job, from strong software
          engineering and integration through product depth, problem discovery, rapid building, customer-facing
          communication, deployment, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. This role blends deep
          engineering with customer work, so practise both, because being strong at only one half is the common way
          people fall short of it.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build something end to end for a real user</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You prove you can do the FDE job by doing it. The best preparation is building a real solution for a real person, then being able to walk through the problem, the trade-offs, and how you got
            it adopted.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Find someone with a real problem (a small business, a club, a friend’s workflow) and build them a working tool.',
              'Integrate two systems that don’t normally talk, using their APIs and some glue code you wrote.',
              'Take a general tool or model and build a specific, usable solution on top of it for a concrete use case.',
              'Deploy it, get someone to actually use it, and write up what you learned about the real problem along the way.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Put it on GitHub and be ready to tell the story: what the person needed, what you built, and how you
            made it stick. An FDE interview will dig into that story.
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
            role: real practice in the right order (practical coding, rapid prototyping and integration,
            customer-facing communication, cross-functional scenarios), a guided Build-a-Project track alongside it,
            and progress tracking the whole way. Start free.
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
