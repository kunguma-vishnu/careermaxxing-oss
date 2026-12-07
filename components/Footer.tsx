'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { footer } from '@/content';
import { CONSENT_REOPEN_EVENT } from '@/lib/consent';

/**
 * Site-wide footer: legal/help links, rendered once in app/layout.tsx so
 * every route gets it automatically without each page.tsx wiring it in.
 *
 * Hidden on public portfolio pages (`/p/[slug]`) — those are the candidate's
 * own personal site; our app chrome doesn't belong there (that page already
 * has its own optional "Made with Careermaxxing" branding, handled
 * separately in lib/portfolio/templates.ts).
 *
 * On /login and /signup — single-screen auth forms (components/AuthForm.tsx)
 * sized to fit the viewport with no scroll, rendered over the fixed
 * roadmap-hero-bg photo — the footer keeps rendering but switches to a
 * light/white palette (readable on that dark image instead of the themed
 * light/dark tokens) and drops its own top margin/padding, since AuthForm
 * sizes its own height around the footer's actual measured height to keep
 * the whole page at exactly 100vh.
 */
export default function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith('/p/')) return null;

  const onAuthHero = pathname === '/login' || pathname === '/signup';

  return (
    <footer
      className={
        onAuthHero
          ? 'relative z-10 mx-auto w-full max-w-5xl border-t border-white/15 px-6 py-5 text-center'
          : 'mx-auto mt-16 w-full max-w-5xl border-t border-hairline px-6 py-8 text-center'
      }
    >
      {/* Explore row: internal links to the public SEO/content pages. Hidden
          on the auth-hero pages, whose 100vh layout measures the footer's
          height and expects it compact. */}
      {!onAuthHero && (
        <nav
          aria-label={footer.explore.heading}
          className="mb-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-mist"
        >
          {[
            { href: '/what-is-careermaxxing', label: footer.explore.whatIsCareermaxxing },
            { href: '/careermaxxing-guide', label: footer.explore.careermaxxingGuide },
            { href: '/careermaxxing-india', label: footer.explore.careermaxxingIndia },
            { href: '/careermaxxing-for-software-engineers', label: footer.explore.forSoftwareEngineers },
            { href: '/ats-resume-checker', label: footer.explore.atsResumeChecker },
            { href: '/resume-analyzer', label: footer.explore.resumeAnalyzer },
            { href: '/resume-tailoring', label: footer.explore.resumeTailoring },
            { href: '/job-matching', label: footer.explore.jobMatching },
            { href: '/interview-preparation', label: footer.explore.interviewPreparation },
            { href: '/roadmap', label: footer.explore.roadmaps },
            { href: '/hiring-now', label: footer.explore.hiringNow },
            { href: '/free', label: footer.explore.freeResources },
          ].map(({ href, label }) => (
            <Link key={href} href={href} className="hover:text-navy">
              {label}
            </Link>
          ))}
        </nav>
      )}
      <nav
        className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm ${onAuthHero ? 'text-white/80' : 'text-slate'}`}
      >
        <Link href="/help" className={onAuthHero ? 'hover:text-white' : 'hover:text-navy'}>
          {footer.links.help}
        </Link>
        <Link href="/privacy" className={onAuthHero ? 'hover:text-white' : 'hover:text-navy'}>
          {footer.links.privacy}
        </Link>
        <Link href="/terms" className={onAuthHero ? 'hover:text-white' : 'hover:text-navy'}>
          {footer.links.terms}
        </Link>
        <Link href="/refund-policy" className={onAuthHero ? 'hover:text-white' : 'hover:text-navy'}>
          {footer.links.refundPolicy}
        </Link>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(CONSENT_REOPEN_EVENT))}
          className={onAuthHero ? 'hover:text-white' : 'hover:text-navy'}
        >
          Cookie preferences
        </button>
      </nav>
      {/* --sage, not --mist: measured 4.41:1 on the dark canvas, just under
          the 4.5:1 floor for text this size. --sage clears it at 6.6:1. */}
      <p className={`readout mt-3 ${onAuthHero ? 'text-white/70' : 'text-slate'}`}>{footer.tagline}</p>
    </footer>
  );
}
