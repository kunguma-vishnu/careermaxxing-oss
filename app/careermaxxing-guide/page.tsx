import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildArticleJsonLd, buildFaqJsonLd } from '@/lib/seo';

/**
 * The practical, do-this-then-that careermaxxing guide. The definitional
 * "what does the term mean" content lives at /what-is-careermaxxing; this
 * page assumes the reader wants steps. Hand-authored, house style, static.
 */

const TITLE = 'Careermaxxing Guide: A Practical Plan for Your Resume, Applications & Interviews';
const DESCRIPTION =
  'A practical careermaxxing guide: fix your resume against ATS filters, match it to real jobs before applying, tailor it per application, build proof of your skills, and prepare for interviews deliberately.';
const PATH = '/careermaxxing-guide';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const FAQ_ITEMS = [
  {
    q: 'Where should I start if my resume gets no responses?',
    a: 'Start with a resume analysis, not more applications. Silence usually means the resume is failing the ATS filter or the six-second recruiter read. Fix the ranked issues first, then apply again; the same profile often performs very differently.',
  },
  {
    q: 'How many jobs should I apply to per week?',
    a: 'Fewer than you think, chosen better. Five applications with a 70%+ match and a tailored resume beat fifty generic ones. Use a match score to decide which five deserve the effort.',
  },
  {
    q: 'Should I finish learning a skill before applying?',
    a: 'No. Apply to your strong matches now, and close gaps for the roles you want next in parallel. A 30-day plan with a real project at the end gets a missing skill onto your resume in provable form.',
  },
  {
    q: 'Does this guide only apply to tech roles?',
    a: 'No. The sequence, resume first, then targeted applications, then interview practice, works for any resume-driven hiring. Careermaxxing publishes free roadmaps for product, data, design, marketing, sales, and finance roles as well as engineering.',
  },
];

function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div className="panel p-5 sm:p-6">
      <p className="readout text-primary">{n}</p>
      <h3 className="mt-1 text-[16px] font-semibold text-navy">{title}</h3>
      <div className="mt-2 flex flex-col gap-2.5 text-[14px] leading-relaxed text-slate">{children}</div>
    </div>
  );
}

export default function CareermaxxingGuidePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd
        data={buildArticleJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH, datePublished: '2026-08-19' })}
      />
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">The practical guide</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">The Careermaxxing Guide</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-slate">
        This is careermaxxing as a sequence you can actually follow: what to fix first, what to do each week, and what
        to stop wasting time on. If you want the background on what{' '}
        <Link href="/what-is-careermaxxing" className="font-medium text-primary hover:underline">
          careermaxxing
        </Link>{' '}
        means, read the definition first. If you want results, start here.
      </p>

      <div className="mt-8 flex flex-col gap-4">
        <Step n="Step 1 · The first evening" title="Measure your resume before touching it">
          <p>
            Almost everyone edits their resume by instinct and then wonders why nothing changed. Do the opposite: get
            an objective read first. A free{' '}
            <Link href="/resume-analyzer" className="font-medium text-primary hover:underline">
              resume analysis
            </Link>{' '}
            gives you an ATS score, every red flag ranked by severity, and rewrite suggestions for the weakest bullets.
          </p>
          <p>
            The point of the baseline is focus. If your formatting is fine but your bullets have no numbers, you now
            know exactly where the next evening goes.
          </p>
        </Step>

        <Step n="Step 2 · Week one" title="Fix the resume, bullet by bullet">
          <p>
            Rewrite the flagged bullets so each one carries scale and outcome: what you did, how big it was, what
            changed because of it. &quot;Responsible for managing a team&quot; becomes &quot;Led a team of 8 and cut
            project delays by 30%&quot;. Remove filler skills you cannot back up in an interview; a skill on your
            resume is a question you have invited.
          </p>
          <p>
            Check the mechanics too: standard section headings, no tables or graphics that confuse{' '}
            <Link href="/ats-resume-checker" className="font-medium text-primary hover:underline">
              ATS parsers
            </Link>
            , consistent dates, and one page for most profiles under ten years of experience.
          </p>
        </Step>

        <Step n="Step 3 · Week two" title="Pick a target role and learn in order">
          <p>
            Careermaxxing is aimed, not general. Decide which role you are maxxing toward, then follow a structured
            path for it instead of jumping between tutorials. The free{' '}
            <Link href="/roadmap" className="font-medium text-primary hover:underline">
              career roadmaps
            </Link>{' '}
            cover 26 roles, from backend engineer to product manager, with every skill in learning order.
          </p>
        </Step>

        <Step n="Step 4 · Ongoing" title="Match before you apply, then tailor">
          <p>
            For each job you find, score your resume against the posting with{' '}
            <Link href="/job-matching" className="font-medium text-primary hover:underline">
              job matching
            </Link>{' '}
            before spending an application on it. Strong match: apply with a resume{' '}
            <Link href="/resume-tailoring" className="font-medium text-primary hover:underline">
              tailored to that posting
            </Link>
            , not your generic one. Weak match: skip it, or note the named gaps as learning targets.
          </p>
          <p>
            A useful supply of postings matters too. The free{' '}
            <Link href="/hiring-now" className="font-medium text-primary hover:underline">
              Companies Hiring Now
            </Link>{' '}
            list pulls live roles from official career boards, filterable by role and city.
          </p>
        </Step>

        <Step n="Step 5 · Continuous" title="Build proof for the skills you claim">
          <p>
            The difference between &quot;knows Kafka&quot; and &quot;built a service that processes events through
            Kafka&quot; decides interviews. Pick one project that produces evidence for your target role and finish it.
            Careermaxxing&apos;s paid 30-day plan pairs interview practice with a guided build-a-project track for
            exactly this reason.
          </p>
        </Step>

        <Step n="Step 6 · Before every interview" title="Practice the questions your resume invites">
          <p>
            Interviewers read your resume and ask about it. Every project bullet triggers predictable questions: why
            this design, what were the tradeoffs, what broke, what would you change.{' '}
            <Link href="/interview-preparation" className="font-medium text-primary hover:underline">
              Interview preparation
            </Link>{' '}
            on Careermaxxing generates those questions from your actual projects, with the tradeoffs worth mentioning
            and diagrams for anything architectural.
          </p>
        </Step>

        <Step n="Step 7 · When the offers come" title="Negotiate from evidence">
          <p>
            Salary growth compounds from switching and negotiating well. Walk in with your market data, your proof of
            impact, and ideally more than one live process. The earlier steps make this one short: candidates with
            strong, specific resumes and rehearsed answers get better offers before negotiation even starts.
          </p>
        </Step>
      </div>

      <CtaPanel
        eyebrow="Step 1 is free"
        title="Get your baseline now"
        body="Upload your resume for a free analysis: ATS score, ranked red flags, and rewrite suggestions."
        buttonLabel="Analyse your resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/what-is-careermaxxing',
            title: 'What Is Careermaxxing?',
            description: 'The full definition: where the term comes from and the seven pillars.',
          },
          {
            href: '/careermaxxing-for-software-engineers',
            title: 'Careermaxxing for Software Engineers',
            description: 'The engineering version: DSA, system design, and resume impact for SDE roles.',
          },
          {
            href: '/careermaxxing-india',
            title: 'Careermaxxing in India',
            description: 'The Indian market playbook: freshers, switches, and salary growth.',
          },
          {
            href: '/resume-tailoring',
            title: 'Resume Tailoring',
            description: 'How Careermaxxing rewrites your resume for one specific job, with your approval.',
          },
        ]}
      />
    </main>
  );
}
