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
  RouteIcon,
  GaugeIcon,
  SparkIcon,
  TrendingUpIcon,
  ZapIcon,
  CheckIcon,
  ListIcon,
  CoinIcon,
  TargetIcon,
  SparkleIcon,
  RocketIcon,
} from '@/components/icons';

/**
 * Public "How to become a Growth Marketer" learning roadmap.
 *
 * Growth Marketer is in the product catalog (lib/roadmap/roles.ts) and was
 * flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this
 * page ends with the standard Interview Ready signup bridge, same as every
 * published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'growth-marketer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Growth Marketer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a growth marketer: the growth mindset, the full funnel, metrics and instrumentation, experimentation velocity, acquisition, activation, retention, monetisation, referral, analysis, and AI. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'The growth mindset',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Growth marketing is a systematic, experiment-driven approach to moving business metrics across the whole customer lifecycle, not only the top of the funnel. That focus is what sets it apart from general marketing.',
    points: [
      {
        label: 'What growth is',
        text: 'Using rapid experiments across acquisition, activation, retention, and revenue to find repeatable ways to grow.',
      },
      {
        label: 'Beyond acquisition',
        text: 'Where classic marketing often stops at getting people in the door, growth owns what happens after too.',
      },
      {
        label: 'Data over opinion',
        text: 'Letting evidence from experiments decide, rather than the loudest opinion in the room.',
      },
      {
        label: 'Cross-functional by nature',
        text: 'Growth sits between marketing, product, and data, and often changes the product itself, not only the ads.',
      },
    ],
    callout:
      'This roadmap assumes marketing fundamentals, which our Digital Marketer roadmap covers. It focuses on what is distinct about growth: experiment velocity, the full funnel, and growth-specific metrics, rather than repeating general channel advice.',
    chips: ['Growth mindset', 'Full lifecycle', 'Experiment-driven', 'Cross-functional'],
  },
  {
    step: '02',
    title: 'The full funnel & AARRR',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Growth marketers think in terms of the whole funnel, often framed as acquisition, activation, retention, revenue, and referral. Understanding every stage is what lets you find the real bottleneck.',
    points: [
      {
        label: 'The stages',
        text: 'Acquisition, activation, retention, revenue, and referral, and how a user moves through them.',
      },
      {
        label: 'Finding the bottleneck',
        text: 'Locating the stage where the biggest drop-off happens, because that is usually where growth is won.',
      },
      {
        label: 'Activation matters most early',
        text: 'For many products the first real value moment, activation, matters more than pouring in more traffic.',
      },
      {
        label: 'Retention is the foundation',
        text: 'Growth on a leaky funnel is wasted, so retention often deserves attention before acquisition.',
      },
    ],
    callout:
      'Pouring traffic into a funnel that doesn’t retain is the classic growth mistake. The discipline is finding the one stage where a fix moves the whole system, rather than defaulting to more ads.',
    chips: ['AARRR', 'Acquisition', 'Activation', 'Retention', 'Referral', 'Bottlenecks'],
  },
  {
    step: '03',
    title: 'Metrics & instrumentation',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Growth runs on numbers, so you have to define and measure the right ones. Getting the data infrastructure right is a prerequisite for everything that follows.',
    points: [
      {
        label: 'The north-star metric',
        text: 'A single measure that captures real value delivered, which points experiments at real growth.',
      },
      {
        label: 'Growth-specific metrics',
        text: 'Activation rate, retention curves, cohort behaviour, and lifetime value, beyond click-through and cost per click.',
      },
      {
        label: 'Instrumentation',
        text: 'Making sure the product actually tracks the events you need, since you can’t improve what you don’t measure.',
      },
      {
        label: 'Unit economics',
        text: 'The relationship between what a customer costs to acquire and what they’re worth, which decides whether growth is sustainable.',
      },
    ],
    chips: ['North-star metric', 'Retention curves', 'Cohorts', 'LTV', 'Instrumentation', 'CAC vs LTV'],
  },
  {
    step: '04',
    title: 'Experimentation velocity',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'The engine of growth is running many well-designed experiments quickly. The rate and quality of your experiments matters more than any single clever idea.',
    points: [
      {
        label: 'The experiment loop',
        text: 'Ideate, prioritise, build, test, learn, and repeat, turning growth into a repeatable process.',
      },
      {
        label: 'Prioritisation',
        text: 'Using a framework to rank experiments by expected impact, confidence, and effort, so time goes to the best bets.',
      },
      {
        label: 'A/B testing done right',
        text: 'Designing tests that give a clear answer, and respecting sample size and significance rather than peeking.',
      },
      {
        label: 'Learning from losers',
        text: 'Most experiments fail, and the discipline is extracting a lesson from each rather than only celebrating wins.',
      },
    ],
    callout:
      'Growth teams win on throughput and honesty: how many good experiments they run, and how truthfully they read the results. A high volume of tests with sloppy analysis is worse than fewer, rigorous ones.',
    chips: ['Experiment loop', 'Prioritisation', 'A/B testing', 'Significance', 'Learning from failure'],
  },
  {
    step: '05',
    title: 'Acquisition',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Bringing the right people in efficiently is the first funnel stage. Growth treats channels as experiments and hunts for ones that scale profitably.',
    points: [
      {
        label: 'Channel testing',
        text: 'Trying channels methodically to find the few that work for your product, rather than spreading thin.',
      },
      {
        label: 'Scalable channels',
        text: 'Finding acquisition that can grow without cost per customer rising past what a customer is worth.',
      },
      {
        label: 'Product-led acquisition',
        text: 'Building growth into the product through sharing, invites, and content the product itself generates.',
      },
      {
        label: 'Message-market fit',
        text: 'Matching the message and offer to the audience so a channel actually converts.',
      },
    ],
    chips: ['Channel testing', 'Scalable channels', 'Product-led growth', 'Message-market fit'],
  },
  {
    step: '06',
    title: 'Activation & onboarding',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Activation is getting a new user to their first real value quickly. It is often the highest-impact and most neglected stage, and it usually means changing the product.',
    points: [
      {
        label: 'The aha moment',
        text: 'Identifying the point where a user first feels the product’s value, and getting them there faster.',
      },
      {
        label: 'Onboarding',
        text: 'Designing the first experience to remove friction and guide people to that value.',
      },
      {
        label: 'Reducing time to value',
        text: 'Cutting the steps and delay between signing up and getting something useful.',
      },
      {
        label: 'Working with product',
        text: 'Partnering with product and design, since activation lives inside the product, not in a campaign.',
      },
    ],
    callout:
      'Improving activation often beats improving ads, because it lifts every future cohort. It is also where growth marketing and product work overlap most, which is part of what makes the role distinct.',
    chips: ['Aha moment', 'Onboarding', 'Time to value', 'Friction', 'Product collaboration'],
  },
  {
    step: '07',
    title: 'Retention & engagement',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Keeping users is the foundation of growth that lasts, and usually cheaper than acquiring new ones. Retention gains keep paying off month after month.',
    points: [
      {
        label: 'Retention curves',
        text: 'Reading how many users stick around over time, and whether the curve flattens into a stable base.',
      },
      {
        label: 'Habit and engagement',
        text: 'Building reasons and triggers for people to come back and get value repeatedly.',
      },
      {
        label: 'Lifecycle messaging',
        text: 'Using email, notifications, and in-product nudges to re-engage people at the right moments.',
      },
      {
        label: 'Fighting churn',
        text: 'Finding why people leave and addressing the causes, since plugging churn compounds over time.',
      },
    ],
    chips: ['Retention curves', 'Engagement', 'Lifecycle messaging', 'Churn'],
  },
  {
    step: '08',
    title: 'Monetisation & referral',
    icon: <CoinIcon className={iconClass} />,
    summary:
      'The last funnel stages turn engaged users into revenue and into a source of new users. Both are levers growth marketers test deliberately.',
    points: [
      {
        label: 'Monetisation',
        text: 'Experimenting with pricing, packaging, and upgrade paths to grow revenue per user responsibly.',
      },
      {
        label: 'Referral loops',
        text: 'Designing ways for happy users to bring in new ones, which can lower acquisition cost dramatically.',
      },
      {
        label: 'Virality',
        text: 'Understanding what makes a product spread, and building sharing into the experience where it fits.',
      },
      {
        label: 'Compounding loops',
        text: 'Connecting stages so growth feeds itself, which is the goal of a mature growth system.',
      },
    ],
    chips: ['Monetisation', 'Pricing tests', 'Referral loops', 'Virality', 'Growth loops'],
  },
  {
    step: '09',
    title: 'Analysis & data skills',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Growth marketers are expected to work with data directly. The ability to dig into numbers yourself makes your experiments sharper and your conclusions trustworthy.',
    points: [
      {
        label: 'Reading cohorts and funnels',
        text: 'Analysing how groups of users behave over time and where they drop off.',
      },
      {
        label: 'SQL and analytics tools',
        text: 'Pulling your own data so you’re not blocked waiting on someone else for every question.',
      },
      {
        label: 'Honest interpretation',
        text: 'Telling a real signal from noise, and resisting the temptation to declare a win too early.',
      },
      {
        label: 'From data to next test',
        text: 'Turning what the numbers show into the next experiment worth running.',
      },
    ],
    chips: ['Cohort analysis', 'Funnel analysis', 'SQL', 'Analytics', 'Interpretation'],
  },
  {
    step: '10',
    title: 'AI & the modern growth marketer',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing how growth work gets done, from generating variations to analysing results. Used well it raises experiment throughput; the judgement stays human.',
    points: [
      {
        label: 'Faster experimentation',
        text: 'Using AI to generate copy, creative, and variations quickly, which increases how many tests you can run.',
      },
      {
        label: 'AI for analysis',
        text: 'Speeding up digging through data and drafting analysis, while you verify the numbers against the source.',
      },
      {
        label: 'Personalisation',
        text: 'Tailoring experiences at scale with AI, where it improves the user experience instead of automating spam.',
      },
      {
        label: 'Judgement over volume',
        text: 'Anyone can now generate endless variations, so taste and rigour count for more.',
      },
    ],
    callout:
      'AI lets you run more experiments, so prioritising them and reading them honestly matter more, not less. Volume without rigour just produces confident noise faster.',
    chips: ['AI-generated variations', 'AI for analysis', 'Personalisation', 'Judgement'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'How is growth marketing different from digital marketing?',
    a: 'Digital marketing generally focuses on channels and getting people in the door: SEO, ads, content, social, and email. Growth marketing takes a systematic, experiment-driven approach across the whole customer lifecycle, including activation, retention, and revenue, and it often changes the product itself, not only the messaging. Growth leans harder on data, experimentation velocity, and metrics like retention and lifetime value. This roadmap focuses on those differences; our Digital Marketer roadmap covers the channel fundamentals.',
  },
  {
    q: 'Do I need to be technical or know how to code?',
    a: 'You don’t need to write production code, but growth is more technical than general marketing. Comfort with data and analytics, some SQL, and the ability to work closely with product and engineering are real advantages, because a lot of growth work happens inside the product.',
  },
  {
    q: 'Should I learn general marketing first?',
    a: 'It helps to understand marketing fundamentals and the acquisition channels first, since growth builds on them. If you’re newer to marketing, work through the fundamentals, then layer on the experimentation, funnel, and data focus that make growth distinct.',
  },
  {
    q: 'What’s the single most important growth skill?',
    a: 'Experimentation done honestly. The engine of growth is running many well-designed experiments and reading the results truthfully, including the losers. Teams that test quickly and interpret rigorously outgrow teams with better individual ideas but slower, sloppier loops.',
  },
  {
    q: 'How long does it take to become a growth marketer?',
    a: 'It depends on how many real experiments you run. Many growth marketers come from marketing, product, data, or analytics backgrounds. Practising the full loop, ideas to experiments to honest analysis, on a real product speeds it up.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. The funnel, metrics, and experimentation are the core. Deep work in any single stage, like activation or monetisation, you develop as your product and role demand, and growth roles vary a lot between early-stage and large companies.',
  },
];

export default function GrowthMarketerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Growth Marketer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          A roadmap for what makes growth marketing distinct: the full funnel across acquisition,
          activation, retention, and revenue, growth-specific metrics, and a fast, disciplined experiment loop. It
          builds on marketing fundamentals and goes from basics to advanced.
          Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. This roadmap assumes marketing fundamentals, which our{' '}
          <Link href="/roadmap/digital-marketer" className="text-primary hover:underline">
            Digital Marketer roadmap
          </Link>{' '}
          covers, and focuses on the experimentation, funnel, and metrics that define growth. Work down the spine in
          order; each stage assumes the ones above it.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Run a real growth experiment loop</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You show growth skill by doing it. Run a real loop, from a metric to experiments to honest analysis, and you’ll have something concrete to walk through in interviews.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Pick something you can grow (a newsletter, a side project, a small store) and define its north-star metric.',
              'Map its funnel, find the biggest drop-off, and form a hypothesis about how to improve that stage.',
              'Run a few small experiments, measure them honestly, and write down what won, what lost, and why.',
              'Track a retention curve over a few weeks, since retention is where growth is really tested.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Document the loop and the honest results, including the failures. Being able to explain how you found
            and fixed a bottleneck is what a growth interview looks for.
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
            role: real practice in the right order (growth fundamentals, acquisition channels, experimentation and analytics, retention/lifecycle/CRO), a guided Build-a-Project track alongside it, and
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
