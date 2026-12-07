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
  TargetIcon,
  UserIcon,
  CheckIcon,
  MailIcon,
  SparkIcon,
  BriefcaseIcon,
  ImageIcon,
  TrendingUpIcon,
  GaugeIcon,
  RocketIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a B2B Sales professional" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'b2b-sales';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Get Into B2B Sales: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for a B2B sales career: sales foundations, product and market knowledge, prospecting, qualification, outreach, discovery, consultative selling, demos, objection handling, negotiation, closing, pipeline management, and AI in sales. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Sales foundations & the modern buyer',
    icon: <BookIcon className={iconClass} />,
    summary:
      'B2B sales is helping a business make a good buying decision, not talking someone into something. Start by understanding how buying really works today.',
    points: [
      {
        label: 'What B2B sales is',
        text: 'Selling to organisations rather than individuals, where deals are larger, longer, and involve several people.',
      },
      {
        label: 'The buyer’s journey',
        text: 'How a business moves from noticing a problem to evaluating options to buying, and how a seller helps at each step.',
      },
      {
        label: 'Consultative, not pushy',
        text: 'Modern selling is closer to advising than persuading. Buyers have done their research and can smell a hard sell.',
      },
      {
        label: 'Sales and marketing',
        text: 'How the two work together, since marketing warms up interest that sales then turns into revenue.',
      },
    ],
    callout:
      'The stereotype of the smooth-talking closer is out of date. The best B2B sellers are trusted, well-prepared problem-solvers who buyers actually want to talk to.',
    chips: ['B2B vs B2C', 'Buyer’s journey', 'Consultative selling', 'Sales & marketing'],
  },
  {
    step: '02',
    title: 'Product, market & ICP knowledge',
    icon: <TargetIcon className={iconClass} />,
    summary:
      'You can’t sell well what you don’t understand. Deep knowledge of your product and market is what lets you have a credible conversation.',
    points: [
      {
        label: 'Knowing what you sell',
        text: 'The product, the problems it solves, and where it fits versus where it doesn’t.',
      },
      {
        label: 'The ideal customer profile',
        text: 'The type of company that gets the most value from your product, so you spend time where you can win.',
      },
      {
        label: 'Value, not features',
        text: 'Translating features into business outcomes a buyer cares about, like time saved or revenue gained.',
      },
      {
        label: 'Competitors',
        text: 'Understanding the alternatives, including doing nothing, and where you honestly compare well.',
      },
    ],
    chips: ['Product knowledge', 'Ideal customer profile', 'Value proposition', 'Competitors'],
  },
  {
    step: '03',
    title: 'Prospecting & lead generation',
    icon: <UserIcon className={iconClass} />,
    summary:
      'Nothing happens until there’s a conversation. Prospecting is the discipline of consistently creating those conversations, and it’s where many careers are made.',
    points: [
      {
        label: 'Finding the right prospects',
        text: 'Building a list of companies and people who match your ideal customer profile, rather than spraying widely.',
      },
      {
        label: 'Outbound & inbound',
        text: 'Reaching out proactively, and responding well to people who come to you, and knowing how the two differ.',
      },
      {
        label: 'Multi-channel outreach',
        text: 'Combining email, calls, and social touches into a coherent sequence rather than one message and giving up.',
      },
      {
        label: 'Consistency',
        text: 'Treating prospecting as a daily habit, because pipeline built today pays off weeks or months later.',
      },
    ],
    callout:
      'Prospecting is the hardest habit to keep, and it’s usually the difference between strong sellers and struggling ones. Empty calendars trace back to weeks of skipped prospecting.',
    chips: ['Prospecting', 'Outbound & inbound', 'Lead lists', 'Multi-channel', 'Consistency'],
  },
  {
    step: '04',
    title: 'Qualification',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Not every prospect is worth pursuing. Qualifying well means spending your time on deals that can actually close, and walking away from the ones that can’t.',
    points: [
      {
        label: 'Fit and intent',
        text: 'Checking whether a prospect matches your ideal profile and has a real, timely need.',
      },
      {
        label: 'Qualification frameworks',
        text: 'Tools like BANT and MEDDIC as checklists for what you need to learn, used as a guide rather than a script.',
      },
      {
        label: 'Disqualifying early',
        text: 'Ending deals that won’t go anywhere sooner, which is a kindness to both sides and protects your pipeline.',
      },
      {
        label: 'The buying committee',
        text: 'Mapping who is involved in the decision, since B2B purchases rarely rest on one person.',
      },
    ],
    chips: ['Qualification', 'BANT / MEDDIC', 'Disqualifying', 'Buying committee'],
  },
  {
    step: '05',
    title: 'Outreach & communication',
    icon: <MailIcon className={iconClass} />,
    summary:
      'How you reach out decides whether you get a reply. Clear, relevant, human communication cuts through the noise buyers already ignore.',
    points: [
      {
        label: 'Cold email',
        text: 'Short, personalised messages about the prospect’s world, not a wall of text about your product.',
      },
      {
        label: 'Cold calling',
        text: 'Opening a real conversation on the phone, staying calm through rejection, and earning a few minutes of attention.',
      },
      {
        label: 'Social selling',
        text: 'Building credibility and relationships on professional networks so outreach lands warmer.',
      },
      {
        label: 'Sequences & follow-up',
        text: 'Following up persistently and politely, since most replies come after the first message.',
      },
    ],
    chips: ['Cold email', 'Cold calling', 'Social selling', 'Sequences', 'Follow-up'],
  },
  {
    step: '06',
    title: 'Discovery & needs analysis',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'The best sellers talk less and learn more. Discovery is where you understand the buyer’s real problem well enough to help, and it drives everything after.',
    points: [
      {
        label: 'Asking good questions',
        text: 'Open, thoughtful questions that surface the real problem, its cost, and its urgency.',
      },
      {
        label: 'Active listening',
        text: 'Listening to the answers and following up, rather than waiting for your turn to pitch.',
      },
      {
        label: 'Quantifying the pain',
        text: 'Helping the buyer put a number on what the problem costs, which builds the case for change.',
      },
      {
        label: 'Building the business case',
        text: 'Shaping what you learn into a clear reason to act that the buyer can take to their colleagues.',
      },
    ],
    callout:
      'A great discovery call feels like a helpful conversation, not an interrogation or a pitch. If you’re talking most of the time, it isn’t discovery.',
    chips: ['Discovery questions', 'Active listening', 'Quantifying pain', 'Business case'],
  },
  {
    step: '07',
    title: 'Consultative & value selling',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'Once you understand the problem, you connect it to a solution in the buyer’s terms. Selling on value rather than features is what earns bigger, lasting deals.',
    points: [
      {
        label: 'Selling on value',
        text: 'Framing your product around the outcome it delivers, not a list of capabilities.',
      },
      {
        label: 'Tailoring the message',
        text: 'Adapting what you emphasise to each stakeholder, since a finance lead and an operations lead care about different things.',
      },
      {
        label: 'Becoming a trusted advisor',
        text: 'Being honest, including about fit, so the buyer trusts your guidance over time.',
      },
      {
        label: 'Teaching the buyer',
        text: 'Bringing a useful perspective they didn’t have, which is what makes a seller worth talking to.',
      },
    ],
    chips: ['Value selling', 'Tailoring', 'Trusted advisor', 'Insight'],
  },
  {
    step: '08',
    title: 'Demos & presentations',
    icon: <ImageIcon className={iconClass} />,
    summary:
      'A demo is a chance to show the buyer their problem solved. Done well it advances the deal; done as a feature tour, it bores everyone.',
    points: [
      {
        label: 'Tailored demos',
        text: 'Showing the parts that matter to this buyer’s problem, not every feature you have.',
      },
      {
        label: 'Telling a story',
        text: 'Framing the demo around the buyer’s situation so it feels relevant rather than generic.',
      },
      {
        label: 'Reading the room',
        text: 'Watching reactions, adjusting on the fly, and handling multiple stakeholders in one meeting.',
      },
      {
        label: 'Clear next steps',
        text: 'Ending with an agreed action so the deal keeps moving instead of stalling.',
      },
    ],
    chips: ['Tailored demos', 'Storytelling', 'Multiple stakeholders', 'Next steps'],
  },
  {
    step: '09',
    title: 'Objection handling & negotiation',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Objections are a normal part of buying, not a sign of failure. Handling them calmly and negotiating fairly is where deals are won or lost.',
    points: [
      {
        label: 'Common objections',
        text: 'Price, timing, competitors, and doing nothing, and how to respond to each without getting defensive.',
      },
      {
        label: 'Reframing',
        text: 'Treating an objection as a real question, understanding what’s behind it, and addressing that.',
      },
      {
        label: 'Negotiation',
        text: 'Trading value rather than just cutting price, and protecting the deal’s worth for both sides.',
      },
      {
        label: 'Concessions',
        text: 'Giving ground deliberately and getting something in return, rather than caving under pressure.',
      },
    ],
    callout:
      'Discounting to make an objection go away is the easy move and often the wrong one. Understanding the real concern usually solves it without giving away margin.',
    chips: ['Objection handling', 'Reframing', 'Negotiation', 'Concessions'],
  },
  {
    step: '10',
    title: 'Closing & pipeline management',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Closing is the natural result of doing the earlier steps well, plus the discipline to manage many deals at once and forecast honestly.',
    points: [
      {
        label: 'Closing',
        text: 'Asking for the business clearly when the value is established, and using honest urgency rather than pressure.',
      },
      {
        label: 'Mutual action plans',
        text: 'Agreeing the steps to a signature with the buyer so nothing stalls late in the process.',
      },
      {
        label: 'Pipeline & CRM',
        text: 'Keeping deals and their stages accurate in a CRM so you always know where each one stands.',
      },
      {
        label: 'Forecasting',
        text: 'Judging which deals will close and when, honestly, which is a skill managers rely on heavily.',
      },
    ],
    chips: ['Closing', 'Mutual action plans', 'Pipeline', 'CRM', 'Forecasting'],
  },
  {
    step: '11',
    title: 'Retention, growth & AI in sales',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'The deal isn’t the end. Keeping and growing accounts is where much of the value is, and new tools like AI are changing how sellers work.',
    points: [
      {
        label: 'Post-sale relationships',
        text: 'Making sure the customer succeeds, because a happy customer renews, expands, and refers.',
      },
      {
        label: 'Upsell & cross-sell',
        text: 'Growing existing accounts, which is usually cheaper and easier than winning new ones.',
      },
      {
        label: 'AI in the workflow',
        text: 'Using AI to research accounts, draft outreach, and keep the CRM tidy, with your judgement leading every buyer conversation.',
      },
      {
        label: 'Using AI responsibly',
        text: 'Keeping outreach genuine and personalised rather than blasting generic AI messages that buyers ignore.',
      },
    ],
    callout:
      'AI can speed up research and admin, but relationships and trust are still built by a person. The seller who uses AI to prepare better, then shows up human, wins.',
    chips: ['Retention', 'Upsell & cross-sell', 'Referrals', 'AI for research', 'Responsible AI'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need experience or a degree to get into B2B sales?',
    a: 'Usually not a specific degree. B2B sales is one of the more accessible high-earning careers, and many people start in entry-level roles like sales development. What matters most is coachability, work ethic, communication, and resilience, which you can show without a particular background.',
  },
  {
    q: 'What does a typical B2B sales career path look like?',
    a: 'Many people start as a sales development representative doing prospecting, move to an account executive role owning deals end to end, and then grow into senior sales, management, or specialised roles. Each step builds on the skills in this roadmap.',
  },
  {
    q: 'How long does it take to get good at B2B sales?',
    a: 'You can become effective in an entry role within months, but sales skill keeps growing for years with reps and feedback. How fast you grow depends on how many real conversations you have and how honestly you review them.',
  },
  {
    q: 'Do I have to be a natural extrovert?',
    a: 'No. Plenty of successful sellers are introverts. Modern B2B selling rewards preparation, listening, and real curiosity about a buyer’s problem more than being the loudest person in the room. It’s a learnable craft, not a personality type.',
  },
  {
    q: 'Isn’t sales just talking people into things?',
    a: 'Good B2B sales is close to the opposite. It’s helping a buyer understand their problem and make a sound decision, sometimes including telling them you’re not the right fit. Trust is the asset that makes a sales career last.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Prospecting, discovery, and communication are the core early on. Negotiation, forecasting, and account growth deepen with experience and seniority, and the mix shifts as you move from an entry role to owning full deals.',
  },
];

export default function B2bSalesRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to get into B2B Sales</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills B2B sellers use on the job, from sales foundations and product
          knowledge through prospecting, qualification, outreach, discovery, consultative selling, demos, objection
          handling, negotiation, closing, and AI in sales. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Sales is learned by doing, so
          practise these in real conversations, because you get better with every rep and every honest review.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a real outreach and account system</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You can show sales ability before you have a sales job. A worked example of how you’d target, reach, and
            move a real account is what a hiring manager wants to see. It proves you understand the process.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Define an ideal customer profile for a product you like, and build a list of ten companies that fit.',
              'Write a short, personalised outreach sequence for one of them, aimed at their world rather than your pitch.',
              'Draft the discovery questions you’d ask, and the business case you’d hope to build from the answers.',
              'If you can, actually run outreach for a small business or your own side project and track the replies.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Keep it and be ready to walk through your thinking. Interviewers for sales roles care far more about how
            you approach a deal than about a polished CV.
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
            role: real practice in the right order (role-plays, discovery, behavioural), a guided project track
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
