import Link from 'next/link';
import type { Metadata } from 'next';
import { SUPPORT_EMAIL } from '@/lib/site';

// Statically prerendered: same content for everyone, always the public
// header — no server-side session read (see app/help/page.tsx).
export const metadata: Metadata = {
  title: 'Terms of Service | Careermaxxing',
  description: 'The terms that govern your use of Careermaxxing.',
  alternates: { canonical: '/terms' },
};

const LAST_UPDATED = '2026-07-23';

function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-sm leading-relaxed text-slate">{children}</p>;
}
function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-lg font-semibold text-navy">{children}</h2>;
}
function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-warning-soft px-1.5 py-0.5 font-medium text-warning">
      [{children}: to be finalized before public launch]
    </span>
  );
}

export default function TermsPage() {
  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pt-8">
      <h1 className="mt-6 text-3xl font-semibold text-navy">Terms of Service</h1>
      <p className="mt-2 text-xs text-mist">Last updated: {LAST_UPDATED}</p>

      <P>
        These terms govern your use of Careermaxxing, operated by{' '}
        <strong className="text-ink">Kunguma Vishnu</strong>, an individual (not a registered
        business entity), based in India. By creating an account or using the product, you agree
        to these terms.
      </P>

      <H2>AI-generated output may be inaccurate</H2>
      <P>
        Careermaxxing generates analysis, scores, rewrites, roadmap content, and other output using
        AI models. This output can be inaccurate, generic, incomplete, or occasionally wrong. It is
        provided as a tool to assist you, not as professional career, legal, or hiring advice, and
        not as a guarantee of accuracy.
      </P>

      <H2>No guarantee of employment outcomes</H2>
      <P>
        Careermaxxing does not guarantee interviews, job offers, employment, or any specific career
        outcome. Results depend on many factors outside our control, including the job market,
        employer decisions, and how you present yourself beyond what this tool generates.
      </P>

      <H2>Your responsibility to review generated content</H2>
      <P>
        You are solely responsible for reviewing any AI-generated resume, bullet point, headline,
        summary, roadmap step, or other content before using it, including verifying accuracy of
        dates, titles, numbers, and claims about your own experience. Do not submit generated
        content to an employer, recruiter, or platform without reading and confirming it yourself.
      </P>

      <H2>Acceptable use</H2>
      <P>
        Don't use Careermaxxing to upload content you don't have the right to use, to attempt to
        extract, abuse, or overload the underlying AI providers or infrastructure, to circumvent
        credit/entitlement limits, or to use the service for any unlawful purpose. We may suspend
        access for accounts that abuse the service.
      </P>

      <H2>Account access</H2>
      <P>
        You're responsible for keeping your account credentials secure and for all activity under
        your account. Let us know promptly if you believe your account has been accessed without
        authorization.
      </P>

      <H2>Credits, passes &amp; top-ups</H2>
      <P>
        Paid access is credit-based. Monthly plans and 30-day passes grant a pool of credits;
        top-ups add credits on top of your current balance. Paid access (plan/pass entitlement) is
        granted only once a payment is confirmed by our payment processor (Razorpay), which can
        take a short time after checkout. Unused credits on a lapsed pass do not carry an ongoing
        service guarantee beyond what's described in our{' '}
        <Link href="/refund-policy" className="text-primary hover:underline">
          Refund Policy
        </Link>
        .
      </P>

      <H2>Service availability</H2>
      <P>
        Careermaxxing depends on third-party infrastructure (hosting, database, AI providers,
        payment processing) that can experience outages or rate limits outside our control. We
        don't guarantee uninterrupted availability of any feature.
      </P>

      <H2>Intellectual property &amp; your content</H2>
      <P>
        You retain ownership of the resume content and job description text you upload. By
        uploading it, you grant us the limited right to process and store it in order to provide
        the service to you (generate your analysis, matches, and other output). Careermaxxing
        retains ownership of the product itself, its templates, and its underlying technology.
      </P>

      <H2>Limitation of liability</H2>
      <P>
        To the maximum extent permitted by law, Careermaxxing and its operator are not liable for
        indirect, incidental, or consequential damages arising from your use of the service,
        including reliance on AI-generated content or any employment outcome (or lack thereof).
        Our aggregate liability for any claim relating to the service is limited to the amount you
        paid us in the 3 months preceding the claim, or a nominal amount if you're on the free tier.
      </P>

      <H2>Termination &amp; suspension</H2>
      <P>
        We may suspend or terminate access for violation of these terms, suspected fraud or abuse,
        or non-payment. You may stop using the service at any time; see the{' '}
        <Link href="/refund-policy" className="text-primary hover:underline">
          Refund Policy
        </Link>{' '}
        for how that interacts with any remaining paid access.
      </P>

      <H2>Changes to the service or these terms</H2>
      <P>
        We may update Careermaxxing's features and these terms over time. Material changes to these
        terms will be reflected here with an updated &quot;Last updated&quot; date.
      </P>

      <H2>Governing law &amp; jurisdiction</H2>
      <P>
        These terms are governed by the laws of India, and any disputes arising from them are
        subject to the jurisdiction of Indian courts.
      </P>

      <H2>Contact</H2>
      <P>
        Questions about these terms:{' '}
        {SUPPORT_EMAIL ? (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary hover:underline">
            {SUPPORT_EMAIL}
          </a>
        ) : (
          <Placeholder>support contact not yet configured</Placeholder>
        )}
        .
      </P>
      </main>
    </>
  );
}
