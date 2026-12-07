import Link from 'next/link';
import type { Metadata } from 'next';
import { SUPPORT_EMAIL } from '@/lib/site';
import { help, resolveTokens } from '@/content';

// Statically prerendered: this page shows the same content to everyone, so
// it always renders the public header (signed-in visitors included) instead
// of reading the session server-side, which would force per-request
// rendering.
export const metadata: Metadata = {
  title: 'Help & Support | Careermaxxing',
  description: 'How Careermaxxing works, how credits and passes work, and how to get support.',
  alternates: { canonical: '/help' },
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="panel scroll-mt-24 p-6">
      <h2 className="text-lg font-semibold text-navy">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-slate">{children}</div>
    </section>
  );
}

const TOC = [
  ['what-is-it', help.sections.whatIsIt.navLabel],
  ['upload-analyze', help.sections.uploadAnalyze.navLabel],
  ['credits', help.sections.credits.navLabel],
  ['ai-review', help.sections.aiReview.navLabel],
  ['passes', help.sections.passes.navLabel],
  ['docx', help.sections.docx.navLabel],
  ['roadmap', help.sections.roadmap.navLabel],
  ['troubleshooting', help.sections.troubleshooting.navLabel],
  ['contact', help.sections.contact.navLabel],
] as const;

export default function HelpPage() {
  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pt-8">
      <h1 className="mt-6 text-3xl font-semibold text-navy">{help.heading}</h1>
      <p className="mt-2 text-slate">{help.intro}</p>

      <div className="panel mt-6 flex flex-wrap gap-x-4 gap-y-2 p-4 text-sm">
        {TOC.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="text-primary hover:underline">
            {label}
          </a>
        ))}
      </div>

      <div className="mt-8 flex flex-col gap-6">
        <Section id="what-is-it" title={help.sections.whatIsIt.navLabel}>
          <p>{help.sections.whatIsIt.body}</p>
        </Section>

        <Section id="upload-analyze" title={help.sections.uploadAnalyze.navLabel}>
          <p>{help.sections.uploadAnalyze.body1}</p>
          <p>{help.sections.uploadAnalyze.body2}</p>
          <p>{help.sections.uploadAnalyze.body3}</p>
        </Section>

        <Section id="credits" title={help.sections.credits.navLabel}>
          <p>{help.sections.credits.intro}</p>
          <ul className="list-disc pl-5">
            <li>{resolveTokens(help.sections.credits.bulletProfileAnalyze)}</li>
            <li>{resolveTokens(help.sections.credits.bulletJobScan)}</li>
            <li>{resolveTokens(help.sections.credits.bulletCreateResume)}</li>
            <li>{resolveTokens(help.sections.credits.bulletPrepGuide)}</li>
            <li>{resolveTokens(help.sections.credits.bulletPortfolio)}</li>
          </ul>
          <p>
            {help.sections.credits.outroPrefix}{' '}
            <Link href="/pricing" className="text-primary hover:underline">
              {help.sections.credits.pricingLinkLabel}
            </Link>{' '}
            {help.sections.credits.outroSuffix}
          </p>
        </Section>

        <Section id="ai-review" title={help.sections.aiReview.navLabel}>
          <p>{help.sections.aiReview.body1}</p>
          <p>{help.sections.aiReview.body2}</p>
        </Section>

        <Section id="passes" title={help.sections.passes.navLabel}>
          <p>{resolveTokens(help.sections.passes.body1)}</p>
          <p>{help.sections.passes.body2}</p>
        </Section>

        <Section id="docx" title={help.sections.docx.navLabel}>
          <p>{help.sections.docx.body}</p>
        </Section>

        <Section id="roadmap" title={help.sections.roadmap.navLabel}>
          <p>{help.sections.roadmap.body1}</p>
          <p>{help.sections.roadmap.body2}</p>
        </Section>

        <Section id="troubleshooting" title={help.sections.troubleshooting.navLabel}>
          <p>
            <strong className="text-ink">{help.sections.troubleshooting.aiQuotaLabel}</strong>:{' '}
            {help.sections.troubleshooting.aiQuotaBody}
          </p>
          <p>
            <strong className="text-ink">{help.sections.troubleshooting.uploadRejectedLabel}</strong>:{' '}
            {help.sections.troubleshooting.uploadRejectedBody}
          </p>
          <p>
            <strong className="text-ink">{help.sections.troubleshooting.urlWontLoadLabel}</strong>:{' '}
            {help.sections.troubleshooting.urlWontLoadBody}
          </p>
          <p>
            <strong className="text-ink">{help.sections.troubleshooting.stuckSpinnerLabel}</strong>:{' '}
            {help.sections.troubleshooting.stuckSpinnerBody}
          </p>
          <p>
            <strong className="text-ink">{help.sections.troubleshooting.planNotActiveLabel}</strong>:{' '}
            {help.sections.troubleshooting.planNotActiveBody}
          </p>
        </Section>

        <Section id="contact" title={help.sections.contact.navLabel}>
          {SUPPORT_EMAIL ? (
            <p>
              {help.sections.contact.configuredPrefix}{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary hover:underline">
                {SUPPORT_EMAIL}
              </a>
              . {help.sections.contact.configuredSuffix}
            </p>
          ) : (
            <p className="text-warning">{help.sections.contact.notConfigured}</p>
          )}
        </Section>
      </div>
      </main>
    </>
  );
}
