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
  SparkleIcon,
  TuneIcon,
  SparkIcon,
  CheckIcon,
  GaugeIcon,
  ShieldIcon,
  RouteIcon,
  TrendingUpIcon,
  CoinIcon,
  UserIcon,
  RocketIcon,
} from '@/components/icons';

/**
 * Public "How to become an AI Product Manager" learning roadmap.
 *
 * AI Product Manager is in the product catalog (lib/roadmap/roles.ts) and was
 * flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this
 * page ends with the standard Interview Ready signup bridge, same as every
 * published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'ai-product-manager';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become an AI Product Manager: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming an AI product manager: product foundations, how AI models actually work, designing for non-determinism, data and evaluation, AI UX, quality and safety, metrics for AI, cost and latency trade-offs, and shipping AI responsibly. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Product management foundations',
    icon: <BookIcon className={iconClass} />,
    summary:
      'An AI product manager is a product manager first. The core craft (user problems, prioritisation, working with a team, metrics) still applies, so build or bring that foundation before the AI-specific parts.',
    points: [
      {
        label: 'The PM core',
        text: 'Product sense, discovery, prioritisation, and stakeholder work. Our Product Manager roadmap covers this groundwork in full.',
      },
      {
        label: 'Outcomes over features',
        text: 'Owning a real user and business outcome, which matters more, not less, when the technology is exciting.',
      },
      {
        label: 'Working with a team',
        text: 'Collaborating with engineering and design, now including data scientists and ML engineers.',
      },
      {
        label: 'What actually changes',
        text: 'The rest of this roadmap focuses on where AI products differ from ordinary software, rather than repeating general PM advice.',
      },
    ],
    callout:
      'The biggest trap in AI PM roles is treating AI as a magic feature bolted onto normal product work. Good AI PMs pair solid product judgement with a real understanding of how models behave. The rest of this roadmap covers that.',
    chips: ['Product sense', 'Prioritisation', 'Discovery', 'Working with a team'],
  },
  {
    step: '02',
    title: 'How AI models actually work',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'You can’t make good calls about a technology you don’t understand. AI PMs need a working, non-hand-wavy grasp of what models can and can’t do.',
    points: [
      {
        label: 'Capabilities and limits',
        text: 'What machine learning and large language models are good at, and where they reliably fall short.',
      },
      {
        label: 'Probabilistic, not rule-based',
        text: 'Models produce likely outputs, not guaranteed ones. This single fact reshapes how you scope and design a product.',
      },
      {
        label: 'Training and data',
        text: 'Why models reflect their training data, and how that leads to bias, gaps, and confidently wrong answers.',
      },
      {
        label: 'Enough depth to decide',
        text: 'You don’t need to train models, but you need to reason about them well enough to make product calls and push back on hype.',
      },
    ],
    chips: ['Capabilities & limits', 'Probabilistic output', 'Training data', 'Bias', 'Technical literacy'],
  },
  {
    step: '03',
    title: 'Designing for non-determinism',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Traditional software gives the same output for the same input. AI often doesn’t. Designing products around that uncertainty is the core of the role.',
    points: [
      {
        label: 'Embracing variability',
        text: 'Accepting that the same request can yield different answers, and designing the experience so that’s acceptable.',
      },
      {
        label: 'Designing for failure',
        text: 'Planning for wrong, weird, and low-confidence outputs as normal cases, not rare edge cases.',
      },
      {
        label: 'Confidence and fallbacks',
        text: 'Showing uncertainty, offering alternatives, and falling back gracefully when the model isn’t sure.',
      },
      {
        label: 'Human in the loop',
        text: 'Deciding when a person should review or approve, and designing that hand-off well.',
      },
    ],
    callout:
      'The hardest shift for a PM moving into AI is giving up the assumption of a correct answer. Great AI products are designed so that being sometimes wrong is safe and recoverable.',
    chips: ['Non-determinism', 'Designing for failure', 'Confidence & fallbacks', 'Human in the loop'],
  },
  {
    step: '04',
    title: 'Data, feedback loops & the product',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'For AI products, data is part of the product, not only fuel for it. Understanding data and feedback loops is central to AI product strategy.',
    points: [
      {
        label: 'Data as a moat',
        text: 'How proprietary data and usage can make a product better over time, and why that shapes strategy.',
      },
      {
        label: 'Feedback loops',
        text: 'Designing ways for user interactions to improve the product, and understanding the risks when they go wrong.',
      },
      {
        label: 'The cold-start problem',
        text: 'Delivering value before you have much data, a common early challenge for AI features.',
      },
      {
        label: 'Data quality and rights',
        text: 'Knowing where data comes from, whether you can use it, and how its quality caps what a model can do.',
      },
    ],
    chips: ['Data strategy', 'Feedback loops', 'Cold start', 'Data quality', 'Data rights'],
  },
  {
    step: '05',
    title: 'Evaluation methodology',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'This is the biggest difference between AI PMs and regular PMs. AI output isn’t simply right or wrong, so deciding how to measure whether a feature is good takes real work.',
    points: [
      {
        label: 'Defining good',
        text: 'Turning a fuzzy goal like helpful or accurate into something you can actually measure and hold a bar to.',
      },
      {
        label: 'Evaluation sets',
        text: 'Building test cases that represent real use, so you can compare model and prompt changes honestly.',
      },
      {
        label: 'Offline and online eval',
        text: 'Measuring quality before launch, then watching real-world performance after, since the two often differ.',
      },
      {
        label: 'Human and automated judging',
        text: 'Combining human review with automated and model-based evaluation, and knowing the limits of each.',
      },
    ],
    callout:
      'Without a real evaluation method you can’t tell whether a change helped or hurt. Owning how quality is defined and measured is the highest-value thing an AI PM does.',
    chips: ['Defining quality', 'Eval sets', 'Offline & online eval', 'Human & auto judging', 'Regression testing'],
  },
  {
    step: '06',
    title: 'AI user experience',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'AI features need their own design patterns. Setting the right expectations and building trust is what makes an AI product usable rather than frustrating.',
    points: [
      {
        label: 'Setting expectations',
        text: 'Being honest in the interface about what the AI can do, so users aren’t surprised or misled.',
      },
      {
        label: 'Building trust',
        text: 'Showing sources, reasoning, or confidence so users can judge when to rely on an output.',
      },
      {
        label: 'Correction and control',
        text: 'Making it easy for users to edit, undo, or steer, since they will need to.',
      },
      {
        label: 'Latency and streaming',
        text: 'Designing for the wait, including streaming partial results, because AI responses are rarely instant.',
      },
    ],
    chips: ['Expectation setting', 'Trust & transparency', 'User control', 'Streaming UX'],
  },
  {
    step: '07',
    title: 'Quality, safety & responsible AI',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'AI products can fail in ways ordinary software can’t: harmful, biased, or confidently wrong output. Managing that risk is a core part of the AI PM job.',
    points: [
      {
        label: 'Guardrails',
        text: 'Deciding what the product must never do, and working with engineering to enforce it.',
      },
      {
        label: 'Bias and fairness',
        text: 'Watching for unfair or harmful behaviour, and treating it as a product problem, not only a technical one.',
      },
      {
        label: 'Safety and misuse',
        text: 'Thinking about how a feature could be misused, and guarding against prompt injection where user input reaches a model.',
      },
      {
        label: 'Honesty over hype',
        text: 'Being straight with users and leadership about what the product can and can’t do reliably.',
      },
    ],
    callout:
      'A single harmful or embarrassing AI output can do real damage to trust and to people. Responsible AI is not a compliance checkbox for a PM; it is part of shipping a product that holds up with real users.',
    chips: ['Guardrails', 'Bias & fairness', 'Safety', 'Prompt injection', 'Honesty'],
  },
  {
    step: '08',
    title: 'Metrics for AI products',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'The usual product metrics still matter, but AI products add quality, cost, and trust dimensions that need their own measures.',
    points: [
      {
        label: 'Quality metrics',
        text: 'Tracking accuracy, helpfulness, or task success over time, not only engagement.',
      },
      {
        label: 'Trust and adoption',
        text: 'Watching whether users rely on the AI, override it, or abandon it, which tells you more than raw usage.',
      },
      {
        label: 'Guarding against bad wins',
        text: 'Noticing when an engagement metric rises while the product quietly gets worse or less trustworthy.',
      },
      {
        label: 'Feedback signals',
        text: 'Capturing thumbs, edits, and corrections as measurable signals of quality.',
      },
    ],
    chips: ['Quality metrics', 'Trust & adoption', 'Task success', 'Feedback signals'],
  },
  {
    step: '09',
    title: 'Cost, latency & scaling trade-offs',
    icon: <CoinIcon className={iconClass} />,
    summary:
      'AI features have real per-use costs and speed limits that shape the product. AI PMs make trade-offs that regular PMs rarely have to.',
    points: [
      {
        label: 'The cost of a request',
        text: 'Understanding that each AI call costs money and time, which changes what features are viable.',
      },
      {
        label: 'Quality vs cost vs speed',
        text: 'Balancing a better model against a cheaper or faster one, a constant AI product decision.',
      },
      {
        label: 'When AI is the wrong tool',
        text: 'Recognising when simpler logic solves the problem better, and not using AI for its own sake.',
      },
      {
        label: 'Scaling economics',
        text: 'Thinking through what a feature costs at scale before it becomes a surprise on the bill.',
      },
    ],
    chips: ['Per-request cost', 'Quality vs cost vs speed', 'When not to use AI', 'Scaling economics'],
  },
  {
    step: '10',
    title: 'Working with AI teams & the market',
    icon: <UserIcon className={iconClass} />,
    summary:
      'AI PMs work with data scientists and ML engineers, and in a fast-moving market. Both require judgement that general PM skills don’t fully cover.',
    points: [
      {
        label: 'Collaborating on models',
        text: 'Working with data scientists and ML engineers, and knowing enough to have credible conversations about model choices.',
      },
      {
        label: 'Build, buy, or call an API',
        text: 'Deciding when to use a foundation-model API, fine-tune, or build, based on cost, control, and differentiation.',
      },
      {
        label: 'A fast-moving field',
        text: 'Keeping up as capabilities shift monthly, without chasing every new model release into the product.',
      },
      {
        label: 'Anchoring decisions in evidence',
        text: 'Basing choices on evaluation and user value rather than demos and hype, which age quickly.',
      },
    ],
    callout:
      'The AI market moves fast enough that today’s specific tools will change. The skills that last are product judgement, evaluation, and knowing how models behave, so that’s what this roadmap focuses on.',
    chips: ['Working with AI teams', 'Build vs buy', 'Staying current', 'Evidence over hype'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'How is an AI product manager different from a regular product manager?',
    a: 'The core PM craft is the same: understanding users, prioritising, and shipping through a team. What differs is the material you work with. AI products are probabilistic rather than deterministic, so you design for uncertainty and failure, you own how quality is defined and evaluated, you weigh cost and latency per request, and you manage new risks around safety and bias. This roadmap focuses on those differences rather than repeating general PM advice, which our Product Manager roadmap already covers.',
  },
  {
    q: 'Do I need to be a machine learning expert or know how to code?',
    a: 'No. You need a working, honest understanding of how models behave, what they can and can’t do, and how evaluation works, so you can make sound product decisions and collaborate with data scientists and ML engineers. You don’t need to train models or write production code, though technical literacy helps.',
  },
  {
    q: 'Should I learn product management first, or the AI parts?',
    a: 'Product management first. AI product management is a specialisation on top of solid PM fundamentals, not a replacement for them. If you’re newer to the role, work through the core product skills first, then layer on the AI-specific judgement here.',
  },
  {
    q: 'What’s the single most important AI-specific skill?',
    a: 'Evaluation. Because AI output isn’t simply right or wrong, the ability to define what good means and measure it rigorously is what lets you improve a product with confidence. It’s the clearest difference between strong AI PMs and ones who only ship demos.',
  },
  {
    q: 'How long does it take to become an AI product manager?',
    a: 'There’s no set timeline. It depends on building product judgement and getting hands-on experience with AI features. Many people move in from product, data, or engineering roles by taking on AI-related work where they are. Shipping and evaluating a real AI feature is the most convincing preparation.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Product fundamentals, understanding how models behave, designing for non-determinism, and evaluation are the core. Cost trade-offs, safety, and metrics you deepen as your product demands, and the emphasis shifts a lot depending on whether you work on consumer or enterprise AI.',
  },
];

export default function AiProductManagerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become an AI Product Manager</h1>
        <p className="mt-4 max-w-2xl text-slate">
          A roadmap for what makes AI product management different from ordinary product work: how
          models actually behave, designing for non-determinism, data and evaluation, AI UX, safety, metrics, and
          cost trade-offs. It builds on core PM skills and goes from basics to advanced. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. This roadmap assumes core product skills, which our{' '}
          <Link href="/roadmap/product-manager" className="text-primary hover:underline">
            Product Manager roadmap
          </Link>{' '}
          covers, and focuses on what is different about AI products. Work down the spine in order; each
          stage assumes the ones above it.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Ship and evaluate a real AI feature</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You prove AI product judgement by doing it. The best preparation is shaping a real AI feature, defining what good means for it, and measuring whether it delivered.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Take a real problem and design an AI feature for it, being explicit about how it should behave when the model is wrong.',
              'Write the evaluation plan: what good means, the test cases, and how you’d measure it before and after launch.',
              'Build a simple version using a foundation-model API, even a rough prototype, and try it on real inputs.',
              'Do a teardown of an AI product you use: where it sets expectations well, and where its non-determinism hurts.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Write it up with your reasoning, especially the evaluation. Being able to explain how you’d know an AI
            feature is working is what these interviews test.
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
            role: real practice in the right order (AI fundamentals for PMs, AI product sense, AI metrics and evals, AI execution and risk), a guided Build-a-Project track alongside it, and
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
