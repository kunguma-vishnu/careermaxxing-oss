import type { Metadata } from 'next';
import { SUPPORT_EMAIL } from '@/lib/site';

// Statically prerendered: same content for everyone, always the public
// header — no server-side session read (see app/help/page.tsx).
export const metadata: Metadata = {
  title: 'Privacy Policy | Careermaxxing',
  description: 'How Careermaxxing collects, uses, and protects your information.',
  alternates: { canonical: '/privacy' },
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

export default function PrivacyPage() {
  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pt-8">
      <h1 className="mt-6 text-3xl font-semibold text-navy">Privacy Policy</h1>
      <p className="mt-2 text-xs text-mist">Last updated: {LAST_UPDATED}</p>

      <P>
        This policy describes what information Careermaxxing (&quot;we&quot;, &quot;us&quot;)
        collects when you use the product, and how it's used. Careermaxxing is operated by{' '}
        <strong className="text-ink">Kunguma Vishnu</strong>, an individual (not a registered
        business entity), based in India.
      </P>

      <H2>Information we collect</H2>
      <P>
        <strong className="text-ink">Account &amp; profile information</strong>: your email
        address and authentication identifiers (via Supabase Auth, including OAuth sign-in through
        Google if you choose that option), your plan/tier, and credit balance.
      </P>
      <P>
        <strong className="text-ink">Uploaded resumes and job descriptions</strong>: the resume
        files/text you upload and any job posting text or URL you provide are stored so you can
        return to your analyses, match results, and generated content. Treat any resume you upload
        as data you are choosing to share with us for the purpose of generating your analysis.
      </P>
      <P>
        <strong className="text-ink">Generated AI outputs</strong>: analysis results, match
        results, tailored resumes, interview prep content, roadmaps, and similar generated content
        are stored against your account so they persist across sessions.
      </P>
      <P>
        <strong className="text-ink">Usage analytics</strong>: we record privacy-safe product
        analytics events (e.g. which feature was used, whether an action succeeded or failed, and
        coarse metadata like route/component names). These events are deliberately restricted to
        never include resume text, job description text, email addresses, phone numbers, API keys,
        AI prompts, or raw AI responses. They contain only short labels, counts, and status/reason codes. The
        same restricted events are also sent to Google Analytics (GA4) and Vercel Analytics/Speed
        Insights, which we use for aggregate traffic and product-funnel visibility.
      </P>
      <P>
        <strong className="text-ink">Payment processing</strong>: paid plans, passes, and top-ups
        are processed through Razorpay. We do not receive or store your full card/payment
        instrument details; those are handled directly by Razorpay. We store the outcome of a
        purchase (amount, plan/pack purchased, status, and Razorpay's own order/payment/refund
        identifiers) to maintain your entitlement and purchase history.
      </P>
      <P>
        <strong className="text-ink">Logs, security &amp; fraud prevention</strong>: like most web
        applications, our infrastructure (Vercel, Supabase) generates operational logs (timestamps,
        request metadata, error traces) used for debugging, abuse prevention, and keeping the
        service reliable and secure.
      </P>

      <H2>AI providers</H2>
      <P>
        Generating your analysis, match results, tailored resume, interview prep, and roadmap
        requires sending your resume/job-description text to a third-party AI provider for
        processing. Careermaxxing uses Google&apos;s Gemini models for this. Google processes the
        text to return a response; it is not used to advertise to you or to build a profile of
        you outside of generating your requested output.
      </P>

      <h2 id="cookies" className="mt-8 text-lg font-semibold text-navy">
        Cookies
      </h2>
      <P>
        <strong className="text-ink">Necessary</strong>: cookies required for sign-in and core
        functionality (for example, your Supabase authentication session) are always active and
        can't be turned off, since the product can't work without them.
      </P>
      <P>
        <strong className="text-ink">Optional analytics</strong>: Google Analytics (GA4) sets
        cookies to measure aggregate traffic and product usage. These only load after you accept
        them in the cookie banner shown on your first visit; if you reject or haven't decided yet,
        the GA4 script never loads and no analytics cookie is set. You can change your choice at
        any time via the &quot;Cookie preferences&quot; link in the footer. Vercel Analytics/Speed
        Insights (also described above) do not use cookies and aren't affected by this choice.
      </P>

      <H2>No sale of personal data</H2>
      <P>
        We do not sell your personal data, resume content, or job description content to third
        parties.
      </P>

      <H2>Third-party processors</H2>
      <P>
        We rely on a small number of infrastructure/processing partners to operate the product:
        Supabase (database, authentication, file storage), Vercel (hosting, and Vercel
        Analytics/Speed Insights for aggregate traffic and performance metrics), Google (Google
        Analytics, for aggregate traffic and product-funnel metrics), Razorpay (payment
        processing), and the AI provider(s) described above. Each processes data only as needed to
        provide their respective service to us.
      </P>

      <H2>Data retention &amp; deletion</H2>
      <P>
        We keep your account data for as long as your account is active. If you stop using
        Careermaxxing, we may retain your data for up to 12 months of inactivity before deletion.
      </P>
      <P>
        There is currently no automated self-service deletion option. To request deletion, email
        us at{' '}
        {SUPPORT_EMAIL ? (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary hover:underline">
            {SUPPORT_EMAIL}
          </a>
        ) : (
          <Placeholder>support contact not yet configured</Placeholder>
        )}{' '}
        and we will delete your personal data within 30 days, except where we are required to
        retain records for legal or accounting purposes (for example, payment records retained per
        applicable tax requirements). Deleted data may persist in backups for a limited additional
        period before being fully purged.
      </P>

      <H2>Your responsibility for sensitive information</H2>
      <P>
        Resumes sometimes contain sensitive personal details beyond what's needed for a job
        application (for example a photo, date of birth, national ID numbers, or health/family
        information depending on local resume conventions). You are responsible for reviewing what
        you upload and removing anything you don't want processed or stored. Avoid including
        government ID numbers, financial account details, or health information in any resume you
        upload to Careermaxxing.
      </P>

      <H2>Contact</H2>
      <P>
        For privacy questions, data access, or deletion requests:{' '}
        {SUPPORT_EMAIL ? (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary hover:underline">
            {SUPPORT_EMAIL}
          </a>
        ) : (
          <Placeholder>support contact not yet configured</Placeholder>
        )}
        .
      </P>

      <P>
        We may update this policy as the product evolves. Material changes will be reflected here
        with an updated &quot;Last updated&quot; date.
      </P>
      </main>
    </>
  );
}
