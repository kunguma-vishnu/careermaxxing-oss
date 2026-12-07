import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import { ChartIcon, SearchIcon, EditIcon, TrendingUpIcon } from '@/components/icons';

/**
 * High-intent landing page for "AI resume analyzer" / "resume score"
 * searches. Describes the real free profile analysis and where it leads.
 * Hand-authored, house style, static.
 */

const TITLE = 'AI Resume Analyzer: Free Resume Analysis & Score | Careermaxxing';
const DESCRIPTION =
  'Analyze your resume with AI, free: an overall score with sub-scores, ranked red flags, before/after bullet rewrites, and the realistic score your resume could reach. The honest first step of careermaxxing.';
const PATH = '/resume-analyzer';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const FAQ_ITEMS = [
  {
    q: 'What does the AI resume analyzer check?',
    a: 'It reads your resume the way a recruiter and an ATS do, then reports an overall score with sub-scores, every red flag ranked by severity (vague bullets, unproven skills, unexplained gaps, formatting problems), and rewrite suggestions showing stronger wording for weak bullets.',
  },
  {
    q: 'Is the resume analysis really free?',
    a: 'Your first full analysis is free when you sign up, with no card required. Re-analyses after major edits use credits, and other features like job matching and interview prep are credit-based too.',
  },
  {
    q: 'What is a good resume score?',
    a: 'The number itself matters less than the gap between your current score and your potential score, which the analyzer estimates from what truthful rewriting alone could achieve. Closing that gap is usually one focused evening of edits.',
  },
  {
    q: 'Will the analyzer write my resume for me?',
    a: 'It suggests; you decide. Every rewrite is shown as a before/after you can accept, edit, or reject, and nothing is invented about your experience. For a version aimed at one specific job, resume tailoring generates a targeted resume from a job match.',
  },
];

const OUTPUTS = [
  {
    Icon: ChartIcon,
    title: 'A score with a breakdown',
    body: 'An overall score plus sub-scores, so you can see whether the problem is content, structure, or proof.',
  },
  {
    Icon: SearchIcon,
    title: 'Every issue, ranked',
    body: 'Red flags ordered by what they cost you: vague bullets, skills with no evidence, gaps a recruiter will question.',
  },
  {
    Icon: EditIcon,
    title: 'Before and after rewrites',
    body: '"Responsible for managing a team" becomes "Led a team of 8, cut project delays by 30%". You approve every change.',
  },
  {
    Icon: TrendingUpIcon,
    title: 'Your potential score',
    body: 'What your resume could reach with honest rewriting alone, so you know the ceiling before you start editing.',
  },
];

export default function ResumeAnalyzerPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">Free AI analysis</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">AI Resume Analyzer</h1>
      <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-slate">
        Upload your resume and get what a good reviewer would give you, minus the sugar-coating: a score, every red
        flag ranked, and the exact fixes. Careermaxxing&apos;s resume analyzer is the measurement step that makes the
        rest of your job search deliberate instead of hopeful.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">What you get from one analysis</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {OUTPUTS.map(({ Icon, title, body }) => (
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
        <h2 className="text-xl font-semibold text-navy">Analysis is step one, not the product</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          A resume score on its own changes nothing. What makes the analyzer useful is what it feeds: an{' '}
          <Link href="/ats-resume-checker" className="font-medium text-primary hover:underline">
            ATS check
          </Link>{' '}
          so parsing software reads you correctly,{' '}
          <Link href="/job-matching" className="font-medium text-primary hover:underline">
            job matching
          </Link>{' '}
          so you apply where your fixed resume can win,{' '}
          <Link href="/resume-tailoring" className="font-medium text-primary hover:underline">
            tailoring
          </Link>{' '}
          so each strong match gets a targeted version, and{' '}
          <Link href="/interview-preparation" className="font-medium text-primary hover:underline">
            interview prep
          </Link>{' '}
          built from the projects your improved resume now shows properly. That chain is{' '}
          <Link href="/what-is-careermaxxing" className="font-medium text-primary hover:underline">
            careermaxxing
          </Link>
          , and analysis is where it starts.
        </p>
      </section>

      <CtaPanel
        eyebrow="No card required"
        title="Analyze your resume now"
        body="One free analysis: score, ranked red flags, rewrite suggestions, and your potential score."
        buttonLabel="Analyse my resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/ats-resume-checker',
            title: 'ATS Resume Checker',
            description: 'The parseability side: whether filtering software reads your resume at all.',
          },
          {
            href: '/resume-tailoring',
            title: 'Resume Tailoring',
            description: 'Generate a version of your resume aimed at one specific job.',
          },
          {
            href: '/careermaxxing-guide',
            title: 'Careermaxxing Guide',
            description: 'The step-by-step plan that starts with this analysis.',
          },
          {
            href: '/free',
            title: 'Free Career Resources',
            description: 'Role roadmaps and DSA practice sets, free with no signup.',
          },
        ]}
      />
    </main>
  );
}
