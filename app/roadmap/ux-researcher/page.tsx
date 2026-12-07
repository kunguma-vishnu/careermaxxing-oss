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
  UserIcon,
  RouteIcon,
  SparkIcon,
  GaugeIcon,
  ListIcon,
  CheckIcon,
  ShieldIcon,
  BriefcaseIcon,
  TrophyIcon,
  SparkleIcon,
  RocketIcon,
} from '@/components/icons';

/**
 * Public "How to become a UX Researcher" learning roadmap.
 *
 * UX Researcher is in the product catalog (lib/roadmap/roles.ts) and was flipped
 * to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this page
 * ends with the standard Interview Ready signup bridge, same as every published
 * catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'ux-researcher';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a UX Researcher: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a UX researcher: research foundations, planning studies, qualitative and quantitative methods, recruiting, interviewing, usability testing, analysis and synthesis, communicating insight, research operations, influence, and AI. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: what UX research is for',
    icon: <BookIcon className={iconClass} />,
    summary:
      'UX research exists to replace assumptions about users with evidence. Start with why it matters and how it fits product work, because that framing shapes every method that follows.',
    points: [
      {
        label: 'The purpose',
        text: 'Reducing the risk of building the wrong thing by understanding real people, their needs, and their behaviour.',
      },
      {
        label: 'How it fits',
        text: 'Working alongside product, design, and engineering, and feeding decisions rather than producing reports nobody reads.',
      },
      {
        label: 'Research questions',
        text: 'Turning a vague business worry into a clear, answerable research question, which is where good studies begin.',
      },
      {
        label: 'Curiosity and rigour',
        text: 'Genuine curiosity about people, paired with the discipline to avoid leading questions and confirmation bias.',
      },
    ],
    callout:
      'Research is separate from, but closely tied to, UX design. This roadmap is the researcher’s path: the craft of studying users well. Our UI/UX Designer roadmap covers research as one part of a broader design role.',
    chips: ['Purpose of research', 'Fitting into product', 'Research questions', 'Rigour'],
  },
  {
    step: '02',
    title: 'Planning a study',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'A study is only as good as its plan. Choosing the right question, method, and participants before you start is what makes the findings trustworthy.',
    points: [
      {
        label: 'Framing the question',
        text: 'Defining exactly what you need to learn and what decision it will inform.',
      },
      {
        label: 'Choosing a method',
        text: 'Matching the method to the question, since the right tool for an attitude question differs from a behaviour question.',
      },
      {
        label: 'Scoping',
        text: 'Sizing a study to the decision at hand, and resisting the urge to research everything at once.',
      },
      {
        label: 'Ethics and consent',
        text: 'Treating participants with respect, gaining informed consent, and protecting their data.',
      },
    ],
    chips: ['Study design', 'Method selection', 'Scoping', 'Ethics', 'Consent'],
  },
  {
    step: '03',
    title: 'Qualitative methods',
    icon: <UserIcon className={iconClass} />,
    summary:
      'Qualitative research explains why people behave as they do. Interviews and observation are the core tools, and doing them well takes real craft.',
    points: [
      {
        label: 'User interviews',
        text: 'Asking open, non-leading questions and following up, so people tell you their reality rather than what you hoped to hear.',
      },
      {
        label: 'Contextual inquiry',
        text: 'Watching people in their real environment, which reveals what interviews alone miss.',
      },
      {
        label: 'Diary and field studies',
        text: 'Understanding behaviour over time and in context, beyond a single session.',
      },
      {
        label: 'Say versus do',
        text: 'Separating what people report from what they actually do, one of the most important instincts in research.',
      },
    ],
    callout:
      'The most common research mistake is asking leading questions and hearing what you wanted. Learning to interview without steering the answer is a skill that takes deliberate practice.',
    chips: ['User interviews', 'Contextual inquiry', 'Field studies', 'Say vs do', 'Non-leading questions'],
  },
  {
    step: '04',
    title: 'Quantitative methods',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Quantitative research tells you how many and how much. It scales insight and backs decisions with numbers, and it complements the depth of qualitative work.',
    points: [
      {
        label: 'Surveys',
        text: 'Writing unbiased questions and reading the results honestly, which is harder than it looks.',
      },
      {
        label: 'Analytics',
        text: 'Using behavioural data to see what people actually do at scale, and where they struggle.',
      },
      {
        label: 'Basic statistics',
        text: 'Enough understanding of sampling, significance, and bias to avoid over-reading noise.',
      },
      {
        label: 'Mixing methods',
        text: 'Combining the what from quantitative data with the why from qualitative work for a complete picture.',
      },
    ],
    chips: ['Surveys', 'Analytics', 'Sampling', 'Significance', 'Mixed methods'],
  },
  {
    step: '05',
    title: 'Recruiting & running sessions',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Talking to the right people, well, is a practical skill that makes or breaks a study. Poor recruiting quietly ruins otherwise good research.',
    points: [
      {
        label: 'Recruiting participants',
        text: 'Finding people who represent your users, and screening out those who don’t.',
      },
      {
        label: 'Moderating',
        text: 'Running a session that puts people at ease and keeps them talking honestly, without leading them.',
      },
      {
        label: 'Note-taking and recording',
        text: 'Capturing what happened accurately so analysis rests on evidence, not memory.',
      },
      {
        label: 'Remote and in person',
        text: 'Running studies both remotely and face to face, and handling the trade-offs of each.',
      },
    ],
    chips: ['Recruiting', 'Screening', 'Moderating', 'Note-taking', 'Remote research'],
  },
  {
    step: '06',
    title: 'Usability testing',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Watching people try to use a product is one of the highest-value things a researcher does. It reliably surfaces problems the team can’t see themselves.',
    points: [
      {
        label: 'Task-based testing',
        text: 'Giving people real tasks and observing where they succeed, struggle, or give up.',
      },
      {
        label: 'Finding real problems',
        text: 'Spotting usability issues and, most importantly, understanding the underlying cause rather than just the symptom.',
      },
      {
        label: 'Formative and summative',
        text: 'Testing early to improve a design, and later to judge whether it works.',
      },
      {
        label: 'Prototype testing',
        text: 'Testing ideas before they’re built, when changes are cheap.',
      },
    ],
    chips: ['Usability testing', 'Task design', 'Finding root causes', 'Prototype testing'],
  },
  {
    step: '07',
    title: 'Analysis & synthesis',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Raw sessions and data aren’t insight yet. Turning them into clear, trustworthy findings is where a researcher earns their keep.',
    points: [
      {
        label: 'From data to themes',
        text: 'Coding and affinity mapping to find the patterns across many sessions, rather than cherry-picking quotes.',
      },
      {
        label: 'Insight, not observation',
        text: 'Moving past what happened to what it means and what to do about it.',
      },
      {
        label: 'Avoiding bias',
        text: 'Checking your own assumptions so the analysis reflects the data, not your prior beliefs.',
      },
      {
        label: 'Frameworks',
        text: 'Using tools like personas and journey maps when they clarify, and skipping them when they don’t.',
      },
    ],
    callout:
      'It’s tempting to find the story you expected in your data. Careful synthesis shows what is really there. That’s the difference between research that informs decisions and research that flatters them.',
    chips: ['Coding', 'Affinity mapping', 'Themes', 'Insight', 'Personas & journey maps'],
  },
  {
    step: '08',
    title: 'Communicating & landing insight',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'Research that no one acts on is wasted. Communicating findings so they change decisions is as important as the research itself.',
    points: [
      {
        label: 'Clear reporting',
        text: 'Leading with the finding and the recommendation, supported by evidence, rather than a wall of detail.',
      },
      {
        label: 'Telling the story',
        text: 'Using quotes, clips, and clear visuals so stakeholders feel the insight, not only read it.',
      },
      {
        label: 'Tailoring to the audience',
        text: 'Giving executives the decision and the team the detail, matched to what each needs.',
      },
      {
        label: 'Making it actionable',
        text: 'Framing findings as clear implications so people know what to do next.',
      },
    ],
    chips: ['Reporting', 'Storytelling', 'Tailoring', 'Actionable insight'],
  },
  {
    step: '09',
    title: 'Research operations & scaling',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'As research grows, running it efficiently and making findings reusable becomes its own skill. This is what lets research keep up with a fast team.',
    points: [
      {
        label: 'Research repositories',
        text: 'Storing findings so past research is findable and reused, rather than repeated.',
      },
      {
        label: 'Participant management',
        text: 'Building a reliable, ethical pipeline of participants so studies aren’t held up by recruiting.',
      },
      {
        label: 'Democratising research',
        text: 'Helping non-researchers run simple studies well, with guardrails, so research scales beyond you.',
      },
      {
        label: 'Efficiency',
        text: 'Templates and processes that keep quality high while research moves at the pace of the team.',
      },
    ],
    chips: ['Research repositories', 'Participant management', 'Democratising research', 'ResearchOps'],
  },
  {
    step: '10',
    title: 'Influence & strategy',
    icon: <TrophyIcon className={iconClass} />,
    summary:
      'Senior research is about shaping what the organisation pays attention to, not only answering questions it already has. Influence is where the role grows.',
    points: [
      {
        label: 'Earning trust',
        text: 'Building a track record so teams bring you in early, not only to validate decisions already made.',
      },
      {
        label: 'Strategic research',
        text: 'Asking the bigger questions about direction and opportunity, beyond individual features.',
      },
      {
        label: 'Stakeholder relationships',
        text: 'Working closely with product and design so research shapes the roadmap.',
      },
      {
        label: 'Measuring impact',
        text: 'Showing how research changed decisions and outcomes, which is how the function earns investment.',
      },
    ],
    callout:
      'Research proves its worth by changing decisions, not by volume of studies. The most valuable researchers are the ones teams consult before choosing a direction, not after.',
    chips: ['Trust', 'Strategic research', 'Stakeholders', 'Research impact'],
  },
  {
    step: '11',
    title: 'AI & the modern researcher',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing parts of the research workflow. Used carefully it speeds up the mechanical work; used carelessly it manufactures insight that isn’t there.',
    points: [
      {
        label: 'AI in the workflow',
        text: 'Using AI to help transcribe, summarise, and sort data, while you verify against the source.',
      },
      {
        label: 'Where it falls short',
        text: 'Knowing that AI can miss nuance and invent patterns, so human judgement stays in charge of the finding.',
      },
      {
        label: 'Researching AI products',
        text: 'Studying how people experience AI features, which behave and fail differently from ordinary software.',
      },
    ],
    callout:
      'AI can speed up processing data. It can’t tell you which patterns are real, what they mean, or whether the study was sound in the first place.',
    chips: ['AI for transcription', 'AI for synthesis', 'Verifying', 'Researching AI UX'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between a UX researcher and a UX designer?',
    a: 'A UX designer shapes the product itself: flows, interactions, and visuals, usually including some research. A UX researcher specialises in studying users, running rigorous studies, and turning them into insight that informs design and product decisions. On small teams one person does both; on larger ones research is a distinct role, which is what this roadmap covers.',
  },
  {
    q: 'Do I need a degree in psychology or human-computer interaction?',
    a: 'It helps, and many researchers come from psychology, social science, or HCI backgrounds because the training in research methods transfers well. But it isn’t required. People move into UX research from design, product, and other fields by learning the methods and building a portfolio of real studies.',
  },
  {
    q: 'Do I need to be good at statistics?',
    a: 'You need practical, applied statistics: enough to design an unbiased survey, understand sampling, and avoid over-reading noise. Much UX research is qualitative and about careful reasoning rather than heavy computation, though quantitative skill widens the studies you can run.',
  },
  {
    q: 'How do I build a portfolio without a research job?',
    a: 'Run real studies. Interview people about a product you use, run a usability test on a website, or study a problem you care about, then write up your process, findings, and what you’d recommend. A few well-documented studies that show your rigour carry more weight than a certificate.',
  },
  {
    q: 'How long does it take to become a UX researcher?',
    a: 'Learning the methods takes months; developing the judgement to run studies well and land insight grows with every project. Running and writing up real studies speeds it up.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Study planning, qualitative methods, usability testing, and synthesis are the core. Quantitative depth, research operations, and strategic influence you deepen as your role grows, and researchers often lean toward either qualitative or quantitative strengths.',
  },
];

export default function UxResearcherRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a UX Researcher</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills UX researchers use on the job, from research foundations and study
          planning through qualitative and quantitative methods, usability testing, analysis, communicating insight,
          research operations, influence, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Research is learned by
          running studies, so practise on real people and real products as you go, because the judgement only comes
          from doing it.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Run a real study, end to end</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            The best proof of research skill is a study you ran yourself. A complete piece of work, from question to recommendation, should anchor your portfolio. Interviewers will dig into it.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Pick a product and a real question, then plan a study with the right method and participants.',
              'Interview a handful of real users or run a usability test, without leading them toward an answer.',
              'Synthesise what you learned into clear themes and insights, and be honest about the limits.',
              'Write it up as a short report: the question, what you found, and what you’d recommend doing.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Publish it with your process visible. Showing how you planned, ran, and reasoned through the study
            matters as much as the finding, because that’s what a hiring manager is assessing.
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
            role: real practice in the right order (research methods, interviewing and data collection, analysis and synthesis, stakeholder influence), a guided Build-a-Project track alongside it, and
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
