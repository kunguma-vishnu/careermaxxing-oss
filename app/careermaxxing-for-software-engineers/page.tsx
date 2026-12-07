import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildArticleJsonLd, buildFaqJsonLd } from '@/lib/seo';

/**
 * Careermaxxing applied to software engineering roles — SDEs, backend,
 * frontend, full-stack. Interview-round structure below mirrors the real
 * product's practice phases (lib/roadmap/practiceConfig.ts: DSA, CS
 * fundamentals, LLD, HLD, behavioural, mixed mocks). Hand-authored, house
 * style, static.
 */

const TITLE = 'Careermaxxing for Software Engineers: Resume, Interviews & Job Switches';
const DESCRIPTION =
  'How software engineers, SDEs, and developers apply careermaxxing: engineering resumes with impact bullets, matching against real postings, DSA and system design interview prep, and salary growth through well-planned switches.';
const PATH = '/careermaxxing-for-software-engineers';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const FAQ_ITEMS = [
  {
    q: 'What should a software engineer resume actually show?',
    a: 'Impact with scale, not responsibilities. "Rewrote slow SQL queries, cutting page load from 3 seconds to under half a second" beats "worked on database optimization". Every skill listed should trace to a project where you used it, because interviewers ask about exactly that.',
  },
  {
    q: 'How do I prepare for SDE interviews in the right order?',
    a: 'Fundamentals before applied rounds: DSA practice first, then CS fundamentals, then low-level design, then high-level system design, then behavioural stories, then mixed mock rounds. Careermaxxing structures its 30-day Interview Ready plan in exactly that order for engineering roles.',
  },
  {
    q: 'Does careermaxxing help with backend vs frontend vs full-stack choices?',
    a: 'Yes. There are free, detailed roadmaps for backend, frontend, and full-stack paths, each covering the real skill sequence for that track. Pick the one matching your target postings rather than trying to be everything at once.',
  },
  {
    q: 'I clear ATS screens but fail interviews. What now?',
    a: 'Your resume is writing checks your preparation is not cashing yet. Generate interview prep from your own resume: the likely questions per project, the tradeoffs behind your design decisions, and architecture diagrams to talk through. Practicing against your own claims closes the gap fastest.',
  },
];

export default function CareermaxxingForSoftwareEngineersPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd
        data={buildArticleJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH, datePublished: '2026-08-19' })}
      />
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">The engineering playbook</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
        Careermaxxing for Software Engineers
      </h1>
      <p className="mt-4 text-[15px] leading-relaxed text-slate">
        Software engineering hiring is brutally competitive: hundreds of applicants per
        SDE posting, resume screens run by software, and interview loops that test DSA, system design, and your own
        project history in separate rounds.{' '}
        <Link href="/what-is-careermaxxing" className="font-medium text-primary hover:underline">
          Careermaxxing
        </Link>{' '}
        applied to engineering means preparing for each of those gates on purpose. That goes for backend,
        frontend, and full-stack developers alike.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">The engineering resume: impact, not duties</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Engineering resumes fail in a predictable way: they describe activity instead of impact. &quot;Worked on
          microservices&quot; says nothing; &quot;Built a Java microservice handling 2M requests/day, cutting checkout
          latency 40%&quot; survives both the ATS keyword scan and the recruiter skim. Each bullet should answer three
          questions: what did you build, at what scale, and what improved because of it.
        </p>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          The second failure is unproven skills. A tech-stack section listing fifteen technologies with three shown in
          projects reads as padding to an experienced screener, and every listed skill is a question an interviewer may
          ask. The{' '}
          <Link href="/resume-analyzer" className="font-medium text-primary hover:underline">
            resume analyzer
          </Link>{' '}
          flags exactly this: skills claimed but never demonstrated, bullets without numbers, and structure an ATS will
          misread.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Match postings before you grind applications</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Engineers waste more effort on mass applications than any other profession, because the postings are
          plentiful and the rejection is silent.{' '}
          <Link href="/job-matching" className="font-medium text-primary hover:underline">
            Job matching
          </Link>{' '}
          reverses the economics: paste an SDE posting, get a score out of 100 with the specific gaps named, and let a
          strong match generate a{' '}
          <Link href="/resume-tailoring" className="font-medium text-primary hover:underline">
            resume tailored to that job
          </Link>
          . A gap like &quot;Kubernetes listed but never shown in a project&quot; is a weekend project assignment, not
          a rejection.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Interview prep in the order interviews happen</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          SDE loops are structured, so preparation should be too. The sequence that works, and the one
          Careermaxxing&apos;s 30-day Interview Ready plan follows for engineering roles:
        </p>
        <div className="mt-4 flex flex-col gap-2.5">
          {[
            ['DSA', 'Arrays through graphs and dynamic programming, easy to harder. Start with the free DSA 75 problem set if you need a structured list.'],
            ['CS fundamentals', 'Operating systems, networking, and databases: the round that separates degree-holders from engineers who understand their stack.'],
            ['Low-level design', 'Classes, interfaces, and design patterns applied to a concrete problem, judged on extensibility and clarity.'],
            ['High-level design', 'System design: load balancers, caches, queues, data stores, and the tradeoffs between them, argued out loud.'],
            ['Behavioural', 'Stories about conflict, failure, and ownership, prepared from your real history rather than improvised.'],
            ['Mixed mocks', 'Full-loop simulation, because the real thing tests stamina and switching as much as knowledge.'],
          ].map(([title, body], i) => (
            <div key={title} className="panel flex items-start gap-3.5 p-4">
              <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-primary/10 text-[13px] font-bold text-primary">
                {i + 1}
              </span>
              <div>
                <p className="text-[14px] font-semibold text-navy">{title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-slate">{body}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[14.5px] leading-relaxed text-slate">
          Alongside the rounds, prepare for the questions your own resume will trigger.{' '}
          <Link href="/interview-preparation" className="font-medium text-primary hover:underline">
            Interview preparation
          </Link>{' '}
          generates them per project: why this architecture, which tradeoffs, what breaks at 10x scale, with diagrams
          you can talk through.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Pick a track and follow its roadmap</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Backend, frontend, and full-stack are different interviews wearing the same job title. Each free roadmap
          covers its track&apos;s real skill sequence, foundational to advanced, no signup required:
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { href: '/roadmap/backend-engineer', label: 'Backend Engineer' },
            { href: '/roadmap/frontend-engineer', label: 'Frontend Engineer' },
            { href: '/roadmap/fullstack-engineer', label: 'Full-Stack Engineer' },
          ].map(({ href, label }) => (
            <Link key={href} href={href} className="panel panel-interactive focus-ring p-4 text-center">
              <span className="text-[14px] font-semibold text-navy">{label}</span>
              <span className="mt-0.5 block text-[12px] text-slate">Full skill roadmap</span>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-slate">
          Adjacent tracks like{' '}
          <Link href="/roadmap/devops-sre" className="font-medium text-primary hover:underline">
            DevOps/SRE
          </Link>
          ,{' '}
          <Link href="/roadmap/data-engineer" className="font-medium text-primary hover:underline">
            Data Engineer
          </Link>{' '}
          and{' '}
          <Link href="/roadmap/ai-engineer" className="font-medium text-primary hover:underline">
            AI Engineer
          </Link>{' '}
          have their own pages on the{' '}
          <Link href="/roadmap" className="font-medium text-primary hover:underline">
            roadmap hub
          </Link>
          .
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">Salary switches: the engineering version</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Engineer salaries move in steps, and the steps are switches. The strongest position is boring and repeatable:
          a resume that scores highly against your target postings, one substantial project proving your claimed stack,
          interview rounds practiced in order, and more than one process running at once. In India especially, where
          the service-to-product jump can multiply compensation, treating the switch as a prepared project pays for
          the months it takes. The{' '}
          <Link href="/careermaxxing-india" className="font-medium text-primary hover:underline">
            Careermaxxing in India
          </Link>{' '}
          guide covers that market in detail.
        </p>
      </section>

      <CtaPanel
        eyebrow="Start with the gate"
        title="See how your engineering resume scores"
        body="Free analysis: your ATS score, unproven skills flagged, and bullets rewritten with impact."
        buttonLabel="Analyse your resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/roadmap/dsa-75',
            title: 'DSA 75',
            description: '75 practice problems covering the patterns SDE interviews test.',
          },
          {
            href: '/interview-preparation',
            title: 'Interview Preparation',
            description: 'AI interview prep generated from the projects on your own resume.',
          },
          {
            href: '/job-matching',
            title: 'AI Job Matching',
            description: 'Score your resume against real SDE postings before you apply.',
          },
          {
            href: '/careermaxxing-guide',
            title: 'Careermaxxing Guide',
            description: 'The full step-by-step sequence, for any role.',
          },
        ]}
      />
    </main>
  );
}
