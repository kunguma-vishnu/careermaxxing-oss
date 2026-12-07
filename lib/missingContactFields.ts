/**
 * Deterministic (no AI call) missing-contact-field check for the Optimize
 * tab's pre-generation canvas — reuses the SAME data the Overview tab's
 * "Resume ATS Breakdown" card already computes (lib/atsKeywordBreakdown.ts's
 * critical contact checks + lib/roleDigitalPresence.ts's role-aware
 * optional 5th slot), just repackaged as a flat list of "what's missing and
 * how serious" for canvas highlighting instead of a checklist chip.
 */
import { computeAtsBreakdown } from '@/lib/atsKeywordBreakdown';
import { computeDigitalPresence } from '@/lib/roleDigitalPresence';

export type MissingFieldKey = 'email' | 'phone' | 'linkedin' | 'location' | 'github' | 'portfolio' | 'dribbble' | 'behance';

export interface MissingContactField {
  field: MissingFieldKey;
  label: string;
  /** critical = red (email/phone/LinkedIn — same fields Resume ATS Breakdown marks critical); warning = orange (everything else — best-effort/optional signals). */
  severity: 'critical' | 'warning';
  placeholder: string;
}

const PLACEHOLDERS: Record<MissingFieldKey, string> = {
  email: 'you@example.com',
  phone: '+91 98765 43210',
  linkedin: 'linkedin.com/in/yourname',
  location: 'City, Country',
  github: 'github.com/yourhandle',
  portfolio: 'yourname.dev',
  dribbble: 'dribbble.com/yourhandle',
  behance: 'behance.net/yourhandle',
};

export function findMissingContactFields(
  rawText: string | null | undefined,
  domain: string | undefined | null,
  topRoles: string[] | undefined | null,
): MissingContactField[] {
  if (!rawText) return [];
  const breakdown = computeAtsBreakdown(rawText);
  const presence = computeDigitalPresence(rawText, domain, topRoles);
  const out: MissingContactField[] = [];
  if (!breakdown.contact.email) out.push({ field: 'email', label: 'Email', severity: 'critical', placeholder: PLACEHOLDERS.email });
  if (!breakdown.contact.phone) out.push({ field: 'phone', label: 'Phone', severity: 'critical', placeholder: PLACEHOLDERS.phone });
  if (!breakdown.contact.linkedin)
    out.push({ field: 'linkedin', label: 'LinkedIn', severity: 'critical', placeholder: PLACEHOLDERS.linkedin });
  // Best-effort, matching Resume ATS Breakdown's own "less reliable" caveat for location.
  if (!breakdown.contact.location)
    out.push({ field: 'location', label: 'Location', severity: 'warning', placeholder: PLACEHOLDERS.location });
  for (const p of presence) {
    if (!p.present) out.push({ field: p.linkType, label: p.label, severity: 'warning', placeholder: PLACEHOLDERS[p.linkType] });
  }
  return out;
}
