'use client';

import type { AuditResult } from '@/lib/ai';
import { AUDIT_FIELD_UNAVAILABLE } from '@/lib/auditConstants';

function scoreColor(v: number) {
  return v >= 70 ? 'text-amber' : v >= 45 ? 'text-ink' : 'text-terra';
}
function barColor(v: number) {
  return v >= 70 ? 'bg-amber' : v >= 45 ? 'bg-sage' : 'bg-terra';
}
const SEVERITY: Record<string, string> = {
  high: 'border-terra text-terra',
  medium: 'border-amber text-amber',
  low: 'border-sage text-sage',
};

/**
 * Renders a narrative string field honestly instead of blank/raw sentinel
 * text — covers both AUDIT_FIELD_UNAVAILABLE (runAudit tried, model still
 * didn't produce it) and a plain missing/empty value (a row saved before
 * this field was validated at all). See lib/ai.ts runAudit's missingFields
 * check.
 */
function textOr(value: string | undefined): string {
  if (!value || value === AUDIT_FIELD_UNAVAILABLE) return 'Not available for this analysis.';
  return value;
}

function Chips({ items, tone = 'amber' }: { items: string[]; tone?: 'amber' | 'sage' }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((k, i) => (
        <span
          key={i}
          className={`rounded border px-2.5 py-1 font-mono text-xs ${
            tone === 'amber' ? 'border-amber/50 text-amber' : 'border-hairline text-sage'
          }`}
        >
          {k}
        </span>
      ))}
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="panel p-6">
      <p className="readout mb-4 text-amber">{label}</p>
      {children}
    </section>
  );
}

export default function AuditView({ audit }: { audit: AuditResult }) {
  const p = audit.profile;
  // improvements/suggestions were never validated for presence before this
  // fix (see lib/ai.ts runAudit) — a row saved before that fix can have
  // either entirely absent. Every other object accessed unguarded below
  // (profile/scores/problems/job_matching/verdict) has always been
  // hard-validated at the whole-object level since before this change, so
  // no top-level guard is needed for those, only their individual sub-fields
  // that were never checked.
  const improvements = audit.improvements ?? { headline: '', summary: '', bullets: [], skills_section: '' };
  const suggestions = audit.suggestions ?? {
    keywords: [],
    certifications: [],
    projects: [],
    technologies: [],
    formatting: [],
  };
  return (
    <div className="flex flex-col gap-4">
      {/* STEP 1 — profile */}
      <Section label="01 / Profile">
        <div className="grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
          <p><span className="text-sage">Domain:</span> {p.domain}</p>
          <p><span className="text-sage">Level:</span> {p.level}</p>
          <p><span className="text-sage">Experience:</span> {p.years_experience}</p>
          <p><span className="text-sage">Likely salary (India):</span> <span className="font-mono text-amber">{p.salary_range_inr}</span></p>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="readout mb-2 text-sage">Strongest skills</p>
            <Chips items={p.strongest_skills ?? []} />
          </div>
          <div>
            <p className="readout mb-2 text-sage">Weakest areas</p>
            <Chips items={p.weakest_areas ?? []} tone="sage" />
          </div>
        </div>
        <p className="readout mb-2 mt-4 text-sage">Top 5 roles for you</p>
        <ol className="ml-4 list-decimal text-sm">
          {(p.top_roles ?? []).map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ol>
      </Section>

      {/* STEP 2 — scores */}
      <Section label="02 / ATS analysis">
        <div className="flex flex-col gap-3">
          {audit.scores.map((s, i) => (
            <div key={i}>
              <div className="flex items-baseline justify-between">
                <p className="text-sm">{s.name}</p>
                <span className={`font-mono text-lg font-semibold ${scoreColor(s.score)}`}>
                  {s.score}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded bg-hairline">
                <div
                  className={`h-1.5 rounded ${barColor(s.score)}`}
                  style={{ width: `${Math.max(2, Math.min(100, s.score))}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-sage">{s.reason}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* STEP 3 — problems */}
      <Section label="03 / Problems & red flags">
        <div className="flex flex-col gap-2">
          {audit.problems.map((pr, i) => (
            <div key={i} className="rounded border border-hairline bg-bg p-3">
              <div className="flex items-center gap-2">
                <span className={`rounded border px-2 py-0.5 readout ${SEVERITY[pr.severity] ?? SEVERITY.low}`}>
                  {pr.severity}
                </span>
                <span className="text-sm font-medium">{pr.issue}</span>
              </div>
              <p className="mt-1 text-xs text-sage">{pr.detail}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* STEP 4 — improvements */}
      <Section label="04 / Improvements">
        <p className="readout mb-1 text-sage">Headline</p>
        <p className="mb-4 text-sm">{textOr(improvements.headline)}</p>
        <p className="readout mb-1 text-sage">Professional summary</p>
        <p className="mb-4 whitespace-pre-wrap text-sm">{textOr(improvements.summary)}</p>
        {(improvements.bullets ?? []).length > 0 && (
          <>
            <p className="readout mb-2 text-sage">Bullet rewrites</p>
            <div className="mb-4 flex flex-col gap-3">
              {improvements.bullets.map((b, i) => (
                <div key={i} className="rounded border border-hairline bg-bg p-3 text-sm">
                  <p className="text-sage">{b.original}</p>
                  <p className="mt-1 text-amber">→ {b.improved}</p>
                </div>
              ))}
            </div>
          </>
        )}
        <p className="readout mb-1 text-sage">Skills section</p>
        <p className="mb-4 whitespace-pre-wrap font-mono text-xs">{textOr(improvements.skills_section)}</p>
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              ['Keywords to add', suggestions.keywords],
              ['Certifications to take', suggestions.certifications],
              ['Projects to build', suggestions.projects],
              ['Technologies to learn', suggestions.technologies],
              ['Formatting fixes', suggestions.formatting],
            ] as [string, string[]][]
          ).map(([label, items]) => (
            <div key={label}>
              <p className="readout mb-2 text-sage">{label}</p>
              <ul className="ml-4 list-disc text-sm text-sage">
                {(items ?? []).map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {/* STEP 5 — job matching */}
      <Section label="05 / Job matching">
        <p className="readout mb-2 text-sage">Best-fit titles</p>
        <Chips items={audit.job_matching.titles ?? []} />
        <div className="mt-4 grid gap-4 md:grid-cols-2 text-sm">
          {(
            [
              ['High-growth paths', audit.job_matching.growth_paths],
              ['Industries to target', audit.job_matching.industries],
            ] as [string, string[]][]
          ).map(([label, items]) => (
            <div key={label}>
              <p className="readout mb-2 text-sage">{label}</p>
              <ul className="ml-4 list-disc text-sage">
                {(items ?? []).map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {/* STEP 6 — verdict */}
      <Section label="06 / Final verdict">
        <p className="mb-4 text-sm leading-relaxed">{textOr(audit.verdict.brutal_feedback)}</p>
        <div className="mb-4 grid gap-4 md:grid-cols-2">
          <div className="rounded border border-terra/60 bg-bg p-3">
            <p className="readout mb-1 text-terra">Biggest weakness</p>
            <p className="text-sm">{textOr(audit.verdict.biggest_weakness)}</p>
          </div>
          <div className="rounded border border-amber/60 bg-bg p-3">
            <p className="readout mb-1 text-amber">Biggest strength</p>
            <p className="text-sm">{textOr(audit.verdict.biggest_strength)}</p>
          </div>
        </div>
        <p className="readout mb-2 text-sage">30-day roadmap</p>
        <div className="grid gap-3 md:grid-cols-2">
          {(audit.verdict.roadmap_30_day ?? []).map((w, i) => (
            <div key={i} className="rounded border border-hairline bg-bg p-3">
              <p className="readout mb-1 text-amber">{w.week}</p>
              <ul className="ml-4 list-disc text-sm text-sage">
                {(w.actions ?? []).map((a, j) => (
                  <li key={j}>{a}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
