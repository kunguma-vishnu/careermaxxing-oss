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
  UserIcon,
  ListIcon,
  RouteIcon,
  ImageIcon,
  TuneIcon,
  GaugeIcon,
  ShieldIcon,
  BriefcaseIcon,
  TrophyIcon,
  RocketIcon,
  CheckIcon,
  SparkleIcon,
} from '@/components/icons';

/**
 * Public "How to become a UI/UX Designer" learning roadmap. Content
 * hand-authored directly in this file; the shared <RoadmapDiagram> supplies
 * only the node-graph/sidebar visual chrome. Catalog role, bridges to Interview
 * Ready. Zero Supabase/AI calls. Prose follows the house style (no AI writing
 * tics, sparing em-dashes).
 */
const SLUG = 'ui-ux-designer';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a UI/UX Designer: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a UI/UX designer: design thinking, user research, information architecture, interaction design, visual design, prototyping, design systems, accessibility, usability testing, collaboration, portfolio, and AI in design. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: design thinking & the process',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Great design isn’t decoration. It’s solving real problems for real people. Start with the mindset and process before any tool or visual polish.',
    points: [
      {
        label: 'UX vs UI',
        text: 'UX is how it works and feels to use; UI is how it looks and how you interact with the surface. Most roles blend them, but they’re distinct crafts.',
      },
      {
        label: 'Design thinking',
        text: 'A problem-solving approach (empathise, define, ideate, prototype, test) that is human-centred and iterative rather than linear.',
      },
      {
        label: 'The design process',
        text: 'Frameworks like the double diamond (discover, define, develop, deliver) that structure moving from a fuzzy problem to a validated solution.',
      },
      {
        label: 'Solving the right problem',
        text: 'Understanding a problem deeply before designing. A beautiful solution to the wrong problem still fails.',
      },
    ],
    callout:
      'Tools come and go. The process and the problem-solving mindset stay. Designers who can frame and solve a real user problem stay valuable no matter which software is in fashion.',
    chips: ['UX vs UI', 'Design thinking', 'Double diamond', 'Human-centred design', 'Problem framing'],
  },
  {
    step: '02',
    title: 'User research',
    icon: <UserIcon className={iconClass} />,
    summary:
      'Design starts with understanding people. Research is how you replace assumptions about users with evidence, the foundation everything else builds on.',
    points: [
      {
        label: 'Research methods',
        text: 'Interviews, surveys, contextual inquiry, and observation, plus knowing which method fits which question.',
      },
      {
        label: 'Qualitative vs quantitative',
        text: 'The “why” behind behaviour versus the “how many”, and how they complement each other.',
      },
      {
        label: 'Synthesis',
        text: 'Turning raw research into insights: affinity mapping, themes, and separating what users say from what they do.',
      },
      {
        label: 'Personas & journey maps',
        text: 'Modelling who you’re designing for and mapping their experience to expose pain points and opportunities.',
      },
    ],
    chips: ['User interviews', 'Surveys', 'Contextual inquiry', 'Synthesis', 'Personas', 'Journey maps'],
  },
  {
    step: '03',
    title: 'Information architecture',
    icon: <ListIcon className={iconClass} />,
    summary:
      'If people can’t find or understand things, nothing else matters. Information architecture is the invisible structure that makes a product make sense.',
    points: [
      {
        label: 'Structuring content',
        text: 'Organising information so it matches how users think, not how the org is structured internally.',
      },
      {
        label: 'Navigation',
        text: 'Designing menus, hierarchies, and wayfinding so people always know where they are and how to get where they’re going.',
      },
      {
        label: 'Card sorting',
        text: 'A research technique for learning how users naturally group and label content.',
      },
      {
        label: 'User flows',
        text: 'Mapping the paths users take to complete tasks, and smoothing the friction along them.',
      },
    ],
    chips: ['Content structure', 'Navigation', 'Card sorting', 'Taxonomy', 'User flows'],
  },
  {
    step: '04',
    title: 'Interaction design',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'Interaction design is how a product responds to people: the behaviour, feedback, and flow that make it feel intuitive rather than confusing.',
    points: [
      {
        label: 'Flows & states',
        text: 'Designing every state (empty, loading, error, success), not only the happy path, because real products live in the edge cases.',
      },
      {
        label: 'Affordances & feedback',
        text: 'Making it obvious what’s interactive and giving clear feedback for every action.',
      },
      {
        label: 'Patterns & conventions',
        text: 'Using established interaction patterns so products feel familiar, and inventing new ones only when it really helps.',
      },
      {
        label: 'Micro-interactions',
        text: 'The small moments (a toggle, a transition, a confirmation) that make an experience feel considered.',
      },
    ],
    chips: ['Flows & states', 'Affordances', 'Feedback', 'Interaction patterns', 'Micro-interactions'],
  },
  {
    step: '05',
    title: 'Visual design fundamentals',
    icon: <ImageIcon className={iconClass} />,
    summary:
      'The visual layer carries usability and trust, not only aesthetics. These fundamentals don’t age. They apply in any tool.',
    points: [
      {
        label: 'Typography',
        text: 'Type choice, hierarchy, scale, and readability, often the biggest factor in how polished and legible a design feels.',
      },
      {
        label: 'Colour',
        text: 'Colour theory, palettes, meaning, and using colour for hierarchy and state, with contrast that keeps it usable.',
      },
      {
        label: 'Layout & spacing',
        text: 'Grids, alignment, and consistent spacing that create order and guide the eye.',
      },
      {
        label: 'Visual hierarchy',
        text: 'Directing attention so the most important thing reads first. This is the core skill beneath every good layout.',
      },
    ],
    chips: ['Typography', 'Colour theory', 'Layout & grids', 'Spacing', 'Visual hierarchy', 'Contrast'],
  },
  {
    step: '06',
    title: 'Wireframing & prototyping',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Ideas become testable when you make them tangible. Moving from rough sketches to interactive prototypes is the everyday craft of design work.',
    points: [
      {
        label: 'Fidelity spectrum',
        text: 'Low-fidelity wireframes to explore structure quickly, high-fidelity mockups to nail the details, using the right fidelity for the stage.',
      },
      {
        label: 'Design tools',
        text: 'Fluency in a modern design tool (Figma and its peers) for UI design and collaboration. The tool is a means, not the skill itself.',
      },
      {
        label: 'Interactive prototypes',
        text: 'Wiring screens into clickable flows so ideas can be experienced and tested, not only viewed.',
      },
      {
        label: 'Iteration',
        text: 'Treating designs as drafts (sketch, test, refine) rather than trying to get it perfect in one pass.',
      },
    ],
    chips: ['Wireframing', 'Low vs high fidelity', 'Figma & peers', 'Prototyping', 'Iteration'],
  },
  {
    step: '07',
    title: 'Design systems',
    icon: <ListIcon className={iconClass} />,
    summary:
      'At any real scale, design needs consistency and reuse. Design systems are how teams keep a product coherent and ship faster, and they’re a core professional skill.',
    points: [
      {
        label: 'Components & patterns',
        text: 'Reusable building blocks (buttons, inputs, cards) with defined states, assembled into consistent interfaces.',
      },
      {
        label: 'Design tokens',
        text: 'Centralised colour, type, and spacing values that keep a whole product consistent and make theming trivial.',
      },
      {
        label: 'Documentation',
        text: 'Guidelines for when and how to use each component so a team applies the system consistently.',
      },
      {
        label: 'Working with engineering',
        text: 'Understanding how a design system maps to coded components, so design and build stay in sync.',
      },
    ],
    chips: ['Components', 'Design tokens', 'Consistency', 'Documentation', 'Design-dev parity'],
  },
  {
    step: '08',
    title: 'Accessibility & inclusive design',
    icon: <ShieldIcon className={iconClass} />,
    summary:
      'Good design works for everyone. Accessibility is an ethical baseline and, more and more, a legal requirement, and it makes products better for all users.',
    points: [
      {
        label: 'WCAG basics',
        text: 'The core accessibility guidelines (contrast, text alternatives, clear labels) as a working checklist.',
      },
      {
        label: 'Designing for assistive tech',
        text: 'Considering screen readers, keyboard navigation, and focus order from the design stage, not as a retrofit.',
      },
      {
        label: 'Inclusive design',
        text: 'Designing for the full range of human diversity (ability, context, language) so more people can use what you build.',
      },
      {
        label: 'Colour & contrast',
        text: 'Ensuring information isn’t conveyed by colour alone and that text meets contrast requirements.',
      },
    ],
    callout:
      'Designing for accessibility from the start is far cheaper than retrofitting it, and the constraints routinely produce clearer, simpler designs for everyone.',
    chips: ['WCAG', 'Screen readers', 'Keyboard navigation', 'Inclusive design', 'Contrast'],
  },
  {
    step: '09',
    title: 'Usability testing & evaluation',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'You are not your user. Testing designs with real people is how you find out whether they actually work, and strong designers are visibly better at it.',
    points: [
      {
        label: 'Usability testing',
        text: 'Watching real users attempt real tasks to uncover confusion you can’t see yourself.',
      },
      {
        label: 'Heuristic evaluation',
        text: 'Assessing a design against established usability principles to catch common issues quickly.',
      },
      {
        label: 'Iterating on findings',
        text: 'Turning what you observe into concrete design changes, then testing again.',
      },
      {
        label: 'Measuring success',
        text: 'Task success, time, and error rates, plus qualitative signals, to know if a design is improving.',
      },
    ],
    chips: ['Usability testing', 'Heuristics', 'Iteration', 'Task success', 'Evaluation'],
  },
  {
    step: '10',
    title: 'Collaboration & handoff',
    icon: <BriefcaseIcon className={iconClass} />,
    summary:
      'Designers rarely work alone. Collaborating with product and engineering, and handing off cleanly, is what turns a beautiful file into a shipped product.',
    points: [
      {
        label: 'Working with PM & engineering',
        text: 'Designing within real constraints, bringing collaborators in early, and deciding together as a triad.',
      },
      {
        label: 'Design handoff',
        text: 'Specs, assets, and annotations that let engineers build your design accurately.',
      },
      {
        label: 'Design critique',
        text: 'Giving and receiving feedback well, separating the work from the person and improving the design.',
      },
      {
        label: 'Communicating decisions',
        text: 'Explaining the “why” behind design choices so stakeholders trust and support them.',
      },
    ],
    chips: ['Cross-functional work', 'Handoff', 'Design critique', 'Communicating rationale'],
  },
  {
    step: '11',
    title: 'Portfolio & case studies',
    icon: <TrophyIcon className={iconClass} />,
    summary:
      'In design, your portfolio is your résumé. It’s judged less on pretty screens than on how you think: the process behind the pixels.',
    points: [
      {
        label: 'Case study structure',
        text: 'Problem, process, decisions, and outcome, telling the story of how you got from a problem to a solution.',
      },
      {
        label: 'Showing your process',
        text: 'Research, iterations, and trade-offs, not only the polished final screens, because that’s what reveals your thinking.',
      },
      {
        label: 'Curation',
        text: 'A few strong, complete case studies beat many thin ones; depth signals judgement.',
      },
      {
        label: 'Presenting your work',
        text: 'Talking through a case study clearly and confidently, a core part of every design interview.',
      },
    ],
    callout:
      'Hiring managers hire the thinking, not the screenshots. A case study that honestly shows your process, including what didn’t work, beats a gallery of glossy mockups.',
    chips: ['Case studies', 'Process storytelling', 'Curation', 'Presentation'],
  },
  {
    step: '12',
    title: 'AI & design',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing design work, speeding up parts of the process and creating new kinds of experiences to design for. Judgement and craft matter more, not less.',
    points: [
      {
        label: 'AI in the workflow',
        text: 'Using AI for ideation, first drafts, copy, and repetitive production work, with your taste and judgement guiding it.',
      },
      {
        label: 'Designing AI experiences',
        text: 'Designing for non-deterministic output, setting expectations, showing confidence and sources, and handling errors gracefully.',
      },
      {
        label: 'Keeping the human in the loop',
        text: 'Designing controls and transparency so people stay in charge of AI-powered features.',
      },
      {
        label: 'Ethics & trust',
        text: 'Considering bias, privacy, and honesty when a product’s behaviour is driven by AI.',
      },
    ],
    callout:
      'AI can generate options, but it can’t decide what’s right for your users. It can’t replace research, judgement, or taste, and those are what this roadmap builds.',
    chips: ['AI in the workflow', 'Designing AI UX', 'Non-deterministic design', 'Human-in-the-loop', 'Ethics & trust'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need to know how to code to be a UI/UX designer?',
    a: 'No, coding is not required. It helps to understand how designs get built, and basic familiarity with how the web and components work makes collaboration and handoff smoother, but you design, you don’t implement. Many excellent designers don’t code.',
  },
  {
    q: 'What’s the difference between UI and UX?',
    a: 'UX (user experience) is about how a product works and feels to use: research, structure, flows, and usability. UI (user interface) is about the visual and interactive surface: layout, typography, colour, and components. Many roles combine both, but they’re distinct skill sets, and some jobs specialise in one.',
  },
  {
    q: 'How important is the portfolio?',
    a: 'It’s the single most important thing. In design hiring, your portfolio is your résumé, and it’s judged on how you think, not only how things look. A few complete case studies that show your process, decisions, and outcomes carry more weight than years listed on a CV.',
  },
  {
    q: 'How long does it take to become a UI/UX designer?',
    a: 'Your portfolio sets the pace more than any course. With focused practice on research, design fundamentals, and prototyping, plus a few real case studies, many people reach entry-level readiness in a matter of months. It varies widely by background and the time you put in.',
  },
  {
    q: 'Do I need a design degree?',
    a: 'No. A design or related degree can help, but this is a portfolio-driven field and plenty of designers are self-taught or came from adjacent backgrounds. Demonstrated skill and a strong portfolio are what interviews test, not credentials.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Design thinking, research, visual and interaction fundamentals, prototyping, and a strong portfolio are the core. Design systems, advanced accessibility, and specialised research methods you deepen as your role demands, and some roles lean more UX or more UI.',
  },
];

export default function UiUxDesignerRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a UI/UX Designer</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills UI/UX designers use on the job, from design thinking and user
          research through information architecture, interaction and visual design, prototyping, design systems,
          accessibility, usability testing, portfolio, and AI in design. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Design is learned by doing, so
          run these on real projects, because the craft only develops by shipping and testing work.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a case study — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Build real case studies</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Your portfolio is your career in this field, and it’s built from case studies: complete design problems
            you worked through end to end. This is the single most valuable thing you can do to get hired.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Redesign a product or flow you find frustrating. Research the problem, then design and test a solution.',
              'Design a small app end to end: research, information architecture, wireframes, high-fidelity UI, and a prototype.',
              'Run a real usability test on your design, then show the iterations it drove.',
              'Take on a real brief (a nonprofit, a friend’s idea) to practise designing within real constraints.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Write each up as a story: the problem, your process, the decisions and trade-offs, and the outcome. Show
            the messy middle, not only the polished screens, because that’s what proves you can actually design.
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
            role: real practice in the right order (portfolio, design exercises, behavioural), a guided case-study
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
