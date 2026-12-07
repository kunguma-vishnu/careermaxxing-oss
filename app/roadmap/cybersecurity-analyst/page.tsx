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
  TuneIcon,
  ShieldIcon,
  GlobeIcon,
  AlertIcon,
  GaugeIcon,
  ZapIcon,
  CheckIcon,
  LockIcon,
  TrophyIcon,
  SparkleIcon,
  RocketIcon,
} from '@/components/icons';

/**
 * Public "How to become a Cybersecurity Analyst" learning roadmap. Framed
 * entirely as a defensive (blue-team / SOC) career path: monitoring,
 * detection, incident response, and hardening. Attack awareness is included
 * only to defend, not as offensive how-to.
 *
 * Cybersecurity Analyst is in the product catalog (lib/roadmap/roles.ts) and was
 * flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this
 * page ends with the standard Interview Ready signup bridge, same as every
 * published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'cybersecurity-analyst';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Cybersecurity Analyst: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a cybersecurity analyst: IT and networking foundations, operating systems, security fundamentals, network security, threat awareness, monitoring and SIEM, incident response, vulnerability management, identity, governance, and AI. Defensive-focused, foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'IT & networking foundations',
    icon: <BookIcon className={iconClass} />,
    summary:
      'You can’t defend what you don’t understand. Cybersecurity sits on top of solid IT and networking knowledge, so build that foundation first.',
    points: [
      {
        label: 'How networks work',
        text: 'IP, DNS, HTTP, TLS, ports, and routing, since most defence involves understanding and watching network traffic.',
      },
      {
        label: 'Core IT',
        text: 'Servers, clients, the cloud, and how a typical corporate environment is put together.',
      },
      {
        label: 'The command line',
        text: 'Comfort in a terminal on both Linux and Windows, because security tools and investigation live there.',
      },
      {
        label: 'A bit of scripting',
        text: 'Enough scripting to automate routine checks and parse logs, which quickly pays off.',
      },
    ],
    callout:
      'This roadmap is defensive. A cybersecurity analyst protects an organisation by monitoring, detecting, and responding. Understanding how attacks work is part of that, always in service of defending against them.',
    chips: ['Networking', 'DNS & TLS', 'Core IT', 'Linux & Windows', 'Scripting'],
  },
  {
    step: '02',
    title: 'Operating systems & endpoints',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Most activity worth watching happens on endpoints and servers. Knowing how operating systems behave normally is what lets you spot when something is wrong.',
    points: [
      {
        label: 'Windows & Linux internals',
        text: 'Processes, services, users, and permissions, so you recognise normal versus suspicious behaviour.',
      },
      {
        label: 'Logs',
        text: 'Where systems record what happened, and how to read those logs during an investigation.',
      },
      {
        label: 'Endpoints',
        text: 'How laptops and servers are managed and protected, since they’re a common entry point.',
      },
      {
        label: 'A baseline of normal',
        text: 'Building a sense of what healthy systems look like, because detection is mostly spotting the abnormal.',
      },
    ],
    chips: ['Windows internals', 'Linux internals', 'Processes & services', 'Logs', 'Endpoints'],
  },
  {
    step: '03',
    title: 'Security fundamentals',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'Before tools, learn the concepts the whole field is built on. These ideas frame every decision an analyst makes.',
    points: [
      {
        label: 'The CIA triad',
        text: 'Confidentiality, integrity, and availability, the three properties security exists to protect.',
      },
      {
        label: 'Threats, vulnerabilities & risk',
        text: 'The difference between them, and how they combine into the risk an organisation manages.',
      },
      {
        label: 'Defense in depth',
        text: 'Layering controls so that no single failure exposes everything, a core defensive principle.',
      },
      {
        label: 'Least privilege',
        text: 'Giving people and systems only the access they need, which limits the damage of any compromise.',
      },
    ],
    chips: ['CIA triad', 'Threats & risk', 'Defense in depth', 'Least privilege'],
  },
  {
    step: '04',
    title: 'Network security',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'A large part of defence is understanding and protecting the network. This is where a lot of monitoring and detection happens.',
    points: [
      {
        label: 'Firewalls & segmentation',
        text: 'Controlling what can reach what, and dividing a network so a problem in one area stays contained.',
      },
      {
        label: 'Secure protocols',
        text: 'TLS, VPNs, and encryption in transit, and why unencrypted traffic is a risk.',
      },
      {
        label: 'Network monitoring',
        text: 'Watching traffic for unusual patterns that may indicate a problem worth investigating.',
      },
      {
        label: 'Common attack types',
        text: 'Understanding, at a defender’s level, how common network attacks work so you can detect and block them.',
      },
    ],
    chips: ['Firewalls', 'Segmentation', 'TLS & VPNs', 'Network monitoring', 'Attack awareness'],
  },
  {
    step: '05',
    title: 'Understanding threats, to defend against them',
    icon: <AlertIcon className={iconClass} />,
    summary:
      'Good defenders understand how attackers think, purely so they can anticipate and stop them. This awareness is defensive, not a how-to for causing harm.',
    points: [
      {
        label: 'Common attack types',
        text: 'How phishing, malware, and account compromise generally work, at the level a defender needs.',
      },
      {
        label: 'The attack lifecycle',
        text: 'The broad stages of an intrusion, so you know what to look for and where to break the chain.',
      },
      {
        label: 'Social engineering',
        text: 'Why people are often the easiest target, and how awareness and controls reduce that risk.',
      },
      {
        label: 'Threat intelligence',
        text: 'Using information about current threats to prioritise defences where they matter most.',
      },
    ],
    callout:
      'Defenders study attacks the way doctors study disease: to prevent and treat them. Everything here is framed around detection, prevention, and response, not causing harm.',
    chips: ['Phishing', 'Malware awareness', 'Attack lifecycle', 'Social engineering', 'Threat intel'],
  },
  {
    step: '06',
    title: 'Security monitoring & SIEM',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'The core of an analyst’s day is watching for signs of trouble. Monitoring and SIEM tools are how you turn a flood of logs into detectable signals.',
    points: [
      {
        label: 'Log analysis',
        text: 'Collecting and reading logs from across an environment to find what matters in the noise.',
      },
      {
        label: 'SIEM',
        text: 'Security information and event management tools that centralise logs and raise alerts on suspicious activity.',
      },
      {
        label: 'Detection rules',
        text: 'How alerts are defined, and why tuning them well is the difference between useful signals and noise.',
      },
      {
        label: 'The SOC',
        text: 'How a security operations centre works, and where an analyst fits into monitoring and triage.',
      },
    ],
    callout:
      'The hardest part of monitoring is not too little information but too much. Cutting through alert noise to the few that matter is one of the most important analyst skills.',
    chips: ['Log analysis', 'SIEM', 'Detection rules', 'Alert triage', 'SOC'],
  },
  {
    step: '07',
    title: 'Incident detection & response',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'When something does happen, a calm, practised process makes all the difference. Incident response is a core, high-value analyst skill.',
    points: [
      {
        label: 'Triage',
        text: 'Quickly judging whether an alert is real and how serious it is, so effort goes where it counts.',
      },
      {
        label: 'Investigation',
        text: 'Piecing together what happened from logs and evidence to understand the scope of an incident.',
      },
      {
        label: 'Containment & recovery',
        text: 'Limiting the damage, removing the problem, and safely restoring normal operations.',
      },
      {
        label: 'The response process',
        text: 'Following a clear plan under pressure, and learning from each incident to prevent the next.',
      },
    ],
    chips: ['Triage', 'Investigation', 'Containment', 'Recovery', 'IR process'],
  },
  {
    step: '08',
    title: 'Vulnerability management',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Much of defence is closing doors before anyone tries them. Finding and fixing weaknesses in a prioritised way is steady, essential work.',
    points: [
      {
        label: 'Scanning',
        text: 'Using tools to find known weaknesses across systems and software.',
      },
      {
        label: 'Prioritisation',
        text: 'Focusing on the vulnerabilities that carry the most real risk rather than trying to fix everything at once.',
      },
      {
        label: 'Patching & hardening',
        text: 'Keeping systems updated and reducing their exposure by removing what isn’t needed.',
      },
      {
        label: 'Working with other teams',
        text: 'Coordinating fixes with the people who own the systems, since analysts rarely patch everything themselves.',
      },
    ],
    chips: ['Vulnerability scanning', 'Prioritisation', 'Patching', 'Hardening'],
  },
  {
    step: '09',
    title: 'Identity & access',
    icon: <LockIcon className={iconClass} />,
    summary:
      'Most modern intrusions involve stolen or misused access. Protecting identity is one of the highest-impact areas of defence.',
    points: [
      {
        label: 'Authentication',
        text: 'How identity is verified, and why multi-factor authentication is one of the most effective controls.',
      },
      {
        label: 'Access management',
        text: 'Granting, reviewing, and removing access, and keeping it to the least privilege needed.',
      },
      {
        label: 'Zero trust',
        text: 'The principle of verifying every request rather than trusting anything inside the network by default.',
      },
      {
        label: 'Monitoring identity',
        text: 'Watching for unusual sign-ins and access, since compromised accounts are a common route in.',
      },
    ],
    chips: ['Authentication', 'MFA', 'Access management', 'Least privilege', 'Zero trust'],
  },
  {
    step: '10',
    title: 'Governance, risk & compliance',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Security is a business function, not only a technical one. Understanding the frameworks and policies behind it makes an analyst far more effective.',
    points: [
      {
        label: 'Frameworks',
        text: 'The common security frameworks and standards organisations align to, as a shared map of good practice.',
      },
      {
        label: 'Policies',
        text: 'How security policies shape what people are allowed to do, and how analysts help enforce them.',
      },
      {
        label: 'Risk management',
        text: 'Weighing and prioritising risk so effort goes where it protects the business most.',
      },
      {
        label: 'Awareness',
        text: 'Helping colleagues make safer choices, since people are part of every defence.',
      },
    ],
    chips: ['Frameworks', 'Policies', 'Risk management', 'Compliance', 'Awareness'],
  },
  {
    step: '11',
    title: 'Tools, labs & continuous learning',
    icon: <TrophyIcon className={iconClass} />,
    summary:
      'Security changes constantly, so the ability to keep learning is itself a core skill. Hands-on practice in a safe environment is how it sticks.',
    points: [
      {
        label: 'A home lab',
        text: 'Practising detection and response in your own safe, isolated lab rather than on anything you don’t own.',
      },
      {
        label: 'Capture-the-flag & challenges',
        text: 'Legal, purpose-built practice environments that build defensive skills without touching real systems.',
      },
      {
        label: 'Staying current',
        text: 'Following credible sources so you know about new threats and defences as they emerge.',
      },
      {
        label: 'Certifications',
        text: 'Entry-level security certifications that many employers value and that give study a structure.',
      },
    ],
    callout:
      'The one rule you can’t break in this field: only ever practise on systems you own or are explicitly authorised to test. Curiosity is essential, but it has to stay lawful and ethical.',
    chips: ['Home lab', 'CTF challenges', 'Staying current', 'Certifications', 'Ethics'],
  },
  {
    step: '12',
    title: 'AI & the modern analyst',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing both defence and the threats analysts face. Understanding it is fast becoming part of the job.',
    points: [
      {
        label: 'AI for defence',
        text: 'Using AI to help with detection, log analysis, and triage, while keeping a human making the decisions.',
      },
      {
        label: 'AI-enabled threats',
        text: 'Awareness that attackers use AI too, for example to make phishing more convincing, so defences must adapt.',
      },
      {
        label: 'Securing AI systems',
        text: 'The new questions AI systems raise, such as protecting data and guarding against prompt injection.',
      },
    ],
    callout:
      'AI helps process the flood of security data. What it can’t do is decide what’s a real threat and how to respond, and that judgement is still yours.',
    chips: ['AI for detection', 'AI-enabled threats', 'Securing AI', 'Human judgement'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need to know how to code to be a cybersecurity analyst?',
    a: 'Not heavily to start. Analyst roles lean more on understanding systems, reading logs, and using tools than on writing software. That said, some scripting to automate checks and parse data is very useful and grows more valuable as you advance.',
  },
  {
    q: 'Is this an offensive or defensive roadmap?',
    a: 'Entirely defensive. A cybersecurity analyst protects an organisation by monitoring, detecting, responding, and hardening. Understanding how attacks work is included only so you can defend against them, and any practice should happen only on systems you own or are explicitly authorised to test.',
  },
  {
    q: 'Do I need a degree or certifications?',
    a: 'A degree helps but isn’t required, and many analysts enter through IT, help desk, or self-taught routes. Entry-level security certifications are common in this field and can help get past hiring filters and structure your learning, though hands-on skill matters most.',
  },
  {
    q: 'How do I get hands-on experience safely and legally?',
    a: 'Use environments built for it: your own isolated home lab, and legal practice platforms and capture-the-flag challenges. Never practise on systems you don’t own or aren’t authorised to test. Staying lawful and ethical is a non-negotiable part of the profession.',
  },
  {
    q: 'How long does it take to become a cybersecurity analyst?',
    a: 'That comes down to how solid your IT and security basics are. Many people move in from IT or support roles by adding security skills. Regular hands-on practice in a lab and a solid grasp of the fundamentals speed it up.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. IT and networking fundamentals, security concepts, monitoring, and incident response are the core for an analyst. Deeper specialisms grow with experience, and security has many paths beyond the analyst role once you have the foundation.',
  },
];

export default function CybersecurityAnalystRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Cybersecurity Analyst</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills cybersecurity analysts use on the job, from IT and networking
          fundamentals through security concepts, network defence, monitoring and SIEM, incident response,
          vulnerability management, identity, governance, and AI. It’s a defensive path, ordered from basics to advanced. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Security is learned by
          practising in a safe, lawful lab, so build one as you go, and only ever test systems you own or are
          authorised to test.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a home lab and practise defending it</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Nothing builds security skill like hands-on practice in a safe environment. A home lab lets you learn
            detection and response for real, and it’s the kind of initiative that gets an entry-level analyst noticed.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Set up a small, isolated home lab with a couple of virtual machines you fully own.',
              'Install a SIEM or log collector, send it logs from your machines, and learn to read them.',
              'Simulate benign suspicious activity against your own lab, then practise detecting and investigating it.',
              'Write up an incident from your lab like a real report: what you saw, what it meant, and how you’d respond.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Keep everything to systems you own or are authorised to test. Being able to walk through how you
            detected and investigated something in your own lab is what an analyst interview looks for.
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
            role: real practice in the right order (security fundamentals, threat detection, incident response, vulnerability management and compliance), a guided Build-a-Project track alongside it, and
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
