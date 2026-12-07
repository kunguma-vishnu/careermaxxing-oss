/**
 * Sentinel stored in any audit "narrative" string field (verdict.brutal_feedback/
 * ats_verdict/hr_verdict/hiring_manager_verdict/biggest_weakness/biggest_strength,
 * improvements.headline/summary/skills_section) when runAudit's one retry still
 * didn't produce that field — distinguishes "generation was attempted and
 * failed" (this string) from "field is simply absent" (pre-2026-07-09 legacy
 * row, or a row saved before this field started being validated), so the UI
 * can render an honest state instead of either silently dropping the section
 * or showing nothing at all. Named generically (not e.g.
 * VERDICT_PERSPECTIVE_UNAVAILABLE) because it's shared across every narrative
 * field runAudit validates this way, not just the verdict object's three
 * perspectives it originated with.
 *
 * Deliberately its own file, not exported from lib/ai.ts: components/
 * ProfileDashboard.tsx and components/AuditView.tsx (client components) need
 * this value at runtime, and lib/ai.ts transitively imports next/headers (via
 * lib/aiRetry -> lib/aiTelemetry -> lib/analytics/server ->
 * lib/supabase/server) — a runtime (non type-only) import from lib/ai.ts in a
 * client component drags that whole server-only graph into the client bundle
 * and fails the build.
 */
export const AUDIT_FIELD_UNAVAILABLE = '__unavailable__';
