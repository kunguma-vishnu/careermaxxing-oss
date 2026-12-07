import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildArticleJsonLd, buildFaqJsonLd } from '@/lib/seo';
import {
  FileIcon,
  BookIcon,
  TargetIcon,
  SparkIcon,
  TrendingUpIcon,
  UserIcon,
  GlobeIcon,
} from '@/components/icons';

/**
 * The flagship informational page for the term "careermaxxing" — defines the
 * practice, the pillars, and how the product maps onto them. Hand-authored,
 * house style (no AI writing tics, no em-dashes in prose), fully static.
 */

const TITLE = 'What Is Careermaxxing? Complete Careermaxxing Guide';
const DESCRIPTION =
  'Careermaxxing is the practice of systematically improving your resume, skills, job search, interview ability, and career trajectory. This guide covers what careermaxxing means, the seven pillars, and how to start.';
const PATH = '/what-is-careermaxxing';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const PILLARS = [
  {
    Icon: FileIcon,
    title: 'Resume Maxxing',
    body: 'Getting your resume past ATS filters and past the six-second recruiter read: quantified bullets, clean structure, and zero red flags. This is where careermaxxing starts, because the resume gates everything after it.',
    link: { href: '/resume-analyzer', label: 'AI Resume Analyzer' },
  },
  {
    Icon: BookIcon,
    title: 'Skill Maxxing',
    body: 'Closing the specific gaps between your profile and your target role, in the right order, instead of collecting random certificates. A skill only counts when your resume can prove you used it.',
    link: { href: '/roadmap', label: 'Career Roadmaps' },
  },
  {
    Icon: TargetIcon,
    title: 'Job Maxxing',
    body: 'Applying where you can actually win. That means scoring your fit against each posting before you apply, and spending your effort on strong matches instead of spraying one resume at a hundred jobs.',
    link: { href: '/job-matching', label: 'AI Job Matching' },
  },
  {
    Icon: SparkIcon,
    title: 'Interview Maxxing',
    body: 'Preparing for the interview you will actually face: questions about your own projects, the tradeoffs behind your decisions, and role-specific rounds, practiced before the real thing.',
    link: { href: '/interview-preparation', label: 'Interview Preparation' },
  },
  {
    Icon: TrendingUpIcon,
    title: 'Salary Maxxing',
    body: 'Timing switches well and negotiating from evidence. Your bargaining power comes from the earlier pillars: a strong resume, proof of skills, and competing offers make the salary conversation short.',
    link: { href: '/careermaxxing-india', label: 'Careermaxxing in India' },
  },
  {
    Icon: UserIcon,
    title: 'Networking Maxxing',
    body: 'Referrals move applications faster than portals do. Keep a warm, honest network: ex-colleagues, communities in your field, and the people at companies you want to join.',
    link: null,
  },
  {
    Icon: GlobeIcon,
    title: 'Personal Brand Maxxing',
    body: 'Making your work findable. A portfolio site that shows real projects, and a profile that says clearly what you do, give recruiters a reason to come to you.',
    link: null,
  },
];

const FAQ_ITEMS = [
  {
    q: 'What does careermaxxing mean?',
    a: 'Careermaxxing means systematically improving every part of your career instead of leaving it to chance: your resume, your skills, which jobs you apply to, how you interview, and how you grow your salary. The word follows the internet "-maxxing" pattern, meaning to maximize something deliberately.',
  },
  {
    q: 'Is careermaxxing only for software engineers?',
    a: 'No. The method applies to any role where hiring runs through resumes, applications, and interviews. Careermaxxing publishes free roadmaps for engineering, data, product, design, marketing, sales, and finance roles, and the resume and interview tools work for all of them.',
  },
  {
    q: 'Do I need to pay to start careermaxxing?',
    a: 'No. Your first resume analysis on Careermaxxing is free, and the role roadmaps, DSA practice sets, and the Companies Hiring Now list are free with no signup. Paid credits come in when you want job matching, tailored resumes, interview prep, and the 30-day roadmap.',
  },
  {
    q: 'How is careermaxxing different from normal job searching?',
    a: 'Normal job searching is apply-and-hope: one resume sent everywhere, no measurement, and interview prep the night before. Careermaxxing measures first, tailors the resume to each strong match, builds proof for missing skills, and practices interviews against your own projects.',
  },
  {
    q: 'How long does careermaxxing take?',
    a: 'The first pass is quick: a resume analysis takes minutes, and fixing the flagged issues takes an evening. Closing skill gaps takes longer, which is why Careermaxxing structures that part as a 30-day plan rather than an open-ended list.',
  },
];

export default function WhatIsCareermaxxingPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd
        data={buildArticleJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH, datePublished: '2026-08-19' })}
      />
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">The complete guide</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">What is Careermaxxing?</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-slate">
        Careermaxxing is the practice of systematically improving your resume, skills, job opportunities, interview
        ability, and overall career trajectory. Instead of treating a career as something that happens to you, you
        treat it as a system: measure where you stand, fix the weakest part, and repeat.
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-slate">
        <Link href="/" className="font-medium text-primary hover:underline">
          Careermaxxing
        </Link>{' '}
        is also the AI career growth platform, built in India by Kunguma Vishnu, that puts the whole practice in one
        place: AI resume analysis, job matching, resume tailoring, interview preparation, and career planning.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Why careermaxxing is becoming popular</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          The word follows the internet &quot;-maxxing&quot; pattern: to maxx something is to improve it deliberately
          and measurably rather than casually. The reason the career version took off is that hiring stopped rewarding
          casual effort. Most companies now filter resumes through applicant tracking systems before a person reads
          them, recruiters spend seconds on the resumes that get through, and every posting collects hundreds of
          applications within days.
        </p>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          In that environment, the candidates who win are rarely the ones who applied the most. They are the ones who
          made every application count: a resume written for the specific job, skills they can prove, and interview
          answers rehearsed against their own work. Careermaxxing is a name for doing that on purpose.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Careermaxxing vs traditional job searching</h2>
        <div className="panel mt-4 overflow-x-auto p-0">
          <table className="w-full min-w-[480px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-hairline">
                <th className="px-5 py-3 font-semibold text-navy">Traditional job search</th>
                <th className="px-5 py-3 font-semibold text-navy">Careermaxxing</th>
              </tr>
            </thead>
            <tbody className="text-slate">
              {[
                ['One resume, sent to every job', 'A resume tailored to each strong match'],
                ['Apply everywhere and hope', 'Score your fit first, apply where you can win'],
                ['Skills listed, rarely proven', 'Skills backed by projects a resume can show'],
                ['Interview prep the night before', 'Structured practice against your own projects'],
                ['Salary accepted as offered', 'Switches timed and negotiated from evidence'],
              ].map(([a, b]) => (
                <tr key={a} className="border-b border-hairline last:border-b-0">
                  <td className="px-5 py-3 align-top">{a}</td>
                  <td className="px-5 py-3 align-top font-medium text-ink">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">The seven pillars of careermaxxing</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Careermaxxing breaks a career into parts you can work on separately. You do not need all seven at once. Start
          with the one currently costing you interviews.
        </p>
        <div className="mt-5 flex flex-col gap-4">
          {PILLARS.map(({ Icon, title, body, link }) => (
            <div key={title} className="panel flex items-start gap-4 p-5">
              <span className="grid h-10 w-10 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h3 className="text-[15px] font-semibold text-navy">{title}</h3>
                <p className="mt-1 text-[13.5px] leading-relaxed text-slate">{body}</p>
                {link && (
                  <Link href={link.href} className="mt-1.5 inline-block text-[13px] font-medium text-primary hover:underline">
                    {link.label}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">How to start careermaxxing</h2>
        <ol className="mt-4 flex flex-col gap-3">
          {[
            ['Get a baseline', 'Run a free resume analysis to see your ATS score and every red flag, ranked. You cannot improve what you have not measured.'],
            ['Fix the resume first', 'Apply the rewrite suggestions: quantified bullets, clean structure, no unexplained gaps. This single step changes how every later application performs.'],
            ['Pick a target role', 'Choose the role you are maxxing toward and follow its skill roadmap, so learning has an order instead of being a pile of tutorials.'],
            ['Match before you apply', 'Score your resume against each posting. Apply seriously to the strong matches, and close the named gaps for the roles you want but do not yet fit.'],
            ['Build proof', 'A project you actually built beats a skill you merely listed. Pick projects that produce evidence for your target role.'],
            ['Prepare for interviews deliberately', 'Practice the questions your own resume will trigger, especially the ones about decisions and tradeoffs in your projects.'],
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
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Careermaxxing for software engineers</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Engineers feel the resume filter hardest: hundreds of applicants per SDE posting, DSA rounds, system design
          interviews, and resumes full of skills with no proof attached. The engineering version of careermaxxing has
          its own guide covering backend, frontend, and full-stack paths, resume impact bullets, and interview
          preparation round by round. Read{' '}
          <Link href="/careermaxxing-for-software-engineers" className="font-medium text-primary hover:underline">
            Careermaxxing for Software Engineers
          </Link>
          .
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Careermaxxing in India</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Careermaxxing was built in India, around how hiring actually works here: freshers writing a first resume with
          no experience section, engineers moving from service companies to product companies, mass application portals,
          and salary growth that comes mostly from switching well. The India-specific playbook is in{' '}
          <Link href="/careermaxxing-india" className="font-medium text-primary hover:underline">
            Careermaxxing in India
          </Link>
          .
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">How Careermaxxing AI helps</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          You can practice careermaxxing with nothing but discipline and a spreadsheet. The platform exists because
          most of the work benefits from a tireless, honest reviewer. On Careermaxxing, the{' '}
          <Link href="/resume-analyzer" className="font-medium text-primary hover:underline">
            resume analyzer
          </Link>{' '}
          gives you the baseline and the fixes, <Link href="/job-matching" className="font-medium text-primary hover:underline">job matching</Link>{' '}
          scores your fit before you apply,{' '}
          <Link href="/resume-tailoring" className="font-medium text-primary hover:underline">
            resume tailoring
          </Link>{' '}
          writes the job-specific version with every change shown for your approval, and{' '}
          <Link href="/interview-preparation" className="font-medium text-primary hover:underline">
            interview prep
          </Link>{' '}
          builds practice from the projects on your own resume. Paid plans add a 30-day roadmap and a hosted portfolio
          site.
        </p>
      </section>

      <CtaPanel
        eyebrow="Start here"
        title="Start careermaxxing with a free resume analysis"
        body="Upload your resume and get your ATS score, every red flag ranked, and the exact fixes. No card required."
        buttonLabel="Analyse your resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/careermaxxing-guide',
            title: 'Careermaxxing Guide',
            description: 'The practical, step-by-step version: what to do in week one and beyond.',
          },
          {
            href: '/careermaxxing-india',
            title: 'Careermaxxing in India',
            description: 'Freshers, service-to-product switches, and salary growth in the Indian market.',
          },
          {
            href: '/careermaxxing-for-software-engineers',
            title: 'Careermaxxing for Software Engineers',
            description: 'The engineering playbook: resume impact, job matching, and interview rounds.',
          },
          {
            href: '/ats-resume-checker',
            title: 'ATS Resume Checker',
            description: 'Check how applicant tracking systems read your resume, free.',
          },
        ]}
      />
    </main>
  );
}
