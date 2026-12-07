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
  GaugeIcon,
  SparkIcon,
  ZapIcon,
  SparkleIcon,
  RouteIcon,
  ListIcon,
  RocketIcon,
  CheckIcon,
  ShieldIcon,
  TrendingUpIcon,
  TargetIcon,
} from '@/components/icons';

/**
 * Public "How to become an AI Engineer" learning roadmap.
 *
 * AI Engineer is in the product catalog (lib/roadmap/roles.ts, Phase 1 role
 * expansion) and was flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after
 * live-verified product support, so this page ends with the standard
 * Interview Ready signup bridge, same as every published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'ai-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become an AI Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming an AI engineer: programming and math foundations, machine learning, deep learning, LLMs, building AI applications, data engineering, MLOps, evaluation, responsible AI, and scaling. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Programming & software foundations',
    icon: <BookIcon className={iconClass} />,
    summary:
      'AI engineering is mostly software engineering. Get good at programming before you touch models, because most of the job is still building software that works.',
    points: [
      {
        label: 'Python, deeply',
        text: 'Almost all AI work happens in Python. Learn it properly: data structures, control flow, error handling, and idiomatic style.',
      },
      {
        label: 'Software engineering',
        text: 'Version control, testing, clean code, and working in a codebase. AI systems are software, and they rot without these.',
      },
      {
        label: 'APIs & the web',
        text: 'How services talk over HTTP, since most AI features are delivered as (and consume) APIs.',
      },
      {
        label: 'Data handling',
        text: 'Reading, transforming, and validating data in code. You will do this every day.',
      },
    ],
    callout:
      '“AI engineer” spans a spectrum, from applying existing models in products to training them from scratch. Both ends rest on solid software engineering, which is why it comes first.',
    chips: ['Python', 'Git & testing', 'Clean code', 'APIs', 'Data handling'],
  },
  {
    step: '02',
    title: 'Math & ML foundations',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'You don’t need a maths PhD, but you do need enough intuition to understand why models behave as they do. Aim for working understanding, not proofs.',
    points: [
      {
        label: 'Linear algebra',
        text: 'Vectors, matrices, and operations: the language models are built and computed in (embeddings are vectors).',
      },
      {
        label: 'Probability & statistics',
        text: 'Distributions, expectation, and uncertainty: the foundation of how models learn and how you evaluate them.',
      },
      {
        label: 'Calculus intuition',
        text: 'Gradients and optimisation at a conceptual level, enough to understand how models are trained.',
      },
      {
        label: 'Why it matters',
        text: 'The goal is intuition that helps you debug, evaluate, and reason about models, not memorising formulas.',
      },
    ],
    chips: ['Linear algebra', 'Probability', 'Statistics', 'Calculus intuition', 'Optimisation'],
  },
  {
    step: '03',
    title: 'Machine learning fundamentals',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Classic ML is what modern AI is built on. These ideas (training, generalisation, evaluation) apply to every model you’ll ever work with.',
    points: [
      {
        label: 'Supervised & unsupervised learning',
        text: 'Learning from labelled data vs finding structure in unlabelled data. These are the two basic approaches.',
      },
      {
        label: 'Training & generalisation',
        text: 'Train/validation/test splits, overfitting vs underfitting, and the bias-variance trade-off.',
      },
      {
        label: 'Evaluation metrics',
        text: 'Accuracy, precision/recall, and why the right metric depends entirely on the problem. A wrong metric hides a broken model.',
      },
      {
        label: 'Core algorithms',
        text: 'A working knowledge of workhorse models (regression, trees, clustering) that still solve many real problems better than deep learning.',
      },
    ],
    callout:
      'Don’t skip classic ML to jump straight to LLMs. Overfitting, evaluation, and generalisation are the ideas that let you ship AI that works instead of demos.',
    chips: ['Supervised / unsupervised', 'Overfitting', 'Train/val/test', 'Evaluation metrics', 'Core algorithms'],
  },
  {
    step: '04',
    title: 'Deep learning',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'Neural networks power modern AI. Understand how they work. Even if you mostly use pre-trained models, this is what lets you reason about them.',
    points: [
      {
        label: 'Neural networks',
        text: 'Neurons, layers, activations, and how a network represents and transforms information.',
      },
      {
        label: 'Training deep models',
        text: 'Backpropagation, loss functions, and gradient descent: how a network learns from data, conceptually.',
      },
      {
        label: 'Architectures',
        text: 'The families: convolutional networks for images, sequence models, and transformers, the architecture behind modern language models.',
      },
      {
        label: 'Frameworks',
        text: 'Fluency in a deep-learning framework (PyTorch and its peers) to build, train, and run models.',
      },
    ],
    chips: ['Neural networks', 'Backpropagation', 'Transformers', 'CNNs', 'PyTorch & peers'],
  },
  {
    step: '05',
    title: 'Working with LLMs & foundation models',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'Most applied AI work today is built on large language models, so learn to use them well.',
    points: [
      {
        label: 'How LLMs work',
        text: 'Tokenisation, context windows, and the idea of predicting the next token, enough to reason about their strengths and failure modes.',
      },
      {
        label: 'Prompting',
        text: 'Designing prompts, giving examples, and structuring instructions to get reliable output. A real, learnable skill.',
      },
      {
        label: 'Embeddings',
        text: 'Turning text into vectors to measure similarity and power search and retrieval.',
      },
      {
        label: 'Adapt vs prompt',
        text: 'When prompting is enough versus when fine-tuning or other adaptation is worth the cost. A key judgement call.',
      },
    ],
    chips: ['Tokenisation', 'Context windows', 'Prompting', 'Embeddings', 'Fine-tuning vs prompting'],
  },
  {
    step: '06',
    title: 'Building LLM applications',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Turning a model into a product is a separate skill from understanding the model. It’s what most applied AI engineers do all day.',
    points: [
      {
        label: 'Retrieval-augmented generation (RAG)',
        text: 'Answering from your own data by retrieving relevant context at query time. It’s the dominant pattern for factual, current AI features.',
      },
      {
        label: 'Vector databases',
        text: 'Storing and searching embeddings efficiently to power retrieval at scale.',
      },
      {
        label: 'Tool use & agents',
        text: 'Letting models call functions and tools to act, and orchestrating multi-step workflows with appropriate guardrails.',
      },
      {
        label: 'Structured output & reliability',
        text: 'Getting predictable, parseable output, handling failures, and designing around non-determinism.',
      },
    ],
    callout:
      'Most production AI value today comes from applying models well (retrieval, orchestration, evaluation, and reliability) rather than training new ones. Most AI engineering jobs right now are about this step.',
    chips: ['RAG', 'Vector databases', 'Tool use & agents', 'Orchestration', 'Structured output'],
  },
  {
    step: '07',
    title: 'Data engineering for AI',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Models are only as good as their data. A large share of real AI work is getting the right data, clean and in the right shape.',
    points: [
      {
        label: 'Data pipelines',
        text: 'Collecting, cleaning, and transforming data reliably and repeatably at scale.',
      },
      {
        label: 'Data quality & labelling',
        text: 'Ensuring data is accurate and representative, and how labelled datasets are created and maintained.',
      },
      {
        label: 'Preparing data for models',
        text: 'Chunking, embedding, and structuring data for training and retrieval.',
      },
      {
        label: 'Bias in data',
        text: 'Recognising that biased or unrepresentative data produces biased models. It’s a data problem before it’s a model problem.',
      },
    ],
    chips: ['Data pipelines', 'Data quality', 'Labelling', 'Chunking & embedding', 'Data bias'],
  },
  {
    step: '08',
    title: 'MLOps & deployment',
    icon: <RocketIcon className={iconClass} />,
    summary:
      'A model in a notebook helps no one. Getting models into production and keeping them healthy is what makes you an engineer and not only an experimenter.',
    points: [
      {
        label: 'Serving models',
        text: 'Exposing models behind APIs and running inference reliably in production.',
      },
      {
        label: 'Versioning & reproducibility',
        text: 'Tracking models, data, and experiments so results can be reproduced and rolled back.',
      },
      {
        label: 'Monitoring & drift',
        text: 'Watching quality, latency, and cost in production, and detecting when a model degrades as the world changes.',
      },
      {
        label: 'CI/CD & containers',
        text: 'Automated pipelines and containerisation to deploy AI systems consistently.',
      },
    ],
    chips: ['Model serving', 'Versioning', 'Monitoring', 'Model drift', 'CI/CD & containers'],
  },
  {
    step: '09',
    title: 'Evaluation & testing',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Evaluating AI is harder than testing normal software because output isn’t simply right or wrong. Good AI engineers are careful about evaluation.',
    points: [
      {
        label: 'Offline & online evaluation',
        text: 'Measuring quality on held-out data before launch, and monitoring real-world performance after.',
      },
      {
        label: 'LLM-specific evaluation',
        text: 'Building eval sets, using rubrics and model-graded evaluation, and tracking quality as prompts and models change.',
      },
      {
        label: 'Guardrails',
        text: 'Detecting and constraining bad output: hallucinations, unsafe content, and off-task responses.',
      },
      {
        label: 'Measuring what matters',
        text: 'Tying evaluation to real user value, not benchmark scores that can mislead.',
      },
    ],
    callout:
      'Without solid evaluation you can’t tell whether a change helped or hurt. Evals are what turn AI tinkering into engineering.',
    chips: ['Offline / online eval', 'Eval sets', 'LLM-as-judge', 'Guardrails', 'Hallucination checks'],
  },
  {
    step: '10',
    title: 'Responsible AI & safety',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'AI systems affect real people, so building them responsibly is part of the engineering, not an afterthought. Employers now expect it.',
    points: [
      {
        label: 'Bias & fairness',
        text: 'Recognising and mitigating unfair or harmful behaviour that data and models can encode.',
      },
      {
        label: 'Privacy & security',
        text: 'Protecting user data, and defending against prompt injection and misuse wherever user input reaches a model.',
      },
      {
        label: 'Transparency',
        text: 'Being honest about what a system can and can’t do, showing sources, and keeping humans in control.',
      },
      {
        label: 'Governance',
        text: 'Awareness of the emerging norms and regulations around deploying AI responsibly.',
      },
    ],
    chips: ['Bias & fairness', 'Privacy', 'Prompt injection', 'Transparency', 'Governance'],
  },
  {
    step: '11',
    title: 'Systems & scaling',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Running AI at scale is an engineering challenge of its own. Cost, latency, and hardware become central once real traffic arrives.',
    points: [
      {
        label: 'Cost & latency',
        text: 'Managing the real trade-offs between quality, speed, and cost that dominate production AI decisions.',
      },
      {
        label: 'Optimising inference',
        text: 'Caching, batching, and other techniques to serve models efficiently at scale.',
      },
      {
        label: 'Hardware awareness',
        text: 'How GPUs and accelerators affect what’s feasible, and the basics of distributed training and serving.',
      },
      {
        label: 'Architecture',
        text: 'Designing systems where models are one component among many, with the same reliability care as any backend.',
      },
    ],
    chips: ['Cost vs latency', 'Caching & batching', 'GPUs', 'Distributed compute', 'System design'],
  },
  {
    step: '12',
    title: 'Staying current without chasing hype',
    icon: <TargetIcon className={iconClass} />,
    summary:
      'AI moves fast, but the fundamentals move slowly. The skill that lasts is learning all the time and telling real progress from hype.',
    points: [
      {
        label: 'Learning continuously',
        text: 'Following credible research and practitioners, and trying new techniques on real problems rather than chasing every headline.',
      },
      {
        label: 'Fundamentals over hype',
        text: 'Anchoring new tools in the fundamentals above, so you can judge what’s useful versus marketing.',
      },
      {
        label: 'Evaluate before adopting',
        text: 'Testing whether a new model or technique actually helps your use case before rolling it out.',
      },
      {
        label: 'Build in public',
        text: 'Shipping projects and sharing what you learn. It’s the fastest way to grow and to be seen in a young field.',
      },
    ],
    callout:
      'Tools and model names on this page will change; the concepts (evaluation, retrieval, reliability, responsible deployment) will not. Anchor on the fundamentals and the tools become easy to pick up.',
    chips: ['Continuous learning', 'Fundamentals first', 'Evaluating new tools', 'Building in public'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between an AI engineer, an ML engineer, and a data scientist?',
    a: 'The lines are blurry and vary by company. Broadly: data scientists lean toward analysis and modelling to answer questions; ML engineers focus on training and productionising models; AI engineers mostly focus on building applications on top of foundation models (LLMs): RAG, agents, evaluation, and reliable delivery. This roadmap covers the fundamentals under all three so you can move between them.',
  },
  {
    q: 'Do I need a PhD or a machine-learning degree?',
    a: 'No, especially for the fast-growing applied end of AI engineering, which is about building reliable software on top of existing models. A strong grasp of the fundamentals here, plus real projects, matters more than a specific degree. Research roles that train new models from scratch are where advanced degrees are more common.',
  },
  {
    q: 'How much math do I really need?',
    a: 'Enough for intuition, not proofs. Linear algebra (vectors and matrices), probability and statistics, and a conceptual grasp of gradients and optimisation are what help you evaluate and debug models. You can go a long way in applied AI engineering with working intuition rather than deep theoretical mathematics.',
  },
  {
    q: 'Should I start with LLMs or classic machine learning?',
    a: 'Build the foundation first. It’s tempting to jump straight to LLMs, but concepts like evaluation, overfitting, and generalisation come from classic ML, and they’re what make an AI system reliable instead of just a good demo. Learn the fundamentals, then apply them to LLMs.',
  },
  {
    q: 'How long does it take to become an AI engineer?',
    a: 'It depends on your starting point, how much time you put in, and above all on real projects. Someone with a strong software background can move into applied AI engineering faster than someone starting from zero programming. Building and evaluating real AI projects speeds it up.',
  },
  {
    q: 'Won’t the specific tools be outdated soon?',
    a: 'Some will. The field moves quickly, which is why this roadmap focuses on concepts that last (evaluation, retrieval, reliability, responsible deployment) over any single tool or model. Anchor on the fundamentals and new tools become easy to learn as they arrive.',
  },
];

export default function AiEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become an AI Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills AI engineers use on the job, from programming and math
          foundations through machine learning, deep learning, LLMs, building AI applications, data engineering,
          MLOps, evaluation, responsible AI, and scaling. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. The field moves fast, so
          anchor on the concepts that last and build real projects, because that’s what turns AI tinkering into
          engineering.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build and evaluate real AI projects</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            AI engineering is learned by building, and just as importantly by evaluating what you build. A couple of
            real projects that you can measure and reason about prove far more than any certificate in a field this
            new.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'A RAG app over your own documents, with a real evaluation set to measure answer quality.',
              'A small agent that uses tools to complete a multi-step task, with guardrails and error handling.',
              'Fine-tune or adapt a smaller model for a focused task, and measure whether it actually beats prompting.',
              'Take one project to production: serve it behind an API, monitor cost and latency, and track quality over time.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Put it on GitHub with a README that reports how you evaluated it. The eval shows you’re an engineer and not a prompt tinkerer. Interviewers want to hear why your system works and how well.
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
            role: real practice in the right order (LLM and prompt-engineering fundamentals, RAG and retrieval, AI
            system design and evals, MLOps), a guided Build-a-Project track alongside it, and progress tracking the
            whole way. Start free.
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
