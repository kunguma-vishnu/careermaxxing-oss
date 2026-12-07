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
  TuneIcon,
  ImageIcon,
  TrendingUpIcon,
  SparkIcon,
  ListIcon,
  ZapIcon,
  RouteIcon,
  SparkleIcon,
  RocketIcon,
  CheckIcon,
} from '@/components/icons';

/**
 * Public "How to become a Data Scientist" learning roadmap.
 *
 * Data Scientist is in the product catalog (lib/roadmap/roles.ts) and was flipped
 * to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this page
 * ends with the standard Interview Ready signup bridge, same as every published
 * catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'data-scientist';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Data Scientist: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a data scientist: programming, statistics, data wrangling, exploratory analysis, inference, machine learning, feature engineering, deep learning, experimentation, communication, productionising, and LLMs. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Programming foundations',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Data science runs on code. Before models or maths, get comfortable manipulating data programmatically, because that’s the everyday work under everything else.',
    points: [
      {
        label: 'Python',
        text: 'The default language for data science. Learn data structures, control flow, and working with data in code.',
      },
      {
        label: 'The data science libraries',
        text: 'The numerical and dataframe tools (NumPy and pandas style) that do the heavy lifting of real analysis.',
      },
      {
        label: 'Notebooks & reproducibility',
        text: 'Working in notebooks while keeping analysis organised and repeatable, so results can be trusted and rerun.',
      },
      {
        label: 'Good coding habits',
        text: 'Version control and clean, readable code, because more and more of a data scientist’s work is real software.',
      },
    ],
    chips: ['Python', 'NumPy & pandas', 'Notebooks', 'Git', 'Clean code'],
  },
  {
    step: '02',
    title: 'Statistics & mathematics',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Statistics is what makes data science a science rather than guessing with data. It’s the biggest difference between a data scientist and a data analyst.',
    points: [
      {
        label: 'Probability & distributions',
        text: 'How likelihood and randomness work, the language behind models and uncertainty.',
      },
      {
        label: 'Descriptive & inferential stats',
        text: 'Summarising data honestly, and reasoning from a sample to a broader conclusion.',
      },
      {
        label: 'Linear algebra & calculus',
        text: 'Enough to understand how models are built and trained, at the level of intuition rather than proofs.',
      },
      {
        label: 'Correlation vs causation',
        text: 'The idea that runs through everything: two things moving together doesn’t mean one causes the other.',
      },
    ],
    callout:
      'The statistics is what keeps you honest. Plenty of impressive-looking analysis is wrong because someone skipped the reasoning that checks whether a result is real.',
    chips: ['Probability', 'Distributions', 'Inference', 'Linear algebra', 'Correlation vs causation'],
  },
  {
    step: '03',
    title: 'Data wrangling & cleaning',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Most of a data scientist’s time goes to getting data into a usable state. The quality of this work sets a ceiling on every result that follows.',
    points: [
      {
        label: 'Messy real-world data',
        text: 'Handling inconsistent formats, duplicates, and errors, which is what real data always looks like first.',
      },
      {
        label: 'Missing values',
        text: 'Deciding how to handle gaps without distorting the analysis, a judgement call more than a rule.',
      },
      {
        label: 'Reshaping & joining',
        text: 'Combining and restructuring data from several sources into one clean table to work from.',
      },
      {
        label: 'Getting data',
        text: 'Pulling data with SQL and from APIs and files, since it rarely arrives in one convenient place.',
      },
    ],
    chips: ['Data cleaning', 'Missing values', 'Reshaping', 'SQL', 'APIs'],
  },
  {
    step: '04',
    title: 'Exploratory data analysis & visualization',
    icon: <ImageIcon className={iconClass} />,
    summary:
      'Before modelling, you look. Exploratory analysis is how you understand a dataset, find patterns, and spot problems worth knowing about.',
    points: [
      {
        label: 'Exploration',
        text: 'Summarising, slicing, and plotting data to build a real feel for what’s in it.',
      },
      {
        label: 'Visualization',
        text: 'Making clear charts that reveal patterns and outliers, both to understand data and to communicate it.',
      },
      {
        label: 'Spotting problems',
        text: 'Finding the outliers, biases, and data-quality issues that would quietly wreck a model later.',
      },
      {
        label: 'Forming hypotheses',
        text: 'Turning what you see into questions worth testing, rather than jumping straight to a model.',
      },
    ],
    chips: ['EDA', 'Visualization', 'Outliers', 'Patterns', 'Hypotheses'],
  },
  {
    step: '05',
    title: 'Statistical inference & experiment design',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Drawing sound conclusions from data is a core data-science skill. Careful reasoning here is how you tell a real finding from a lucky-looking coincidence.',
    points: [
      {
        label: 'Hypothesis testing',
        text: 'Framing a testable question and judging whether the evidence really supports it.',
      },
      {
        label: 'Confidence & significance',
        text: 'Understanding uncertainty and significance so you don’t read noise as a real effect.',
      },
      {
        label: 'Experiment design',
        text: 'Setting up experiments and A/B tests that can actually answer the question you care about.',
      },
      {
        label: 'Causal thinking',
        text: 'Reasoning about cause and effect, and the traps that make correlation look like causation.',
      },
    ],
    chips: ['Hypothesis testing', 'Significance', 'Experiment design', 'A/B testing', 'Causal inference'],
  },
  {
    step: '06',
    title: 'Machine learning fundamentals',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Machine learning is central to modern data science. Learn the fundamentals well, because they apply to every model and keep advanced methods honest.',
    points: [
      {
        label: 'Supervised & unsupervised learning',
        text: 'Learning from labelled data versus finding structure in unlabelled data. These are the two basic approaches.',
      },
      {
        label: 'Core algorithms',
        text: 'Regression, trees, and clustering, which solve a large share of real problems on their own.',
      },
      {
        label: 'Overfitting & generalisation',
        text: 'Building models that work on new data, not only the data they were trained on, the central ML challenge.',
      },
      {
        label: 'Evaluation',
        text: 'Choosing metrics and validation that reflect the real goal, since the wrong metric hides a broken model.',
      },
    ],
    callout:
      'Don’t rush past the fundamentals to chase the newest model. Understanding overfitting and evaluation is how you ship reliable work instead of impressive demos.',
    chips: ['Supervised / unsupervised', 'Core algorithms', 'Overfitting', 'Validation', 'Metrics'],
  },
  {
    step: '07',
    title: 'Feature engineering & model building',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Turning raw data into signal and choosing the right model is where a lot of real value is created. It’s often more decisive than the algorithm itself.',
    points: [
      {
        label: 'Feature engineering',
        text: 'Crafting features that carry signal, frequently the single biggest lever on how well a model performs.',
      },
      {
        label: 'Model selection',
        text: 'Choosing a model that fits the problem and the data, and preferring the simplest one that works.',
      },
      {
        label: 'Tuning & validation',
        text: 'Improving a model with proper cross-validation, without fooling yourself by tuning to the test set.',
      },
      {
        label: 'Baselines',
        text: 'Comparing against a simple baseline so you know a complex model is actually earning its complexity.',
      },
    ],
    chips: ['Feature engineering', 'Model selection', 'Cross-validation', 'Tuning', 'Baselines'],
  },
  {
    step: '08',
    title: 'Deep learning & modern methods',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'Deep learning powers a growing share of data-science work, especially with text and images. You should understand when it helps and how it works, at least conceptually.',
    points: [
      {
        label: 'Neural networks',
        text: 'How networks learn, and the intuition for why they excel at unstructured data like text and images.',
      },
      {
        label: 'When to use it',
        text: 'Recognising that classic methods still win on much tabular data, and reaching for deep learning deliberately.',
      },
      {
        label: 'Frameworks',
        text: 'Enough familiarity with a deep-learning framework to build and train a model when the problem calls for it.',
      },
    ],
    chips: ['Neural networks', 'Text & images', 'When to use', 'Frameworks'],
  },
  {
    step: '09',
    title: 'Communication & storytelling',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'A model or finding nobody acts on is wasted. Communicating results to non-technical people is what turns analysis into decisions.',
    points: [
      {
        label: 'Explaining results',
        text: 'Translating a model or analysis into plain language and a clear recommendation.',
      },
      {
        label: 'Data storytelling',
        text: 'Building a narrative that leads to the point, supported by honest visuals, rather than dumping numbers.',
      },
      {
        label: 'Stakeholder work',
        text: 'Understanding what decision-makers need and answering the question they actually have.',
      },
      {
        label: 'Honesty about uncertainty',
        text: 'Being clear about confidence and limits, so decisions rest on an honest picture of what you know.',
      },
    ],
    callout:
      'The gap between a good data scientist and a great one is usually communication, not modelling. The insight only matters if it changes a decision.',
    chips: ['Explaining results', 'Storytelling', 'Stakeholders', 'Uncertainty'],
  },
  {
    step: '10',
    title: 'Productionising & working with engineers',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'A model in a notebook rarely delivers value. Getting work into production, and collaborating with engineers to do it, is now an expected part of the role.',
    points: [
      {
        label: 'From notebook to product',
        text: 'Turning exploratory work into something reliable enough to run in a real system.',
      },
      {
        label: 'MLOps awareness',
        text: 'Understanding deployment, monitoring, and drift enough to work well with ML engineers.',
      },
      {
        label: 'Data pipelines',
        text: 'Knowing how data reaches your model in production, and where it can quietly go wrong.',
      },
      {
        label: 'Reproducibility',
        text: 'Making results and models reproducible, which matters far more once real decisions depend on them.',
      },
    ],
    chips: ['Productionising', 'MLOps awareness', 'Pipelines', 'Reproducibility'],
  },
  {
    step: '11',
    title: 'LLMs & the modern data scientist',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'Large language models have shifted what data science looks like. Knowing where they fit, and using AI tools well, is now part of the job.',
    points: [
      {
        label: 'Using LLMs',
        text: 'Applying language models to text problems, and knowing when a classic model is the better tool.',
      },
      {
        label: 'AI in the workflow',
        text: 'Using AI assistants to write code, explore data, and draft analysis, with your judgement checking the output.',
      },
      {
        label: 'Evaluating AI output',
        text: 'Judging quality when there’s no single correct answer, which needs care and honest evaluation.',
      },
      {
        label: 'Keeping the fundamentals',
        text: 'Anchoring new tools in statistics and evaluation, so you can tell real progress from hype.',
      },
    ],
    callout:
      'AI speeds up the mechanics of analysis. It can’t frame the question, check the data, or stand behind the conclusion for you.',
    chips: ['LLMs', 'AI in the workflow', 'Evaluation', 'Fundamentals first'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between a data scientist, a data analyst, and an ML engineer?',
    a: 'Roughly: data analysts focus on answering business questions from existing data with SQL, spreadsheets, and dashboards; data scientists add statistics, experimentation, and machine learning to answer harder questions and build models; ML engineers focus on training models and running them reliably in production. The lines blur and vary by company, and this roadmap covers the science-heavy middle.',
  },
  {
    q: 'How much maths and statistics do I really need?',
    a: 'More than a data analyst, less than a researcher. You need solid, applied statistics (probability, inference, experiment design) and enough linear algebra and calculus to understand how models work. It’s about sound reasoning under uncertainty far more than advanced proofs.',
  },
  {
    q: 'Do I need a PhD to be a data scientist?',
    a: 'No, not for most applied roles, though some research-heavy positions favour advanced degrees. A strong grasp of the fundamentals here, plus real projects you can explain, matters more than a specific qualification for the majority of data-science jobs.',
  },
  {
    q: 'Should I learn machine learning before statistics?',
    a: 'Statistics first. It’s tempting to jump to machine learning, but the reasoning that tells you whether a result is real, and whether a model generalises, comes from statistics. Build that foundation and machine learning makes far more sense.',
  },
  {
    q: 'How long does it take to become a data scientist?',
    a: 'Your starting point matters, and real projects matter more. Someone with a strong quantitative or programming background can move faster. Completing a few end-to-end projects, from messy data to a communicated result, is what speeds it up.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Programming, statistics, data wrangling, and machine learning fundamentals are the core. Deep learning, productionising, and LLM work you deepen as your role demands, and data-science jobs vary widely in how much of each they involve.',
  },
];

export default function DataScientistRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Data Scientist</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills data scientists use on the job, from programming and statistics
          through data wrangling, exploratory analysis, inference, machine learning, experimentation, communication,
          productionising, and LLMs. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Data science is learned by
          working with real data, so build projects as you go, because the skills only click once you’ve used them
          to answer a real question.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Do a real end-to-end data-science project</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Show data-science skill with a project taken from messy data all the way to a result you explained. One complete, honest piece of work should anchor your portfolio, and interviewers will dig into it.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Take a real dataset, clean it, explore it, and frame a clear question worth answering.',
              'Build a model with an honest validation setup and a simple baseline, then do proper error analysis.',
              'Write up what you found and what you’d recommend, in plain language for a non-technical reader.',
              'Be explicit about the assumptions and uncertainty, since honesty about limits is a mark of a real data scientist.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Publish it with a clear write-up of your reasoning. The narrative of how you thought about the problem
            matters as much as the model, because that’s what a hiring manager is really assessing.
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
            role: real practice in the right order (statistics and experimentation, SQL and data wrangling, ML and modelling, product and metrics cases), a guided Build-a-Project track alongside it, and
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
