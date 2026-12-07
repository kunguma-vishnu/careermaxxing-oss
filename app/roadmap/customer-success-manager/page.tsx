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
  TuneIcon,
  CheckIcon,
  TrendingUpIcon,
  GaugeIcon,
  SparkIcon,
  CoinIcon,
  BriefcaseIcon,
  UserIcon,
  SparkleIcon,
  RocketIcon,
} from '@/components/icons';

/**
 * Public "How to become a Customer Success Manager" learning roadmap.
 *
 * Customer Success Manager is in the product catalog (lib/roadmap/roles.ts) and
 * was flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so
 * this page ends with the standard Interview Ready signup bridge, same as every
 * published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'customer-success-manager';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Customer Success Manager: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a customer success manager: what the role is, product and domain knowledge, onboarding, driving adoption, relationships, health scores and metrics, renewals and expansion, handling churn and escalations, being the voice of the customer, and AI. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'What customer success actually is',
    icon: <BookIcon className={iconClass} />,
    summary:
      'A customer success manager makes sure customers get real value from a product so they stay, grow, and advocate. It is proactive and outcome-focused, which sets it apart from reactive support.',
    points: [
      {
        label: 'The core of the role',
        text: 'Helping customers reach their goals with the product, because a customer who succeeds renews and grows.',
      },
      {
        label: 'Proactive, not reactive',
        text: 'Reaching out before problems appear, unlike support, which mostly responds to tickets.',
      },
      {
        label: 'Success vs support vs account management',
        text: 'Success owns ongoing value and outcomes; support fixes issues; account management often owns the commercial relationship. They overlap and vary by company.',
      },
      {
        label: 'Why it matters',
        text: 'For subscription businesses, keeping and growing customers is often where most of the value is, which is why the role exists.',
      },
    ],
    callout:
      'Customer success sits between the customer and the company, and its job is to make the customer successful. That is different from just keeping them happy, and different from just closing tickets.',
    chips: ['The CSM role', 'Proactive', 'Outcomes', 'Success vs support', 'Retention'],
  },
  {
    step: '02',
    title: 'Product & domain knowledge',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'You can’t guide customers to value in a product you don’t know, or an industry you don’t understand. Deep product and domain knowledge is the foundation.',
    points: [
      {
        label: 'Knowing the product',
        text: 'Understanding what the product does, its strengths, and its limits well enough to advise honestly.',
      },
      {
        label: 'The customer’s world',
        text: 'Learning the customer’s industry and goals, so your guidance connects the product to their outcomes.',
      },
      {
        label: 'Use cases',
        text: 'Knowing the common ways customers get value, so you can point each one toward what works.',
      },
      {
        label: 'Enough technical depth',
        text: 'For technical products, enough understanding to be credible and solve real problems.',
      },
    ],
    chips: ['Product knowledge', 'Domain knowledge', 'Use cases', 'Technical credibility'],
  },
  {
    step: '03',
    title: 'Onboarding',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'The start of a customer relationship sets its whole trajectory. Getting customers to their first real value quickly is one of the highest-impact things a CSM does.',
    points: [
      {
        label: 'A strong start',
        text: 'Designing an onboarding that gets a new customer set up and seeing value fast.',
      },
      {
        label: 'Time to value',
        text: 'Reducing the delay between signing up and getting a first real result, which shapes retention.',
      },
      {
        label: 'Setting expectations',
        text: 'Being clear about what success looks like and how you’ll get there together.',
      },
      {
        label: 'Early momentum',
        text: 'Building early wins that give the customer confidence and reasons to keep going.',
      },
    ],
    callout:
      'A rocky onboarding is hard to recover from, and a great one carries the relationship for months. It is often where a CSM has the most influence over whether a customer stays.',
    chips: ['Onboarding', 'Time to value', 'Expectation setting', 'Early wins'],
  },
  {
    step: '04',
    title: 'Driving adoption & value',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Ongoing success is about customers actually using the product to reach their goals. Driving adoption and demonstrating value is the day-to-day of the role.',
    points: [
      {
        label: 'Adoption',
        text: 'Helping customers use the features that matter for their goals, not only log in.',
      },
      {
        label: 'Demonstrating value',
        text: 'Showing customers the results they’re getting, so the product’s worth is visible at renewal time.',
      },
      {
        label: 'Best practices',
        text: 'Sharing what works, from your experience across many customers, to help each one succeed.',
      },
      {
        label: 'Business reviews',
        text: 'Regular check-ins that align on goals, progress, and next steps.',
      },
    ],
    chips: ['Adoption', 'Demonstrating value', 'Best practices', 'Business reviews'],
  },
  {
    step: '05',
    title: 'Relationships & communication',
    icon: <UserIcon className={iconClass} />,
    summary:
      'Customer success is a relationship business. Building trust with the right people, and communicating well, is what makes everything else work.',
    points: [
      {
        label: 'Building trust',
        text: 'Being reliable, honest, and helpful, so customers see you as a partner rather than a vendor.',
      },
      {
        label: 'Knowing the stakeholders',
        text: 'Understanding who matters at the customer, from daily users to the executive who signs the renewal.',
      },
      {
        label: 'Difficult conversations',
        text: 'Handling unhappy customers and hard messages calmly and constructively.',
      },
      {
        label: 'Clear communication',
        text: 'Keeping customers informed and setting honest expectations, so there are no unpleasant surprises.',
      },
    ],
    callout:
      'When a renewal is at risk, the relationship you built months earlier is what you draw on. Trust is not a soft extra in this role; it is the asset that keeps customers through rough patches.',
    chips: ['Trust', 'Stakeholders', 'Difficult conversations', 'Communication'],
  },
  {
    step: '06',
    title: 'Health scores & metrics',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Modern customer success is data-informed. Understanding the numbers lets you spot risk early and focus your time where it matters.',
    points: [
      {
        label: 'Customer health scores',
        text: 'Reading the signals (usage, engagement, sentiment) that show whether a customer is thriving or at risk.',
      },
      {
        label: 'The key metrics',
        text: 'Retention, churn, net revenue retention, and adoption, and what each tells you about the business.',
      },
      {
        label: 'Spotting risk early',
        text: 'Noticing warning signs, like falling usage, in time to act before a customer decides to leave.',
      },
      {
        label: 'Prioritising your time',
        text: 'Using data to decide which accounts need attention now, since you can’t give everyone equal time.',
      },
    ],
    chips: ['Health scores', 'Retention & churn', 'Net revenue retention', 'Risk signals', 'Prioritisation'],
  },
  {
    step: '07',
    title: 'Renewals & expansion',
    icon: <CoinIcon className={iconClass} />,
    summary:
      'Keeping and growing revenue is often part of the CSM role. This is where customer success meets the commercial side of the business.',
    points: [
      {
        label: 'Renewals',
        text: 'Securing renewals by making the value clear well before the contract comes up, not scrambling at the end.',
      },
      {
        label: 'Expansion',
        text: 'Spotting genuine opportunities to grow an account through upsell and cross-sell that serve the customer.',
      },
      {
        label: 'Making the case',
        text: 'Framing the value delivered so a renewal or expansion is an easy decision for the customer.',
      },
      {
        label: 'Working with sales',
        text: 'Partnering with sales on the commercial parts, since the split between the roles varies by company.',
      },
    ],
    callout:
      'The best expansion comes from real customer value, not pressure. A CSM who has helped a customer succeed has earned the right to suggest growing the relationship.',
    chips: ['Renewals', 'Upsell & cross-sell', 'Value framing', 'Working with sales'],
  },
  {
    step: '08',
    title: 'Handling churn & escalations',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Not every account goes smoothly. Handling at-risk customers and escalations well is a core skill, and it protects revenue directly.',
    points: [
      {
        label: 'Saving at-risk accounts',
        text: 'Diagnosing why a customer is unhappy and addressing the real cause, not only the symptom.',
      },
      {
        label: 'Escalations',
        text: 'Coordinating a calm, effective response when something goes seriously wrong for a customer.',
      },
      {
        label: 'Learning from churn',
        text: 'Understanding why customers leave and feeding that back so the same pattern is prevented.',
      },
      {
        label: 'Graceful endings',
        text: 'Handling departures professionally, since a well-treated former customer can still return or refer.',
      },
    ],
    chips: ['At-risk accounts', 'Escalations', 'Churn analysis', 'Professionalism'],
  },
  {
    step: '09',
    title: 'Voice of the customer',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'CSMs hear what customers really think, which makes them a useful source of insight. Carrying that back into the company is part of the job.',
    points: [
      {
        label: 'Gathering feedback',
        text: 'Listening for what customers need, struggle with, and wish the product did.',
      },
      {
        label: 'Influencing the product',
        text: 'Turning recurring customer pain into clear input for product and engineering.',
      },
      {
        label: 'Advocacy and references',
        text: 'Turning successful customers into references, case studies, and advocates.',
      },
      {
        label: 'Working across teams',
        text: 'Partnering with product, sales, and support so the whole company serves the customer better.',
      },
    ],
    chips: ['Customer feedback', 'Product influence', 'Advocacy', 'Cross-team work'],
  },
  {
    step: '10',
    title: 'AI & the modern CSM',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing customer success work, from spotting risk to drafting communication. Used well it frees time for relationships; the human judgement stays central.',
    points: [
      {
        label: 'AI for insight',
        text: 'Using AI to analyse usage and sentiment so you spot risk and opportunity earlier.',
      },
      {
        label: 'AI in your workflow',
        text: 'Drafting emails, summaries, and account notes faster, while keeping the message personal and accurate.',
      },
      {
        label: 'Scaling attention',
        text: 'Using automation to serve more customers well, without letting the relationship feel automated.',
      },
      {
        label: 'The human core',
        text: 'Trust and judgement are still the core of the role, and are what AI can’t replace.',
      },
    ],
    callout:
      'AI can handle the busywork and surface signals, which leaves more room for what makes a great CSM: real relationships, honest guidance, and the judgement to know what a customer actually needs.',
    chips: ['AI for insight', 'AI drafting', 'Scaling attention', 'Human relationships'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between customer success, customer support, and account management?',
    a: 'They overlap and vary by company. Customer support is mostly reactive, resolving issues customers raise. Customer success is proactive, making sure customers reach their goals with the product so they stay and grow. Account management often owns the commercial relationship and the deal. In smaller companies one person may do all three; in larger ones they’re distinct.',
  },
  {
    q: 'Do I need to be technical?',
    a: 'It depends on the product. For technical or developer products, enough technical depth to be credible and solve real problems matters a lot. For many products, understanding the customer’s goals and the product’s value matters more than deep technical skill. Either way, the core is relationships, communication, and driving outcomes.',
  },
  {
    q: 'What background do CSMs usually come from?',
    a: 'A wide range: support, sales, account management, consulting, or the industry the product serves. There’s no single required path, which makes demonstrated skills, empathy, communication, organisation, and a focus on outcomes, matter more than a specific title.',
  },
  {
    q: 'Is customer success a sales role?',
    a: 'Partly, at some companies. Many CSMs own or contribute to renewals and expansion, so commercial awareness helps. But the approach is different from sales: success comes from helping customers reach their goals, and revenue follows from that rather than from pressure.',
  },
  {
    q: 'How long does it take to become a customer success manager?',
    a: 'Often less time than people expect, if you already work near customers. Many people move in from support, sales, or industry roles by taking on success-style responsibilities where they are. Real experience helping customers succeed speeds it up.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Product knowledge, onboarding, relationships, and driving adoption are the core. Renewals, expansion, and health-score analytics you deepen as your role demands, and CSM roles vary a lot between high-volume and high-touch models.',
  },
];

export default function CustomerSuccessManagerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Customer Success Manager</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills customer success managers use on the job, from product and domain
          knowledge through onboarding, driving adoption, relationships, health metrics, renewals and expansion,
          handling churn, being the voice of the customer, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. This role is learned through
          real customer relationships, so practise the mindset on any customer-facing work you can, because judgement
          comes from doing it.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a success plan you can talk through</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You can show customer-success thinking before you have the title. A worked example of how you’d take a
            customer from onboarding to renewal is what a hiring manager wants to see.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Pick a product you know and write an onboarding plan that gets a new customer to first value fast.',
              'Define what a healthy customer looks like for it, and the warning signs you’d watch for.',
              'Draft how you’d run a business review: the goals, the progress, and the next steps you’d propose.',
              'Write how you’d handle an at-risk account, from diagnosing the real problem to making the case to stay.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Keep it and be ready to walk through your reasoning. Interviews for these roles care most about how you
            think about customer outcomes and relationships.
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
            role: real practice in the right order (product/domain fluency, lifecycle management, commercial conversations, health scores and execution), a guided Build-a-Project track alongside it, and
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
