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
  ListIcon,
  SparkIcon,
  ZapIcon,
  TuneIcon,
  CheckIcon,
  RocketIcon,
  TrendingUpIcon,
  RouteIcon,
  SparkleIcon,
  ShieldIcon,
} from '@/components/icons';

/**
 * Public "How to become an ML Engineer" learning roadmap.
 *
 * ML Engineer is in the product catalog (lib/roadmap/roles.ts, Phase 1 role
 * expansion) and was flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after
 * live-verified product support, so this page ends with the standard
 * Interview Ready signup bridge, same as every published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'ml-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become an ML Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a machine learning engineer: programming, math, data and feature engineering, ML fundamentals, deep learning, training, evaluation, MLOps, monitoring, scaling, LLMs, and responsible ML. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Programming & software engineering',
    icon: <BookIcon className={iconClass} />,
    summary:
      'ML engineering is where machine learning meets real software. Before models, get good at writing code that other people can run and trust.',
    points: [
      {
        label: 'Python, deeply',
        text: 'The default language for ML. Learn data structures, control flow, error handling, and idiomatic style.',
      },
      {
        label: 'Software engineering',
        text: 'Version control, testing, clean code, and working in a codebase. ML systems are software and rot without these.',
      },
      {
        label: 'APIs & services',
        text: 'How services talk over HTTP, because a trained model becomes useful once it’s served behind an API.',
      },
      {
        label: 'Data handling in code',
        text: 'Reading, transforming, and validating data programmatically, which you’ll do every day in ML work.',
      },
    ],
    callout:
      'ML engineering leans more on software skill than data science does. The gap between a notebook experiment and a production system is mostly engineering, which is why it comes first.',
    chips: ['Python', 'Git & testing', 'Clean code', 'APIs', 'Data handling'],
  },
  {
    step: '02',
    title: 'Math foundations for ML',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'You don’t need a maths PhD, but you do need enough to understand why models behave as they do. Aim for working intuition, not proofs.',
    points: [
      {
        label: 'Linear algebra',
        text: 'Vectors, matrices, and operations, the language models are built and computed in.',
      },
      {
        label: 'Probability & statistics',
        text: 'Distributions, expectation, and uncertainty, the foundation of how models learn and how you evaluate them.',
      },
      {
        label: 'Calculus intuition',
        text: 'Gradients and optimisation at a conceptual level, enough to understand how training works.',
      },
      {
        label: 'Why it matters',
        text: 'The goal is intuition that helps you debug and reason about models, not memorising formulas.',
      },
    ],
    chips: ['Linear algebra', 'Probability', 'Statistics', 'Calculus intuition', 'Optimisation'],
  },
  {
    step: '03',
    title: 'Data & feature engineering',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Models are only as good as the data they learn from. A large share of real ML work is getting data clean and shaping it into useful features.',
    points: [
      {
        label: 'Data wrangling',
        text: 'Loading, cleaning, and transforming messy real-world data into something a model can learn from.',
      },
      {
        label: 'Feature engineering',
        text: 'Turning raw data into features that carry signal, often the single biggest lever on model quality.',
      },
      {
        label: 'Data splitting & leakage',
        text: 'Splitting data correctly and avoiding leakage, where information from the future sneaks into training and inflates results.',
      },
      {
        label: 'Data pipelines',
        text: 'Building repeatable pipelines so data prep is consistent between experiments and production.',
      },
    ],
    callout:
      'Beginners obsess over model choice; experienced engineers know the data and features usually decide the outcome. Time spent on data is rarely wasted.',
    chips: ['Data wrangling', 'Feature engineering', 'Data leakage', 'Train/test splits', 'Pipelines'],
  },
  {
    step: '04',
    title: 'Machine learning fundamentals',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Classic ML is what everything else is built on. These ideas apply to every model you’ll ever train, from a simple regression to a large network.',
    points: [
      {
        label: 'Supervised & unsupervised',
        text: 'Learning from labelled data versus finding structure in unlabelled data. These are the two basic approaches.',
      },
      {
        label: 'Core algorithms',
        text: 'Regression, trees, and clustering, which still solve many real problems better than deep learning.',
      },
      {
        label: 'Training & generalisation',
        text: 'Overfitting versus underfitting and the bias-variance trade-off, the ideas behind a model that works on new data.',
      },
      {
        label: 'Evaluation metrics',
        text: 'Accuracy, precision, recall, and why the right metric depends entirely on the problem.',
      },
    ],
    callout:
      'Don’t skip classic ML to jump to deep learning. Overfitting, evaluation, and generalisation are the ideas that make a model reliable instead of just impressive in a demo.',
    chips: ['Supervised / unsupervised', 'Core algorithms', 'Overfitting', 'Bias-variance', 'Metrics'],
  },
  {
    step: '05',
    title: 'Deep learning',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'Neural networks power most modern ML. Understanding how they work lets you use, debug, and adapt them rather than treating them as a black box.',
    points: [
      {
        label: 'Neural networks',
        text: 'Neurons, layers, activations, and how a network represents and transforms information.',
      },
      {
        label: 'Training deep models',
        text: 'Backpropagation, loss functions, and gradient descent, how a network learns from data.',
      },
      {
        label: 'Architectures',
        text: 'The families: convolutional networks for images, sequence models, and transformers, the basis of modern language models.',
      },
      {
        label: 'Frameworks',
        text: 'Fluency in a deep-learning framework like PyTorch to build, train, and run models.',
      },
    ],
    chips: ['Neural networks', 'Backpropagation', 'CNNs', 'Transformers', 'PyTorch'],
  },
  {
    step: '06',
    title: 'Model training & experimentation',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Training a good model is an experimental process, not a single run. Doing it in an organised, reproducible way is what makes progress reliable.',
    points: [
      {
        label: 'Hyperparameter tuning',
        text: 'Searching for the settings that make a model perform, without overfitting to your validation set.',
      },
      {
        label: 'Cross-validation',
        text: 'Estimating how a model will generalise, so you trust a result before you ship it.',
      },
      {
        label: 'Experiment tracking',
        text: 'Recording what you tried and what happened, so results are comparable and reproducible.',
      },
      {
        label: 'Reproducibility',
        text: 'Fixing seeds, versions, and data so a result can be reproduced later, which matters enormously in production.',
      },
    ],
    chips: ['Hyperparameter tuning', 'Cross-validation', 'Experiment tracking', 'Reproducibility'],
  },
  {
    step: '07',
    title: 'Model evaluation & validation',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'A model that scores well on paper can still fail in the real world. Careful evaluation is what makes you a serious ML engineer and not a leaderboard chaser.',
    points: [
      {
        label: 'Choosing the right metric',
        text: 'Picking metrics that reflect the real goal, since the wrong metric can hide a broken model.',
      },
      {
        label: 'Validation strategy',
        text: 'Building held-out and validation sets that honestly represent the data the model will see in production.',
      },
      {
        label: 'Error analysis',
        text: 'Looking at where and why a model fails, which teaches more than the headline score.',
      },
      {
        label: 'Baselines',
        text: 'Comparing against a simple baseline so you know whether the complex model is actually earning its keep.',
      },
    ],
    callout:
      'The most common ML mistake is trusting a good validation number without checking how it was produced. Leakage and a poorly chosen metric produce confident, wrong results.',
    chips: ['Metric choice', 'Validation', 'Error analysis', 'Baselines'],
  },
  {
    step: '08',
    title: 'MLOps & deployment',
    icon: <RocketIcon className={iconClass} />,
    summary:
      'A model in a notebook helps no one. Getting models into production reliably and repeatably is the core of what an ML engineer does.',
    points: [
      {
        label: 'Serving models',
        text: 'Exposing a trained model behind an API and running inference reliably under real load.',
      },
      {
        label: 'Versioning',
        text: 'Tracking model, data, and code versions together so any result can be reproduced and rolled back.',
      },
      {
        label: 'CI/CD for ML',
        text: 'Automated pipelines that test, package, and deploy models consistently instead of by hand.',
      },
      {
        label: 'Model registry',
        text: 'A central record of models and their stages, so promoting a model to production is controlled, not ad hoc.',
      },
    ],
    chips: ['Model serving', 'Versioning', 'CI/CD for ML', 'Model registry', 'Containers'],
  },
  {
    step: '09',
    title: 'Monitoring & maintenance',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'A deployed model is not finished. The world changes, data shifts, and performance drifts, so keeping a model healthy is an ongoing job.',
    points: [
      {
        label: 'Performance monitoring',
        text: 'Watching accuracy, latency, and cost in production so a degrading model is caught early.',
      },
      {
        label: 'Data & concept drift',
        text: 'Detecting when incoming data or the relationship it models has changed enough to hurt results.',
      },
      {
        label: 'Retraining',
        text: 'Deciding when and how to retrain, and doing it safely without breaking what already works.',
      },
      {
        label: 'Data quality in production',
        text: 'Validating live inputs, because bad data reaching a good model quietly produces bad predictions.',
      },
    ],
    chips: ['Monitoring', 'Model drift', 'Retraining', 'Data quality', 'Alerting'],
  },
  {
    step: '10',
    title: 'Scaling & ML systems',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Real ML runs at scale, where cost, latency, and hardware become central. Designing the system around the model is as important as the model itself.',
    points: [
      {
        label: 'Cost & latency',
        text: 'Balancing quality against speed and cost, the trade-offs that dominate production ML decisions.',
      },
      {
        label: 'Optimising inference',
        text: 'Caching, batching, and model optimisation to serve predictions efficiently at scale.',
      },
      {
        label: 'Distributed training',
        text: 'How large models are trained across many GPUs, and the basics of what that requires.',
      },
      {
        label: 'System design',
        text: 'Designing systems where the model is one component among many, with the reliability care of any backend.',
      },
    ],
    chips: ['Cost vs latency', 'Inference optimisation', 'GPUs', 'Distributed training', 'System design'],
  },
  {
    step: '11',
    title: 'Working with LLMs & modern AI',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'Foundation models have changed what an ML engineer builds. Knowing when to train, when to fine-tune, and when to just prompt is now part of the job.',
    points: [
      {
        label: 'Foundation models',
        text: 'What large pre-trained models can do, and why using one often beats training from scratch.',
      },
      {
        label: 'Fine-tuning vs prompting',
        text: 'When adapting a model is worth the cost versus when careful prompting is enough.',
      },
      {
        label: 'Retrieval & embeddings',
        text: 'Using embeddings and retrieval to ground a model in specific data, the basis of many AI features.',
      },
      {
        label: 'Evaluating LLM output',
        text: 'Judging quality when there’s no single correct answer, which needs different evaluation from classic ML.',
      },
    ],
    chips: ['Foundation models', 'Fine-tuning', 'Embeddings', 'Retrieval', 'LLM evaluation'],
  },
  {
    step: '12',
    title: 'Responsible ML & staying current',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'ML systems affect real people, and the field moves fast. Building responsibly and learning continuously are both part of doing the job well.',
    points: [
      {
        label: 'Bias & fairness',
        text: 'Recognising and reducing unfair or harmful behaviour that data and models can encode.',
      },
      {
        label: 'Interpretability',
        text: 'Understanding why a model made a prediction, which matters for trust, debugging, and some regulations.',
      },
      {
        label: 'Privacy & governance',
        text: 'Handling training data responsibly and following the emerging norms around deploying models.',
      },
      {
        label: 'Learning continuously',
        text: 'Anchoring new techniques in the fundamentals above, so you can tell real progress from hype.',
      },
    ],
    callout:
      'Tools and model names on this page will change; the fundamentals of data, evaluation, and reliable systems will not. Anchor on those and the rest becomes easy to pick up.',
    chips: ['Bias & fairness', 'Interpretability', 'Privacy', 'Governance', 'Continuous learning'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between an ML engineer, a data scientist, and an AI engineer?',
    a: 'The lines are blurry and vary by company. Broadly, data scientists lean toward analysis and modelling to answer questions; ML engineers focus on training models and getting them running reliably in production; AI engineers mostly focus on building applications on top of foundation models. ML engineering is the most software-heavy of the three.',
  },
  {
    q: 'Do I need a PhD to be an ML engineer?',
    a: 'No, not for most applied ML engineering roles, which are about building reliable systems around models. A strong grasp of the fundamentals here, real software skill, and projects you can show matter more than a specific degree. Research roles that invent new methods are where advanced degrees are more common.',
  },
  {
    q: 'How much math do I really need?',
    a: 'Enough for intuition, not proofs. Linear algebra, probability and statistics, and a conceptual grasp of optimisation are what help you evaluate and debug models. You can go a long way in applied ML engineering with working intuition rather than deep theoretical mathematics.',
  },
  {
    q: 'Should I focus on classic ML or deep learning and LLMs?',
    a: 'Build the foundation first. It’s tempting to jump to deep learning and LLMs, but concepts like evaluation, overfitting, and generalisation come from classic ML, and they’re what keep advanced models honest. Learn the fundamentals, then apply them.',
  },
  {
    q: 'How long does it take to become an ML engineer?',
    a: 'There’s no fixed number. It depends on your starting point and, most of all, on real projects. Someone with a strong software background can move into ML engineering faster than someone starting from zero programming. Building and deploying a real model speeds it up.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Programming, data and feature engineering, ML fundamentals, and evaluation are the core. Deep learning depth, large-scale systems, and LLM work you deepen as roles demand, and the emphasis differs a lot between, say, a recommendations team and an LLM product team.',
  },
];

export default function MlEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become an ML Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills machine learning engineers use on the job, from programming and
          math through data and feature engineering, ML fundamentals, deep learning, training, evaluation, MLOps,
          monitoring, scaling, LLMs, and responsible ML. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. The field moves fast, so
          anchor on the fundamentals and build real projects, because that’s what turns ML experiments into
          engineering.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Train and deploy a real model</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            ML engineering is learned by building, and especially by taking a model all the way to production. A
            project you can measure, deploy, and reason about proves far more than any certificate.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Take a real dataset, engineer features, and train a model with an honest validation setup and a simple baseline.',
              'Do proper error analysis, and write up why the model fails where it does, not only its headline score.',
              'Serve the model behind an API, then add monitoring so you would notice if its performance drifted.',
              'Package the whole thing so someone else could reproduce your result from your code and data versions.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Put it on GitHub with a README that reports how you evaluated and deployed it. Being able to say why your
            model works, and how well, is what makes you an engineer and not a tinkerer.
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
            role: real practice in the right order (ML fundamentals and classical algorithms, feature engineering,
            MLOps and deployment, distributed training), a guided Build-a-Project track alongside it, and progress
            tracking the whole way. Start free.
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
