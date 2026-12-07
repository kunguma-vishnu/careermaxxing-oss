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
  GithubIcon,
  ListIcon,
  RouteIcon,
  ZapIcon,
  TuneIcon,
  CheckIcon,
  RocketIcon,
  TrendingUpIcon,
  GaugeIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public, unauthenticated "How to become a Backend Engineer" learning
 * roadmap. The flagship template for the role-page redesign (2026-07-20):
 * a complete skill-learning path (roadmap.sh scope), not the older
 * interview-prep preview it supersedes.
 *
 * All content below is hand-authored directly in this file, per the "no
 * shared content schema" decision. The shared <RoadmapDiagram> supplies only
 * the visual chrome, never the content. Zero Supabase/AI calls, fully static.
 * Prose follows the house style in docs (no AI writing tics, sparing
 * em-dashes); this page is the quality bar every other role page matches.
 */
const SLUG = 'backend-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Backend Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a backend engineer: languages, web fundamentals, databases, APIs, caching, infrastructure, testing, CI/CD, scaling, reliability, and AI-assisted development. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: pick a language and get fluent',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Choose one backend language and get good at it before chasing frameworks. The mainstream choices each make a different trade. None is wrong, but the differences are real.',
    points: [
      {
        label: 'Java',
        text: 'Mature, statically typed, with a huge ecosystem (Spring). Verbose but predictable, and the JVM performs well. It is the default at banks, enterprises, and many large product teams.',
      },
      {
        label: 'Python',
        text: 'The fastest to read and learn, with a huge library ecosystem (Django, FastAPI) and a strong hold on data and ML-adjacent backends. It is slower at runtime and dynamically typed, though type hints win most of the safety back.',
      },
      {
        label: 'Go',
        text: 'Purpose-built for backend services and concurrency (goroutines). It compiles to a single fast-starting binary with low memory use, which makes it a favourite for cloud infrastructure and high-throughput APIs. The language is deliberately minimal and the ecosystem is smaller.',
      },
      {
        label: 'Node.js (TypeScript)',
        text: 'One language across front and back, with non-blocking I/O suited to many concurrent connections and the enormous npm ecosystem. It is single-threaded, so guard CPU-heavy work, and use TypeScript for real type safety.',
      },
    ],
    callout:
      "The trade-off that actually matters early on: don't language-hop. Depth in one language, plus solid fundamentals like data structures, clean code, and debugging, transfers to any other far faster than shallow exposure to four.",
    chips: ['Java', 'Python', 'Go', 'Node.js / TypeScript', 'Data structures', 'Clean code'],
  },
  {
    step: '02',
    title: 'Web fundamentals: how the internet actually works',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'Backend work is mostly moving data over HTTP. Understand the full request/response cycle before a framework hides it, because this is the layer everything else sits on.',
    points: [
      {
        label: 'The full path',
        text: 'What happens between typing a URL and seeing a response: DNS resolution, TCP connection, TLS handshake, the HTTP request, and the server’s response travelling back.',
      },
      {
        label: 'HTTP in depth',
        text: 'Methods (GET/POST/PUT/PATCH/DELETE), status-code classes and what each means, headers, cookies, content negotiation, and idempotency.',
      },
      {
        label: 'HTTPS / TLS',
        text: 'Why encryption in transit matters, what a certificate is, and what a browser is actually verifying when it shows the padlock.',
      },
      {
        label: 'DNS & hosting',
        text: 'What a server, an IP, a domain, and DNS records (A, CNAME, MX) really do, plus the difference between a VPS, a managed platform, and serverless.',
      },
    ],
    chips: ['HTTP methods', 'Status codes', 'DNS', 'TLS / HTTPS', 'Cookies', 'Hosting basics'],
  },
  {
    step: '03',
    title: 'Version control: Git, properly',
    icon: <GithubIcon className={iconClass} />,
    summary:
      'Non-negotiable, and assumed on day one. Every team uses Git, and real fluency well beyond commit and push is a baseline expectation.',
    points: [
      {
        label: 'Core Git',
        text: 'Commit, branch, merge, rebase, resolving conflicts, and reading history with log, diff, and blame.',
      },
      {
        label: 'Workflows',
        text: 'Feature branches, pull/merge requests, code-review etiquette, and when trunk-based development beats Git Flow (and vice versa).',
      },
      {
        label: 'Platforms',
        text: 'GitHub and GitLab: issues, PRs/MRs, protected branches, and how CI hooks into them.',
      },
      {
        label: 'Good habits',
        text: 'Small focused commits, meaningful messages, and never, ever committing secrets or credentials.',
      },
    ],
    chips: ['Branching', 'Merge vs rebase', 'Pull requests', 'Code review', 'GitHub / GitLab'],
  },
  {
    step: '04',
    title: 'Databases: relational first, then NoSQL',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Data modelling is where most backend bugs and performance problems are born. Learn relational databases thoroughly, then reach for NoSQL only where it fits.',
    points: [
      {
        label: 'Relational (SQL)',
        text: 'Schema design and normalization, primary/foreign keys, indexes, transactions and ACID, and real queries with JOINs and aggregations. Postgres and MySQL are the defaults.',
      },
      {
        label: 'Migrations',
        text: 'Evolve a schema safely over time with versioned migration files checked into the repo, never editing a live schema by hand.',
      },
      {
        label: 'The N+1 problem',
        text: 'The classic trap where fetching a list and then querying once per row turns one page load into hundreds of queries. Learn to spot it and fix it with eager loading or a join.',
      },
      {
        label: 'When to use NoSQL',
        text: 'Document stores (MongoDB) for flexible nested data; key-value stores (Redis, DynamoDB) for ultra-fast simple lookups; time-series DBs (InfluxDB, TimescaleDB) for metrics and events. Each solves a specific problem relational handles poorly.',
      },
    ],
    callout:
      'Default to relational. Most products never outgrow a well-indexed Postgres database. Treat "we need NoSQL to scale" as a claim to justify with real access patterns, not a starting assumption.',
    chips: [
      'Schema design',
      'Indexes',
      'Transactions / ACID',
      'Migrations',
      'N+1 problem',
      'Document / Key-value / Time-series',
    ],
  },
  {
    step: '05',
    title: 'Building APIs: the contract and its security',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'The API is your service’s public contract. Design it deliberately, pick the right style for the job, and secure it from the very first endpoint.',
    points: [
      {
        label: 'REST',
        text: 'Resource-oriented design with proper verb and status usage, versioning, pagination, and consistent error shapes. It is the default for most public and internal APIs.',
      },
      {
        label: 'GraphQL',
        text: 'A single flexible endpoint where clients request exactly the fields they need. It is powerful for varied frontends, at the cost of server complexity like query cost, N+1, and caching.',
      },
      {
        label: 'gRPC',
        text: 'Binary, contract-first (Protocol Buffers), and high-performance. It is ideal for internal service-to-service calls, less so for browsers.',
      },
      {
        label: 'Auth (authN vs authZ)',
        text: 'Sessions vs tokens, JWTs and their pitfalls, and OAuth 2.0 / OpenID Connect for delegated login. Keep clear the split between who you are (authentication) and what you may do (authorization).',
      },
      {
        label: 'API security basics',
        text: 'Input validation, rate limiting, HTTPS everywhere, avoiding injection, not leaking internals in error messages, and using the OWASP API Top 10 as a checklist.',
      },
    ],
    chips: ['REST', 'GraphQL', 'gRPC', 'JWT', 'OAuth 2.0', 'Rate limiting', 'Input validation', 'OWASP'],
  },
  {
    step: '06',
    title: 'Caching & performance',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'The fastest query is the one you never run. Caching buys more speed for less effort than almost anything else. The hard part is invalidation, which is famously one of the hardest problems in computing.',
    points: [
      {
        label: 'What & where',
        text: 'In-memory caches (Redis, Memcached), application-level caching, HTTP caching (Cache-Control, ETags), and CDN caching at the edge.',
      },
      {
        label: 'Redis vs Memcached',
        text: 'Memcached is a simple, fast cache; Redis adds data structures, persistence, and pub/sub, and is the more common default today.',
      },
      {
        label: 'Invalidation strategies',
        text: 'TTL and expiry, cache-aside, write-through, and write-behind, plus knowing what to do the moment the underlying data changes beneath a cached value.',
      },
      {
        label: 'Measure first',
        text: 'Profile before you cache. Cache the hot, expensive, read-heavy paths rather than everything at once.',
      },
    ],
    callout:
      'Stale caches cause bugs that are miserable to reproduce. Always have a clear invalidation plan before you add a cache. The speed is easy; the correctness is the hard part.',
    chips: ['Redis', 'Memcached', 'TTL', 'Cache-aside', 'Write-through', 'CDN', 'ETags'],
  },
  {
    step: '07',
    title: 'Web servers & infrastructure basics',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Know what sits in front of your application, terminates encryption, and routes traffic to it. Get comfortable on the machine it all runs on, too.',
    points: [
      {
        label: 'Web servers & reverse proxies',
        text: 'Nginx (plus Caddy/Apache) terminating TLS, serving static files, and proxying requests through to your application.',
      },
      {
        label: 'What a reverse proxy does',
        text: 'Load balancing across instances, TLS termination, gzip/compression, request buffering, and basic rate limiting right at the edge.',
      },
      {
        label: 'App servers',
        text: 'How your language actually runs in production, sitting behind the proxy: Gunicorn or Uvicorn for Python, the JVM for Java, PM2 or clustering for Node.',
      },
      {
        label: 'Linux basics',
        text: 'The command line, processes, file permissions, environment variables, and reading logs. You will live in a terminal.',
      },
    ],
    chips: ['Nginx', 'Reverse proxy', 'TLS termination', 'Load balancing', 'Linux CLI'],
  },
  {
    step: '08',
    title: 'Testing',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Tests are how you change code without fear. Backends need them especially, because their bugs corrupt data rather than merely rearranging pixels.',
    points: [
      {
        label: 'Unit tests',
        text: 'Fast, isolated tests of individual functions and classes. They form the wide base of the test pyramid.',
      },
      {
        label: 'Integration tests',
        text: 'Verify the pieces work together: your code against a real database, a real cache, or an external API.',
      },
      {
        label: 'Functional / end-to-end',
        text: 'Exercise a whole endpoint or user flow through the running system, the way a client actually would.',
      },
      {
        label: 'Practices',
        text: 'The test pyramid, mocking external dependencies, managing test data and fixtures, and treating coverage as a signal rather than a target to game.',
      },
    ],
    chips: ['Unit tests', 'Integration tests', 'End-to-end', 'Mocking', 'Test pyramid', 'Fixtures'],
  },
  {
    step: '09',
    title: 'CI/CD & containers',
    icon: <RocketIcon className={iconClass} />,
    summary:
      'Automate the path from commit to production. This is where "it works on my machine" stops being an excuse and deploys become repeatable.',
    points: [
      {
        label: 'CI/CD pipelines',
        text: 'Automatically build, test, and deploy on every push (GitHub Actions, GitLab CI, Jenkins), with lint and security scans as gates before anything merges.',
      },
      {
        label: 'Docker',
        text: 'Package your app with its exact dependencies into an image that runs identically everywhere. Learn Dockerfiles, images vs containers, and multi-stage builds.',
      },
      {
        label: 'Kubernetes (basics)',
        text: 'Orchestrating many containers across many machines: pods, deployments, services, scaling, and self-healing. Understand the concepts before drowning in the YAML.',
      },
      {
        label: 'Environments & config',
        text: 'Separating dev, staging, and prod, managing secrets and env vars safely, and safe deploy strategies like blue-green, canary, and clean rollbacks.',
      },
    ],
    chips: ['GitHub Actions', 'Docker', 'Dockerfile', 'Kubernetes', 'Pods & deployments', 'Secrets'],
  },
  {
    step: '10',
    title: 'Architecture & scaling',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'How you structure a system as it grows from one server to many. Knowing when not to reach for the heavy patterns matters just as much.',
    points: [
      {
        label: 'Monolith vs microservices',
        text: 'A well-structured monolith is the right start for most teams; microservices trade operational complexity for independent scaling and deployment. Don’t split until the pain is real.',
      },
      {
        label: 'Load balancing & horizontal scaling',
        text: 'Running many instances behind a balancer, keeping services stateless, and the sticky-session pitfalls that break that.',
      },
      {
        label: 'Message brokers & async',
        text: 'Kafka, RabbitMQ, and SQS for decoupling services with queues and events, running background jobs, and reasoning about eventual consistency.',
      },
      {
        label: 'Search & real-time',
        text: 'Elasticsearch and OpenSearch for the full-text search and analytics that databases handle poorly, and WebSockets, server-sent events, and streaming for live updates.',
      },
    ],
    callout:
      'Scaling is a response to a measured bottleneck, not a badge of seniority. Premature microservices and premature distributed systems have sunk far more projects than slow monoliths ever have.',
    chips: [
      'Monolith vs microservices',
      'Load balancing',
      'Kafka / RabbitMQ',
      'Message queues',
      'Elasticsearch',
      'WebSockets',
    ],
  },
  {
    step: '11',
    title: 'Reliability & observability',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'In production you can’t fix what you can’t see. Observability is how you know the system is healthy, and how you find out why when it isn’t.',
    points: [
      {
        label: 'The three pillars',
        text: 'Logs (what happened), metrics (how much and how fast), and traces (a request’s path across services). Prometheus with Grafana and the ELK stack are common toolchains.',
      },
      {
        label: 'Monitoring & alerting',
        text: 'Dashboards, SLIs and SLOs, and alerts that page a human only when it truly matters. Alert fatigue is a real failure mode.',
      },
      {
        label: 'Resilience patterns',
        text: 'Timeouts, retries with backoff, circuit breakers, graceful degradation, and idempotency so those retries are actually safe.',
      },
      {
        label: 'Incident practice',
        text: 'Health checks, on-call basics, and blameless postmortems that fix systems instead of blaming people.',
      },
    ],
    chips: [
      'Logs / Metrics / Traces',
      'Prometheus',
      'Grafana',
      'Alerting',
      'Circuit breakers',
      'Retries & timeouts',
    ],
  },
  {
    step: '12',
    title: 'AI-assisted backend development',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is now part of the backend workflow twice over: as a tool that writes code with you, and as a feature you’ll be asked to build. Use it to go faster, but supervise it, and never let it replace understanding.',
    points: [
      {
        label: 'AI coding tools',
        text: 'Assistants like Claude Code, Copilot, and Cursor speed up boilerplate, tests, migrations, and debugging. You stay accountable for reviewing, understanding, and owning what ships.',
      },
      {
        label: 'Building LLM features',
        text: 'Where AI fits into backend work: integrating model-provider APIs, handling prompts, streaming responses, managing retries and rate limits, and caching expensive calls.',
      },
      {
        label: 'Retrieval & data',
        text: 'Embeddings and vector databases (pgvector, Pinecone) for retrieval-augmented generation over your own data.',
      },
      {
        label: 'Doing it responsibly',
        text: 'Cost controls, guarding against prompt injection wherever user input reaches a model, evaluating output quality, and never trusting model output as authoritative without checks.',
      },
    ],
    callout:
      'With AI writing more of the code, the fundamentals in this roadmap matter more, not less. You can only supervise, review, and debug generated backend code if you understand databases, APIs, and reliability yourself.',
    chips: [
      'AI coding tools',
      'LLM APIs',
      'Streaming',
      'Embeddings',
      'Vector DBs',
      'Prompt injection',
      'Cost controls',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'How long does it take to become a backend engineer?',
    a: 'Consistency and real projects matter more than any schedule. From zero programming to job-ready is commonly 9 to 18 months of steady effort; if you already program, focused backend study can get you interview-ready in a few months. The people who make it are the ones who keep shipping, not the ones who pick the perfect schedule.',
  },
  {
    q: 'Do I need to learn every topic on this roadmap?',
    a: 'No. Foundations, web fundamentals, Git, databases, and APIs are the non-negotiable core. Caching, containers, orchestration, and advanced architecture you pick up as real roles and projects call for them. Nobody knows all of it equally, and senior engineers still look things up every day.',
  },
  {
    q: 'What salary can I expect as a backend engineer?',
    a: 'It varies enormously by country, city, company size, and seniority. Entry-level and senior at a large tech firm can differ several-fold, and the same title pays very differently across markets. Rather than quote a single number that’s wrong for most readers, check current listings for your specific location and level, and use Job Match to see how your profile stacks up against a real posting.',
  },
  {
    q: 'Do I need a computer science degree?',
    a: 'No. A degree helps with fundamentals and passes some hiring filters, but plenty of working backend engineers are self-taught or came through bootcamps. A portfolio of real, deployed projects plus solid fundamentals is what interviews test.',
  },
  {
    q: 'Which language should I start with?',
    a: 'Any of the mainstream backend languages (see Foundations). Python or Node/TypeScript are the gentlest starting points; Go and Java are excellent and highly employable. The specific choice matters far less than getting good at one, because the concepts transfer.',
  },
  {
    q: 'Do I need to learn frontend too?',
    a: 'A little helps you build complete projects and work well with frontend teams, and "full-stack" roles want both. But you can go deep on backend without becoming a frontend expert. Enough HTML, CSS, and JS to build and test your own APIs is plenty to start.',
  },
];

export default function BackendEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Backend Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills backend engineers use on the job, from picking a language through
          databases, APIs, caching, infrastructure, scaling, reliability, and AI-assisted development. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the
          spine in order. Each stage assumes the ones above it. You don’t need to master every topic
          before moving on, and you never fully &ldquo;finish&rdquo;, since the field keeps moving. Aim for working
          competence, build things as you go, and come back to the harder topics when a real project or role calls
          for them.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a project: this is the part that sticks</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Reading roadmaps doesn’t make you a backend engineer. Shipping does. Every topic above only becomes real
            knowledge once you’ve used it to build and run something. Projects are also what interviews and
            portfolios are built on: one thing you can explain in depth beats a stack of half-finished tutorials.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'A URL shortener. It is small enough to finish, yet it touches routing, databases, caching, and rate limiting all at once.',
              'A REST API for a to-do or blog app with real auth, then layer on pagination, tests, and a Docker setup.',
              'A background job queue or worker that processes tasks asynchronously off the request path.',
              'A thin end-to-end clone of a product you use, like a link-in-bio API or a bookmarking service, from database to deployed endpoint.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Deploy it somewhere public, put it on GitHub with a real README, and write down the trade-offs you made
            and why. One deployed, documented project you can talk through beats ten tutorials you followed along
            with.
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
