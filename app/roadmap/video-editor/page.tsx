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
  RouteIcon,
  SparkIcon,
  ZapIcon,
  ImageIcon,
  SparkleIcon,
  GlobeIcon,
  ListIcon,
  TrophyIcon,
  RocketIcon,
  CheckIcon,
} from '@/components/icons';

/**
 * Public "How to become a Video Editor" learning roadmap.
 *
 * Video Editor is in the product catalog (lib/roadmap/roles.ts) and was flipped
 * to PUBLISHED_CATALOG_SLUGS on 2026-07-29 after its soak period, so this page
 * ends with the standard Interview Ready signup bridge, same as every published
 * catalog role.
 *
 * Content hand-authored directly in this file; the shared <RoadmapDiagram>
 * supplies only the node-graph/sidebar visual chrome. Zero Supabase/AI calls.
 * Prose follows the house style (no AI writing tics, sparing em-dashes).
 */
const SLUG = 'video-editor';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Become a Video Editor: Complete 2026 Roadmap | Careermaxxing',
  description:
    'A complete, hand-authored roadmap for becoming a video editor: storytelling and the language of editing, editing software, cutting and pacing, sound, colour, motion graphics, effects, delivery, workflow, portfolio, and AI tools. Foundational to advanced, free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Foundations: the language of editing',
    icon: <BookIcon className={iconClass} />,
    summary:
      'Editing is storytelling with footage. It’s more than cutting clips together. The craft is old and the principles are stable, so start with why an edit works before learning any software.',
    points: [
      {
        label: 'What editing does',
        text: 'Shaping raw footage into a story with a clear rhythm, emotion, and point, which is the real job under all the tools.',
      },
      {
        label: 'The cut',
        text: 'Why and when to cut, and how a cut controls attention, energy, and meaning.',
      },
      {
        label: 'Pacing & rhythm',
        text: 'How the speed and timing of cuts create feeling, from calm and slow to fast and tense.',
      },
      {
        label: 'Continuity',
        text: 'Keeping action, screen direction, and eyelines consistent so cuts feel invisible rather than jarring.',
      },
    ],
    callout:
      'Software changes every few years; the principles of a good cut do not. Editors who understand story and rhythm stay valuable no matter which program is popular.',
    chips: ['Storytelling', 'The cut', 'Pacing', 'Rhythm', 'Continuity'],
  },
  {
    step: '02',
    title: 'Editing software & the timeline',
    icon: <TuneIcon className={iconClass} />,
    summary:
      'You need real fluency in an editing program. Learn one deeply, since the concepts (timeline, tracks, tools) carry across all of them.',
    points: [
      {
        label: 'A non-linear editor',
        text: 'Getting fast in one program. Premiere Pro, DaVinci Resolve, and Final Cut Pro are the common professional choices.',
      },
      {
        label: 'The timeline',
        text: 'Tracks, clips, and how to assemble, trim, and rearrange footage efficiently.',
      },
      {
        label: 'Core tools & shortcuts',
        text: 'Working with the keyboard so editing feels fast and fluid rather than a fight with the mouse.',
      },
      {
        label: 'Media management',
        text: 'Importing, organising, and keeping projects tidy so you can find anything and never lose work.',
      },
    ],
    chips: ['Premiere / Resolve / Final Cut', 'Timeline', 'Trimming', 'Shortcuts', 'Media management'],
  },
  {
    step: '03',
    title: 'Cutting & pacing in practice',
    icon: <RouteIcon className={iconClass} />,
    summary:
      'The core of the craft is the edit itself: choosing shots and shaping them into a sequence that flows. This is where an editor’s taste shows.',
    points: [
      {
        label: 'Assembly to fine cut',
        text: 'Moving from a rough assembly of the best takes to a tight, deliberate fine cut.',
      },
      {
        label: 'Choosing the right shot',
        text: 'Picking the take and framing that serves the moment, and cutting what doesn’t earn its place.',
      },
      {
        label: 'J and L cuts',
        text: 'Overlapping picture and sound so transitions feel smooth and natural, a staple of polished editing.',
      },
      {
        label: 'Killing your darlings',
        text: 'Cutting footage you love when it slows the story, because a tighter edit almost always plays better.',
      },
    ],
    callout:
      'Most beginner edits are too long. Learning to cut ruthlessly, and to trust that less footage often tells the story better, is a real turning point.',
    chips: ['Assembly', 'Fine cut', 'Shot selection', 'J & L cuts', 'Tightening'],
  },
  {
    step: '04',
    title: 'Storytelling & structure',
    icon: <SparkIcon className={iconClass} />,
    summary:
      'Every video has a job, whether that’s to inform, sell, or move people. Structuring the edit around that goal is what makes it land.',
    points: [
      {
        label: 'Structure',
        text: 'Giving a piece a clear beginning, middle, and end, or the hook-and-payoff shape that short form needs.',
      },
      {
        label: 'Hooks & retention',
        text: 'Earning attention in the first seconds and holding it, which matters enormously online.',
      },
      {
        label: 'Matching edit to purpose',
        text: 'Editing a wedding film, an ad, and a tutorial very differently, because each has a different aim.',
      },
      {
        label: 'Emotion',
        text: 'Using footage, music, and timing together to make an audience feel something, not only see something.',
      },
    ],
    chips: ['Structure', 'Hooks', 'Retention', 'Narrative', 'Emotion'],
  },
  {
    step: '05',
    title: 'Sound & audio',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'Audio is half the experience, and often the half beginners neglect. Clean, well-mixed sound is one of the fastest ways to make an edit feel professional.',
    points: [
      {
        label: 'Dialogue & clarity',
        text: 'Making voices clear and consistent, since bad audio ruins an otherwise good edit faster than bad picture.',
      },
      {
        label: 'Music',
        text: 'Choosing and timing music to support the mood and pace, and cutting to the beat where it helps.',
      },
      {
        label: 'Sound design',
        text: 'Adding effects and ambience that make a scene feel real and immersive.',
      },
      {
        label: 'Mixing & levels',
        text: 'Balancing dialogue, music, and effects so nothing fights, and hitting sensible loudness for the platform.',
      },
    ],
    callout:
      'Audiences forgive imperfect visuals far more readily than bad sound. Time spent on audio pays back more than almost anything else in an edit.',
    chips: ['Dialogue', 'Music', 'Sound design', 'Mixing', 'Levels'],
  },
  {
    step: '06',
    title: 'Colour',
    icon: <ImageIcon className={iconClass} />,
    summary:
      'Colour sets mood and makes footage look intentional. Correction fixes problems; grading gives a piece its look.',
    points: [
      {
        label: 'Colour correction',
        text: 'Fixing exposure and white balance so footage looks right and shots match each other.',
      },
      {
        label: 'Colour grading',
        text: 'Giving a piece a deliberate look and mood, from warm and nostalgic to cold and tense.',
      },
      {
        label: 'Matching shots',
        text: 'Making footage from different cameras or takes feel like one consistent piece.',
      },
      {
        label: 'Scopes over guesswork',
        text: 'Reading scopes rather than trusting your monitor alone, so colour holds up on other screens.',
      },
    ],
    chips: ['Correction', 'Grading', 'Shot matching', 'LUTs', 'Scopes'],
  },
  {
    step: '07',
    title: 'Motion graphics & titles',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'Text and simple animation make videos clear and polished. You don’t need to be a full motion designer, but basic graphics skills widen the work you can take on.',
    points: [
      {
        label: 'Titles & text',
        text: 'Clean titles, lower thirds, and captions that read well and match the style of the piece.',
      },
      {
        label: 'Basic animation',
        text: 'Keyframes and simple motion so elements move smoothly rather than snapping in and out.',
      },
      {
        label: 'A motion tool',
        text: 'Familiarity with a motion graphics program (After Effects and its peers) for anything beyond the basics.',
      },
      {
        label: 'Restraint',
        text: 'Knowing when graphics help and when they distract, since clean and simple usually wins.',
      },
    ],
    chips: ['Titles', 'Lower thirds', 'Keyframes', 'After Effects', 'Captions'],
  },
  {
    step: '08',
    title: 'Effects & compositing',
    icon: <ZapIcon className={iconClass} />,
    summary:
      'Beyond the cut, effects let you fix, enhance, and create. A working grasp of the common techniques rounds out your toolkit.',
    points: [
      {
        label: 'Transitions',
        text: 'Using transitions with purpose, since most edits need only a cut and the occasional deliberate effect.',
      },
      {
        label: 'Green screen & keying',
        text: 'Removing a background cleanly and placing a subject into a new scene.',
      },
      {
        label: 'Speed & time',
        text: 'Slow motion, speed ramps, and time remapping used to control energy and emphasis.',
      },
      {
        label: 'Cleanup',
        text: 'Basic fixes like stabilisation and removing unwanted objects to rescue otherwise good footage.',
      },
    ],
    chips: ['Transitions', 'Keying', 'Speed ramps', 'Stabilisation', 'Cleanup'],
  },
  {
    step: '09',
    title: 'Formats, delivery & platforms',
    icon: <GlobeIcon className={iconClass} />,
    summary:
      'A great edit still has to reach the audience in the right shape. Understanding formats and delivery avoids the mistakes that ruin an export.',
    points: [
      {
        label: 'Resolution & aspect ratio',
        text: 'Editing for the platform, including vertical for short form and wide for cinema and most long form.',
      },
      {
        label: 'Codecs & export settings',
        text: 'Exporting at the right quality and file size, and knowing why the wrong settings cause problems.',
      },
      {
        label: 'Platform specs',
        text: 'Meeting the length, size, and format each platform expects so your work looks its best there.',
      },
      {
        label: 'Short form vs long form',
        text: 'Editing to the very different rhythms of a short clip and a long piece.',
      },
    ],
    chips: ['Aspect ratios', 'Codecs', 'Export settings', 'Platform specs', 'Short vs long form'],
  },
  {
    step: '10',
    title: 'Workflow & working with clients',
    icon: <ListIcon className={iconClass} />,
    summary:
      'Professional editing is as much about process as artistry. A reliable workflow lets you deliver good work on time, again and again.',
    points: [
      {
        label: 'Organised projects',
        text: 'Labelling, folder structure, and proxies so large projects stay fast and manageable.',
      },
      {
        label: 'Backups',
        text: 'Protecting footage and projects, because losing an edit is a career-defining mistake to avoid.',
      },
      {
        label: 'Working with feedback',
        text: 'Handling revisions and client notes calmly, and turning vague feedback into concrete changes.',
      },
      {
        label: 'Meeting deadlines',
        text: 'Estimating time honestly and delivering when you said you would, which clients remember.',
      },
    ],
    chips: ['Project organisation', 'Proxies', 'Backups', 'Revisions', 'Deadlines'],
  },
  {
    step: '11',
    title: 'Portfolio & finding work',
    icon: <TrophyIcon className={iconClass} />,
    summary:
      'In editing, your reel is your resume. Building a strong body of work and getting it in front of the right people is how you build the career.',
    points: [
      {
        label: 'A showreel',
        text: 'A short, sharp reel of your best moments that shows range and taste, with the weakest work cut out.',
      },
      {
        label: 'Full pieces',
        text: 'A few complete edits that prove you can carry a project, not only cut a flashy montage.',
      },
      {
        label: 'A niche',
        text: 'Leaning into a style or genre you’re good at, since specialists are easier to hire and remember.',
      },
      {
        label: 'Finding clients',
        text: 'Freelancing, studios, in-house roles, and how editors actually get paid, plus pricing your time.',
      },
    ],
    callout:
      'A short reel of strong work beats a long one padded with mediocre clips. Editors are hired on their best few minutes, so cut the rest.',
    chips: ['Showreel', 'Full pieces', 'Niche', 'Clients', 'Pricing'],
  },
  {
    step: '12',
    title: 'AI & the modern editor',
    icon: <SparkleIcon className={iconClass} />,
    summary:
      'AI is changing parts of the editing workflow. Used well it removes tedious work; it doesn’t replace the taste and storytelling that make an edit good.',
    points: [
      {
        label: 'AI in the workflow',
        text: 'Using AI for transcription, rough cuts, captions, and cleanup to save hours on the mechanical parts.',
      },
      {
        label: 'Generative tools',
        text: 'Awareness of AI-generated footage, voices, and effects, and where they help versus where they fall short.',
      },
      {
        label: 'Judgement stays human',
        text: 'AI can suggest a cut, but deciding what tells the story best is still the editor’s call.',
      },
    ],
    callout:
      'AI speeds up the boring parts of editing. It can’t do story, timing, or taste, so those are the skills worth building.',
    chips: ['AI editing tools', 'Transcription', 'Generative media', 'Editorial judgement'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need expensive equipment to start editing?',
    a: 'Less than people think. A reasonably capable computer and one editing program are enough to learn the craft, and free tools like DaVinci Resolve are fully professional. Skill with story, pacing, and sound matters far more than gear, especially early on.',
  },
  {
    q: 'Which editing software should I learn?',
    a: 'Learn one deeply rather than dabbling in several. Premiere Pro, DaVinci Resolve, and Final Cut Pro are all widely used and share the same concepts, so the skills transfer. Pick one that fits your budget and the work you want, get fast in it, and add others later if a job needs them.',
  },
  {
    q: 'Do I need a degree to become a video editor?',
    a: 'No. This is one of the most portfolio-driven fields, so a strong reel and real projects carry far more weight than a qualification. Many working editors are self-taught. What you can show you’ve made is what gets you hired.',
  },
  {
    q: 'How long does it take to become a video editor?',
    a: 'You can learn the basics of an editor in weeks, but real taste and speed take months to years of editing. It depends far more on how much you cut and how honestly you review your own work than on the calendar.',
  },
  {
    q: 'Will AI replace video editors?',
    a: 'It’s changing the work rather than removing it. AI automates tedious tasks like transcription and rough assembly, which frees editors to focus on story, rhythm, and taste, the parts it can’t do well. Editors who use AI to work faster have an edge; judgement still decides whether an edit is good.',
  },
  {
    q: 'Do I need to master every topic on this roadmap?',
    a: 'No. Storytelling, cutting, and sound are the core. Colour, motion graphics, and effects you deepen as your work demands, and many editors specialise in a particular style or genre rather than doing everything.',
  },
];

export default function VideoEditorRoadmapPage() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roles
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">How to become a Video Editor</h1>
        <p className="mt-4 max-w-2xl text-slate">
          The skills video editors use on the job, from storytelling and the craft of
          the cut through software, sound, colour, motion graphics, effects, delivery, workflow, portfolio, and AI.
          Start at the top and work down, basics first. Free to read, no
          signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          tap a step on the map to open its details, skill pills, and guidance in a side panel. Work down the spine in order; each stage assumes the ones above it. Editing is learned by
          editing, so cut real footage as you go, because taste and speed only come from reps.
        </div>

        <RoadmapDiagram nodes={NODES} />

        {/* Build a project — the capstone message. */}
        <div className="panel mt-12 p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">
              <RocketIcon className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-semibold text-navy">Cut real projects and build a reel</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate">
            You learn editing by finishing edits. A handful of complete, polished pieces is both how you
            learn the craft and how you get hired, since editors are judged on what they’ve actually made.
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {[
              'Edit the same footage two ways, one calm and one energetic, to feel how pacing and music change everything.',
              'Cut a short piece for a real purpose (a promo, a highlight video, a tutorial) and finish it properly with sound and colour.',
              'Offer to edit for a small creator or local business to practise real deadlines and client feedback.',
              'Build a short showreel from your best moments, and be ruthless about cutting anything that isn’t strong.',
            ].map((idea) => (
              <li key={idea} className="flex gap-2 text-sm leading-relaxed text-slate">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-primary" />
                <span>{idea}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs leading-relaxed text-ink">
            Publish your work and keep the reel short and strong. One minute of your best editing opens more doors
            than ten minutes of average clips.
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
            role: real practice in the right order (editing craft, storytelling and structure, technical workflow, client communication and portfolio), a guided Build-a-Project track alongside it, and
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
