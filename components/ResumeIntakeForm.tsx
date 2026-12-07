'use client';

import { useMemo, useState } from 'react';
import type { RewrittenResume } from '@/lib/ai';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';
import LoadingBar from '@/components/LoadingBar';
import StableButtonLabel from '@/components/StableButtonLabel';
import ResumeSheetPreview from '@/components/ResumeSheetPreview';
import { REWRITE_STAGES, REWRITE_STAGE_ICONS } from '@/lib/aiLoadingStages';
import { PlusIcon, TrashIcon, SparkIcon, DownloadIcon, EditIcon, CheckIcon } from '@/components/icons';

interface EducationRow {
  key: string;
  degree: string;
  school: string;
  year: string;
}
interface ProjectRow {
  key: string;
  name: string;
  tech: string;
  description: string;
}
interface WorkRow {
  key: string;
  company: string;
  role: string;
  dates: string;
  description: string;
}

let rowCounter = 0;
function newKey(): string {
  rowCounter += 1;
  return `row-${rowCounter}`;
}

const fieldClass =
  'w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none focus:border-primary';

/**
 * Guided "No Resume" intake — a step-by-step alternative to file upload for
 * candidates with no existing resume (freshers, career switchers). Base
 * generation is ALWAYS FREE (app/api/resume/from-intake/route.ts never
 * spends a credit) and can be regenerated as many times as the candidate
 * edits their answers — `resumeId` is retained across regenerations so the
 * server updates the same `resumes` row in place instead of cluttering the
 * list. Reuses the same panel/readout/chip styling conventions as
 * components/roadmap/RoadmapOnboarding.tsx.
 *
 * Layout: on desktop, the form sits left and a live Classic-template preview
 * (ResumeSheetPreview) sits right — updated from the raw, un-AI'd form
 * answers before the first generation, then from the actual generated
 * content once it exists. On mobile the preview column is hidden entirely
 * while filling the form (no room for it) and only appears, inline, once a
 * draft has actually been generated.
 */
export default function ResumeIntakeForm({
  onDone,
  onCancel,
}: {
  /** Called once the candidate accepts a draft — parent adopts it exactly like a fresh upload. */
  onDone: (row: { id: string; filename: string }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [targetHeadline, setTargetHeadline] = useState('');
  const [education, setEducation] = useState<EducationRow[]>([{ key: newKey(), degree: '', school: '', year: '' }]);
  const [projects, setProjects] = useState<ProjectRow[]>([{ key: newKey(), name: '', tech: '', description: '' }]);
  const [work, setWork] = useState<WorkRow[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [achievementInput, setAchievementInput] = useState('');
  const [achievements, setAchievements] = useState<string[]>([]);

  const [resumeId, setResumeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ kind: ErrorModalKind; detail?: string | null } | null>(null);
  const [pendingResult, setPendingResult] = useState<{ id: string; filename: string; resume: RewrittenResume } | null>(
    null
  );
  const [reviewResult, setReviewResult] = useState<{ id: string; filename: string; resume: RewrittenResume } | null>(
    null
  );

  // Live, un-AI'd mirror of the raw form fields, straight into the
  // RewrittenResume shape — powers the desktop preview column BEFORE the
  // first "Generate my resume" (and again after "Edit answers &
  // regenerate", once reviewResult is cleared and the form is stale
  // relative to the last generated draft). Never sent to the server —
  // app/api/resume/from-intake/route.ts always re-derives the real,
  // AI-written content from the same raw answers.
  const draftPreview = useMemo<RewrittenResume>(
    () => ({
      name: name.trim() || 'Your Name',
      contact: contact.trim(),
      headline: targetHeadline.trim(),
      summary: '',
      skills: skills.length > 0 ? [{ category: 'Skills', items: skills }] : [],
      experience: work
        .filter((w) => w.company.trim() || w.role.trim())
        .map((w) => ({ company: w.company, role: w.role, dates: w.dates, bullets: w.description.trim() ? [w.description.trim()] : [] })),
      projects: projects
        .filter((p) => p.name.trim() || p.description.trim())
        .map((p) => ({ name: p.name, tech: p.tech, bullets: p.description.trim() ? [p.description.trim()] : [] })),
      education: education
        .filter((e) => e.degree.trim() || e.school.trim())
        .map((e) => ({ degree: e.degree, school: e.school, year: e.year })),
      certifications: [],
      achievements,
      other_sections: [],
    }),
    [name, contact, targetHeadline, education, projects, work, skills, achievements]
  );
  const previewResume = reviewResult?.resume ?? draftPreview;

  function addChip(value: string, list: string[], setList: (l: string[]) => void, clear: () => void) {
    const v = value.trim().replace(/,+$/, '');
    if (!v) return;
    if (!list.includes(v)) setList([...list, v]);
    clear();
  }

  async function submit() {
    const hasContent = education.some((e) => e.degree.trim() || e.school.trim()) || projects.some((p) => p.name.trim() && p.description.trim()) || skills.length > 0;
    if (!name.trim() || !contact.trim()) {
      setError('Add your name and at least one way to reach you.');
      return;
    }
    if (!hasContent) {
      setError('Add at least some education, a project, or a few skills.');
      return;
    }
    setError(null);
    setBusy(true);
    setPendingResult(null);
    try {
      const res = await fetch('/api/resume/from-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume_id: resumeId ?? undefined,
          name: name.trim(),
          contact: contact.trim(),
          targetHeadline: targetHeadline.trim() || undefined,
          education: education.filter((e) => e.degree.trim() || e.school.trim()),
          projects: projects.filter((p) => p.name.trim() && p.description.trim()),
          work: work.filter((w) => w.company.trim() && w.role.trim()),
          skills,
          achievements,
        }),
      });
      // A killed/timed-out function or network hiccup can return a non-JSON
      // body — never let that throw uncaught, or `busy` never clears.
      const data = await res.json().catch(() => null);
      if (res.status === 429) {
        setModal({ kind: 'generic', detail: data?.message ?? 'Too many requests — wait a bit and try again.' });
        setBusy(false);
        return;
      }
      if (!res.ok || !data) {
        setModal({ kind: 'server', detail: data?.error ?? null });
        setBusy(false);
        return;
      }
      setResumeId(data.id);
      // Leave `busy` set — LoadingBar's success flash calls its own onDone
      // below, which is what actually clears busy and shows the review step.
      setPendingResult({ id: data.id, filename: data.filename, resume: data.resume });
    } catch {
      setModal({ kind: 'server' });
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      {/* min-w-0: a grid item's default min-width is its content's
          min-content size — without this, the sheet preview's fixed
          794px-wide inner div (ResumeSheetPreview) would force this whole
          column (and the grid track) wider than the viewport on mobile,
          the classic CSS Grid "blowout" bug. */}
      <div className="min-w-0">
        <ErrorModal open={!!modal} kind={modal?.kind ?? 'server'} detail={modal?.detail} onClose={() => setModal(null)} />

        {reviewResult ? (
          <section className="panel p-6">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-9 w-9 flex-none place-items-center rounded-lg bg-success-soft text-success">
                <CheckIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-ink">Your draft resume is ready</h2>
                <p className="mt-1 text-sm text-slate">
                  Free, and you can regenerate as many times as you like — edit your answers and generate again
                  before using it.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onDone({ id: reviewResult.id, filename: reviewResult.filename })}
                className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
              >
                <CheckIcon className="h-4 w-4" />
                Use this resume
              </button>
              <button
                onClick={() => setReviewResult(null)}
                className="flex items-center gap-2 rounded-lg border border-hairline px-4 py-2.5 text-sm text-slate hover:border-primary hover:text-primary"
              >
                <EditIcon className="h-4 w-4" />
                Edit answers &amp; regenerate
              </button>
              <a
                href={`/api/resume/export?resume_id=${reviewResult.id}&template=classic&format=docx`}
                className="flex items-center gap-2 rounded-lg border border-hairline px-4 py-2.5 text-sm text-slate hover:border-primary hover:text-primary"
              >
                <DownloadIcon className="h-4 w-4" />
                Download DOCX
              </a>
            </div>
            {/* Desktop already shows this live in the sticky right column —
                on mobile that column is hidden entirely until a draft
                actually exists, so it appears here instead, inline. */}
            <div className="mt-5 lg:hidden">
              <ResumeSheetPreview resume={reviewResult.resume} template="classic" />
            </div>
          </section>
        ) : (
          <section className="panel p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">Build your resume from scratch</h2>
                <p className="mt-1 text-sm text-slate">
                  No file needed — answer a few questions and we&apos;ll write proper resume bullets from them.
                  Always free.
                </p>
              </div>
              <button onClick={onCancel} className="flex-none text-xs text-mist hover:text-slate">
                Upload a file instead
              </button>
            </div>

            <p className="readout mt-5 text-mist">Your name</p>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className={`mt-2 ${fieldClass}`} />

            <p className="readout mt-4 text-mist">Contact</p>
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email | Phone | City | LinkedIn"
              className={`mt-2 ${fieldClass}`}
            />

            <p className="readout mt-4 text-mist">Target role (optional)</p>
            <input
              value={targetHeadline}
              onChange={(e) => setTargetHeadline(e.target.value)}
              placeholder="e.g. Aspiring Backend Engineer"
              className={`mt-2 ${fieldClass}`}
            />

            <p className="readout mt-6 text-mist">Education</p>
            <div className="mt-2 space-y-3">
              {education.map((row, i) => (
                <div key={row.key} className="grid gap-2 sm:grid-cols-[1fr_1fr_100px_auto]">
                  <input
                    value={row.degree}
                    onChange={(e) => setEducation((l) => l.map((r, idx) => (idx === i ? { ...r, degree: e.target.value } : r)))}
                    placeholder="Degree, e.g. B.Tech Computer Science"
                    className={fieldClass}
                  />
                  <input
                    value={row.school}
                    onChange={(e) => setEducation((l) => l.map((r, idx) => (idx === i ? { ...r, school: e.target.value } : r)))}
                    placeholder="School / college"
                    className={fieldClass}
                  />
                  <input
                    value={row.year}
                    onChange={(e) => setEducation((l) => l.map((r, idx) => (idx === i ? { ...r, year: e.target.value } : r)))}
                    placeholder="Year"
                    className={fieldClass}
                  />
                  <button
                    onClick={() => setEducation((l) => l.filter((_, idx) => idx !== i))}
                    className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-hairline text-mist hover:border-danger hover:text-danger"
                    aria-label="Remove education entry"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => setEducation((l) => [...l, { key: newKey(), degree: '', school: '', year: '' }])}
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary-dark"
            >
              <PlusIcon className="h-3.5 w-3.5" /> Add education
            </button>

            <p className="readout mt-6 text-mist">Projects</p>
            <div className="mt-2 space-y-3">
              {projects.map((row, i) => (
                <div key={row.key} className="rounded-lg border border-hairline p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_1fr]">
                    <input
                      value={row.name}
                      onChange={(e) => setProjects((l) => l.map((r, idx) => (idx === i ? { ...r, name: e.target.value } : r)))}
                      placeholder="Project name"
                      className={fieldClass}
                    />
                    <input
                      value={row.tech}
                      onChange={(e) => setProjects((l) => l.map((r, idx) => (idx === i ? { ...r, tech: e.target.value } : r)))}
                      placeholder="Tech used (optional)"
                      className={fieldClass}
                    />
                  </div>
                  <textarea
                    value={row.description}
                    onChange={(e) => setProjects((l) => l.map((r, idx) => (idx === i ? { ...r, description: e.target.value } : r)))}
                    placeholder="What did you build and what did it do? Raw notes are fine — we'll turn this into proper bullets."
                    rows={2}
                    className={`mt-2 ${fieldClass}`}
                  />
                  <button
                    onClick={() => setProjects((l) => l.filter((_, idx) => idx !== i))}
                    className="mt-2 flex items-center gap-1.5 text-xs text-mist hover:text-danger"
                  >
                    <TrashIcon className="h-3.5 w-3.5" /> Remove project
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => setProjects((l) => [...l, { key: newKey(), name: '', tech: '', description: '' }])}
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary-dark"
            >
              <PlusIcon className="h-3.5 w-3.5" /> Add project
            </button>

            <p className="readout mt-6 text-mist">Work / internships (optional)</p>
            <div className="mt-2 space-y-3">
              {work.map((row, i) => (
                <div key={row.key} className="rounded-lg border border-hairline p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_1fr_120px]">
                    <input
                      value={row.company}
                      onChange={(e) => setWork((l) => l.map((r, idx) => (idx === i ? { ...r, company: e.target.value } : r)))}
                      placeholder="Company"
                      className={fieldClass}
                    />
                    <input
                      value={row.role}
                      onChange={(e) => setWork((l) => l.map((r, idx) => (idx === i ? { ...r, role: e.target.value } : r)))}
                      placeholder="Role"
                      className={fieldClass}
                    />
                    <input
                      value={row.dates}
                      onChange={(e) => setWork((l) => l.map((r, idx) => (idx === i ? { ...r, dates: e.target.value } : r)))}
                      placeholder="Dates"
                      className={fieldClass}
                    />
                  </div>
                  <textarea
                    value={row.description}
                    onChange={(e) => setWork((l) => l.map((r, idx) => (idx === i ? { ...r, description: e.target.value } : r)))}
                    placeholder="What did you actually do there? Raw notes are fine."
                    rows={2}
                    className={`mt-2 ${fieldClass}`}
                  />
                  <button
                    onClick={() => setWork((l) => l.filter((_, idx) => idx !== i))}
                    className="mt-2 flex items-center gap-1.5 text-xs text-mist hover:text-danger"
                  >
                    <TrashIcon className="h-3.5 w-3.5" /> Remove entry
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => setWork((l) => [...l, { key: newKey(), company: '', role: '', dates: '', description: '' }])}
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary-dark"
            >
              <PlusIcon className="h-3.5 w-3.5" /> Add work / internship
            </button>

            <p className="readout mt-6 text-mist">Skills</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {skills.map((s) => (
                <span key={s} className="flex items-center gap-1.5 rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs text-primary">
                  {s}
                  <button onClick={() => setSkills((l) => l.filter((x) => x !== s))} aria-label={`Remove ${s}`}>
                    ×
                  </button>
                </span>
              ))}
            </div>
            <input
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addChip(skillInput, skills, setSkills, () => setSkillInput(''));
                }
              }}
              onBlur={() => addChip(skillInput, skills, setSkills, () => setSkillInput(''))}
              placeholder="Type a skill and press Enter — e.g. Python, React, SQL"
              className={`mt-2 ${fieldClass}`}
            />

            <p className="readout mt-6 text-mist">Achievements</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {achievements.map((a) => (
                <span key={a} className="flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1 text-xs text-slate">
                  {a}
                  <button onClick={() => setAchievements((l) => l.filter((x) => x !== a))} aria-label={`Remove ${a}`}>
                    ×
                  </button>
                </span>
              ))}
            </div>
            <input
              value={achievementInput}
              onChange={(e) => setAchievementInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addChip(achievementInput, achievements, setAchievements, () => setAchievementInput(''));
                }
              }}
              onBlur={() => addChip(achievementInput, achievements, setAchievements, () => setAchievementInput(''))}
              placeholder="Type an award/achievement and press Enter"
              className={`mt-2 ${fieldClass}`}
            />

            {error && <p className="mt-4 text-sm text-danger">{error}</p>}
            <div className="mt-6 flex w-fit max-w-full flex-col gap-2">
              <button
                onClick={submit}
                disabled={busy}
                className="flex items-center gap-2 self-start rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
              >
                <SparkIcon className="h-4 w-4" />
                <StableButtonLabel
                  current={busy ? 'Writing your resume…' : resumeId ? 'Regenerate my resume' : 'Generate my resume'}
                  variants={['Writing your resume…', 'Regenerate my resume', 'Generate my resume']}
                />
              </button>
              {busy && (
                <LoadingBar
                  stages={REWRITE_STAGES}
                  icons={REWRITE_STAGE_ICONS}
                  complete={!!pendingResult}
                  onDone={() => {
                    const result = pendingResult;
                    setBusy(false);
                    if (result) setReviewResult(result);
                  }}
                />
              )}
            </div>
            {!busy && <p className="mt-2 text-xs text-mist">Free, unlimited — regenerate as many times as you like.</p>}
          </section>
        )}
      </div>

      {/* Desktop only — mobile shows the preview inline, after generation (above). min-w-0: same grid-blowout guard as the left column. */}
      <div className="hidden min-w-0 lg:sticky lg:top-6 lg:block">
        <p className="readout mb-2 text-mist">Live preview — Classic template</p>
        <ResumeSheetPreview resume={previewResume} template="classic" />
      </div>
    </div>
  );
}
