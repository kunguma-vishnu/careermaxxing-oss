import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import { FileIcon, SearchIcon, EditIcon, ShieldIcon } from '@/components/icons';

/**
 * High-intent landing page for "ATS resume checker" searches. Describes the
 * real free profile analysis (ATS score + ranked red flags + rewrite
 * suggestions) — no capability invented. Hand-authored, house style, static.
 */

const TITLE = 'ATS Resume Checker: Free ATS Score & Fixes | Careermaxxing';
const DESCRIPTION =
  'Check your resume against ATS filters free: an ATS score, every red flag ranked by severity, and specific rewrite suggestions. Built for the Indian job market, works for PDF, DOCX, and plain text.';
const PATH = '/ats-resume-checker';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const FAQ_ITEMS = [
  {
    q: 'What is an ATS and why does it reject resumes?',
    a: 'An ATS (applicant tracking system) is the software most companies use to collect and filter applications before a person reads them. Resumes get filtered out for missing keywords, formats the parser cannot read (tables, graphics, unusual headings), and profiles that do not appear to match the posting. Most rejections happen silently at this stage.',
  },
  {
    q: 'Is the Careermaxxing ATS resume checker free?',
    a: 'Yes. Sign up and your first full analysis is free: your ATS score, every red flag ranked, and rewrite suggestions. No card required.',
  },
  {
    q: 'What file formats does the checker accept?',
    a: 'PDF, DOCX, and plain text. The checker reads your resume the way parsing software does, which is exactly how formatting problems get caught.',
  },
  {
    q: 'How is this different from other ATS score checkers?',
    a: 'The score is only where it starts. Careermaxxing ranks the specific issues costing you interviews, suggests the rewrites, and then goes further than a checker: match your fixed resume against real job postings, generate tailored versions per job, and prepare for the interviews that follow.',
  },
  {
    q: 'Does it work for Indian job applications?',
    a: 'Yes, it is built for them. Careermaxxing was built around Indian hiring: fresher resumes, service-to-product switches, and the ATS-heavy mass filtering common at Indian companies and MNCs. It works for applications anywhere.',
  },
];

const CHECKS = [
  {
    Icon: FileIcon,
    title: 'Parseability',
    body: 'Whether ATS software can actually read your resume: structure, headings, and formatting that survives parsing.',
  },
  {
    Icon: SearchIcon,
    title: 'Red flags, ranked',
    body: 'Unexplained gaps, vague bullets, unproven skills, and missing numbers, ordered by how much each one costs you.',
  },
  {
    Icon: EditIcon,
    title: 'Rewrite suggestions',
    body: 'Specific stronger wording for your weakest bullets, so fixing the resume is editing, not staring at a blank page.',
  },
  {
    Icon: ShieldIcon,
    title: 'Private and secure',
    body: 'Your resume is analyzed for you alone. It is never shared, sold, or published anywhere.',
  },
];

export default function AtsResumeCheckerPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">Free ATS check</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">ATS Resume Checker</h1>
      <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-slate">
        Most resumes are rejected by software before a person ever reads them. Careermaxxing&apos;s ATS resume checker
        shows you what that software sees: an ATS score, every red flag ranked by severity, and the exact fixes, free
        with your first analysis.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">What the check covers</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CHECKS.map(({ Icon, title, body }) => (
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
        <h2 className="text-xl font-semibold text-navy">How it works</h2>
        <ol className="mt-4 flex flex-col gap-2.5">
          {[
            ['Upload your resume', 'PDF, DOCX, or plain text. Signup is free and takes a minute.'],
            ['Get your ATS score and ranked issues', 'The same six-second read a recruiter gives your resume, in writing, with every problem ordered by severity.'],
            ['Fix with suggested rewrites', 'Apply the suggested wording for weak bullets, then re-check whenever you revise.'],
          ].map(([title, body], i) => (
            <li key={title} className="panel flex items-start gap-3.5 p-4">
              <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-primary/10 text-[13px] font-bold text-primary">
                {i + 1}
              </span>
              <div>
                <p className="text-[14px] font-semibold text-navy">{title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-slate">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[14px] leading-relaxed text-slate">
          Passing the ATS is step one of{' '}
          <Link href="/what-is-careermaxxing" className="font-medium text-primary hover:underline">
            careermaxxing
          </Link>
          . Once your resume parses cleanly and scores well, the next gates are targeting the right jobs and tailoring
          per application.
        </p>
      </section>

      <CtaPanel
        eyebrow="No card required"
        title="Check your resume against the ATS now"
        body="Upload your resume and get your ATS score, ranked red flags, and rewrite suggestions free."
        buttonLabel="Check my resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/resume-analyzer',
            title: 'AI Resume Analyzer',
            description: 'The full analysis behind the ATS score: strengths, gaps, and rewrites.',
          },
          {
            href: '/resume-tailoring',
            title: 'Resume Tailoring',
            description: 'Tailor your fixed resume to each specific job description.',
          },
          {
            href: '/job-matching',
            title: 'AI Job Matching',
            description: 'Score your resume against a real posting before you apply.',
          },
          {
            href: '/careermaxxing-india',
            title: 'Careermaxxing in India',
            description: 'Why ATS filtering hits Indian applicants hardest, and what to do.',
          },
        ]}
      />
    </main>
  );
}
