import Link from 'next/link';
import type { Metadata } from 'next';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import RoadmapDiagram, { type RoadmapDiagramNode } from '@/components/roadmap/RoadmapDiagram';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { PUBLIC_ALL_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';
import {
  ChevronLeftIcon,
  ArrowRightIcon,
  BookIcon,
  ZapIcon,
  ShieldIcon,
  GithubIcon,
  RouteIcon,
  ListIcon,
  TuneIcon,
  GlobeIcon,
  GaugeIcon,
  CheckIcon,
  RocketIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Frontend Engineer" learning roadmap (roadmap.sh
 * scope and, as of 2026-07-24, visual layout — a clickable node-graph spine
 * with a slide-over detail sidebar, via the shared <RoadmapDiagram>, instead
 * of the older inline accordion). Content hand-authored directly in this
 * file per the "no shared content schema" decision; RoadmapDiagram supplies
 * only the graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls, fully static apart from the client diagram
 * leaf. Prose follows the house style (no AI writing tics, sparing em-dashes).
 *
 * This was the reference migration for the RoadmapDiagram rewrite
 * (2026-07-24); every other public role/practice page has since been
 * migrated too. Only this page has hand-picked branch clusters (real
 * grounded alternatives like React/Vue/Svelte/Angular) — the rest render
 * without branches until a future content pass adds them per role. The
 * older <SkillTimeline> accordion (components/roadmap/SkillTimeline.tsx)
 * is no longer used by any page but is left in place rather than deleted.
 */
const SLUG = 'frontend-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Frontend Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a frontend engineer: HTML/CSS, JavaScript, TypeScript, UI frameworks, state, styling, accessibility, performance, testing, and AI-assisted development. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: HTML and CSS, properly',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Before any framework, get good at the two languages the browser actually renders. Most "frontend" bugs and ugly layouts trace back to shaky HTML and CSS fundamentals.',
    points: [
      {
        label: 'Semantic HTML',
        text: 'Use the right element for the job: headings, lists, buttons, forms, landmarks. It drives accessibility, SEO, and default behaviour you otherwise re-implement badly.',
      },
      {
        label: 'CSS layout',
        text: 'The box model, flexbox, and grid are the three ideas behind almost every layout. Learn them deeply rather than copying snippets.',
      },
      {
        label: 'Responsive design',
        text: 'Fluid units, media queries, and a mobile-first mindset so one codebase works from a phone to a wide monitor.',
      },
      {
        label: 'The cascade',
        text: 'Specificity, inheritance, and the cascade itself. Once you understand why a style wins or loses, CSS stops being trial and error.',
      },
    ],
    chips: ['Semantic HTML', 'Box model', 'Flexbox', 'Grid', 'Responsive design', 'Specificity & cascade'],
  },
  {
    step: '02',
    title: 'JavaScript: the language, deeply',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'JavaScript is the engine of every frontend framework. Learn the language itself well enough that frameworks feel like conveniences, not magic.',
    points: [
      {
        label: 'Core language',
        text: 'Types and coercion, scope and closures, `this`, prototypes, modules, and modern syntax (destructuring, spread, optional chaining).',
      },
      {
        label: 'Async JavaScript',
        text: 'The event loop, callbacks, promises, and async/await. This is the model behind every network request and UI interaction.',
      },
      {
        label: 'The DOM & events',
        text: 'How JS reads and mutates the page, event bubbling and delegation, and what frameworks do for you under the hood.',
      },
      {
        label: 'Data & immutability',
        text: 'Arrays and objects, map/filter/reduce, and why avoiding accidental mutation matters once state gets complex.',
      },
    ],
    callout:
      'Invest here more than anywhere else early on. Deep JavaScript transfers to React, Vue, Svelte, Angular, and whatever comes next. Framework-specific knowledge does not.',
    chips: ['Closures & scope', 'Prototypes', 'Event loop', 'Promises / async-await', 'DOM & events', 'Array methods'],
  },
  {
    step: '03',
    title: 'TypeScript',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'Typed JavaScript is now the professional default on serious frontends. It catches whole classes of bugs before they run and makes large codebases easier to work in.',
    points: [
      {
        label: 'Types & interfaces',
        text: 'Annotating values, describing object shapes, unions and intersections, and letting inference do the rest.',
      },
      {
        label: 'Generics',
        text: 'Reusable, type-safe components and utilities. This is the concept that makes typing real-world data flows practical.',
      },
      {
        label: 'Practical typing',
        text: 'Typing props, events, API responses, and function boundaries, where types earn their keep day to day.',
      },
    ],
    chips: ['Types & interfaces', 'Unions & narrowing', 'Generics', 'Typing props & APIs'],
  },
  {
    step: '04',
    title: 'Version control & the dev toolchain',
    icon: <GithubIcon className={iconClass} />,
    summary:
      'Frontend work happens inside a build toolchain and a shared Git history. You don’t need to master every tool, but you must be fluent in the workflow.',
    points: [
      {
        label: 'Git',
        text: 'Branching, merging, rebasing, pull requests, and code review, assumed on day one of any team.',
      },
      {
        label: 'Package managers & modules',
        text: 'Installing and versioning dependencies, understanding lockfiles, and how modules resolve and bundle.',
      },
      {
        label: 'Build tooling (concepts)',
        text: 'What a bundler and dev-server actually do: module graphs, hot reload, transpilation, minification. Then the pipeline isn’t a black box when it breaks.',
      },
      {
        label: 'Linting & formatting',
        text: 'Automated style and error checks that keep a team’s code consistent and catch mistakes before review.',
      },
    ],
    chips: ['Git & PRs', 'npm / package managers', 'Bundlers (concept)', 'Hot reload', 'Linting & formatting'],
    branch: { side: 'left', heading: 'Where code lives', items: ['GitHub', 'GitLab', 'Bitbucket'] },
  },
  {
    step: '05',
    title: 'UI frameworks & the component model',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Modern UIs are built from components: small, reusable pieces of markup and behaviour. Learn one framework well, but understand the shared model beneath them all.',
    points: [
      {
        label: 'Component thinking',
        text: 'Breaking a UI into composable components, passing data down via props, and lifting shared state up.',
      },
      {
        label: 'Declarative rendering',
        text: 'Describing what the UI should look like for a given state and letting the framework reconcile the DOM. This is the core shift away from manual DOM manipulation.',
      },
      {
        label: 'Pick one family, deeply',
        text: 'React, Vue, Svelte, and Angular differ in syntax but share the model. Go deep in one; the concepts port to the others.',
      },
      {
        label: 'Lifecycle & effects',
        text: 'When components render and re-render, and how to run side effects like data fetching and subscriptions safely.',
      },
    ],
    chips: ['Components & props', 'Declarative rendering', 'React / Vue / Svelte / Angular', 'Rendering lifecycle', 'Reusability'],
    branch: { side: 'right', heading: 'Pick one, deeply', items: ['React', 'Vue', 'Svelte', 'Angular'] },
  },
  {
    step: '06',
    title: 'State management',
    icon: <ListIcon className={iconClass} />,
    summary:
      'State is where frontend complexity lives. Knowing which state goes where, and resisting the urge to over-engineer it, is a senior-level skill worth building early.',
    points: [
      {
        label: 'Local vs global state',
        text: 'Keep state as local as possible. Only lift it up or globalise it when several distant parts of the UI truly need it.',
      },
      {
        label: 'Server state vs client state',
        text: 'Data from an API (cached, refetched, invalidated) behaves differently from pure UI state. Treating them the same causes most state bugs.',
      },
      {
        label: 'Patterns & libraries',
        text: 'Context, reducers, and dedicated state and data-fetching libraries, as tools you reach for when the problem demands, not by default.',
      },
    ],
    callout:
      'The most common frontend mistake is reaching for a heavy global store on day one. Start with local state and derive; add machinery only when duplication or prop-drilling actually hurts.',
    chips: ['Local vs global', 'Server vs client state', 'Context & reducers', 'Data caching', 'Derived state'],
  },
  {
    step: '07',
    title: 'Styling at scale',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Anyone can style one page. Styling a growing app without it collapsing into spaghetti takes a deliberate approach.',
    points: [
      {
        label: 'CSS architecture',
        text: 'Naming conventions, scoping strategies, and avoiding the global-namespace collisions that plague large stylesheets.',
      },
      {
        label: 'Approaches',
        text: 'CSS Modules, utility-first CSS, and CSS-in-JS each trade off differently. Understand the tradeoffs rather than treating one as gospel.',
      },
      {
        label: 'Design tokens & theming',
        text: 'Centralising colour, spacing, and type as tokens so a whole product stays consistent and light/dark theming is trivial.',
      },
      {
        label: 'Animation',
        text: 'Transitions and animations that feel smooth and respect reduced-motion preferences.',
      },
    ],
    chips: ['CSS architecture', 'CSS Modules', 'Utility-first CSS', 'CSS-in-JS', 'Design tokens', 'Theming'],
    branch: { side: 'right', heading: 'Approaches', items: ['CSS Modules', 'Tailwind CSS', 'CSS-in-JS'] },
  },
  {
    step: '08',
    title: 'Data fetching & working with APIs',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'Frontends are windows onto backend data. Handling that data, including everything that can go wrong, is where real apps live.',
    points: [
      {
        label: 'Consuming APIs',
        text: 'Calling REST and GraphQL endpoints, sending and parsing JSON, and handling auth tokens on the client.',
      },
      {
        label: 'Loading, error & empty states',
        text: 'Every async call has at least four states: loading, success, error, and empty. Designing for all of them is what makes an app feel solid.',
      },
      {
        label: 'Caching & revalidation',
        text: 'Avoiding redundant requests, keeping data fresh, and reconciling optimistic UI updates with server truth.',
      },
      {
        label: 'Forms',
        text: 'Controlled inputs, validation, submission, and accessible error messaging. Deceptively hard to get right.',
      },
    ],
    chips: ['REST & GraphQL', 'Fetch & JSON', 'Loading/error states', 'Client-side caching', 'Forms & validation'],
  },
  {
    step: '09',
    title: 'Accessibility (a11y)',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'Accessible frontends work for everyone, including keyboard and screen-reader users. More and more, it’s a legal and professional requirement, not an extra.',
    points: [
      {
        label: 'Semantics first',
        text: 'Most accessibility comes free from correct HTML. ARIA is a supplement for gaps, not a substitute for real elements.',
      },
      {
        label: 'Keyboard & focus',
        text: 'Everything operable by mouse must work by keyboard, with visible focus and sensible tab order.',
      },
      {
        label: 'Screen readers & WCAG',
        text: 'How assistive tech reads a page, and the WCAG guidelines (contrast, labels, alternatives) as your checklist.',
      },
    ],
    callout:
      'Accessibility and clean semantic markup reinforce each other. Building it in from the start is far cheaper than retrofitting it after an audit.',
    chips: ['Semantic markup', 'ARIA (as needed)', 'Keyboard navigation', 'Focus management', 'WCAG', 'Contrast'],
  },
  {
    step: '10',
    title: 'Performance',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Users feel speed. Performance is a core frontend skill: knowing what makes pages slow and how to measure and fix it.',
    points: [
      {
        label: 'Loading performance',
        text: 'Bundle size, code splitting, lazy loading, and shipping less JavaScript. This is the biggest single win on most sites.',
      },
      {
        label: 'Rendering performance',
        text: 'Avoiding unnecessary re-renders, expensive layout and reflow, and jank during interaction and animation.',
      },
      {
        label: 'Core Web Vitals',
        text: 'The user-centric metrics (loading, interactivity, visual stability) that measure perceived speed, and how to profile them.',
      },
      {
        label: 'Assets',
        text: 'Right-sizing images, modern formats, fonts, and caching so the network isn’t the bottleneck.',
      },
    ],
    chips: ['Bundle size', 'Code splitting', 'Lazy loading', 'Core Web Vitals', 'Re-render control', 'Image optimisation'],
  },
  {
    step: '11',
    title: 'Testing',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Tests let you refactor and ship UI without fear. Frontend testing spans several levels, each catching different failures.',
    points: [
      {
        label: 'Unit tests',
        text: 'Fast tests of individual functions and small components in isolation.',
      },
      {
        label: 'Component / integration tests',
        text: 'Rendering components and asserting behaviour the way a user experiences it, not internal implementation details.',
      },
      {
        label: 'End-to-end tests',
        text: 'Driving the real app in a browser to verify whole user flows work together.',
      },
      {
        label: 'Testing mindset',
        text: 'Test behaviour over implementation, and treat accessibility queries as a natural way to find elements the way users do.',
      },
    ],
    chips: ['Unit tests', 'Component tests', 'End-to-end tests', 'Testing behaviour', 'Mocking APIs'],
  },
  {
    step: '12',
    title: 'Build, deploy & developer experience',
    icon: <RocketIcon className={iconClass} />,
    summary:
      'Getting your app from a local machine to real users, reliably and repeatably, rounds out the frontend skill set.',
    points: [
      {
        label: 'CI/CD',
        text: 'Automatically linting, testing, and building on every push so broken code doesn’t reach production.',
      },
      {
        label: 'Hosting & CDNs',
        text: 'Static hosting, edge and CDN delivery, and how caching and cache-busting work for frontend assets.',
      },
      {
        label: 'Environments & config',
        text: 'Separating dev, staging, and prod, managing environment variables, and keeping secrets out of the client bundle.',
      },
      {
        label: 'Rendering strategies',
        text: 'Client-side rendering, server-side rendering, and static generation, and the tradeoffs of each for speed and SEO.',
      },
    ],
    chips: ['CI/CD', 'Static hosting & CDN', 'Environments', 'CSR / SSR / SSG', 'Cache-busting'],
    branch: { side: 'left', heading: 'Static hosting', items: ['Vercel', 'Netlify', 'Cloudflare Pages'] },
  },
  {
    step: '13',
    title: 'AI-assisted frontend development',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI now shows up in frontend work twice: as a tool that helps you build UIs, and as features like chat, generation, and assistants you’re asked to build into them.',
    points: [
      {
        label: 'AI coding tools',
        text: 'Assistants that scaffold components, write tests, and explain unfamiliar code speed you up. You still own reviewing and understanding what ships.',
      },
      {
        label: 'Building AI features into UIs',
        text: 'Streaming responses, loading and partial states, handling latency and errors gracefully, and designing for non-deterministic output.',
      },
      {
        label: 'Judgement over generation',
        text: 'Generated UI code still needs accessibility, performance, and correctness review. The fundamentals above are what let you supervise it.',
      },
    ],
    callout:
      'AI makes taste and fundamentals worth more. Anyone can generate a component. Knowing whether it’s accessible, fast, and maintainable is the skill that lasts.',
    chips: ['AI coding tools', 'Streaming UI', 'Latency & error handling', 'Reviewing generated code'],
    branch: { side: 'right', heading: 'AI coding tools', items: ['GitHub Copilot', 'Cursor', 'Claude Code'] },
  },
];

const FAQ_ITEMS = [
  {
    q: 'How long does it take to become a frontend engineer?',
    a: 'There’s no fixed number. Consistent practice and real projects matter most. From zero to job-ready is commonly several months to a couple of years; if you already program, focused frontend study can get you interview-ready faster. Building and shipping real interfaces is what makes the difference, not the length of a course.',
  },
  {
    q: 'Do I need to learn a specific framework like React?',
    a: 'Learn one modern component framework deeply. React, Vue, Svelte, and Angular are all employable. React has the largest job market in many regions, but the component model and state concepts transfer across all of them, so the deeper skill is the model, not the brand.',
  },
  {
    q: 'How important is CSS if frameworks handle styling?',
    a: 'Very. Frameworks and styling libraries sit on top of CSS, so when a layout breaks or something looks off, you debug it in CSS. Strong fundamentals here set you apart, because a lot of developers skip them and it shows.',
  },
  {
    q: 'Do I need a computer science degree?',
    a: 'No. Frontend is one of the most portfolio-driven fields, so a set of polished, deployed projects and solid fundamentals is what interviews test. A degree helps with some hiring filters and CS fundamentals, but plenty of frontend engineers are self-taught or came through bootcamps.',
  },
  {
    q: 'Do I need to learn backend too?',
    a: 'Not to start. You do need to comfortably consume APIs and understand how the client talks to a server. Picking up some backend later widens your options (and leads toward full-stack roles), but you can go deep on frontend without becoming a backend engineer.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. HTML/CSS, JavaScript, a framework, and API handling are the non-negotiable core. Performance, advanced testing, and build tooling you deepen as real roles demand them. Nobody is equally strong across all of it, and senior engineers still look things up.',
  },
];

export default function FrontendEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Frontend Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills frontend engineers use on the job, from HTML and CSS fundamentals
          through JavaScript, TypeScript, component frameworks, state, accessibility, performance, and AI-assisted
          development. Start at the top and work down, basics first. Free to
          read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Where a step has
          more than one valid option, they hang off it as a small connected group. Work down the spine in order;
          each stage assumes the ones above it. You don’t need to master every topic before moving on. Aim for
          working competence, build interfaces as you go, and deepen the harder topics when a real project or role
          calls for them.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build real interfaces: that’s what makes it stick</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Frontend is learned in the browser, not on paper. Every topic above only becomes real once you’ve used
            it to build something people can click. Deployed, polished projects are also what frontend portfolios and interviews are built on.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Rebuild a UI you admire pixel-for-pixel. It forces real CSS layout, responsiveness, and attention to detail.',
              'A small app that fetches from a public API with proper loading, error, and empty states.',
              'An accessible, keyboard-navigable component library (modal, tabs, combobox), which is the hard part of real UI work.',
              'A dashboard with real data, charts, filtering, and a light/dark theme built from design tokens.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Deploy it publicly, put it on GitHub with a real README, and run it through an accessibility and
            performance check. One polished, deployed interface you can talk through beats ten half-finished
            tutorials.
          </p>
        </div>

        <RoadmapFaq items={FAQ_ITEMS} />
        <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

        {/* Bridge CTA into the paid Interview Ready product. */}
        <div className="panel mt-12 overflow-hidden p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-navy sm:text-2xl">
            Get a personalized plan for real interviews
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate">
            This page covers what to learn. When you’re ready to get hired, <strong className="text-ink">Interview
            Ready</strong> turns it into a personalized 30-day plan built around your resume and a specific target
            role: real practice in the right order (DSA, UI and system design, behavioural), a guided Build-a-Project
            track alongside it, and progress tracking the whole way. Start free.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:opacity-90"
            >
              Build my free plan
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/roadmap" className="text-sm font-medium text-primary hover:underline">
              Browse other roles
            </Link>
          </div>
        </div>

        {otherRoles.length > 0 && (
          <div className="mt-12">
            <h2 className="text-sm font-semibold text-navy">Other roles</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {otherRoles.map((r) => (
                <Link
                  key={r.slug}
                  href={`/roadmap/${r.slug}`}
                  className="rounded-full border border-hairline px-3 py-1.5 text-xs text-slate hover:border-primary hover:text-primary"
                >
                  {r.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
