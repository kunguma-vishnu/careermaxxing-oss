import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import { EditIcon, CheckIcon, FileIcon, TargetIcon } from '@/components/icons';

/**
 * High-intent landing page for "tailor resume to job description" searches.
 * Describes the real tailoring flow: generated from a job match, every bullet
 * reviewed with Accept/Edit/Reject, POCs kept separate from real experience,
 * DOCX download. Nothing promised beyond what ships. Hand-authored, house
 * style, static.
 */

const TITLE = 'Resume Tailoring: Tailor Your Resume to Any Job with AI | Careermaxxing';
const DESCRIPTION =
  'Tailor your resume to a specific job description with AI: Careermaxxing matches your resume to the posting, rewrites bullets for that job, and shows you every change to accept, edit, or reject. Download as DOCX.';
const PATH = '/resume-tailoring';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const FAQ_ITEMS = [
  {
    q: 'Why tailor a resume for every job instead of using one good resume?',
    a: 'Because the reader is different every time. Each posting weights different skills, and both the ATS keyword scan and the recruiter skim reward resumes that speak to this job specifically. A generic resume asks the reader to do the matching; a tailored one does it for them.',
  },
  {
    q: 'Will the AI invent experience I do not have?',
    a: 'No, and this is a hard rule in how Careermaxxing works. Rewrites of your real experience stay truthful to it, and ideas for new proof (like a project you could build to close a gap) are kept clearly separate as proposals, never placed under a past employer.',
  },
  {
    q: 'Do I control what goes into the tailored resume?',
    a: 'Completely. Every changed bullet is shown for review: accept it, edit the wording (your edit is kept exactly as you wrote it), or reject it, in which case it stays out of the final resume.',
  },
  {
    q: 'What format is the final resume?',
    a: 'A clean DOCX download, which every ATS and recruiter workflow accepts and which you can still edit yourself afterwards.',
  },
  {
    q: 'How do I start tailoring?',
    a: 'Run a job match first: paste the posting, get your match score, and at a 50% match or higher the same run generates the tailored resume and a personal cover letter for that job. Job matches use credits; your first profile analysis is free.',
  },
];

const STEPS = [
  {
    Icon: TargetIcon,
    title: 'Start from a real job',
    body: 'Paste the posting URL or text. The tailored resume is generated from your actual match against it, not from a generic template.',
  },
  {
    Icon: EditIcon,
    title: 'Bullets rewritten for this job',
    body: 'Your experience, reworded to lead with what this posting cares about, with impact and numbers kept front and center.',
  },
  {
    Icon: CheckIcon,
    title: 'You review every change',
    body: 'Accept, edit, or reject each bullet. Nothing enters the final document without your sign-off, and your own wording always wins.',
  },
  {
    Icon: FileIcon,
    title: 'Download and apply',
    body: 'A clean DOCX plus a personal cover letter written for the same posting, from the same run.',
  },
];

export default function ResumeTailoringPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">One job, one resume</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">AI Resume Tailoring</h1>
      <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-slate">
        Sending the same resume to every job is why applications go silent. Careermaxxing tailors your resume to one
        specific job description: it scores your fit, rewrites your bullets for what that posting values, and shows you
        every change for approval before anything is final.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">How tailoring works</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {STEPS.map(({ Icon, title, body }) => (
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
        <h2 className="text-xl font-semibold text-navy">Truthful by design</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Tailoring is rewording, not fiction. Rewrites of your real experience stay within what you actually did.
          When the match finds a gap worth closing with new work, that shows up as a clearly separate proposal, a
          proof-of-concept you could build, never as an invented line under a former employer. A tailored resume you
          cannot defend in an interview is worse than a generic one, so the whole flow is built to keep you in
          control of every word.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Where tailoring fits</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Tailoring works best on a resume that is already sound. Run the free{' '}
          <Link href="/resume-analyzer" className="font-medium text-primary hover:underline">
            resume analysis
          </Link>{' '}
          first to fix the ranked issues, use{' '}
          <Link href="/job-matching" className="font-medium text-primary hover:underline">
            job matching
          </Link>{' '}
          to find postings where you score well, tailor for those, and then let{' '}
          <Link href="/interview-preparation" className="font-medium text-primary hover:underline">
            interview prep
          </Link>{' '}
          get you ready to defend everything the tailored resume claims. This sequence is the heart of{' '}
          <Link href="/what-is-careermaxxing" className="font-medium text-primary hover:underline">
            careermaxxing
          </Link>
          .
        </p>
      </section>

      <CtaPanel
        eyebrow="Start with the free analysis"
        title="Tailor your next application"
        body="Sign up, fix your base resume free, then tailor it to the first job you actually want."
        buttonLabel="Analyse my resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/job-matching',
            title: 'AI Job Matching',
            description: 'The match score that decides which jobs deserve a tailored resume.',
          },
          {
            href: '/ats-resume-checker',
            title: 'ATS Resume Checker',
            description: 'Make sure filtering software reads your resume before you tailor it.',
          },
          {
            href: '/interview-preparation',
            title: 'Interview Preparation',
            description: 'Prepare to defend every claim your tailored resume makes.',
          },
          {
            href: '/careermaxxing-for-software-engineers',
            title: 'Careermaxxing for Software Engineers',
            description: 'Tailoring and targeting applied to SDE applications.',
          },
        ]}
      />
    </main>
  );
}
