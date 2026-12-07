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
  FileIcon,
  GlobeIcon,
  UserIcon,
  CoinIcon,
  MailIcon,
  SparkIcon,
  GaugeIcon,
  TrendingUpIcon,
  TargetIcon,
  RocketIcon,
  CheckIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Digital Marketer" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'digital-marketer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Digital Marketer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a digital marketer: marketing fundamentals, the customer journey, content, SEO, social, paid acquisition, email, copywriting, analytics, conversion optimization, and AI in marketing. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Marketing foundations',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Digital marketing is marketing done through digital channels. The channels change constantly, but the fundamentals underneath them barely move, so start there.',
    points: [
      {
        label: 'Audience & positioning',
        text: 'Who you’re talking to, what they care about, and how your offer is different. Everything else builds on this.',
      },
      {
        label: 'The value proposition',
        text: 'Stating clearly why someone should choose you, in their terms rather than yours.',
      },
      {
        label: 'The marketing funnel',
        text: 'How people move from unaware to aware to considering to buying, and how each stage needs different messages.',
      },
      {
        label: 'Brand vs performance',
        text: 'The difference between building long-term brand and driving immediate action, and why a healthy plan needs both.',
      },
    ],
    callout:
      'Chasing tactics without fundamentals is how marketers waste budgets. A clear audience and a sharp message make every channel work better; without them, no channel works for long.',
    chips: ['Audience', 'Positioning', 'Value proposition', 'The funnel', 'Brand vs performance'],
  },
  {
    step: '02',
    title: 'Strategy & the customer journey',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Good marketing is a system, not a pile of posts. Understanding the whole customer journey lets you pick the right channel and message for each stage.',
    points: [
      {
        label: 'Segmentation & targeting',
        text: 'Dividing a broad market into groups and focusing on the ones you can serve and reach best.',
      },
      {
        label: 'The customer journey',
        text: 'Mapping the path from first touch to purchase to loyalty, and the questions a person has at each step.',
      },
      {
        label: 'Channel fit',
        text: 'Matching channels to stages, since what earns awareness is rarely what closes a sale.',
      },
      {
        label: 'Goals & KPIs',
        text: 'Deciding what success looks like before you spend, so results can be judged honestly.',
      },
    ],
    chips: ['Segmentation', 'Targeting', 'Customer journey', 'Channel strategy', 'Goals & KPIs'],
  },
  {
    step: '03',
    title: 'Content marketing',
    icon: <FileIcon className={iconClass} />,
    summary:
      'Content is the fuel for almost every digital channel. Creating content that helps an audience is a skill that lasts and works in any channel.',
    points: [
      {
        label: 'Content strategy',
        text: 'Deciding what to make, for whom, and why, so content serves a goal instead of filling a calendar.',
      },
      {
        label: 'Formats',
        text: 'Articles, video, short-form, and email, and matching format to audience and channel.',
      },
      {
        label: 'Storytelling',
        text: 'Making content engaging and memorable rather than a dry feature list.',
      },
      {
        label: 'Repurposing',
        text: 'Turning one strong piece into many, which is how small teams stay consistent across channels.',
      },
    ],
    chips: ['Content strategy', 'Formats', 'Storytelling', 'Editorial calendar', 'Repurposing'],
  },
  {
    step: '04',
    title: 'SEO & organic search',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'Search is where people go with intent. SEO earns traffic without paying per click, and its fundamentals have held steady for years.',
    points: [
      {
        label: 'How search works',
        text: 'Crawling, indexing, and ranking, so you understand what search engines are actually trying to reward.',
      },
      {
        label: 'Keyword & intent research',
        text: 'Finding what your audience searches for and the intent behind it, then matching content to it.',
      },
      {
        label: 'On-page & content SEO',
        text: 'Structuring pages and writing useful content that answers the query better than the alternatives.',
      },
      {
        label: 'Technical & off-page',
        text: 'Site speed, crawlability, and earning links and mentions, the parts that support strong content.',
      },
    ],
    callout:
      'SEO tactics come and go, but the answer that lasts stays the same: be the most useful result for a real query. Trying to trick search engines is a losing game.',
    chips: ['How search works', 'Keyword research', 'Search intent', 'On-page SEO', 'Technical SEO', 'Link building'],
  },
  {
    step: '05',
    title: 'Social media marketing',
    icon: <UserIcon className={iconClass} />,
    summary:
      'Social platforms are where attention lives. Using them well means understanding each platform’s audience and format, not posting the same thing everywhere.',
    points: [
      {
        label: 'Platform fit',
        text: 'Knowing which platforms your audience actually uses and how people behave differently on each.',
      },
      {
        label: 'Organic social',
        text: 'Building an audience with content that suits the platform rather than reheating a press release.',
      },
      {
        label: 'Community',
        text: 'Engaging, responding, and building relationships, because social is a conversation, not a billboard.',
      },
      {
        label: 'Formats & trends',
        text: 'Adapting to formats like short video without losing the message underneath.',
      },
    ],
    chips: ['Platform fit', 'Organic social', 'Community', 'Short-form video', 'Engagement'],
  },
  {
    step: '06',
    title: 'Paid acquisition',
    icon: <CoinIcon className={iconClass} />,
    summary:
      'Paid channels buy attention and results predictably, when you run them well. This is where marketing meets a real budget and clear accountability.',
    points: [
      {
        label: 'Paid search',
        text: 'Bidding to appear for high-intent searches, and structuring campaigns so budget goes to what converts.',
      },
      {
        label: 'Paid social',
        text: 'Reaching audiences by interest and behaviour, and matching creative and offer to how people scroll.',
      },
      {
        label: 'Targeting & bidding',
        text: 'Defining audiences and letting data guide spend toward the segments that respond.',
      },
      {
        label: 'Budget & efficiency',
        text: 'Watching cost per acquisition and return on ad spend so paid growth stays profitable, not only large.',
      },
    ],
    chips: ['Paid search', 'Paid social', 'Targeting', 'Bidding', 'CPA & ROAS'],
  },
  {
    step: '07',
    title: 'Email & lifecycle marketing',
    icon: <MailIcon className={iconClass} />,
    summary:
      'Email remains one of the highest-return channels because you own the audience. Lifecycle marketing keeps customers, which is cheaper than finding new ones.',
    points: [
      {
        label: 'List building',
        text: 'Earning permission to email people, and doing it in a way they welcome rather than resent.',
      },
      {
        label: 'Segmentation',
        text: 'Sending relevant messages to the right people instead of the same blast to everyone.',
      },
      {
        label: 'Automation & nurture',
        text: 'Sequences that guide new contacts toward a first purchase without manual sending.',
      },
      {
        label: 'Retention',
        text: 'Keeping existing customers engaged and coming back, where a lot of real profit is made.',
      },
    ],
    chips: ['List building', 'Segmentation', 'Automation', 'Nurture sequences', 'Retention'],
  },
  {
    step: '08',
    title: 'Copywriting & creative',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'The words and visuals do the persuading. Strong copywriting is one of the most valuable skills in marketing, and it works across every channel.',
    points: [
      {
        label: 'Persuasive copy',
        text: 'Writing that speaks to a real desire or problem and makes the next step obvious.',
      },
      {
        label: 'Headlines & hooks',
        text: 'Earning the first few seconds of attention, without which nothing else gets read.',
      },
      {
        label: 'Calls to action',
        text: 'Telling people exactly what to do next, clearly and specifically.',
      },
      {
        label: 'Creative testing',
        text: 'Trying variations and letting response decide, rather than arguing about taste.',
      },
    ],
    chips: ['Persuasive copy', 'Headlines', 'Calls to action', 'Creative testing'],
  },
  {
    step: '09',
    title: 'Analytics & measurement',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Digital marketing is measurable, which is its biggest advantage. Knowing what to measure and how to read it is what makes you a marketer and not a guesser.',
    points: [
      {
        label: 'Tracking & tools',
        text: 'Setting up analytics so you can see what people do, from first click to conversion.',
      },
      {
        label: 'The key metrics',
        text: 'Click-through rate, conversion rate, cost per acquisition, return on ad spend, and lifetime value, and what each really tells you.',
      },
      {
        label: 'Attribution',
        text: 'Understanding which touchpoints deserve credit for a sale, and the limits of any attribution model.',
      },
      {
        label: 'Reading data honestly',
        text: 'Distinguishing a real signal from noise, and a vanity metric from one that reflects business value.',
      },
    ],
    callout:
      'Watch out for metrics that look good while the business doesn’t improve. Follows and impressions feel nice; revenue, cost per acquisition, and lifetime value are what actually matter.',
    chips: ['Tracking', 'CTR & conversion', 'CPA & ROAS', 'LTV', 'Attribution'],
  },
  {
    step: '10',
    title: 'Conversion optimization & experimentation',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Getting more from the traffic you already have is often cheaper than buying more. Optimization and testing make each campaign build on the last.',
    points: [
      {
        label: 'Landing pages',
        text: 'Designing pages that turn a visit into an action, with a clear message and one obvious next step.',
      },
      {
        label: 'A/B testing',
        text: 'Comparing versions properly so you learn what works instead of guessing.',
      },
      {
        label: 'Funnel optimization',
        text: 'Finding where people drop off and fixing the biggest leaks first.',
      },
      {
        label: 'Reading results with care',
        text: 'Respecting sample size and significance so you don’t ship a change on the strength of noise.',
      },
    ],
    chips: ['Landing pages', 'A/B testing', 'Funnel optimization', 'Significance'],
  },
  {
    step: '11',
    title: 'Strategy, budgeting & AI in marketing',
    icon: <TargetIcon className={iconClass} />,
    summary:
      'Senior marketing work is about the whole picture: where to spend, what to expect, and how new tools like AI fit in.',
    points: [
      {
        label: 'Channel mix & budgeting',
        text: 'Allocating budget across channels based on evidence and goals, and rebalancing as results come in.',
      },
      {
        label: 'Measuring ROI',
        text: 'Tying spend to business outcomes so marketing is treated as an investment, not a cost centre.',
      },
      {
        label: 'AI in the workflow',
        text: 'Using AI to draft copy, generate creative variations, and speed up analysis, with your judgement and brand voice guiding it.',
      },
      {
        label: 'Using AI responsibly',
        text: 'Keeping content honest and on-brand, and checking AI output rather than shipping it unread.',
      },
    ],
    callout:
      'AI makes producing marketing faster. It can’t know your audience, set a real strategy, or judge whether the work is any good. That’s still your job.',
    chips: ['Channel mix', 'Budgeting', 'Marketing ROI', 'AI for content', 'Responsible AI'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need a marketing degree to become a digital marketer?',
    a: 'No. Digital marketing is one of the most results-driven fields, so demonstrated ability (a campaign you ran, a channel you grew, real numbers you can talk about) carries more weight than a degree. Many strong marketers came from unrelated backgrounds.',
  },
  {
    q: 'Should I specialise in one channel or learn them all?',
    a: 'Learn the fundamentals across all of them, then go deep on one or two. Understanding the whole funnel makes you a better specialist, and specialists are what most teams hire, but breadth is what lets you see how the pieces fit together.',
  },
  {
    q: 'How long does it take to become a digital marketer?',
    a: 'You can learn the fundamentals in a few months, but you keep improving with every campaign you run and measure. Running something real, even on a tiny budget, speeds it up a lot.',
  },
  {
    q: 'Do I need a big budget to practise paid channels?',
    a: 'No. You can learn the mechanics with a very small budget, and much of digital marketing (SEO, content, email, organic social) costs time rather than money. The discipline of measuring and improving matters far more than the amount you spend.',
  },
  {
    q: 'Will AI replace digital marketers?',
    a: 'It changes the work rather than removing it. AI speeds up producing content and analysing data, which shifts the value toward strategy, judgement, audience understanding, and taste, the parts AI can’t do for you. Marketers who use AI well have an edge; the fundamentals still decide results.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Marketing fundamentals, the customer journey, content, and analytics are the core. Paid acquisition, SEO, email, and conversion optimization you deepen as your role demands, and most marketers lean toward a few channels rather than all of them.',
  },
];

export default function DigitalMarketerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Digital Marketer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills digital marketers use on the job, from marketing fundamentals and
          the customer journey through content, SEO, social, paid acquisition, email, copywriting, analytics,
          conversion optimization, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Marketing is learned by
          running campaigns, so practise on something real, because you get better with every result you measure.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Run a real campaign, even a small one</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You learn marketing by doing it. A real campaign you planned, ran, and measured beats any course, because you can talk through what worked, what didn’t, and why.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Grow something you care about (a newsletter, a side project, a small shop) with a clear channel and goal.',
              'Write and rank a piece of SEO content for a real search term, then track how it performs.',
              'Run a small paid campaign on a modest budget and report the cost per result honestly.',
              'Set up analytics on a page, run an A/B test on the headline or call to action, and write up what you learned.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Document the strategy, the numbers, and what you’d change next time. A single real campaign with honest
            results beats a stack of certificates.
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
            role: real practice in the right order (strategy, channels, analytics, behavioural), a guided project
            track alongside it, and progress tracking the whole way. Start free.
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
