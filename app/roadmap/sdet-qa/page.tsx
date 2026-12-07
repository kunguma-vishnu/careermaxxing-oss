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
  ListIcon,
  CheckIcon,
  RouteIcon,
  ShieldIcon,
  GithubIcon,
  GaugeIcon,
  TuneIcon,
  TrophyIcon,
  RocketIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become an SDET / QA Engineer" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'sdet-qa';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become an SDET / QA Engineer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming an SDET / QA engineer: testing fundamentals, test design, automation programming, UI and API testing, CI/CD, performance, quality strategy, and AI-assisted testing. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Testing foundations & the QA mindset',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Start with what quality means and how testing fits the software lifecycle. The mindset (curiosity, skepticism, and a habit of thinking about how things break) is the real foundation.',
    points: [
      {
        label: 'What quality means',
        text: 'The difference between verification (did we build it right?) and validation (did we build the right thing?), and QA as risk reduction rather than gatekeeping.',
      },
      {
        label: 'Types of testing',
        text: 'Functional vs non-functional, black-box vs white-box, and the levels: unit, integration, system, and acceptance.',
      },
      {
        label: 'The test pyramid',
        text: 'Why many fast low-level tests and fewer slow end-to-end tests is a healthier balance than the inverse.',
      },
      {
        label: 'SDLC & where testing fits',
        text: 'How testing weaves through agile development, and the idea of shifting testing earlier (“shift-left”).',
      },
    ],
    callout:
      'SDET and QA overlap but differ in emphasis: QA centres on quality strategy and test design; SDET adds building the automation and tooling. The strongest engineers do both, which is why this roadmap covers the whole span.',
    chips: ['Verification vs validation', 'Test levels', 'Functional vs non-functional', 'Test pyramid', 'Shift-left', 'QA mindset'],
  },
  {
    step: '02',
    title: 'Test design techniques',
    icon: <ListIcon className={iconClass} />,
    summary:
      'You can’t test everything, so testing well is about choosing the right cases. These techniques are older than any tool and will outlast every framework.',
    points: [
      {
        label: 'Equivalence & boundaries',
        text: 'Equivalence partitioning and boundary-value analysis to cover many inputs with few well-chosen cases (bugs cluster at boundaries).',
      },
      {
        label: 'Decision tables & state transitions',
        text: 'Modelling combinations of conditions and system states so complex logic gets tested systematically.',
      },
      {
        label: 'Positive & negative testing',
        text: 'Confirming what should work and deliberately probing what shouldn’t. The negative cases catch the real bugs.',
      },
      {
        label: 'Exploratory testing',
        text: 'Skilled, unscripted investigation that finds issues rigid scripts miss. A core QA craft that never goes out of date.',
      },
    ],
    chips: ['Equivalence partitioning', 'Boundary values', 'Decision tables', 'State transition', 'Negative testing', 'Exploratory testing'],
  },
  {
    step: '03',
    title: 'Manual & exploratory testing in practice',
    icon: <CheckIcon className={iconClass} />,
    summary:
      'Great automation is built on great manual testing instincts. Learn to test a real product by hand, write it up clearly, and report defects that get fixed.',
    points: [
      {
        label: 'Test cases & plans',
        text: 'Writing clear, repeatable test cases and organising them into plans and suites tied to requirements.',
      },
      {
        label: 'Defect reporting',
        text: 'Reproducible steps, expected vs actual, environment details, and evidence. A good bug report is a skill of its own.',
      },
      {
        label: 'Severity vs priority',
        text: 'Distinguishing how bad a defect is from how urgently it must be fixed. They’re not the same, and confusing them derails triage.',
      },
      {
        label: 'Requirements & acceptance',
        text: 'Reading requirements critically, spotting ambiguity early, and deriving acceptance criteria.',
      },
    ],
    chips: ['Test cases', 'Test plans', 'Bug reporting', 'Repro steps', 'Severity vs priority', 'Acceptance criteria'],
  },
  {
    step: '04',
    title: 'Programming for automation',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Automation is code. Becoming an SDET means becoming a real programmer, and this is the step that turns a QA analyst into an automation engineer.',
    points: [
      {
        label: 'A programming language',
        text: 'Pick one commonly used for test automation (Python, Java, JavaScript/TypeScript, or C#) and learn it properly.',
      },
      {
        label: 'Programming fundamentals',
        text: 'Variables, control flow, functions, data structures, and error handling: the building blocks of any test code.',
      },
      {
        label: 'OOP basics',
        text: 'Classes and objects, because most automation frameworks and patterns (like Page Object Model) are object-oriented.',
      },
      {
        label: 'Clean, maintainable code',
        text: 'Test code is real code. Keep it readable, DRY, and maintainable, or your suite rots into a liability.',
      },
    ],
    callout:
      'The most common ceiling for QA careers is stopping short of real programming. Investing here is what opens SDET roles and the better-paid, higher-skill end of the field.',
    chips: ['A language', 'Control flow', 'Data structures', 'OOP basics', 'Error handling', 'Clean code'],
  },
  {
    step: '05',
    title: 'Web & UI automation',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Automating a real browser is a core SDET skill, and the place where flaky, unmaintainable suites are born if you skip the principles beneath the tools.',
    points: [
      {
        label: 'How the DOM works',
        text: 'Enough of HTML and the DOM to locate elements reliably. This is the foundation for any UI automation tool.',
      },
      {
        label: 'Locators & selectors',
        text: 'Choosing stable, reliable selectors (roles, accessible names, test ids) over brittle ones tied to layout.',
      },
      {
        label: 'Synchronisation',
        text: 'Explicit waits and handling asynchronous UIs. Done wrong, this is the single biggest source of flaky tests.',
      },
      {
        label: 'Page Object Model',
        text: 'Structuring UI tests so element details live in one place and tests stay readable and maintainable. Selenium, Playwright, and Cypress are the common tool families.',
      },
    ],
    chips: ['DOM & selectors', 'Stable locators', 'Explicit waits', 'Page Object Model', 'Selenium / Playwright / Cypress', 'Flakiness'],
  },
  {
    step: '06',
    title: 'API testing',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'APIs are faster, more stable, and closer to the logic than the UI. API tests are often the highest-value automation you can write.',
    points: [
      {
        label: 'HTTP & request/response',
        text: 'Methods, status codes, headers, and JSON payloads: the vocabulary of every API test.',
      },
      {
        label: 'Validating responses',
        text: 'Asserting status, body, and schema, and testing the error and edge cases as thoroughly as the happy path.',
      },
      {
        label: 'Contract testing',
        text: 'Verifying that services agree on the shape of their interfaces so integrations don’t silently break.',
      },
      {
        label: 'Auth & data setup',
        text: 'Handling tokens and auth in tests, and setting up and tearing down test data reliably.',
      },
    ],
    chips: ['HTTP & JSON', 'Status codes', 'Schema validation', 'Contract testing', 'Auth in tests', 'Test data'],
  },
  {
    step: '07',
    title: 'Database & backend testing',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Many defects live in the data, not the UI. Being able to test at the database and service layer makes you far more effective.',
    points: [
      {
        label: 'SQL for testers',
        text: 'Querying data to verify what the application actually stored, and setting up precise test states.',
      },
      {
        label: 'Data validation',
        text: 'Checking integrity, transformations, and that operations persisted the right thing.',
      },
      {
        label: 'Test data management',
        text: 'Creating, isolating, and cleaning up test data so tests are independent and repeatable.',
      },
    ],
    chips: ['SQL', 'Data validation', 'Test data management', 'Data integrity'],
  },
  {
    step: '08',
    title: 'Test frameworks & suite structure',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Individual scripts don’t scale. A real SDET builds and maintains a framework: the structure that keeps hundreds of tests fast, reliable, and readable.',
    points: [
      {
        label: 'Test runners & assertions',
        text: 'Organising tests, expressive assertions, and clear pass/fail output.',
      },
      {
        label: 'Fixtures & setup/teardown',
        text: 'Shared setup, teardown, and lifecycle hooks so tests stay isolated and DRY.',
      },
      {
        label: 'Parameterisation & data-driven tests',
        text: 'Running the same logic across many inputs without copy-pasting tests.',
      },
      {
        label: 'Reporting',
        text: 'Readable reports and artefacts (screenshots, logs) that make failures diagnosable at a glance.',
      },
    ],
    chips: ['Test runners', 'Assertions', 'Fixtures', 'Data-driven tests', 'Reporting'],
  },
  {
    step: '09',
    title: 'CI/CD integration',
    icon: <GithubIcon className={iconClass} />,
    summary:
      'Tests that only run on your laptop don’t protect anyone. Wiring automation into the pipeline is what makes it a real quality gate.',
    points: [
      {
        label: 'Running tests in CI',
        text: 'Triggering suites on every push or pull request, and gating merges on results.',
      },
      {
        label: 'Parallelisation & speed',
        text: 'Splitting tests across runners and keeping feedback fast enough that people actually wait for it.',
      },
      {
        label: 'Handling flakiness',
        text: 'Diagnosing and eliminating non-deterministic tests. A flaky suite that cries wolf gets ignored, which is worse than none.',
      },
      {
        label: 'Environments',
        text: 'Managing test environments, containers, and configuration so runs are consistent.',
      },
    ],
    chips: ['CI pipelines', 'Merge gates', 'Parallelisation', 'Flakiness control', 'Test environments'],
  },
  {
    step: '10',
    title: 'Performance & load testing',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Beyond “does it work”, quality includes “does it hold up”. Performance testing is a distinct, valuable skill within the SDET remit.',
    points: [
      {
        label: 'Core concepts',
        text: 'Throughput, latency, concurrency, and percentiles: the vocabulary of performance, and why averages mislead.',
      },
      {
        label: 'Load, stress & soak',
        text: 'Different goals: expected load, breaking point, and behaviour over sustained time.',
      },
      {
        label: 'Finding bottlenecks',
        text: 'Reading results to locate where a system slows or fails under pressure.',
      },
    ],
    chips: ['Throughput & latency', 'Percentiles', 'Load / stress / soak', 'Bottleneck analysis'],
  },
  {
    step: '11',
    title: 'Non-functional & specialised testing',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'The qualities users feel but rarely name, like security, accessibility, and compatibility, are now part of the QA remit too.',
    points: [
      {
        label: 'Security testing basics',
        text: 'Common vulnerabilities (injection, broken auth, XSS) and testing for them, with the OWASP Top 10 as a starting checklist.',
      },
      {
        label: 'Accessibility testing',
        text: 'Verifying keyboard operability, semantics, and contrast so products work for everyone (and meet legal expectations).',
      },
      {
        label: 'Cross-browser & cross-device',
        text: 'Ensuring behaviour holds across the browsers, devices, and screen sizes real users have.',
      },
    ],
    chips: ['Security basics', 'OWASP Top 10', 'Accessibility testing', 'Cross-browser', 'Cross-device'],
  },
  {
    step: '12',
    title: 'Quality strategy & leadership',
    icon: <TrophyIcon className={iconClass} />,
    summary:
      'Senior SDET/QA work is about strategy, not scripts alone. It means deciding what to test, how much, and how to embed quality across a team.',
    points: [
      {
        label: 'Test planning & risk',
        text: 'Risk-based testing: focusing effort where failure would hurt most, rather than testing everything equally.',
      },
      {
        label: 'Quality metrics',
        text: 'Meaningful signals (escaped defects, coverage as a signal, flaky-test rate) versus vanity numbers.',
      },
      {
        label: 'Shift-left & collaboration',
        text: 'Getting involved early, pairing with developers, and making quality everyone’s responsibility rather than a final gate.',
      },
      {
        label: 'Test strategy',
        text: 'Deciding what to automate vs test manually, and where in the pyramid each check belongs.',
      },
    ],
    callout:
      'Automating everything is not the goal. Testing the right things at the right level is. Knowing what to test, and where, is the senior skill no tool replaces.',
    chips: ['Risk-based testing', 'Test planning', 'Quality metrics', 'Automate vs manual', 'Shift-left', 'Collaboration'],
  },
  {
    step: '13',
    title: 'AI-assisted testing',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is entering QA from both sides: as a tool that helps generate and maintain tests, and as a new kind of system (AI features) that itself needs testing.',
    points: [
      {
        label: 'AI for test creation & upkeep',
        text: 'Using AI to draft test cases, generate data, and help maintain suites, with your review, since generated tests can assert the wrong thing.',
      },
      {
        label: 'Testing AI features',
        text: 'How to test non-deterministic systems: evaluation over exact assertions, guarding against prompt injection, and checking for harmful or wrong output.',
      },
      {
        label: 'Judgement over automation',
        text: 'AI accelerates test work but can’t decide what quality means for your product. That stays a human call.',
      },
    ],
    callout:
      'AI makes testing judgement worth more, not less. Deciding what "correct" means, especially for probabilistic systems, is the skill the fundamentals above build.',
    chips: ['AI test generation', 'Test maintenance', 'Testing non-deterministic systems', 'Evaluation', 'Prompt injection'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between QA, a tester, and an SDET?',
    a: 'They sit on a spectrum. A manual tester focuses on executing and exploring; a QA engineer owns test design and quality strategy; an SDET (Software Development Engineer in Test) adds building automation frameworks and tooling as a real developer. This roadmap covers the whole span so you can move up it, and the programming steps are what open the SDET end.',
  },
  {
    q: 'Do I need to know how to code to work in QA?',
    a: 'Not for entry-level manual QA, where strong test design and a sharp eye for defects can get you started. But to grow into automation and SDET roles, where the demand and pay are highest, you do need real programming ability. It’s the single most valuable investment for a QA career.',
  },
  {
    q: 'How long does it take to become an SDET or QA engineer?',
    a: 'There’s no fixed number. Consistent practice matters most. You can reach entry-level manual QA relatively quickly with strong fundamentals; moving into solid automation and SDET work takes longer because you’re also becoming a programmer. Building a real automation project speeds it up.',
  },
  {
    q: 'Will automation and AI make QA jobs disappear?',
    a: 'They change the work rather than remove it. Automation replaces repetitive manual checking, which pushes QA toward test design, strategy, and building and maintaining automation, all higher-skill work. AI adds new systems that themselves need careful testing. Deciding what quality means and what to test stays a human judgement.',
  },
  {
    q: 'Which automation tool should I learn?',
    a: 'Learn the principles (stable locators, waits, the Page Object Model, structuring a framework) more than any single tool, because Selenium, Playwright, and Cypress share the same underlying ideas. Pick one popular tool, get good with it, and the concepts transfer to the others.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Testing fundamentals, test design, and a programming language are the core. Performance testing, security testing, and quality leadership you deepen as roles demand. Few people are equally strong across all of it.',
  },
];

export default function SdetQaRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become an SDET / QA Engineer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills SDET and QA engineers use on the job, from testing fundamentals
          and test design through automation programming, UI and API testing, CI/CD, performance, quality strategy,
          and AI-assisted testing. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. The early steps get you into
          QA; the programming and framework steps are what open up higher-skill SDET roles.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build a real automation framework</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Reading about testing doesn’t prove you can do it. A working automation project does. It’s also the most
            convincing thing you can show an interviewer: real tests, wired into CI, that you can walk through and
            defend.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'A UI automation suite for a real (or open-source) web app using the Page Object Model.',
              'An API test suite that validates status, schema, and error cases against a public API.',
              'The two combined into one framework with shared fixtures, data-driven tests, and reporting.',
              'Wire it into a CI pipeline so it runs on every push, and keep it flake-free.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Put it on GitHub with a README that explains your test strategy: what you chose to automate, at which
            level, and why. Interviewers will dig into that reasoning.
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
            role: real practice in the right order (automation, test design, behavioural), a guided Build-a-Project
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
