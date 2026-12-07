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
  GlobeIcon,
  ImageIcon,
  RouteIcon,
  ListIcon,
  ShieldIcon,
  GithubIcon,
  CheckIcon,
  RocketIcon,
  TrendingUpIcon,
  GaugeIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a Full-Stack Engineer" learning roadmap (roadmap.sh
 * scope). Content hand-authored directly in this file; the shared
 * <RoadmapDiagram> supplies only the node-graph/sidebar visual chrome. Catalog
 * role, bridges to Interview Ready. Zero Supabase/AI calls. Prose follows the
 * house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'fullstack-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Full-Stack Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a full-stack engineer: language foundations, web fundamentals, frontend, backend, databases, APIs, auth, testing, DevOps, architecture, and AI-assisted development. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Programming foundations',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Full-stack breadth rests on one solid foundation: real fluency in programming. Get good at one primary language, plus the JavaScript and TypeScript you’ll need on the web everywhere.',
    points: [
      {
        label: 'A primary language',
        text: 'Pick one (JavaScript/TypeScript, Python, Java, Go, C#) and learn it properly before spreading thin: syntax, data structures, error handling, and idioms.',
      },
      {
        label: 'JavaScript & TypeScript',
        text: 'Unavoidable on the frontend and common on the backend. TypeScript’s type safety pays off across a full-stack codebase.',
      },
      {
        label: 'Problem solving',
        text: 'Core data structures and algorithms, enough to reason about complexity and pass technical screens. You don’t need competitive-programming depth.',
      },
      {
        label: 'Clean code',
        text: 'Readable functions, naming, and structure. Full-stack means you and others revisit every layer, so clarity compounds.',
      },
    ],
    callout:
      'Full-stack is breadth on top of depth, not breadth instead of it. One language you know well beats four you half-know, and the second stack comes far faster once the first is solid.',
    chips: ['Primary language', 'JavaScript / TypeScript', 'Data structures', 'Error handling', 'Clean code'],
  },
  {
    step: '02',
    title: 'Web fundamentals: how the web works',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'The full stack is a conversation between a browser and a server. Understand that conversation end to end before any framework hides it.',
    points: [
      {
        label: 'The client-server model',
        text: 'What runs where, and why some logic belongs on the server and some in the browser.',
      },
      {
        label: 'HTTP in depth',
        text: 'Methods, status codes, headers, cookies, and idempotency: the protocol every request and response speaks.',
      },
      {
        label: 'DNS, hosting & HTTPS',
        text: 'How a domain resolves to a server, what TLS protects, and the difference between a VPS, a managed platform, and serverless.',
      },
      {
        label: 'Browser basics',
        text: 'The DOM, rendering, and how the page a user sees is assembled from what the server sends.',
      },
    ],
    chips: ['Client-server model', 'HTTP', 'Status codes', 'DNS & hosting', 'HTTPS / TLS', 'The DOM'],
  },
  {
    step: '03',
    title: 'Frontend essentials',
    icon: <ImageIcon className={iconClass} />,
    summary:
      'You don’t need to be a specialist frontend engineer, but you must build clean, usable, accessible interfaces that talk to your own backend.',
    points: [
      {
        label: 'HTML & CSS',
        text: 'Semantic markup, layout with flexbox and grid, and responsive design. This is the visual foundation.',
      },
      {
        label: 'A component framework',
        text: 'One of React, Vue, Svelte, or Angular: components, props, and declarative rendering.',
      },
      {
        label: 'Client state & data',
        text: 'Managing UI state, fetching from your API, and handling loading, error, and empty states gracefully.',
      },
      {
        label: 'Accessibility basics',
        text: 'Keyboard operability, semantics, and contrast so the interfaces you ship work for everyone.',
      },
    ],
    chips: ['HTML & CSS', 'Component framework', 'State & data fetching', 'Forms', 'Accessibility basics'],
  },
  {
    step: '04',
    title: 'Backend essentials',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'The server side is where business logic, data, and security live. Learn to build a real backend, not glue a template together.',
    points: [
      {
        label: 'A server framework',
        text: 'Routing, request handling, middleware, and structuring an application, in whichever ecosystem matches your primary language.',
      },
      {
        label: 'Business logic',
        text: 'Where rules live, validating input, and keeping the server the source of truth rather than trusting the client.',
      },
      {
        label: 'Background & async work',
        text: 'Jobs, queues, and scheduled tasks for work that shouldn’t block a request.',
      },
      {
        label: 'Configuration & environments',
        text: 'Environment variables, secrets, and keeping configuration out of code.',
      },
    ],
    chips: ['Server framework', 'Routing & middleware', 'Business logic', 'Validation', 'Background jobs'],
  },
  {
    step: '05',
    title: 'Databases & data modelling',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Data modelling is where most full-stack bugs and performance problems start. Learn relational thoroughly, then NoSQL where it fits.',
    points: [
      {
        label: 'Relational (SQL)',
        text: 'Schema design, keys, indexes, transactions, and real queries with joins. Postgres and MySQL are the defaults.',
      },
      {
        label: 'Migrations & ORMs',
        text: 'Evolving a schema safely with versioned migrations, and using an ORM without losing sight of the SQL underneath.',
      },
      {
        label: 'The N+1 problem',
        text: 'The classic trap where a list view fires one query per row. Learn to spot and fix it, because it bites full-stack apps constantly.',
      },
      {
        label: 'When to use NoSQL',
        text: 'Document, key-value, and time-series stores for the specific problems relational handles poorly, chosen deliberately rather than by default.',
      },
    ],
    callout:
      'Default to relational. Most full-stack products never outgrow a well-indexed Postgres database. Reach for NoSQL to solve a concrete access pattern, not as a starting assumption.',
    chips: ['Schema design', 'Indexes', 'Transactions', 'Migrations', 'ORMs', 'N+1 problem', 'NoSQL'],
  },
  {
    step: '06',
    title: 'Building & consuming APIs',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'The API is the contract between your frontend and backend. Designing it well and consuming it cleanly is the core of full-stack work.',
    points: [
      {
        label: 'API design',
        text: 'REST (and GraphQL where it fits): resource design, verbs and status codes, versioning, pagination, and consistent error shapes.',
      },
      {
        label: 'End-to-end data flow',
        text: 'Following one feature from a database row, through the API, to the rendered UI, and back again on write.',
      },
      {
        label: 'Contracts & types',
        text: 'Sharing types or schemas across the stack so the frontend and backend agree on the shape of data.',
      },
    ],
    chips: ['REST', 'GraphQL', 'Versioning & pagination', 'Error shapes', 'Shared types'],
  },
  {
    step: '07',
    title: 'Authentication & security',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'Full-stack means you own security end to end, from the login screen to the database row. Get the fundamentals right from the first endpoint.',
    points: [
      {
        label: 'Auth (authN vs authZ)',
        text: 'Sessions vs tokens, JWTs and their pitfalls, OAuth and OpenID Connect for delegated login, and the split between who you are and what you may do.',
      },
      {
        label: 'Common vulnerabilities',
        text: 'Injection, XSS, CSRF, and broken access control, with the OWASP Top 10 as a working checklist.',
      },
      {
        label: 'Handling secrets & data',
        text: 'Hashing passwords, protecting secrets, validating all input server-side, and least-privilege access to data.',
      },
    ],
    callout:
      'Security is a full-stack property, not a backend afterthought. A validated form and a locked-down query have to agree, because the weakest layer defines your real security.',
    chips: ['Sessions & JWT', 'OAuth / OIDC', 'authZ vs authN', 'OWASP Top 10', 'XSS / CSRF', 'Password hashing'],
  },
  {
    step: '08',
    title: 'Version control & collaboration',
    icon: <GithubIcon className={iconClass} />,
    summary:
      'Full-stack engineers work across a codebase many people touch. Fluent Git and good collaboration habits are assumed everywhere.',
    points: [
      {
        label: 'Git workflows',
        text: 'Branching, pull requests, rebasing, resolving conflicts, and reading history across a shared repo.',
      },
      {
        label: 'Code review',
        text: 'Giving and receiving review well: small commits, clear messages, and reviewable changes.',
      },
      {
        label: 'Working in a team',
        text: 'Issue tracking, agile basics, and coordinating changes that span both frontend and backend.',
      },
    ],
    chips: ['Git & branching', 'Pull requests', 'Code review', 'Issue tracking', 'Agile basics'],
  },
  {
    step: '09',
    title: 'Testing across the stack',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Because you touch every layer, you need to test every layer. Full-stack testing spans from a pure function to a whole user flow.',
    points: [
      {
        label: 'Unit tests',
        text: 'Fast, isolated tests of individual functions and components on both frontend and backend.',
      },
      {
        label: 'Integration tests',
        text: 'Your code against a real database, cache, or API, verifying the pieces actually work together.',
      },
      {
        label: 'End-to-end tests',
        text: 'Driving the running app through a real user flow, from the UI down to the database and back.',
      },
      {
        label: 'Test strategy',
        text: 'The test pyramid, what to mock, and treating coverage as a signal rather than a target.',
      },
    ],
    chips: ['Unit tests', 'Integration tests', 'End-to-end tests', 'Test pyramid', 'Mocking'],
  },
  {
    step: '10',
    title: 'DevOps & deployment basics',
    icon: <RocketIcon className={iconClass} />,
    summary:
      'Shipping and running the whole app is part of the job. You don’t need to be an infra specialist, but you must get your stack to production reliably.',
    points: [
      {
        label: 'CI/CD',
        text: 'Automatically building, testing, and deploying on every push so broken code never reaches users.',
      },
      {
        label: 'Containers',
        text: 'Packaging your app with Docker so it runs the same everywhere: Dockerfiles, images vs containers, and multi-stage builds.',
      },
      {
        label: 'Hosting',
        text: 'Deploying frontend, backend, and database to real hosting, and understanding environments and rollbacks.',
      },
      {
        label: 'The command line',
        text: 'Comfort in a Linux shell: processes, permissions, logs, and environment variables.',
      },
    ],
    chips: ['CI/CD', 'Docker', 'Hosting & environments', 'Rollbacks', 'Linux CLI'],
  },
  {
    step: '11',
    title: 'Architecture & scaling',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'As an app grows, structure matters more than any single line of code. Full-stack engineers make the calls about where logic lives and how the system holds up.',
    points: [
      {
        label: 'Where logic lives',
        text: 'Deciding what belongs on the client vs the server, and keeping validation and trust boundaries on the server.',
      },
      {
        label: 'Monolith vs services',
        text: 'A well-structured monolith is the right start for most teams. Services trade operational complexity for independent scaling, so split only when the pain is real.',
      },
      {
        label: 'Caching & performance',
        text: 'Caching at the right layers (in-memory, HTTP, CDN), invalidation, and profiling before optimising.',
      },
      {
        label: 'Async & messaging',
        text: 'Queues and background workers for decoupling slow work from the request path.',
      },
    ],
    callout:
      'Premature microservices and premature abstraction have sunk more full-stack projects than slow monoliths ever have. Scale in response to a measured bottleneck, not a hunch.',
    chips: ['Client vs server logic', 'Monolith vs services', 'Caching', 'Message queues', 'Load balancing'],
  },
  {
    step: '12',
    title: 'Observability & reliability',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Once real users depend on your app, you need to know it’s healthy, and why it isn’t when something breaks across the stack.',
    points: [
      {
        label: 'Logs, metrics & traces',
        text: 'What happened, how much and how fast, and the path of a request, across both frontend and backend.',
      },
      {
        label: 'Monitoring & alerting',
        text: 'Dashboards, error tracking, and alerts that fire only when it really matters.',
      },
      {
        label: 'Resilience',
        text: 'Timeouts, retries with backoff, graceful degradation, and idempotency so retries are safe.',
      },
    ],
    chips: ['Logs / metrics / traces', 'Error tracking', 'Alerting', 'Retries & timeouts', 'Graceful degradation'],
  },
  {
    step: '13',
    title: 'AI-assisted full-stack development',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI now spans the whole stack. It speeds up how you build across layers, and it appears as features you’re asked to ship end to end.',
    points: [
      {
        label: 'AI coding tools',
        text: 'Assistants that scaffold across frontend, backend, and tests speed you up, but you own reviewing and understanding everything that ships.',
      },
      {
        label: 'Building LLM features',
        text: 'Integrating model APIs on the backend, streaming to the frontend, managing retries, rate limits, and caching expensive calls.',
      },
      {
        label: 'Retrieval & data',
        text: 'Embeddings and vector search over your own data for retrieval-augmented features, wired through your existing stack.',
      },
      {
        label: 'Doing it responsibly',
        text: 'Cost controls, guarding against prompt injection where user input reaches a model, and never trusting model output without checks.',
      },
    ],
    callout:
      'Knowing every layer is what lets you supervise AI across a whole app. You can only review generated code you understand at every layer.',
    chips: ['AI coding tools', 'LLM APIs', 'Streaming', 'Vector search', 'Prompt injection', 'Cost controls'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is full-stack harder than specialising in frontend or backend?',
    a: 'It’s broader rather than strictly harder. You cover more ground at slightly less depth in each area. The realistic path is to go deep on one side first (frontend or backend), get comfortable, then extend across the stack. Trying to learn both from scratch at once is the common way people stall.',
  },
  {
    q: 'How long does it take to become a full-stack engineer?',
    a: 'Expect it to take longer than a single-specialism path. Reaching solid competence across the stack commonly takes longer than a single-specialism path because there’s more surface area. Building complete, deployed apps is what gets you there, not the calendar.',
  },
  {
    q: 'Which stack should I learn?',
    a: 'Any coherent, popular combination is fine, because the concepts (components, APIs, relational data, auth, deployment) transfer across stacks. Pick one whose language you already know or find approachable, get productive, and don’t agonise over the "best" stack; employers care that you can build and reason across layers.',
  },
  {
    q: 'Do I need to be equally good at frontend and backend?',
    a: 'Rarely. Most full-stack engineers lean one way and are competent on the other, which is normal and valued. Aim for real strength on one side and solid working ability on the other, rather than perfect balance.',
  },
  {
    q: 'Do I need a computer science degree?',
    a: 'No. A degree helps with fundamentals and some hiring filters, but full-stack is heavily portfolio-driven. A couple of complete, deployed applications that show you can work across the stack is what interviews test. Many full-stack engineers are self-taught or came through bootcamps.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Programming foundations, web fundamentals, one frontend framework, one backend, databases, APIs, and auth are the core. Scaling, observability, and advanced DevOps you deepen as real systems demand them. Nobody knows all of it equally.',
  },
];

export default function FullStackEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Full-Stack Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills full-stack engineers use on the job, from programming and web
          fundamentals through frontend, backend, databases, APIs, auth, testing, deployment, architecture, and
          AI-assisted development. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Full-stack is broad, so don’t
          try to learn it all at once. Go deep on one side first, then extend across the stack as real projects call
          for it.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build something end to end</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Build one complete application, from the database to the deployed UI. It’s the best proof of full-stack skill, and in an interview you can walk through every layer and the trade-offs you made.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'A full CRUD app with auth: sign-up/login, a real database, an API, and a polished frontend.',
              'A small SaaS-style product (notes, bookmarks, a mini project tracker) deployed end to end.',
              'A marketplace or booking app that forces real data modelling, relationships, and permissions.',
              'Add background jobs, caching, and tests to an existing project to practise the harder layers.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Deploy it publicly, put it on GitHub with a real README, and document the architecture and trade-offs.
            One complete, deployed, documented app you can explain in depth beats a pile of tutorials.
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
            role: real practice in the right order (DSA, system design, behavioural), a guided Build-a-Project track
            alongside it, and progress tracking the whole way. Start free.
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
