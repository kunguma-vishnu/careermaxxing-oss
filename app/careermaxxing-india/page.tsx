import Link from 'next/link';
import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildPageMetadata, buildArticleJsonLd, buildFaqJsonLd } from '@/lib/seo';

/**
 * Careermaxxing for the Indian job market specifically — freshers,
 * service-to-product switches, ATS-heavy mass hiring, and salary growth
 * through switching. Hand-authored, house style, static. No invented
 * statistics: claims stay qualitative.
 */

const TITLE = 'Careermaxxing in India: Resumes, ATS, Interviews & Salary Growth';
const DESCRIPTION =
  'How Indian job seekers apply careermaxxing: fresher resumes with no experience section, service-to-product company switches, ATS-heavy mass hiring, city-based roles, and salary growth through switching well.';
const PATH = '/careermaxxing-india';

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const FAQ_ITEMS = [
  {
    q: 'Does careermaxxing work for freshers with no experience?',
    a: 'Yes, and freshers may benefit most. With no work history, your projects, internships, and skills section carry the whole resume, so making each one specific and provable matters more, not less. A free resume analysis shows a fresher exactly which parts read as filler.',
  },
  {
    q: 'How do I move from a service company to a product company?',
    a: 'Product companies hire on demonstrated depth: real projects, system understanding, and interview rounds on DSA and design. The careermaxxing route is a target-role roadmap for the skills, one substantial project as proof, a resume rewritten around impact rather than ticket counts, and structured interview practice.',
  },
  {
    q: 'Is Careermaxxing built for Indian users?',
    a: 'Yes. Careermaxxing is built in India, priced in rupees with Indian payment support, and built around Indian hiring patterns: fresher mass hiring, service-to-product transitions, city-based roles at startups and MNCs, and ATS filtering. The same tools work for applications outside India too.',
  },
  {
    q: 'Why does switching companies raise salary faster than staying?',
    a: 'Annual increments at one employer are usually capped by budget cycles, while a competing offer is priced against the market. Careermaxxing makes switches deliberate: know your match score for target roles, have proof ready, and interview from preparation rather than panic.',
  },
];

export default function CareermaxxingIndiaPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd
        data={buildArticleJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH, datePublished: '2026-08-19' })}
      />
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">The Indian market playbook</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">Careermaxxing in India</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-slate">
        <Link href="/what-is-careermaxxing" className="font-medium text-primary hover:underline">
          Careermaxxing
        </Link>{' '}
        was built in India, around how hiring actually works here. Indian job seekers face a particular version of the
        problem: enormous applicant pools for every posting, ATS filters doing the first cut, campus and portal-driven
        mass hiring, and salary growth that depends heavily on switching companies well. This page is the playbook for
        that market.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">What makes the Indian job market different</h2>
        <div className="mt-4 flex flex-col gap-3">
          {[
            [
              'Volume at every gate',
              'A single opening at a known company draws hundreds or thousands of applications. Nobody reads them all; software filters first, and a recruiter skims what survives. Your resume has to pass a machine and then a six-second human read.',
            ],
            [
              'The fresher squeeze',
              'Lakhs of graduates enter the market each year with near-identical degrees. A fresher resume that shows specific projects with real outcomes gets noticed because most list coursework and buzzwords.',
            ],
            [
              'The service-to-product wall',
              'Moving from a service company to a product company is the most common ambition in Indian tech, and the interview bar changes completely: DSA rounds, system design, and questions about depth rather than process.',
            ],
            [
              'Switching as the salary engine',
              'Increments inside one company rarely track the market. Well-timed switches, backed by proof and preparation, are how most Indian professionals grow their salary meaningfully.',
            ],
            [
              'City and notice-period logistics',
              'Roles are often city-specific, and notice periods shape when you can even interview. Planning applications around these constraints is part of the work, not an afterthought.',
            ],
          ].map(([title, body]) => (
            <div key={title} className="panel p-5">
              <h3 className="text-[15px] font-semibold text-navy">{title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">The careermaxxing response</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Every one of those pressures rewards the same move: stop competing on volume and start competing on
          precision.
        </p>
        <ul className="mt-4 flex flex-col gap-2.5 text-[14px] leading-relaxed text-slate">
          <li className="panel p-4">
            <span className="font-semibold text-navy">Pass the filter on purpose.</span> Run your resume through an{' '}
            <Link href="/ats-resume-checker" className="font-medium text-primary hover:underline">
              ATS resume checker
            </Link>{' '}
            so parseability and keywords are verified, not assumed. Freshers: put projects above education, and give
            each project a number it can defend.
          </li>
          <li className="panel p-4">
            <span className="font-semibold text-navy">Apply where the match is real.</span>{' '}
            <Link href="/job-matching" className="font-medium text-primary hover:underline">
              Score your resume against each posting
            </Link>{' '}
            before applying. In a market this crowded, ten targeted applications with tailored resumes beat a hundred
            portal submissions.
          </li>
          <li className="panel p-4">
            <span className="font-semibold text-navy">Make the switch a project.</span> For service-to-product moves,
            follow a{' '}
            <Link href="/roadmap" className="font-medium text-primary hover:underline">
              role roadmap
            </Link>
            , build one substantial proof project, and practice DSA with the free problem sets. Treat the six months
            before the switch as training, not waiting.
          </li>
          <li className="panel p-4">
            <span className="font-semibold text-navy">Interview from your own resume.</span>{' '}
            <Link href="/interview-preparation" className="font-medium text-primary hover:underline">
              Interview prep
            </Link>{' '}
            built from your actual projects beats memorised answer banks, because Indian interviewers overwhelmingly
            probe what you claim to have done.
          </li>
          <li className="panel p-4">
            <span className="font-semibold text-navy">Keep a live view of who is hiring.</span> The free{' '}
            <Link href="/hiring-now" className="font-medium text-primary hover:underline">
              Companies Hiring Now
            </Link>{' '}
            list tracks Indian companies with open roles from their official career boards, filterable by role and
            city.
          </li>
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">For software engineers specifically</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate">
          Indian tech hiring has its own deeper layer: DSA rounds, system design expectations, and the resume patterns
          product companies screen for. That playbook lives in{' '}
          <Link href="/careermaxxing-for-software-engineers" className="font-medium text-primary hover:underline">
            Careermaxxing for Software Engineers
          </Link>
          .
        </p>
      </section>

      <CtaPanel
        eyebrow="Built in India"
        title="See where your resume stands today"
        body="A free analysis shows your ATS score and every red flag. It works the same for a fresher or someone ten years in."
        buttonLabel="Analyse your resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/careermaxxing-guide',
            title: 'Careermaxxing Guide',
            description: 'The step-by-step sequence: resume, targeting, proof, interviews.',
          },
          {
            href: '/hiring-now',
            title: 'Companies Hiring Now',
            description: 'Live openings at Indian companies, from official career boards.',
          },
          {
            href: '/resume-analyzer',
            title: 'AI Resume Analyzer',
            description: 'Your ATS score, ranked red flags, and rewrite suggestions, free.',
          },
          {
            href: '/what-is-careermaxxing',
            title: 'What Is Careermaxxing?',
            description: 'The full definition and the seven pillars of the practice.',
          },
        ]}
      />
    </main>
  );
}
