import Link from 'next/link';
import type { Metadata } from 'next';
import RoadmapCtaBanner from '@/components/roadmap/RoadmapCtaBanner';
import RoadmapExplorer from '@/components/roadmap/RoadmapExplorer';
import {
  PUBLIC_ROLE_LINKS,
  PUBLIC_EARLY_ACCESS_ROLE_LINKS,
  PUBLIC_PRACTICE_RESOURCE_LINKS,
} from '@/lib/roadmap/publicRoleDirectory';
import { MILESTONES_V4 } from '@/lib/roadmap/validate';
import { INTERVIEW_PHASE_META, PROJECT_STAGES } from '@/lib/roadmap/phaseContent';
import { ArrowRightIcon, RouteIcon, ListIcon, LockIcon, TargetIcon, RocketIcon } from '@/components/icons';

/**
 * Public, unauthenticated roadmap hub — the roadmap.sh-inspired acquisition
 * surface: links to every live "how to become a [role]" learning page
 * (app/roadmap/[role-slug]/page.tsx) plus the standalone practice resources.
 * Fully static (no Supabase/AI calls) so it's cheap to serve and cheap to
 * cache/index.
 *
 * Visual design rebuilt from the design spec ("CareerMaxxing
 * Roadmap.dc.html"). The mockup's "Guides" list, dated changelog, and social
 * proof numbers (12K+ resumes, 4.8/5 rating, 3.5K members) are not backed by
 * any real content or data in this app, so per a deliberate content-honesty
 * call, they're replaced here with real, computed equivalents: a "Practice
 * resources" list of the actual DSA pages, an undated "keeps growing"
 * blurb, and stats computed live from the role directory instead of
 * hardcoded marketing figures.
 *
 * roleLinks/resourceLinks come from lib/roadmap/publicRoleDirectory.ts, which
 * only includes roles/resources whose page actually exists, so this grid
 * never links to an unbuilt page.
 *
 * The signed-in personal roadmap lives at /myroadmap (see
 * app/myroadmap/page.tsx) — this route and each /roadmap/[role-slug] page
 * are deliberately public.
 */
export const metadata: Metadata = {
  title: 'Career Roadmaps: How to Become a [Role], Step by Step | Careermaxxing',
  description:
    'Free "how to become a…" roadmaps for engineering, data, product, and design roles. Every skill in order, from basics to advanced. No signup required.',
  alternates: { canonical: '/roadmap' },
};

const roleLinks = [...PUBLIC_ROLE_LINKS, ...PUBLIC_EARLY_ACCESS_ROLE_LINKS];
const roleCount = roleLinks.length;
const resourceCount = PUBLIC_PRACTICE_RESOURCE_LINKS.length;

export default function PublicRoadmapHub() {
  return (
    <main className="mx-auto max-w-5xl px-6 pt-8">
      <header className="relative overflow-hidden rounded-[20px] px-6 py-24 text-center sm:px-11 sm:py-28">
        <img src="/roadmap-hero-bg.png" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-black/80" />
        <span className="readout relative inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-white">
          <RouteIcon className="h-3.5 w-3.5" />
          Guided paths
        </span>
        {/* The emphasis is carried by BRIGHTNESS, not hue. `text-indigo` on
            the accent word measured 2.67:1 against the worst-case pixel under
            it (compositing the real hero image beneath this scrim) — under
            even the 3:1 large-text floor, and worse in light mode, since the
            scrim is dark in both themes while --indigo is darker there.
            Dimming the first word instead keeps the two-tone split and puts
            the accent on "Roadmaps": measured 5.06:1 and 7.09:1. */}
        <h1 className="relative mx-auto mt-4 max-w-[15ch] text-3xl font-semibold leading-tight tracking-tight text-white/70 sm:text-4xl">
          Career <span className="text-white">Roadmaps</span>
        </h1>
        <p className="relative mx-auto mt-3 max-w-[56ch] text-[15px] leading-relaxed text-white/80">
          Pick your target role to see the skills you need, in order, from basics to advanced. Free to read, no signup required.
        </p>
      </header>

      <RoadmapCtaBanner />

      <div className="mt-10">
        <RoadmapExplorer
          roles={roleLinks}
          resources={PUBLIC_PRACTICE_RESOURCE_LINKS}
        />
      </div>

      {/* Two 30-day roadmaps teaser: the same real MILESTONES_V4 phases /
          PROJECT_STAGES already rendered on the landing page's #roadmap
          section (lib/roadmap/phaseContent.ts), just in the compact two-card
          layout from the imported design. Interview Ready genuinely has 5
          phases and Build a Project genuinely has 4 stages — left as-is
          rather than force-matched to the mockup's "4 weeks each" mockup
          copy, which doesn't reflect the real product structure. */}
      <section className="mt-16">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-navy">
          Two 30-day roadmaps to get you there
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-center text-sm text-slate">
          Two step-by-step tracks, built around the role you want next, not the one you have now.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="panel relative overflow-hidden p-6">
            <TargetIcon className="pointer-events-none absolute -right-4 -top-4 h-32 w-32 text-primary/[0.06]" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-primary/10 text-primary">
                <TargetIcon className="h-4 w-4" />
              </span>
              <p className="flex-1 text-[16.5px] font-bold tracking-tight text-navy">Interview Ready</p>
              <span className="readout flex-none text-mist">30 days</span>
            </div>
            <p className="relative mt-2.5 text-[12.5px] leading-relaxed text-slate">
              Exact, role-specific questions, never &#8220;practice DSA.&#8221; Notes, completion tracking, and a
              progress heatmap.
            </p>
            <div className="relative mt-4">
              {MILESTONES_V4.map((m, i) => {
                const meta = INTERVIEW_PHASE_META[m.id];
                return (
                  <div key={m.id} className="flex gap-3">
                    <div className="flex flex-none flex-col items-center">
                      <span className="grid h-6 w-6 flex-none place-items-center rounded-lg bg-primary/10 text-primary">
                        <meta.Icon className="h-3.5 w-3.5" />
                      </span>
                      {i < MILESTONES_V4.length - 1 && <span className="my-0.5 w-px flex-1 bg-surface-2" />}
                    </div>
                    <div className="pb-4">
                      <p className="readout text-mist">
                        Days {m.firstDay}&#8211;{m.lastDay}
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold text-navy">{m.label}</p>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate">{meta.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <Link
              href="/#roadmap"
              className="relative inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-primary"
            >
              See full roadmap
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="panel relative overflow-hidden p-6">
            <RocketIcon className="pointer-events-none absolute -right-4 -top-4 h-32 w-32 text-success/[0.08]" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-success-soft text-success">
                <RocketIcon className="h-4 w-4" />
              </span>
              <p className="flex-1 text-[16.5px] font-bold tracking-tight text-navy">Build a Project</p>
              <span className="readout flex-none text-mist">30 days</span>
            </div>
            <p className="relative mt-2.5 text-[12.5px] leading-relaxed text-slate">
              One real project you can put on your resume, taught step by step like a mentor would.
            </p>
            <div className="relative mt-4">
              {PROJECT_STAGES.map((stage, i) => (
                <div key={stage.title} className="flex gap-3">
                  <div className="flex flex-none flex-col items-center">
                    <span className="grid h-6 w-6 flex-none place-items-center rounded-lg bg-success-soft text-success">
                      <stage.Icon className="h-3.5 w-3.5" />
                    </span>
                    {i < PROJECT_STAGES.length - 1 && <span className="my-0.5 w-px flex-1 bg-surface-2" />}
                  </div>
                  <div className="pb-4">
                    <p className="text-[13px] font-semibold text-navy">{stage.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate">{stage.description}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link
              href="/#roadmap"
              className="relative inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-success"
            >
              See full roadmap
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-16 text-center">
        <svg viewBox="0 0 500 40" className="mx-auto block w-full max-w-md opacity-80">
          <line x1="60" y1="20" x2="440" y2="20" stroke="currentColor" strokeWidth="1.5" strokeDasharray="1 8" className="text-primary/20" />
          <circle cx="60" cy="20" r="5" fill="currentColor" className="text-primary" />
          <circle cx="180" cy="20" r="5" fill="currentColor" className="text-primary/60" />
          <circle cx="320" cy="20" r="5" fill="currentColor" className="text-primary/60" />
          <circle cx="440" cy="20" r="5" fill="currentColor" className="text-primary" />
        </svg>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-navy">Always growing</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate">
          We add new roles in batches, and we keep the ones already here up to date.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { Icon: RouteIcon, value: `${roleCount}`, label: 'step-by-step role roadmaps' },
            { Icon: ListIcon, value: `${resourceCount}`, label: 'standalone practice resources' },
            { Icon: LockIcon, value: 'Free', label: 'to read, no signup required' },
          ].map(({ Icon, value, label }) => (
            // No hover lift: these are static <div> stat tiles, not links, so
            // responding to hover promised an interaction that doesn't exist.
            <div key={label} className="panel p-5 text-left">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-navy">{value}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-slate">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <div className="relative flex aspect-[1672/941] items-center justify-end overflow-hidden rounded-[18px] px-6 sm:px-10 lg:px-14">
          <img src="/cta-banner.png" alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
          <Link
            href="/signup"
            className="relative flex flex-none items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary shadow-lg hover:bg-primary-dark sm:px-7 sm:py-3.5 sm:text-[15px]"
          >
            Start free <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
