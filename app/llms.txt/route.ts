import { NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/site';
import { PUBLIC_ROLE_LINKS, PUBLIC_EARLY_ACCESS_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';

/**
 * llms.txt (https://llmstxt.org) — a plain-text index of the site's public,
 * user-meaningful pages for AI assistants. Static content only, no Supabase/
 * AI calls, same shape as app/sitemap.ts. Role guide links are generated
 * from lib/roadmap/publicRoleDirectory.ts (the same source app/sitemap.ts
 * and the /roadmap hub use) so a newly published role page appears here
 * automatically instead of needing a second hardcoded list.
 */
export const revalidate = 3600;

interface LlmsLink {
  title: string;
  url: string;
  description: string;
}

function section(title: string, links: LlmsLink[]): string {
  const items = links.map((l) => `- [${l.title}](${l.url}): ${l.description}`).join('\n');
  return `## ${title}\n\n${items}`;
}

const roleGuideLinks: LlmsLink[] = [...PUBLIC_ROLE_LINKS, ...PUBLIC_EARLY_ACCESS_ROLE_LINKS].map((role) => ({
  title: role.label,
  url: `${SITE_URL}/roadmap/${role.slug}`,
  description: `A step-by-step guide to the ${role.label} career path, covering the core skills, a project to build, and interview preparation.`,
}));

export async function GET() {
  const body = [
    '# Careermaxxing',
    '',
    '> Careermaxxing is a career preparation platform that analyzes a resume, matches it against a target job, and helps a candidate build a tailored resume, a personalized interview-preparation plan, and a portfolio.',
    '',
    'Careermaxxing takes a resume and a target job description and produces a grounded analysis of fit, strengths, and gaps. From there it can generate a tailored version of the resume, a role-specific interview and project preparation plan, and a shareable portfolio page.',
    '',
    'The site also publishes free, no-signup guides for a wide range of technical and non-technical roles, along with structured practice material for coding interviews.',
    '',
    section('Get Started', [
      { title: 'Home', url: SITE_URL, description: 'Overview of the product and its core features.' },
      { title: 'Pricing', url: `${SITE_URL}/pricing`, description: 'Plans, one-time passes, and credit top-ups.' },
      { title: 'Free Resources', url: `${SITE_URL}/free`, description: 'Hub for the free, no-signup career resources.' },
      {
        title: 'Companies Hiring Now',
        url: `${SITE_URL}/hiring-now`,
        description: 'Live list of companies actively hiring in India, from official career boards, filterable by role and city.',
      },
      { title: 'Sign up', url: `${SITE_URL}/signup`, description: 'Create an account.' },
      { title: 'Log in', url: `${SITE_URL}/login`, description: 'Sign in to an existing account.' },
    ]),
    '',
    section('Careermaxxing Guides', [
      {
        title: 'What Is Careermaxxing?',
        url: `${SITE_URL}/what-is-careermaxxing`,
        description:
          'The complete guide to careermaxxing: what it means, resume maxxing, skill maxxing, interview maxxing, and how to start.',
      },
      {
        title: 'Careermaxxing Guide',
        url: `${SITE_URL}/careermaxxing-guide`,
        description: 'A practical, step-by-step guide to improving your resume, skills, applications, and interviews.',
      },
      {
        title: 'Careermaxxing in India',
        url: `${SITE_URL}/careermaxxing-india`,
        description:
          'Careermaxxing for Indian job seekers: freshers, service-to-product switches, salary growth, and ATS-heavy hiring.',
      },
      {
        title: 'Careermaxxing for Software Engineers',
        url: `${SITE_URL}/careermaxxing-for-software-engineers`,
        description:
          'How software engineers, SDEs, and developers apply careermaxxing to resumes, job matching, interviews, and salary switches.',
      },
    ]),
    '',
    section('Product Features', [
      {
        title: 'ATS Resume Checker',
        url: `${SITE_URL}/ats-resume-checker`,
        description: 'Free ATS resume check: how applicant tracking systems read a resume, with a scored analysis.',
      },
      {
        title: 'AI Resume Analyzer',
        url: `${SITE_URL}/resume-analyzer`,
        description: 'AI resume analysis: an overall score, ranked red flags, and specific rewrite suggestions.',
      },
      {
        title: 'Resume Tailoring',
        url: `${SITE_URL}/resume-tailoring`,
        description: 'Tailor a resume to a specific job description, with every changed bullet shown for review.',
      },
      {
        title: 'AI Job Matching',
        url: `${SITE_URL}/job-matching`,
        description: 'Match a resume against a real job posting: a score out of 100, fit reasons, and gaps to close.',
      },
      {
        title: 'Interview Preparation',
        url: `${SITE_URL}/interview-preparation`,
        description: 'AI interview prep built from the projects on a real resume: likely questions, tradeoffs, and diagrams.',
      },
    ]),
    '',
    section('Career Roadmaps', [
      {
        title: 'Career Roadmap Hub',
        url: `${SITE_URL}/roadmap`,
        description: 'Index of every public role guide and practice resource.',
      },
      {
        title: 'DSA 75',
        url: `${SITE_URL}/roadmap/dsa-75`,
        description: '75 practice coding problems for technical interviews.',
      },
      {
        title: 'DSA FAQ 150',
        url: `${SITE_URL}/roadmap/dsa-faq-150`,
        description: '150 commonly asked coding interview questions.',
      },
    ]),
    '',
    section('Role Guides', roleGuideLinks),
    '',
    section('Company & Policies', [
      { title: 'Help & Support', url: `${SITE_URL}/help`, description: 'Answers to common questions about the product.' },
      { title: 'Privacy Policy', url: `${SITE_URL}/privacy`, description: 'How user data is collected, used, and protected.' },
      { title: 'Terms of Service', url: `${SITE_URL}/terms`, description: 'The terms that govern use of the product.' },
      {
        title: 'Refund Policy',
        url: `${SITE_URL}/refund-policy`,
        description: 'How refunds are handled for plans, passes, and top-ups.',
      },
    ]),
    '',
  ].join('\n');

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
