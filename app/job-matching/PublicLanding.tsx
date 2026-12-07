import JsonLd from '@/components/JsonLd';
import CtaPanel from '@/components/marketing/CtaPanel';
import RelatedLinks from '@/components/marketing/RelatedLinks';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { buildFaqJsonLd } from '@/lib/seo';
import { TargetIcon, FileIcon, EditIcon, TrendingUpIcon } from '@/components/icons';

/**
 * Public marketing view of /job-matching, rendered for signed-out visitors
 * (and crawlers) instead of the old /login bounce — signed-in users still get
 * the real tool from app/job-matching/page.tsx. Hand-authored copy, house
 * style, describing only what the product actually does (see
 * components/JobMatching.tsx and content/public/home.json's jobMatch FAQ).
 */

const BANDS = [
  { label: 'Role mismatch', detail: 'The job is a different role from what your resume shows. Applying is usually wasted effort.' },
  { label: 'Not ready yet', detail: 'The direction fits but the gaps are large. The read-out tells you which ones matter most.' },
  { label: 'Viable but not competitive', detail: 'You could do the job, but stronger applicants will beat you on paper as things stand.' },
  { label: 'Strong candidate', detail: 'Your resume already makes a solid case. Small fixes push you into the top of the pile.' },
  { label: 'Apply now', detail: 'Your profile lines up with what the posting asks for. Apply before the role closes.' },
];

const FAQ_ITEMS = [
  {
    q: 'How does Careermaxxing job matching work?',
    a: 'Paste in a job posting, either the URL or the text itself, and Careermaxxing compares it against your resume with AI: you get a match score out of 100, the reasons you fit or fall short, and the specific gaps to close. At a 50% match or higher, the same run also writes a tailored resume and a personal cover letter for that job.',
  },
  {
    q: 'Can it read any job posting URL?',
    a: 'Most public job pages work. Some job boards, LinkedIn and Glassdoor among them, block automated reading, so for those you paste the job description text instead. The analysis is identical either way.',
  },
  {
    q: 'Is job matching free?',
    a: 'Your first profile analysis is free when you sign up. Each job match then uses credits from your account balance, and if a run fails partway through, the credit is refunded automatically. Exact costs are on the Pricing page.',
  },
  {
    q: 'What makes this different from applying everywhere?',
    a: 'Mass applying with one generic resume is why most applications go silent. A match score tells you where your time is worth spending, and the tailored resume from a strong match speaks directly to that posting instead of vaguely at every job.',
  },
];

const HIGHLIGHTS = [
  {
    Icon: TargetIcon,
    title: 'A match score you can act on',
    body: 'Not a keyword count. The score reflects how a recruiter would read your fit for this specific posting, with the reasoning written out.',
  },
  {
    Icon: TrendingUpIcon,
    title: 'Two potentials beyond today',
    body: 'Every match estimates what truthful rewriting alone could reach, and what building real proof of the missing skills could reach.',
  },
  {
    Icon: EditIcon,
    title: 'A tailored resume from the same run',
    body: 'At a 50% match or higher, the run also produces a resume tailored to that job and a personal cover letter, with every changed bullet shown for your review.',
  },
  {
    Icon: FileIcon,
    title: 'Gaps named specifically',
    body: 'Instead of "improve your skills", you get lines like: Protobuf is listed as a skill but never shown in a project. Fixable, concrete, honest.',
  },
];

export default function PublicLanding() {
  return (
    <main className="mx-auto max-w-3xl px-6 pt-8">
      <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

      <p className="readout text-primary">AI job matching</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
        Match your resume to any job, before you apply
      </h1>
      <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-slate">
        Paste a job posting into Careermaxxing, as a URL or as text, and get a straight answer: a match score out of
        100, why you fit or don&apos;t, and the exact gaps between your resume and what the posting asks for. When the
        match is strong, the same run writes you a resume tailored to that job.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-navy">What a job match gives you</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {HIGHLIGHTS.map(({ Icon, title, body }) => (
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
        <h2 className="text-xl font-semibold text-navy">The five shortlist-readiness bands</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-slate">
          Every score lands in one of five bands, so you know what the number means for this application rather than
          whether it is merely big or small.
        </p>
        <div className="panel mt-4 flex flex-col gap-4 p-5 sm:p-6">
          {BANDS.map((band, i) => (
            <div key={band.label} className="flex items-start gap-3">
              <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {i + 1}
              </span>
              <div>
                <p className="text-[14px] font-semibold text-navy">{band.label}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-slate">{band.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <CtaPanel
        eyebrow="Free to start"
        title="See your first match score"
        body="Sign up, upload your resume for a free profile analysis, then match it against a real job you want."
        buttonLabel="Analyse your resume free"
      />

      <RoadmapFaq items={FAQ_ITEMS} />

      <RelatedLinks
        links={[
          {
            href: '/resume-tailoring',
            title: 'Resume Tailoring',
            description: 'How Careermaxxing rewrites your resume for one specific job, bullet by bullet.',
          },
          {
            href: '/ats-resume-checker',
            title: 'ATS Resume Checker',
            description: 'Check how applicant tracking systems read your resume, free.',
          },
          {
            href: '/hiring-now',
            title: 'Companies Hiring Now',
            description: 'A live list of companies actively hiring in India, from official career boards.',
          },
          {
            href: '/what-is-careermaxxing',
            title: 'What Is Careermaxxing?',
            description: 'The complete guide to careermaxxing: resume, skills, interviews, and career growth.',
          },
        ]}
      />
    </main>
  );
}
