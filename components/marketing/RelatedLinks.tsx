import Link from 'next/link';
import { ArrowRightIcon } from '@/components/icons';

export interface RelatedLink {
  href: string;
  title: string;
  description: string;
}

/**
 * "Keep reading" cross-link cards for the public SEO/content pages — the same
 * link-card pattern as the /free hub. Every content page ends with one of
 * these so the Careermaxxing guides and the product landing pages all link to
 * each other (and back to the product) without ad hoc per-page markup.
 */
export default function RelatedLinks({ heading = 'Keep reading', links }: { heading?: string; links: RelatedLink[] }) {
  return (
    <section className="mt-12">
      <h2 className="text-lg font-semibold text-navy">{heading}</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="panel panel-interactive focus-ring flex items-center gap-3 p-4"
          >
            <span className="flex-1">
              <span className="block text-[14.5px] font-semibold text-navy">{link.title}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-slate">{link.description}</span>
            </span>
            <ArrowRightIcon className="h-4 w-4 flex-none text-mist" />
          </Link>
        ))}
      </div>
    </section>
  );
}
