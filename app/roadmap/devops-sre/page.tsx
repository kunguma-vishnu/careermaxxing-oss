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
  GithubIcon,
  RocketIcon,
  RouteIcon,
  TuneIcon,
  GlobeIcon,
  GaugeIcon,
  ShieldIcon,
  TrendingUpIcon,
  SparkleIcon,
  CheckIcon,
} from '@/components/icons';

/**
 * Public "How to become a DevOps Engineer / SRE" learning roadmap.
 *
 * DevOps Engineer / SRE is in the product catalog (lib/roadmap/roles.ts) and was
 * flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this
 * page ends with the standard Interview Ready signup bridge, same as every
 * published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'devops-sre';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a DevOps Engineer / SRE: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a DevOps engineer or site reliability engineer: Linux and networking, automation, version control, CI/CD, containers, infrastructure as code, cloud, observability, reliability engineering, security, and AI in ops. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: Linux, networking & scripting',
    icon: <BookIcon className={iconClass} />,
    summary:
      'DevOps and SRE work sits on top of systems fundamentals. You can’t automate or keep reliable what you don’t understand, so start here.',
    points: [
      {
        label: 'Linux',
        text: 'The command line, processes, permissions, and the filesystem, since most infrastructure runs on Linux.',
      },
      {
        label: 'Networking',
        text: 'How traffic moves: IP, DNS, HTTP, TLS, ports, and load balancing, which underpins everything you operate.',
      },
      {
        label: 'Scripting',
        text: 'Automating routine tasks with shell and a language like Python, the first habit of the whole discipline.',
      },
      {
        label: 'How systems run',
        text: 'Understanding what happens when a request hits a server, so you can reason about failures.',
      },
    ],
    callout:
      'DevOps and SRE are closely related. DevOps is broadly the culture and practice of building and running software together; SRE is a specific, reliability-focused approach to it. This roadmap covers the skills both rely on.',
    chips: ['Linux', 'Networking', 'DNS & TLS', 'Shell scripting', 'Systems basics'],
  },
  {
    step: '02',
    title: 'Programming & automation',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'The core instinct of the field is to automate everything repeatable. Real programming ability is what lets you do that well.',
    points: [
      {
        label: 'A language',
        text: 'Real fluency in one language (Python and Go are common) for tooling, automation, and glue.',
      },
      {
        label: 'Automating toil',
        text: 'Replacing manual, repetitive work with reliable scripts and tools, which is the everyday job.',
      },
      {
        label: 'APIs',
        text: 'Working with APIs to control infrastructure and stitch systems together programmatically.',
      },
      {
        label: 'Software habits',
        text: 'Testing and clean code, because your automation runs the systems everyone else depends on.',
      },
    ],
    chips: ['Python / Go', 'Automation', 'APIs', 'Testing', 'Tooling'],
  },
  {
    step: '03',
    title: 'Version control & collaboration',
    icon: <GithubIcon className={iconClass} />,
    summary:
      'Everything is code now, including infrastructure. Git is where it lives and how teams work on it together.',
    points: [
      {
        label: 'Git',
        text: 'Branching, pull requests, and reviewing changes, assumed on day one of any team.',
      },
      {
        label: 'Everything as code',
        text: 'Treating infrastructure, configuration, and pipelines as versioned code, not manual clicks.',
      },
      {
        label: 'GitOps',
        text: 'Driving deployments and infrastructure changes through Git, so the repo is the source of truth.',
      },
    ],
    chips: ['Git', 'Pull requests', 'Everything as code', 'GitOps'],
  },
  {
    step: '04',
    title: 'CI/CD',
    icon: <RocketIcon className={iconClass} />,
    summary:
      'CI/CD is the assembly line of modern software. Getting code from commit to production automatically and reliably is a central DevOps skill.',
    points: [
      {
        label: 'Pipelines',
        text: 'Automatically building, testing, and deploying on every change, so releases are routine rather than risky.',
      },
      {
        label: 'Quality gates',
        text: 'Running tests, linting, and security scans in the pipeline so broken code never reaches production.',
      },
      {
        label: 'Deployment strategies',
        text: 'Blue-green, canary, and rolling deploys that release safely and roll back cleanly when needed.',
      },
      {
        label: 'Fast, safe releases',
        text: 'Making deployment frequent and boring, which is a sign of a healthy engineering organisation.',
      },
    ],
    chips: ['CI/CD pipelines', 'Quality gates', 'Blue-green & canary', 'Rollbacks'],
  },
  {
    step: '05',
    title: 'Containers & orchestration',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Containers changed how software is packaged and run, and orchestration is how it runs at scale. Both are core to nearly every DevOps role today.',
    points: [
      {
        label: 'Docker',
        text: 'Packaging an app with its dependencies so it runs the same everywhere. Learn images, containers, and Dockerfiles.',
      },
      {
        label: 'Kubernetes',
        text: 'Orchestrating containers across many machines: pods, deployments, services, scaling, and self-healing.',
      },
      {
        label: 'Networking & storage',
        text: 'How containers talk to each other and persist data, which is where a lot of real complexity lives.',
      },
      {
        label: 'Concepts before YAML',
        text: 'Understanding what the orchestrator is doing, so the configuration isn’t a black box when it breaks.',
      },
    ],
    chips: ['Docker', 'Kubernetes', 'Pods & deployments', 'Scaling', 'Self-healing'],
  },
  {
    step: '06',
    title: 'Infrastructure as code',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Provisioning infrastructure by hand doesn’t scale and can’t be trusted. Describing it as code makes it repeatable, reviewable, and recoverable.',
    points: [
      {
        label: 'Declarative infrastructure',
        text: 'Describing the desired state of your infrastructure in code, with tools like Terraform, rather than clicking through a console.',
      },
      {
        label: 'Configuration management',
        text: 'Keeping servers and services in a known, consistent state automatically.',
      },
      {
        label: 'Reproducible environments',
        text: 'Standing up identical environments on demand, so dev, staging, and prod actually match.',
      },
      {
        label: 'Reviewable changes',
        text: 'Treating infrastructure changes like code changes: reviewed, versioned, and safe to roll back.',
      },
    ],
    chips: ['Terraform', 'Config management', 'Declarative infra', 'Reproducible environments'],
  },
  {
    step: '07',
    title: 'Cloud platforms',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'Most infrastructure now lives in the cloud. Learn the building blocks of one major platform deeply, since the concepts carry across all of them.',
    points: [
      {
        label: 'Core services',
        text: 'Compute, storage, networking, and databases on a major cloud (AWS, Azure, or Google Cloud).',
      },
      {
        label: 'Managed services',
        text: 'Using managed offerings so you run less undifferentiated infrastructure yourself.',
      },
      {
        label: 'The shared responsibility model',
        text: 'Knowing what the cloud secures and operates and what remains your job.',
      },
      {
        label: 'Cost awareness',
        text: 'Designing with the bill in mind, since cloud costs scale quickly when nobody is watching.',
      },
    ],
    chips: ['AWS / Azure / GCP', 'Core services', 'Managed services', 'Shared responsibility', 'Cost'],
  },
  {
    step: '08',
    title: 'Observability & monitoring',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'You can’t operate what you can’t see. Observability is how you know a system is healthy, and how you find out why when it isn’t.',
    points: [
      {
        label: 'Metrics, logs & traces',
        text: 'The three pillars: how much and how fast, what happened, and a request’s path across services.',
      },
      {
        label: 'Dashboards',
        text: 'Building views that show system health at a glance, for both routine checks and incidents.',
      },
      {
        label: 'Alerting',
        text: 'Alerts that page a human only when it truly matters, since alert fatigue is a real failure mode.',
      },
      {
        label: 'Debugging in production',
        text: 'Using observability to find the cause of a real problem quickly, under pressure.',
      },
    ],
    chips: ['Metrics / logs / traces', 'Prometheus & Grafana', 'Dashboards', 'Alerting'],
  },
  {
    step: '09',
    title: 'Reliability engineering',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'This is the core of SRE: engineering systems and practices that keep services reliable, and responding well when they aren’t.',
    points: [
      {
        label: 'SLOs, SLIs & error budgets',
        text: 'Defining what reliable means in measurable terms, and using an error budget to balance speed and stability.',
      },
      {
        label: 'Resilience patterns',
        text: 'Timeouts, retries with backoff, circuit breakers, and graceful degradation so failures stay contained.',
      },
      {
        label: 'Incident response',
        text: 'On-call, triage, and a calm process for handling outages when they happen.',
      },
      {
        label: 'Blameless postmortems',
        text: 'Learning from incidents by fixing systems rather than blaming people, so the same failure doesn’t recur.',
      },
    ],
    callout:
      'Reliability is engineered, not wished for. SLOs, error budgets, and blameless postmortems are what turn firefighting into steady, measurable improvement.',
    chips: ['SLOs & SLIs', 'Error budgets', 'Resilience', 'Incident response', 'Postmortems'],
  },
  {
    step: '10',
    title: 'Security, scaling & performance',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'As systems grow, keeping them secure, fast, and affordable becomes central. Security in particular is now part of the pipeline, not an afterthought.',
    points: [
      {
        label: 'Security in the pipeline',
        text: 'Managing secrets, least-privilege access, and scanning, so security is built in rather than bolted on.',
      },
      {
        label: 'Scaling',
        text: 'Load balancing, autoscaling, and capacity planning so a system holds up as demand grows.',
      },
      {
        label: 'Performance',
        text: 'Finding and fixing bottlenecks so services stay fast under real load.',
      },
      {
        label: 'Cost & efficiency',
        text: 'Right-sizing resources so reliability and scale don’t come with an unbounded bill.',
      },
    ],
    chips: ['DevSecOps', 'Secrets', 'Autoscaling', 'Load balancing', 'Cost control'],
  },
  {
    step: '11',
    title: 'AI & the modern DevOps/SRE',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is entering operations from both sides: as a tool that helps run systems, and as workloads you now have to run. You’re now expected to understand both.',
    points: [
      {
        label: 'AI in operations',
        text: 'Using AI to help with alerts, log analysis, and writing automation, while keeping a human in control of production.',
      },
      {
        label: 'Running AI infrastructure',
        text: 'Operating the compute, GPUs, and pipelines that AI workloads need, which is a fast-growing demand.',
      },
      {
        label: 'AI coding tools',
        text: 'Using assistants to write scripts and configuration faster, with careful review since this is production.',
      },
    ],
    callout:
      'AI can help operate systems, but it raises the stakes on the fundamentals. You can only trust automation, AI-driven or not, if you understand the systems it’s touching.',
    chips: ['AIOps', 'AI infrastructure', 'GPUs', 'AI coding tools'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between DevOps and SRE?',
    a: 'They overlap heavily. DevOps is broadly a culture and set of practices for building and running software together, breaking down the wall between development and operations. SRE (site reliability engineering) is a specific, reliability-focused way of doing that, using engineering and measurable objectives to keep services dependable. Day to day, the skills overlap a lot, which is why this roadmap covers both.',
  },
  {
    q: 'Do I need to be a strong programmer?',
    a: 'Yes, more than many people expect. Modern DevOps and SRE are engineering roles built on automation, so real coding ability is a core skill, not an optional extra. The days of pure manual system administration are largely gone.',
  },
  {
    q: 'Do I need to learn every tool on this roadmap?',
    a: 'No, and you shouldn’t try to. The tools change, so learn the concepts (automation, CI/CD, containers, infrastructure as code, observability, reliability) deeply, and pick up specific tools as roles need them. Understanding why a tool exists transfers far better than memorising one product.',
  },
  {
    q: 'Which cloud should I learn?',
    a: 'Any of the major ones. AWS has the largest market, but Azure and Google Cloud are widely used and share the same fundamentals. Learn one deeply enough to understand core compute, storage, networking, and identity, and the concepts transfer to the others.',
  },
  {
    q: 'How long does it take to become a DevOps engineer or SRE?',
    a: 'It goes faster if you already code or run Linux boxes. Many people move in from software engineering or system administration by adding automation, cloud, and reliability skills. Building a real pipeline and running something you deployed speeds it up.',
  },
  {
    q: 'Do I need a computer science degree?',
    a: 'No, though systems and networking fundamentals help a lot. Plenty of DevOps engineers and SREs came from operations, support, or self-taught paths. Demonstrated ability to automate, deploy, and keep systems reliable matters more than a specific qualification.',
  },
];

export default function DevOpsSreRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a DevOps Engineer / SRE</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills DevOps engineers and site reliability engineers use on the job,
          from Linux and networking through automation, CI/CD, containers, infrastructure as code, cloud,
          observability, reliability engineering, security, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. This field is learned by
          building and running things, so deploy real systems as you go, because the concepts only stick once you’ve
          operated them.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build and run a real deployment pipeline</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            The best proof of DevOps and SRE skill is a system you built, deployed, and kept running. Build one project that ties the pieces together, so you can walk through every decision.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Take a small app, containerise it, and set up a CI/CD pipeline that tests and deploys it automatically.',
              'Provision the infrastructure with code so the whole environment can be recreated from your repo.',
              'Add monitoring and alerting, then break something on purpose to prove the alerts and rollback work.',
              'Write a short runbook and a mock postmortem, since operating a system is as much a skill as building it.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Put it on GitHub with a README that explains the architecture and the reliability choices you made.
            These interviews will ask how you’d handle an outage, so be ready to explain it.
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
            role: real practice in the right order (Linux/networking/scripting, CI/CD and IaC, containers and Kubernetes, reliability and incident response), a guided Build-a-Project track alongside it, and
            progress tracking the whole way. Start free.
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
