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
  GlobeIcon,
  ListIcon,
  BookIcon,
  TuneIcon,
  ShieldIcon,
  TrendingUpIcon,
  GaugeIcon,
  CoinIcon,
  RouteIcon,
  TargetIcon,
  UserIcon,
  SparkleIcon,
  RocketIcon,
  CheckIcon,
} from '@/components/icons';

/**
 * Public "How to become a Cloud Engineer / Solutions Architect" learning
 * roadmap.
 *
 * Cloud Engineer / Solutions Architect is in the product catalog
 * (lib/roadmap/roles.ts) and was flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29
 * after its soak period, so this page ends with the standard Interview Ready
 * signup bridge, same as every published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'cloud-engineer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Cloud Engineer / Solutions Architect: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a cloud engineer or solutions architect: cloud and networking foundations, core services, infrastructure as code, security, reliability, scaling, cost optimization, containers, architecture trade-offs, communication, and AI. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Cloud & networking foundations',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'Cloud work rests on understanding what the cloud is and how networks connect it. Get these foundations solid before touching individual services.',
    points: [
      {
        label: 'What the cloud is',
        text: 'On-demand computing you rent rather than own, and the regions and availability zones it runs across.',
      },
      {
        label: 'Networking',
        text: 'IP, DNS, subnets, and routing, plus virtual networks, since almost everything in the cloud connects over them.',
      },
      {
        label: 'The shared responsibility model',
        text: 'What the cloud provider secures and operates, and what stays your job, a distinction that matters constantly.',
      },
      {
        label: 'How requests flow',
        text: 'Following a request from a user to a service and back, so you can design and debug real systems.',
      },
    ],
    callout:
      'Cloud engineers lean toward building and operating cloud systems; solutions architects lean toward designing them and working with stakeholders. The roles share most of their foundations, which is why this roadmap covers both.',
    chips: ['What the cloud is', 'Regions & AZs', 'Networking', 'VPC', 'Shared responsibility'],
  },
  {
    step: '02',
    title: 'Core cloud services',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Every cloud offers the same building blocks under different names. Learn them deeply on one platform, since the concepts carry across all of them.',
    points: [
      {
        label: 'Compute',
        text: 'Virtual machines, containers, and serverless functions, and when each is the right way to run code.',
      },
      {
        label: 'Storage',
        text: 'Object storage, block storage, and their trade-offs in durability, speed, and cost.',
      },
      {
        label: 'Databases',
        text: 'Managed relational and NoSQL databases, and choosing the right one for a workload.',
      },
      {
        label: 'One platform, deeply',
        text: 'AWS, Azure, or Google Cloud. Get comfortable with one; the ideas transfer to the others.',
      },
    ],
    chips: ['Compute', 'Storage', 'Databases', 'AWS / Azure / GCP', 'Serverless'],
  },
  {
    step: '03',
    title: 'Linux, scripting & the CLI',
    icon: <BookIcon className={iconClass} />,
    summary:
      'You operate the cloud through command lines and scripts far more than through a web console. Comfort here makes you faster and more reliable.',
    points: [
      {
        label: 'Linux basics',
        text: 'The command line, processes, and permissions, since most cloud workloads run on Linux.',
      },
      {
        label: 'The cloud CLI',
        text: 'Driving cloud resources from the command line, which is faster and far more repeatable than clicking.',
      },
      {
        label: 'Scripting',
        text: 'Automating routine tasks with shell and a language like Python.',
      },
    ],
    chips: ['Linux', 'Cloud CLI', 'Scripting', 'Automation'],
  },
  {
    step: '04',
    title: 'Infrastructure as code',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Clicking through a console doesn’t scale and can’t be trusted for anything real. Describing infrastructure as code makes it repeatable, reviewable, and recoverable.',
    points: [
      {
        label: 'Declarative provisioning',
        text: 'Defining your infrastructure in code with tools like Terraform or CloudFormation, then applying it.',
      },
      {
        label: 'Reproducible environments',
        text: 'Recreating whole environments on demand, so dev, staging, and production match.',
      },
      {
        label: 'Reviewable changes',
        text: 'Treating infrastructure changes like code: versioned, reviewed, and safe to roll back.',
      },
    ],
    chips: ['Terraform', 'CloudFormation', 'Declarative infra', 'Reproducible environments'],
  },
  {
    step: '05',
    title: 'Identity, security & compliance',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'Security in the cloud is mostly about who can do what. Getting identity and access right is one of the most important and most commonly mishandled parts of the job.',
    points: [
      {
        label: 'Identity & access',
        text: 'IAM users, roles, and policies, and granting the least privilege needed rather than broad access.',
      },
      {
        label: 'Encryption',
        text: 'Protecting data in transit and at rest, and managing keys properly.',
      },
      {
        label: 'Network security',
        text: 'Security groups, firewalls, and private networking to limit what can reach what.',
      },
      {
        label: 'Compliance basics',
        text: 'Awareness of the standards and controls that regulated workloads have to meet.',
      },
    ],
    callout:
      'Most cloud security incidents trace back to misconfiguration, especially over-broad permissions and exposed storage. Least privilege is not a formality. It’s the most valuable habit you can build.',
    chips: ['IAM', 'Least privilege', 'Encryption', 'Network security', 'Compliance'],
  },
  {
    step: '06',
    title: 'Architecting for reliability',
    icon: <TrendingUpIcon className={iconClass} />,
    summary:
      'Designing systems that stay up despite failures is core architecture work. The cloud gives you the tools; using them well is the skill.',
    points: [
      {
        label: 'High availability',
        text: 'Removing single points of failure by spreading a system across availability zones and regions.',
      },
      {
        label: 'Fault tolerance',
        text: 'Designing so that when a component fails, the system degrades gracefully rather than falling over.',
      },
      {
        label: 'Disaster recovery',
        text: 'Backups and recovery plans, and knowing your recovery time and recovery point objectives.',
      },
      {
        label: 'Statelessness',
        text: 'Keeping services stateless where possible, which makes scaling and recovery far simpler.',
      },
    ],
    chips: ['High availability', 'Fault tolerance', 'Multi-AZ', 'Disaster recovery', 'Backups'],
  },
  {
    step: '07',
    title: 'Architecting for scale & performance',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'A good architecture holds up as demand grows. Knowing how to scale, and when not to, is central to the role.',
    points: [
      {
        label: 'Scaling',
        text: 'Load balancing and autoscaling so capacity follows demand instead of being fixed and wasteful.',
      },
      {
        label: 'Caching & CDNs',
        text: 'Serving frequent and static content from cache and the edge to cut load and latency.',
      },
      {
        label: 'Decoupling',
        text: 'Using queues and events so parts of a system can scale and fail independently.',
      },
      {
        label: 'Performance',
        text: 'Finding bottlenecks and choosing the right service so a system stays fast under real load.',
      },
    ],
    chips: ['Autoscaling', 'Load balancing', 'Caching', 'CDNs', 'Message queues'],
  },
  {
    step: '08',
    title: 'Cost optimization',
    icon: <CoinIcon className={iconClass} />,
    summary:
      'Cloud makes it easy to spend a fortune by accident. Designing and running systems cost-effectively is a skill that architects are specifically valued for.',
    points: [
      {
        label: 'Understanding the bill',
        text: 'Knowing what actually drives cost, so you can design and decide with the price in mind.',
      },
      {
        label: 'Right-sizing',
        text: 'Matching resources to real need rather than over-provisioning out of caution.',
      },
      {
        label: 'Pricing models',
        text: 'Using reserved, spot, and savings options where they fit to cut cost substantially.',
      },
      {
        label: 'FinOps habits',
        text: 'Tagging, monitoring, and reviewing spend so cost stays visible and under control.',
      },
    ],
    chips: ['Cost drivers', 'Right-sizing', 'Reserved & spot', 'FinOps'],
  },
  {
    step: '09',
    title: 'Containers & serverless',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Modern cloud architectures lean on containers and serverless. Knowing what each is good for lets you design systems that are efficient and easy to run.',
    points: [
      {
        label: 'Containers',
        text: 'Packaging and running apps consistently, and using managed Kubernetes when orchestration is needed.',
      },
      {
        label: 'Serverless',
        text: 'Running code without managing servers, and where that model saves effort versus where it doesn’t fit.',
      },
      {
        label: 'Choosing the model',
        text: 'Matching the runtime to the workload, since neither containers nor serverless is right for everything.',
      },
    ],
    chips: ['Containers', 'Managed Kubernetes', 'Serverless', 'Choosing the model'],
  },
  {
    step: '10',
    title: 'The well-architected mindset & trade-offs',
    icon: <TargetIcon className={iconClass} />,
    summary:
      'Architecture is the art of trade-offs. There is no perfect design, only the right one for a given set of requirements and constraints.',
    points: [
      {
        label: 'Well-architected frameworks',
        text: 'The pillars the major clouds define (reliability, security, performance, cost, operations) as a checklist for good design.',
      },
      {
        label: 'Balancing trade-offs',
        text: 'Weighing reliability, cost, speed, and simplicity against each other for the situation at hand.',
      },
      {
        label: 'Designing to requirements',
        text: 'Starting from what the business actually needs rather than reaching for the most impressive design.',
      },
      {
        label: 'Avoiding over-engineering',
        text: 'Choosing the simplest architecture that meets the requirements, because complexity has an ongoing cost.',
      },
    ],
    callout:
      'The most common architecture mistake is building for a scale and complexity you don’t have yet. Good architects design for real requirements, not imagined ones.',
    chips: ['Well-architected', 'Trade-offs', 'Requirements-driven', 'Simplicity'],
  },
  {
    step: '11',
    title: 'Communication & the architect role',
    icon: <UserIcon className={iconClass} />,
    summary:
      'Solutions architects work with people as much as systems. Translating business needs into architecture, and explaining it clearly, is what makes the design real.',
    points: [
      {
        label: 'Understanding requirements',
        text: 'Drawing out what stakeholders actually need before proposing how to build it.',
      },
      {
        label: 'Explaining architecture',
        text: 'Communicating a design clearly to both technical and non-technical audiences, often with diagrams.',
      },
      {
        label: 'Working with stakeholders',
        text: 'Aligning teams and decision-makers around an approach, and being honest about trade-offs.',
      },
      {
        label: 'Documentation',
        text: 'Recording decisions and designs so others can build, run, and evolve the system.',
      },
    ],
    chips: ['Requirements', 'Diagrams', 'Stakeholders', 'Documentation'],
  },
  {
    step: '12',
    title: 'AI & the modern cloud',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is now a major cloud workload and a useful tool for cloud work. You’re now expected to understand both.',
    points: [
      {
        label: 'Cloud AI services',
        text: 'The managed AI and ML services the major clouds offer, and where they fit into an architecture.',
      },
      {
        label: 'Infrastructure for AI',
        text: 'Designing for the compute, GPUs, and data pipelines that AI workloads need, a fast-growing demand.',
      },
      {
        label: 'AI-assisted work',
        text: 'Using AI to help write infrastructure code and review designs, with careful checking since it’s production.',
      },
    ],
    callout:
      'AI raises demand for people who can architect the infrastructure behind it. The fundamentals in this roadmap are what let you design cloud systems that AI workloads can run on.',
    chips: ['Cloud AI services', 'AI infrastructure', 'GPUs', 'AI-assisted design'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between a cloud engineer and a solutions architect?',
    a: 'They overlap. Cloud engineers lean toward building, automating, and operating cloud infrastructure hands-on. Solutions architects lean toward designing systems, weighing trade-offs, and working with stakeholders, often at a higher level and more customer-facing. Many people do both, and the titles vary by company, which is why this roadmap covers the shared foundation.',
  },
  {
    q: 'How is this different from DevOps or SRE?',
    a: 'There’s real overlap in cloud, automation, and infrastructure. DevOps and SRE emphasise the pipeline, automation, and keeping running systems reliable, while cloud engineering and architecture emphasise designing and building the cloud infrastructure itself. In smaller teams one person may do all of it; in larger ones the focus differs.',
  },
  {
    q: 'Which cloud should I learn first?',
    a: 'Any of the major ones. AWS has the largest market share, but Azure and Google Cloud are widely used and share the same concepts. Learn one deeply enough to understand core compute, storage, networking, and identity, and most of it transfers to the others.',
  },
  {
    q: 'Are cloud certifications worth it?',
    a: 'They can help, especially for getting past hiring filters and giving your study a structure, and cloud certifications are among the more respected in tech. That said, they’re no substitute for having actually built and run things. Treat a certification as a way to organise learning, not the finish line.',
  },
  {
    q: 'How long does it take to become a cloud engineer or architect?',
    a: 'Faster if you already write software or run servers. Many people move in from software, operations, or system administration by adding cloud, infrastructure as code, and architecture skills. Building and deploying real systems on a cloud account speeds it up the most.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Networking, core services, infrastructure as code, security, and architecture fundamentals are the core. Deep cost optimization, specific services, and the architect communication skills you deepen as your role demands, and cloud engineering and architecture roles emphasise different parts.',
  },
];

export default function CloudEngineerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">
          How to become a Cloud Engineer / Solutions Architect
        </h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills cloud engineers and solutions architects use on the job, from
          networking and core services through infrastructure as code, security, reliability, scaling, cost,
          containers, architecture trade-offs, communication, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. The cloud is learned by
          building on it, so use a real account as you go, because the concepts only stick once you’ve deployed
          them.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Design and deploy a real architecture</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            The best proof of cloud skill is an architecture you designed, deployed, and can defend. Build one project that ties the pieces together, so you can explain every trade-off you made.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Deploy a small app on a cloud, provisioned entirely with infrastructure as code from your repo.',
              'Make it reliable: spread it across availability zones and add a load balancer and autoscaling.',
              'Lock down access with least-privilege IAM and private networking, and encrypt data at rest.',
              'Draw the architecture diagram and write a short note on your reliability, security, and cost choices.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Keep an eye on the bill and tear it down when you’re done. Being able to explain your trade-offs, and
            why you didn’t over-build, is what an architecture interview looks for.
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
            role: real practice in the right order (cloud fundamentals, architecture design, security/IAM/networking, cost and migration), a guided Build-a-Project track alongside it, and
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
