import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import { BookIcon, SparkIcon, RouteIcon, TargetIcon } from '@/components/icons';

/**
 * High-intent landing page for "AI interview preparation" searches. Covers
 * the two real interview features: per-project Interview Prep (questions,
 * tradeoffs, diagrams from the user's own resume) and the paid 30-day
 * Interview Ready plan with its fixed phase order. Hand-authored, house
 * style, static.
 */

const TITLE = 'AI Interview Preparation: Prep Built from Your Own Resume | Careermaxxing';
const DESCRIPTION =
  'Prepare for interviews with AI: likely questions generated from your own projects, the tradeoffs worth mentioning, architecture diagrams, and a 30-day role-specific plan covering DSA, system design, and behavioural rounds.';
const PATH = '/interview-preparation';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const FAQ_ITEMS = [
  {
    q: 'How is this different from question banks and mock interview sites?',
    a: 'Question banks prepare you for a generic interview. Careermaxxing reads your actual resume and generates the questions your interviewer will derive from it: why you designed a project the way you did, which tradeoffs you took, what breaks at scale. You practice defending your own work, which is what most of the interview actually is.',
  },
  {
    q: 'What does Interview Prep generate for each project?',
    a: 'The questions you are likely to be asked about it, the tradeoffs worth raising yourself, and diagrams for anything architectural, so you can talk through your system design instead of describing it vaguely.',
  },
  {
    q: 'What is the 30-day Interview Ready plan?',
    a: 'A paid, role-specific plan that structures a month of preparation in the order interviews test it. For engineering roles that means DSA first, then CS fundamentals, low-level design, high-level design, behavioural rounds, and mixed mock days at the end. Non-engineering roles get the same structure with their own tracks. You log real evidence per day, so progress is done work, not checked boxes.',
  },
  {
    q: 'Which roles does interview preparation support?',
    a: 'The personalized plan supports a catalog of roles across engineering, data, product, design, marketing, sales, and finance. There are also free role roadmaps and DSA practice sets you can use without an account.',
  },
  {
    q: 'Is interview preparation free?',
    a: 'Per-project Interview Prep uses credits, and the 30-day Interview Ready plan is part of the paid tiers. The free layer is real too: role roadmaps, DSA 75, and DSA FAQ 150 are free with no signup.',
  },
];

const FEATURES = [
  {
    Icon: BookIcon,
    title: 'Questions from your resume',
    body: 'Every project on your resume triggers predictable interview questions. Prep generates them before your interviewer does.',
  },
  {
    Icon: SparkIcon,
    title: 'Tradeoffs, ready to defend',
    body: 'The strongest interview answers explain decisions: why this database, why this queue, what you gave up. Prep drafts them from your own architecture.',
  },
  {
    Icon: TargetIcon,
    title: 'Diagrams you can talk through',
    body: 'Architecture diagrams generated for anything system-shaped in your projects, so design questions get a whiteboard answer.',
  },
  {
    Icon: RouteIcon,
    title: 'A 30-day plan in the right order',
    body: 'The paid Interview Ready plan schedules a month of role-specific practice, fundamentals before applied rounds, ending in full mock loops.',
  },
];

export default function InterviewPreparationPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">Practice what they&apos;ll actually ask</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">AI Interview Preparation</h1>
      <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-slate">
        Interviewers do not ask random questions. They read your resume and probe it. Careermaxxing builds your
        interview preparation from that exact fact: real questions generated from your own projects, the tradeoffs
        worth mentioning, diagrams for your architecture, and a 30-day role-specific plan when you want structure.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">What preparation looks like here</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {FEATURES.map(({ Icon, title, body }) => (
            <div key={title} className="panel p-5">
              <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <p className="mt-3 text-[14.5px] font-semibold text-navy">{title}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">For software engineers: rounds in order</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          SDE interview loops test DSA, CS fundamentals, low-level design, system design, and behavioural stories in
          separate rounds, so the Interview Ready plan schedules them in that order across 30 days, easy problems
          before hard ones, fundamentals before applied rounds, and full mixed mocks at the end. The free layer covers
          the raw practice material:{' '}
          <Link href="/roadmap/dsa-75" className="font-medium text-primary hover:underline">
            DSA 75
          </Link>{' '}
          for patterns and{' '}
          <Link href="/roadmap/dsa-faq-150" className="font-medium text-primary hover:underline">
            DSA FAQ 150
          </Link>{' '}
          for the most-asked questions. The full engineering playbook is in{' '}
          <Link href="/careermaxxing-for-software-engineers" className="font-medium text-primary hover:underline">
            Careermaxxing for Software Engineers
          </Link>
          .
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Beyond engineering roles</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          The same structure adapts per role: product managers practice product sense and metrics cases, data analysts
          practice SQL and case rounds, designers practice portfolio walkthroughs and critique. The{' '}
          <Link href="/roadmap" className="font-medium text-primary hover:underline">
            free role roadmaps
          </Link>{' '}
          show each role&apos;s full skill and interview expectations before you commit to a plan.
        </p>
      </section>

      <CtaPanel
        eyebrow="Start from your resume"
        title="Prepare for the interview you'll actually face"
        body="Upload your resume free, see what it invites interviewers to ask, and start preparing deliberately."
        buttonLabel="Analyse my resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/roadmap/dsa-75',
            title: 'DSA 75',
            description: '75 practice problems for technical interviews, free.',
          },
          {
            href: '/job-matching',
            title: 'AI Job Matching',
            description: 'Land the interview first: score your resume against real postings.',
          },
          {
            href: '/careermaxxing-guide',
            title: 'Careermaxxing Guide',
            description: 'The full sequence: resume, targeting, proof, then interviews.',
          },
          {
            href: '/what-is-careermaxxing',
            title: 'What Is Careermaxxing?',
            description: 'The practice behind the platform, explained.',
          },
        ]}
      />
    </main>
  );
}
