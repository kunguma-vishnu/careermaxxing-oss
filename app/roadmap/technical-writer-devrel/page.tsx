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
  RouteIcon,
  GithubIcon,
  FileIcon,
  ListIcon,
  TuneIcon,
  UserIcon,
  SparkIcon,
  TrophyIcon,
  GaugeIcon,
  SparkleIcon,
  RocketIcon,
  CheckIcon,
} from '@/components/icons';

/**
 * Public "How to become a Technical Writer / Developer Advocate" learning
 * roadmap. These are related-but-distinct roles; the content is explicit about
 * where they overlap (writing, docs, understanding a technical product) and
 * where they diverge (docs/precision focus vs community/advocacy/code-sample
 * focus).
 *
 * Technical Writer / Developer Advocate is in the product catalog
 * (lib/roadmap/roles.ts) and was flipped to PUBLISHED_CATALOG_SLUGS on 2026-07-29
 * after its soak period, so this page ends with the standard Interview Ready
 * signup bridge, same as every published catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'technical-writer-devrel';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Technical Writer / Developer Advocate: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for technical writing and developer advocacy: how the two roles overlap and differ, technical literacy, writing clearly, documentation types, tooling, developer empathy, code samples, community and advocacy, content and talks, feedback loops, and AI. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Two related roles: how they overlap and differ',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Technical writing and developer advocacy are close cousins, and this roadmap covers both. They share a foundation but pull in different directions, so it helps to be clear about which you’re aiming for.',
    points: [
      {
        label: 'What they share',
        text: 'Both explain technical products clearly to a technical audience, and both need real writing skill and a real understanding of the technology.',
      },
      {
        label: 'The technical writer',
        text: 'Centres on documentation: accurate, well-structured, maintainable writing that helps people use a product. Precision and clarity are the craft.',
      },
      {
        label: 'The developer advocate',
        text: 'Centres on community and advocacy: talks, demos, code samples, and being a two-way bridge between developers and the product team. Reach and relationships are the craft.',
      },
      {
        label: 'A spectrum, not a wall',
        text: 'Many people do a mix, and one can lead to the other. Later steps here note which role each skill leans toward.',
      },
    ],
    callout:
      'A quick way to tell them apart: a technical writer is judged mostly on how good the documentation is, while a developer advocate is judged mostly on developer trust, adoption, and community. The overlap is real, but the focus is different.',
    chips: ['Technical writing', 'Developer advocacy', 'Overlap', 'Where they differ'],
  },
  {
    step: '02',
    title: 'Technical literacy',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'You can’t explain what you don’t understand. Both roles need enough technical depth to use a product like the audience does and to speak credibly to developers.',
    points: [
      {
        label: 'Understanding the product',
        text: 'Learning a technical product deeply enough to use it, hit its rough edges, and explain it honestly.',
      },
      {
        label: 'Reading and writing code',
        text: 'Enough programming to follow code, run examples, and write working samples, which matters more for advocacy.',
      },
      {
        label: 'How software fits together',
        text: 'APIs, the command line, and how developers actually work, so your explanations match their reality.',
      },
      {
        label: 'Learning fast',
        text: 'Getting up to speed on new tools quickly, since both roles constantly meet unfamiliar technology.',
      },
    ],
    chips: ['Product depth', 'Reading code', 'APIs & CLI', 'Developer workflows', 'Fast learning'],
  },
  {
    step: '03',
    title: 'Writing clearly',
    icon: <FileIcon className={iconClass} />,
    summary:
      'Clear writing is the shared core skill, and it is harder than it looks. Both roles live or die on the ability to make complex things simple without making them wrong.',
    points: [
      {
        label: 'Clarity and structure',
        text: 'Writing so a reader gets it in one pass, with structure that lets them find what they need.',
      },
      {
        label: 'Audience awareness',
        text: 'Writing for the reader’s actual level, from a first-time user to an expert, rather than for yourself.',
      },
      {
        label: 'Simple, not dumbed down',
        text: 'Removing jargon and fluff while keeping the technical content accurate and complete.',
      },
      {
        label: 'Editing',
        text: 'Cutting and rewriting, since strong writing is mostly good editing.',
      },
    ],
    callout:
      'The hardest part of technical writing is making something simple without making it false. Clear, accurate, honest writing is a real skill that takes practice, whichever role you pursue.',
    chips: ['Clarity', 'Structure', 'Audience', 'Plain language', 'Editing'],
  },
  {
    step: '04',
    title: 'Documentation types & structure',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Documentation is the technical writer’s core output and a big part of advocacy too. Different jobs need different kinds of docs, and knowing which is which is a real skill.',
    points: [
      {
        label: 'The main doc types',
        text: 'Tutorials, how-to guides, reference, and explanation each serve a different need, and mixing them up frustrates readers.',
      },
      {
        label: 'Getting-started guides',
        text: 'The first experience that decides whether a developer sticks with a product or gives up.',
      },
      {
        label: 'API reference',
        text: 'Accurate, complete reference that developers can trust, often the most-used docs of all.',
      },
      {
        label: 'Information architecture',
        text: 'Organising docs so people can find what they need, which matters as much as the writing itself.',
      },
    ],
    chips: ['Tutorials', 'How-to guides', 'Reference', 'Explanation', 'Getting started', 'Doc structure'],
  },
  {
    step: '05',
    title: 'Docs tooling & docs-as-code',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'Modern documentation is built with developer tools. Comfort with docs-as-code makes a technical writer far more effective and self-sufficient.',
    points: [
      {
        label: 'Markdown & static sites',
        text: 'Writing in Markdown and publishing with documentation site generators, the common modern setup.',
      },
      {
        label: 'Git and review',
        text: 'Treating docs like code: versioned, reviewed in pull requests, and living beside the product.',
      },
      {
        label: 'Keeping docs current',
        text: 'Building habits and checks so documentation doesn’t drift out of date as the product changes.',
      },
      {
        label: 'Diagrams and screenshots',
        text: 'Using visuals well, and keeping them maintainable rather than instantly stale.',
      },
    ],
    chips: ['Markdown', 'Docs-as-code', 'Git', 'Static site generators', 'Keeping docs fresh'],
  },
  {
    step: '06',
    title: 'Developer empathy & code samples',
    icon: <GithubIcon className={iconClass} />,
    summary:
      'Great developer content comes from understanding developers. Working code samples are where that empathy becomes concrete, and they lean more toward advocacy.',
    points: [
      {
        label: 'Thinking like a developer',
        text: 'Understanding the frustrations, goals, and shortcuts of the people you serve, so your work fits how they work.',
      },
      {
        label: 'Working code samples',
        text: 'Writing examples that actually run and that a developer can copy, adapt, and trust.',
      },
      {
        label: 'Sample projects and demos',
        text: 'Building small end-to-end examples that show a product in a realistic context.',
      },
      {
        label: 'Meeting developers where they are',
        text: 'Delivering help in the formats and places developers actually look, not only a docs site.',
      },
    ],
    callout:
      'Nothing loses developer trust faster than a code sample that doesn’t run. Whether you write docs or advocate, working, tested examples are the fastest way to earn credibility.',
    chips: ['Developer empathy', 'Working samples', 'Demo projects', 'Copy-paste ready'],
  },
  {
    step: '07',
    title: 'Community & advocacy',
    icon: <UserIcon className={iconClass} />,
    summary:
      'This is the core of developer advocacy and where it differs most from technical writing. Advocacy is about relationships, reach, and being a two-way bridge.',
    points: [
      {
        label: 'Engaging a community',
        text: 'Answering questions, helping developers succeed, and building genuine relationships rather than broadcasting.',
      },
      {
        label: 'Being a two-way bridge',
        text: 'Carrying developer feedback back to the product team, which is a defining part of the advocate role.',
      },
      {
        label: 'Public speaking',
        text: 'Giving talks, demos, and workshops at meetups and conferences, a core advocacy skill writers rarely need.',
      },
      {
        label: 'Authenticity',
        text: 'Earning trust by being helpful and honest, since developers quickly tune out marketing.',
      },
    ],
    chips: ['Community', 'Two-way feedback', 'Public speaking', 'Conferences', 'Authenticity'],
  },
  {
    step: '08',
    title: 'Content beyond docs',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Both roles create content, but advocates especially work across many formats. Reaching developers means meeting them in blogs, videos, and talks, not only documentation.',
    points: [
      {
        label: 'Blog posts and tutorials',
        text: 'Writing content that teaches and draws developers in, beyond the reference docs.',
      },
      {
        label: 'Video and streams',
        text: 'Explaining and demoing on video, a format that matters more every year.',
      },
      {
        label: 'Talks and workshops',
        text: 'Turning knowledge into sessions that teach a room or a conference audience.',
      },
      {
        label: 'Choosing the format',
        text: 'Matching the format to the message and the audience, rather than defaulting to one medium.',
      },
    ],
    chips: ['Blogging', 'Video', 'Talks', 'Workshops', 'Format choice'],
  },
  {
    step: '09',
    title: 'Feedback loops & impact',
    icon: <GaugeIcon className={iconClass} />,
    summary:
      'Both roles improve the product, not only describe it. Closing the loop with the product team and showing impact is what makes the work valued.',
    points: [
      {
        label: 'Surfacing pain points',
        text: 'Noticing where developers struggle, in docs or in the product, and getting those fixed.',
      },
      {
        label: 'Improving the product',
        text: 'Feeding real developer friction back to engineering and product, since you often see it first.',
      },
      {
        label: 'Measuring impact',
        text: 'Showing how docs and advocacy affect adoption, support load, and developer satisfaction.',
      },
      {
        label: 'Working across teams',
        text: 'Partnering with product, engineering, and marketing to make developer experience better.',
      },
    ],
    chips: ['Feedback loops', 'Developer experience', 'Impact metrics', 'Cross-team work'],
  },
  {
    step: '10',
    title: 'Building a portfolio & career',
    icon: <TrophyIcon className={iconClass} />,
    summary:
      'Both roles are shown, not only claimed. A body of public work is how you demonstrate you can explain technology and reach developers.',
    points: [
      {
        label: 'A public body of work',
        text: 'Docs you’ve written, posts you’ve published, or talks you’ve given, since this work is naturally visible.',
      },
      {
        label: 'For writers',
        text: 'Sample documentation and clear writing that shows structure, accuracy, and audience awareness.',
      },
      {
        label: 'For advocates',
        text: 'Talks, videos, code samples, and community presence that show reach and developer trust.',
      },
      {
        label: 'Building in public',
        text: 'Sharing what you make and learn, which is both practice and portfolio.',
      },
    ],
    callout:
      'These roles reward people who make their work public. A single strong tutorial, doc set, or talk you can point to is worth more than a resume line, because it directly shows the skill.',
    chips: ['Public work', 'Writing samples', 'Talks & videos', 'Building in public'],
  },
  {
    step: '11',
    title: 'AI & the modern writer/advocate',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing how technical content is made and how developers find answers. Used well it speeds up drafting; the judgement, accuracy, and trust still come from you.',
    points: [
      {
        label: 'AI in the workflow',
        text: 'Using AI to draft, outline, and edit faster, while you verify every technical detail and keep the voice human.',
      },
      {
        label: 'Docs for AI consumption',
        text: 'Writing clear, structured docs, which now also helps AI assistants answer developer questions correctly.',
      },
      {
        label: 'Explaining AI products',
        text: 'Documenting and advocating for AI tools, whose non-deterministic behaviour needs careful, honest explanation.',
      },
      {
        label: 'Accuracy over speed',
        text: 'Never shipping AI-drafted technical content unchecked, since a confident wrong instruction erodes trust fast.',
      },
    ],
    callout:
      'AI can draft content quickly. It can’t reliably check accuracy, understand the audience, or earn developer trust, and those are still the core of both roles.',
    chips: ['AI drafting', 'Docs for AI', 'Explaining AI products', 'Accuracy'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What’s the difference between a technical writer and a developer advocate?',
    a: 'They overlap but focus on different things. A technical writer focuses on documentation: accurate, clear, well-structured writing that helps people use a product, and is judged mostly on the quality of the docs. A developer advocate focuses on community and advocacy: talks, demos, code samples, and carrying feedback between developers and the product team, and is judged mostly on developer trust and adoption. Both need writing skill and technical understanding, and many people move between them.',
  },
  {
    q: 'Which one should I aim for?',
    a: 'It depends on what you enjoy. If you love writing, structure, and precision, and prefer working head-down, technical writing fits well. If you love teaching in public, speaking, building demos, and engaging a community, developer advocacy is a better match. You can start in one and move toward the other, since the foundation is shared.',
  },
  {
    q: 'Do I need to be able to code?',
    a: 'Some technical ability is essential for both, but the depth differs. Technical writers need enough to understand and accurately document a product. Developer advocates generally need more hands-on coding, since writing working samples, building demos, and earning developer trust often depend on it.',
  },
  {
    q: 'Do I need a technical degree?',
    a: 'No. Both fields value demonstrated ability over credentials, and people come in from writing, support, engineering, and teaching backgrounds. A portfolio of clear docs, useful posts, or good talks matters far more than a specific degree.',
  },
  {
    q: 'How do I build a portfolio without a job in the field?',
    a: 'Make public work. Write documentation for an open-source project, publish a clear tutorial, record a short demo, or give a talk at a local meetup. This work is naturally visible, so a few strong pieces you can point to are the most convincing thing you can show.',
  },
  {
    q: 'How long does it take to get into these roles?',
    a: 'It moves as fast as your public body of work grows. Many people transition from adjacent roles like support, engineering, or writing by producing developer content where they are. Publishing useful work consistently speeds it up.',
  },
];

export default function TechnicalWriterDevRelRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">
          How to become a Technical Writer / Developer Advocate
        </h1>
        <p className="mt-4 max-w-2xl text-slate">
          A roadmap for two related roles: technical writing, centred on clear documentation, and
          developer advocacy, centred on community and reach. It covers where they overlap and where they diverge,
          from technical literacy and writing through docs, code samples, community, talks, and AI. Start at the top and work down, basics first. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. These are two related roles, so each step notes which it leans toward. Work down the spine in
          order; the early steps are shared ground, and the later ones separate the docs-focused path from the
          community-focused one.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Publish real developer content</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            Both roles are proven by public work. The most convincing thing you can do is create something that
            helps developers and put it out where people can find it.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Write a getting-started guide for a tool you like, with working, tested code samples.',
              'Improve the documentation of an open-source project and get the change merged.',
              'Record a short demo or write a clear tutorial that takes a developer from zero to a working result.',
              'Give a short talk at a local meetup, or turn one of the above into a conference-style session.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Make it public and keep the samples working. These roles hire on evidence, and one piece that clearly helped developers is the best evidence there is.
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
            role: real practice in the right order (writing craft, technical depth, docs tooling and workflow, DevRel and content strategy), a guided Build-a-Project track alongside it, and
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
