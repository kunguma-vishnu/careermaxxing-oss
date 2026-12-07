/**
 * Static SUPPORTED_ROLES (lib/roadmap/roles.ts, 12 Roadmap roles) →
 * RoleFamily (lib/roleFamilyDimensions.ts, the 9-bucket deterministic
 * taxonomy Profile Analysis already uses for "Where You Stand" labels and
 * digital-presence checks). Deliberately reuses that existing 9-bucket
 * enum rather than lib/ai.ts's separate 14-bucket RoleFamily, for
 * consistency with what Profile Analysis already ships — see the
 * feature/ats-breakdown-and-role-fix investigation notes.
 *
 * Every SUPPORTED_ROLES id must have an entry (enforced by
 * tests/roadmap-role-family.test.ts) so a future 13th role fails loudly
 * instead of silently falling through to a missing mapping.
 */
import type { AtsRoleFamily } from '@/lib/roleFamilyDimensions';
import { SUPPORTED_ROLES } from '@/lib/roadmap/roles';

export const ROADMAP_ROLE_FAMILY: Record<string, AtsRoleFamily> = {
  backend_engineer: 'engineering',
  frontend_engineer: 'engineering',
  fullstack_engineer: 'engineering',
  sdet_qa: 'engineering',
  data_analyst: 'data',
  data_engineer: 'data',
  product_manager: 'product_business',
  business_analyst: 'product_business',
  ui_ux_designer: 'design',
  digital_marketer: 'marketing',
  b2b_sales: 'sales',
  financial_analyst: 'finance',
  forward_deployed_engineer: 'engineering',
  ai_engineer: 'engineering',
  ml_engineer: 'engineering',
  data_scientist: 'data',
  devops_sre: 'engineering',
  cloud_engineer: 'engineering',
  cybersecurity_analyst: 'engineering',
  ai_product_manager: 'product_business',
  video_editor: 'creative_media',
  ux_researcher: 'design',
  growth_marketer: 'marketing',
  technical_writer_devrel: 'creative_media',
  customer_success_manager: 'sales',
  management_consultant: 'product_business',
};

/** Never throws — an unmapped/unknown/absent role id returns null so callers can fall back to generic, role-blind behavior. */
export function roadmapRoleFamily(roleId: string | null | undefined): AtsRoleFamily | null {
  return roleId ? ROADMAP_ROLE_FAMILY[roleId] ?? null : null;
}

export const _ALL_ROADMAP_ROLE_IDS_FOR_TEST = SUPPORTED_ROLES.map((r) => r.id);
