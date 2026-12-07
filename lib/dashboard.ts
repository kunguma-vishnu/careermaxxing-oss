/**
 * Derives the analytics-dashboard model from an existing AuditResult.
 * No extra AI calls — every number here is computed from data the audit
 * already produced, so the richer dashboard costs nothing more to render.
 */
import type { AuditResult } from '@/lib/ai';
import { getStandLabels } from '@/lib/roleFamilyDimensions';

export type Tone = 'success' | 'warning' | 'danger';
export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface HealthBar {
  label: string;
  value: number;
  tone: Tone;
}
export interface StandBar {
  label: string;
  value: number;
  percentile: number; // "Top N%"
  tone: Tone;
}
export interface DashIssue {
  severity: Severity;
  title: string;
  detail: string;
}

export interface Dashboard {
  overall: number;
  potential: number;
  gain: number;
  health: HealthBar[];
  counts: Record<Severity, number>;
  issues: DashIssue[];
  improvement: { before: string; after: string; why: string[]; points: number } | null;
  stand: StandBar[];
  role: { title: string; experience: string; salary: string };
}

function tone(v: number): Tone {
  return v >= 80 ? 'success' : v >= 65 ? 'warning' : 'danger';
}
function pct(score: number): number {
  return Math.min(99, Math.max(3, Math.round(100 - score)));
}
function clamp(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)));
}

export function buildDashboard(audit: AuditResult): Dashboard {
  const scores = audit.scores ?? [];
  const find = (needle: string): number | null => {
    const hit = scores.find((s) => s.name.toLowerCase().includes(needle.toLowerCase()));
    return hit ? clamp(hit.score) : null;
  };
  const avg = scores.length
    ? Math.round(scores.reduce((a, s) => a + s.score, 0) / scores.length)
    : 0;

  const overall = find('overall ats') ?? find('overall') ?? avg;
  const potential = Math.min(100, Math.max(overall + 5, Math.round(overall + (100 - overall) * 0.6)));
  const gain = potential - overall;

  const health: HealthBar[] = [
    { label: 'ATS Compatibility', value: find('formatting') ?? overall },
    { label: 'Recruiter Impact', value: find('recruiter') ?? avg },
    { label: 'Experience Positioning', value: find('technical depth') ?? find('skills') ?? avg },
    { label: 'Achievement Quality', value: find('achievement') ?? avg },
    { label: 'Role Alignment', value: find('skills relevance') ?? find('shortlist') ?? avg },
  ].map((h) => ({ ...h, value: clamp(h.value), tone: tone(clamp(h.value)) }));

  // Severity buckets: promote the first high-severity problem to "critical".
  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  const problems = audit.problems ?? [];
  const issues: DashIssue[] = problems.map((p) => {
    let sev: Severity;
    if (p.severity === 'high') sev = counts.critical === 0 ? 'critical' : 'high';
    else if (p.severity === 'medium') sev = 'medium';
    else sev = 'low';
    counts[sev]++;
    return { severity: sev, title: p.issue, detail: p.detail };
  });

  const firstBullet = audit.improvements?.bullets?.[0];
  const improvement = firstBullet
    ? {
        before: firstBullet.original,
        after: firstBullet.improved,
        why: ['Shows ownership', 'Quantifies scale', 'Highlights impact', 'Improves readability'],
        points: Math.max(2, Math.min(8, Math.round(gain / 2))),
      }
    : null;

  const standLabels = getStandLabels(audit.profile?.domain, audit.profile?.top_roles);
  const stand: StandBar[] = [
    { label: standLabels.expertise, value: find('technical depth') ?? avg },
    { label: standLabels.impact, value: find('project impact') ?? avg },
    { label: standLabels.achievement, value: find('achievement') ?? avg },
  ].map((s) => {
    const value = clamp(s.value);
    return { label: s.label, value, percentile: pct(value), tone: tone(value) };
  });

  return {
    overall,
    potential,
    gain,
    health,
    counts,
    issues,
    improvement,
    stand,
    role: {
      title: audit.profile?.top_roles?.[0] || audit.profile?.domain || 'Target role',
      experience: audit.profile?.years_experience || '—',
      salary: audit.profile?.salary_range_inr || '—',
    },
  };
}
