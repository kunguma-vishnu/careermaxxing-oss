import Link from 'next/link';
import { ArrowRightIcon } from '@/components/icons';

/**
 * Shared conversion block for the public SEO/content pages (what-is-
 * careermaxxing, ats-resume-checker, etc.). Static links only — deliberately
 * not auth-aware (unlike RoadmapCtaBanner) so every page using it stays fully
 * prerenderable with zero client JS. Signed-in visitors never see these pages
 * anyway once they're in the product, and /signup redirects them onward.
 */
export default function CtaPanel({
  eyebrow,
  title,
  body,
  buttonLabel,
  buttonHref = '/signup',
}: {
  eyebrow?: string;
  title: string;
  body: string;
  buttonLabel: string;
  buttonHref?: string;
}) {
  return (
    <div className="panel mt-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-7">
      <div className="max-w-[60ch]">
        {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">{eyebrow}</p>}
        <h2 className="mt-1 text-[16px] font-semibold leading-snug text-navy">{title}</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate">{body}</p>
      </div>
      <Link
        href={buttonHref}
        className="focus-ring inline-flex flex-none items-center gap-2 self-start whitespace-nowrap rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary-dark sm:self-auto"
      >
        {buttonLabel}
        <ArrowRightIcon className="h-4 w-4" />
      </Link>
    </div>
  );
}
