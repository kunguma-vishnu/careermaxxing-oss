'use client';

/**
 * The 30-day Roadmap builder + display — extracted out of ProfileDashboard so
 * it can live at its own route (`/roadmap`) instead of a Profile tab. Kept as
 * a standalone component so both the Roadmap page and (indirectly, via the
 * sidebar summary card) the Profile page can share the same types.
 */
import { useState } from 'react';
import Link from 'next/link';
import type { AuditResult, RoadmapPlan } from '@/lib/ai';
import { isRoadmapPlanV2 } from '@/lib/roadmap/validate';
import { suggestedTargets } from '@/lib/data/targetCompanies';
import { MODULE_INDEX } from '@/lib/roadmap/curriculum';
import CompanyLogo from '@/components/CompanyLogo';
import ErrorModal, { type ErrorModalKind } from '@/components/ErrorModal';
import { CheckIcon, RouteIcon } from '@/components/icons';

/** Role-adaptive self-assessment: keys are human-readable area labels. */
export type SkillLevels = Record<string, string>;

export interface RoadmapContent {
  target_company: string;
  target_role?: string;
  skill_levels: SkillLevels;
  plan: RoadmapPlan;
}

export interface RoadmapState {
  paid: boolean;
  roadmap: RoadmapContent | null;
  generated_at: string | null;
  next_update_at: string | null;
  can_update: boolean;
  /** True when the stored roadmap predates the role-driven v2 architecture
   *  (or otherwise lacks roadmap_schema_version 2). Legacy roadmaps get one
   *  free regeneration that bypasses the 30-day lock — server-enforced, this
   *  flag is purely for UI messaging. */
  legacy?: boolean;
}

// Locale + time zone are pinned explicitly (not `undefined`) so the date
// strings are byte-identical between server render and client hydration —
// see the matching comment in ProfileDashboard.tsx for the full story.
const DATE_LOCALE = 'en-IN';
const DATE_TZ = 'Asia/Kolkata';

export function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString(DATE_LOCALE, { dateStyle: 'medium', timeZone: DATE_TZ });
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`panel p-6 ${className}`}>{children}</section>;
}

/** Self-assessment areas chosen by the TARGET role — not backend-only. */
function assessmentAreas(targetRole: string): string[] {
  const r = targetRole.toLowerCase();
  if (/engineer|developer|sde|sdet|programmer|software|devops|sre|data scientist|ml|architect/.test(r))
    return ['DSA (coding problems)', 'System Design (HLD)', 'Low-Level Design (LLD)', 'Behavioral interviews'];
  if (/writer|content|copy|editor|marketing|seo|social media/.test(r))
    return ['Writing samples & portfolio', 'SEO & content strategy', 'Tools & workflow (CMS, analytics)', 'Behavioral interviews'];
  if (/\bhr\b|recruit|talent|people|human resource/.test(r))
    return ['Recruitment & sourcing', 'HR operations & compliance', 'HR tools & analytics', 'Behavioral interviews'];
  if (/billing|claims|\brcm\b|medical coding|ar caller/.test(r))
    return ['Claim lifecycle & denials', 'Codes & compliance (CPT/ICD, HIPAA)', 'Billing software & payers', 'Behavioral interviews'];
  if (/support|customer|\bbpo\b|call center|service desk/.test(r))
    return ['Process & metrics (CSAT/AHT)', 'Systems & CRM tools', 'Difficult-customer scenarios', 'Behavioral interviews'];
  if (/sales|business development|account/.test(r))
    return ['Pipeline & quota story', 'Product & market knowledge', 'CRM & sales tools', 'Behavioral interviews'];
  if (/product manager|program manager|\bpm\b/.test(r))
    return ['Product sense & metrics', 'Execution & prioritization', 'Stakeholder management', 'Behavioral interviews'];
  return ['Core skills for the target role', 'Domain knowledge', 'Tools & software', 'Behavioral interviews'];
}

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

function RoadmapIntake({
  role,
  currentRole,
  currentCompany,
  existing,
  onDone,
}: {
  /** Best-fit role from the analysis — used for suggestions + prefill. */
  role: string;
  currentRole: string;
  currentCompany: string;
  existing?: { target_company: string; target_role?: string; skill_levels: SkillLevels };
  onDone: (next: RoadmapState) => void;
}) {
  const [company, setCompany] = useState(existing?.target_company ?? '');
  // Deliberately NOT prefilled from the candidate's current best-fit role —
  // the aspiring role must be an explicit choice. Prefilling it with the
  // current role was the main reason roadmaps used to default toward the
  // candidate's existing (often SWE) profession when the user didn't touch
  // the field.
  const [targetRole, setTargetRole] = useState(existing?.target_role ?? '');
  const [levels, setLevels] = useState<SkillLevels>(existing?.skill_levels ?? {});
  const [busy, setBusy] = useState(false);
  // Inline `error` is for field validation only (missing target role/company);
  // server/AI/credit failures go through the ErrorModal.
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ kind: ErrorModalKind; detail?: string | null } | null>(null);

  // Assessment areas follow the TARGET role the user typed — a content writer
  // gets writing/SEO questions, an HR gets recruitment/compliance, and so on.
  // Falls back to the candidate's current best-fit role ONLY to show sensible
  // areas before they've typed an aspiring role — never used as the actual
  // target when generating.
  const areas = assessmentAreas(targetRole || role);

  async function generate() {
    if (!targetRole.trim()) {
      setError('Tell us which role you are aspiring to.');
      return;
    }
    if (!company.trim()) {
      setError('Tell us which company you are targeting.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Only send levels for the CURRENT areas (they change when the role changes).
      const skill_levels = Object.fromEntries(areas.map((a) => [a, levels[a] ?? 'Intermediate']));
      const res = await fetch('/api/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_company: company.trim(),
          target_role: targetRole.trim(),
          skill_levels,
        }),
      });
      // A killed/timed-out function or a network hiccup can return a
      // non-JSON body — never let that throw uncaught, or `setBusy` below
      // never clears and "Building your roadmap…" is stuck forever.
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setModal(
          res.status === 402
            ? { kind: 'credits' }
            : { kind: 'server', detail: data?.error ?? null }
        );
        return;
      }
      onDone({
        paid: true,
        roadmap: data.roadmap,
        generated_at: data.generated_at,
        next_update_at: data.next_update_at,
        can_update: data.can_update,
        // A fresh POST always produces a v2 roadmap.
        legacy: false,
      });
    } catch {
      setModal({ kind: 'server' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <ErrorModal
        open={!!modal}
        kind={modal?.kind ?? 'server'}
        detail={modal?.detail}
        onClose={() => setModal(null)}
      />
      <h2 className="text-lg font-semibold text-ink">Build your personalized roadmap</h2>
      <p className="mt-1 text-sm text-slate">
        From <span className="font-medium text-ink">{currentRole}</span>
        {currentCompany ? (
          <>
            {' '}at <span className="font-medium text-ink">{currentCompany}</span>
          </>
        ) : null}{' '}
        to your next role. The 30-day plan covers exactly that gap.
      </p>

      <p className="readout mt-5 text-mist">Target role</p>
      <input
        value={targetRole}
        onChange={(e) => setTargetRole(e.target.value)}
        placeholder="e.g. Senior Content Writer, HR Manager, Backend Engineer…"
        className="mt-2 w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
      />

      <p className="readout mt-4 text-mist">Target company</p>
      <input
        value={company}
        onChange={(e) => setCompany(e.target.value)}
        placeholder="e.g. Google, Deloitte, Omega Healthcare…"
        className="mt-2 w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2.5 text-sm text-ink outline-none focus:border-primary"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {suggestedTargets(targetRole || role).map((c) => (
          <button
            key={c}
            onClick={() => setCompany(c)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
              company === c ? 'border-primary bg-primary/10 text-primary' : 'border-hairline text-slate hover:border-primary hover:text-primary'
            }`}
          >
            <CompanyLogo company={c} className="h-4 w-4" />
            {c}
          </button>
        ))}
      </div>

      <p className="readout mt-5 text-mist">Where are you today? (honest answers → better plan)</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {areas.map((label) => (
          <div key={label}>
            <p className="mb-1 text-xs text-slate">{label}</p>
            <div className="flex gap-1">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  onClick={() => setLevels((s) => ({ ...s, [label]: lv }))}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                    (levels[label] ?? 'Intermediate') === lv
                      ? 'border-primary bg-primary/10 font-medium text-primary'
                      : 'border-hairline text-slate hover:border-primary'
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <button
        onClick={generate}
        disabled={busy}
        className="mt-5 flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-40"
      >
        <RouteIcon className="h-4 w-4" />
        {busy ? 'Building your roadmap…' : existing ? 'Update my roadmap' : 'Build my roadmap'}
      </button>
      <p className="mt-2 text-xs text-mist">
        You can update your roadmap whenever you want, with a 30-day minimum between updates.
      </p>
    </Card>
  );
}

function ModuleDetail({ id }: { id: string }) {
  const m = MODULE_INDEX[id];
  if (!m) return null;
  return (
    <details className="rounded-lg border border-hairline px-3 py-2">
      <summary className="cursor-pointer text-xs font-medium text-primary">
        {m.title} <span className="font-normal text-mist">· {m.items.length} items</span>
      </summary>
      <p className="mt-1.5 text-xs text-slate">{m.summary}</p>
      <ul className="mt-2 flex flex-col gap-1">
        {m.items.map((it, i) => (
          <li key={i} className="flex items-start gap-1.5 text-xs text-slate">
            <CheckIcon className="mt-0.5 h-3 w-3 flex-none text-success" />
            <span>
              {it.link ? (
                <a href={it.link} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                  {it.name}
                </a>
              ) : (
                it.name
              )}
              {it.difficulty && (
                <span
                  className={`ml-1.5 rounded px-1 py-px text-[10px] font-semibold ${
                    it.difficulty === 'Easy'
                      ? 'bg-success/10 text-success'
                      : it.difficulty === 'Medium'
                      ? 'bg-warning-soft text-warning'
                      : 'bg-danger-soft text-danger'
                  }`}
                >
                  {it.difficulty}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function RoadmapView({
  audit,
  paid,
  rm,
  onRoadmapChange,
}: {
  audit: AuditResult;
  /** Expiry-aware entitlement (lib/entitlement.ts), computed server-side. */
  paid: boolean;
  rm: RoadmapState | null;
  onRoadmapChange: (next: RoadmapState) => void;
}) {
  const [updating, setUpdating] = useState(false);
  const role = audit.profile?.top_roles?.[0] ?? audit.profile?.domain ?? '';

  return (
    <div className="flex flex-col gap-6">
      {/* The honest verdict now lives on the Profile page (Overview tab, below
          Executive Summary) — see components/ProfileDashboard.tsx HonestVerdict.
          Moved 2026-07-17 to avoid showing the same verdict in two places. */}

      {/* Paid gate */}
      {!paid && (
        <Card className="relative overflow-hidden">
          <h2 className="text-lg font-semibold text-ink">Your personalized 30-day roadmap</h2>
          <p className="mt-1 text-sm text-slate">
            Pick a target company, tell us your current level, and get a week-by-week plan: DSA
            (Blind 75 with links), LLD, system design and behavioral, calibrated to their bar.
          </p>
          <div className="mt-4 select-none blur-sm" aria-hidden>
            <div className="grid gap-4 md:grid-cols-2">
              {['Week 1: Foundations', 'Week 2: Core patterns', 'Week 3: Design rounds', 'Week 4: Mock loops'].map((w) => (
                <div key={w} className="rounded-xl border border-hairline p-4">
                  <p className="text-sm font-semibold text-primary">{w}</p>
                  <div className="mt-3 flex flex-col gap-1.5">
                    <div className="h-2.5 w-11/12 rounded bg-hairline" />
                    <div className="h-2.5 w-4/5 rounded bg-hairline" />
                    <div className="h-2.5 w-3/4 rounded bg-hairline" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-gradient-to-t from-surface via-surface/95 to-transparent px-6 pb-6 pt-16 text-center">
            <p className="text-sm font-medium text-ink">The roadmap is part of every paid plan. No extra charges.</p>
            <Link
              href="/pricing"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-dark"
            >
              Get your roadmap
            </Link>
          </div>
        </Card>
      )}

      {/* Paid: intake, or the plan */}
      {paid && rm === null && (
        <Card>
          <p className="text-sm text-slate">Loading your roadmap…</p>
        </Card>
      )}

      {paid && rm !== null && (!rm.roadmap || updating) && (
        <RoadmapIntake
          role={role}
          currentRole={audit.header?.current_role?.trim() || role}
          currentCompany={audit.header?.current_company?.trim() || ''}
          existing={
            updating && rm.roadmap
              ? {
                  target_company: rm.roadmap.target_company,
                  target_role: rm.roadmap.target_role,
                  skill_levels: rm.roadmap.skill_levels,
                }
              : undefined
          }
          onDone={(next) => {
            setUpdating(false);
            onRoadmapChange(next);
          }}
        />
      )}

      {/* Defense-in-depth: RoadmapClient.tsx's routing is what actually
          decides whether this legacy v2-shaped renderer ever receives v3/v4
          content (see isLegacyForV3 in lib/roadmap/validate.ts) — this guard
          does not replace that fix, it only protects against a genuinely
          corrupt/incomplete legacy row (roadmap_schema_version unset but no
          `plan` either) so it degrades to a clean message instead of a
          `Cannot read properties of undefined (reading 'target_readiness')`
          crash. */}
      {paid && rm?.roadmap && !updating && !rm.roadmap.plan && (
        <Card className="border-warning/40">
          <p className="text-sm font-medium text-ink">This older roadmap needs to be regenerated.</p>
          <p className="mt-1 text-xs text-slate">
            We couldn&apos;t read this roadmap in its saved format. Rebuilding it is free and won&apos;t count
            against your normal update limit.
          </p>
          <button
            onClick={() => setUpdating(true)}
            className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark"
          >
            Rebuild my roadmap
          </button>
        </Card>
      )}

      {paid && rm?.roadmap && !updating && rm.roadmap.plan && (
        <>
          {rm.legacy && (
            <Card className="border-warning/40">
              <p className="text-sm font-medium text-ink">
                This roadmap was generated by an older version of the roadmap system, which could default toward
                generic/software-engineering content regardless of your aspiring role.
              </p>
              <p className="mt-1 text-xs text-slate">
                Regenerating rebuilds it around your aspiring role specifically. This one regeneration is free and
                doesn&apos;t count against the normal 30-day limit.
              </p>
            </Card>
          )}

          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  30-day roadmap → {rm.roadmap.target_role ? `${rm.roadmap.target_role} @ ` : ''}
                  {rm.roadmap.target_company}
                </h2>
                {rm.generated_at && (
                  <p className="mt-1 text-xs text-slate">
                    Generated {fmtDay(rm.generated_at)}
                    {rm.next_update_at &&
                      (rm.can_update
                        ? ' · update available now'
                        : ` · next update ${fmtDay(rm.next_update_at)}`)}
                  </p>
                )}
              </div>
              <button
                onClick={() => setUpdating(true)}
                disabled={!rm.can_update}
                title={rm.can_update ? 'Rebuild your roadmap' : `Available ${rm.next_update_at ? fmtDay(rm.next_update_at) : 'later'}`}
                className="rounded-lg border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                Update roadmap
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate">{rm.roadmap.plan.target_readiness}</p>
            {rm.roadmap.plan.process_note && (
              <p className="mt-2 rounded-lg bg-primary/5 p-3 text-xs text-slate">
                <span className="font-medium text-primary">Their process: </span>
                {rm.roadmap.plan.process_note}
              </p>
            )}
          </Card>

          {isRoadmapPlanV2(rm.roadmap.plan) && (
            <Card>
              <h3 className="text-sm font-semibold text-ink">
                Target role: {rm.roadmap.plan.competency_profile.role_title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate">{rm.roadmap.plan.competency_profile.role_summary}</p>
              {rm.roadmap.plan.competency_profile.core_competencies.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {rm.roadmap.plan.competency_profile.core_competencies.map((c) => (
                    <span key={c.id} className="rounded-full border border-hairline px-2.5 py-1 text-[11px] text-slate">
                      {c.name}
                    </span>
                  ))}
                </div>
              )}
              {rm.roadmap.plan.gaps.length > 0 && (
                <div className="mt-4 flex flex-col gap-2">
                  <p className="readout text-mist">Priority gaps this roadmap addresses</p>
                  {rm.roadmap.plan.gaps.map((g) => (
                    <div key={g.id} className="rounded-lg border border-hairline p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink">{g.competency}</p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            g.severity === 'high'
                              ? 'bg-danger-soft text-danger'
                              : g.severity === 'medium'
                              ? 'bg-warning-soft text-warning'
                              : 'bg-success/10 text-success'
                          }`}
                        >
                          {g.severity}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate">{g.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {rm.roadmap.plan.weeks.map((w, i) => {
              const isV2Week = 'topics' in w;
              const moduleIds = Array.from(
                new Set(isV2Week ? w.topics.flatMap((t) => t.module_ids ?? []) : w.module_ids)
              );
              return (
                <Card key={i}>
                  <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-primary/10 text-xs font-bold">
                      {i + 1}
                    </span>
                    {w.week}: {w.focus}
                  </p>
                  {isV2Week ? (
                    <ul className="mt-3 flex flex-col gap-2.5">
                      {w.topics.map((t, j) => (
                        <li key={j} className="flex items-start gap-2 text-xs text-slate">
                          <CheckIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-success" />
                          <div>
                            <span className="font-medium text-ink">{t.title}</span>
                            {t.detail ? <>: {t.detail}</> : null}
                            {t.reason && <p className="mt-0.5 text-[11px] text-mist">Why: {t.reason}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <ul className="mt-3 flex flex-col gap-1.5">
                      {w.actions.map((a, j) => (
                        <li key={j} className="flex items-start gap-2 text-xs text-slate">
                          <CheckIcon className="mt-0.5 h-3.5 w-3.5 flex-none text-success" /> {a}
                        </li>
                      ))}
                    </ul>
                  )}
                  {moduleIds.length > 0 && (
                    <div className="mt-3 flex flex-col gap-2">
                      {moduleIds.map((id) => (
                        <ModuleDetail key={id} id={id} />
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
