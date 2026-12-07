/**
 * Server-only admin allowlist for the private analytics dashboard
 * (app/admin/analytics). Deliberately tiny and dependency-free so it can be
 * unit-tested without a Supabase/DOM harness.
 *
 * ADMIN_USER_IDS is a plain (non-`NEXT_PUBLIC_`) environment variable — it is
 * never bundled into client code, never read from a 'use client' component,
 * and must never be logged or returned in any API response. It holds one or
 * more comma-separated Supabase `auth.users.id` UUIDs (see .env.example for
 * how to obtain one safely — no email addresses or secrets involved).
 *
 * This module does authorization ONLY. It does not query Supabase and knows
 * nothing about sessions — callers (app/admin/analytics/page.tsx) must first
 * resolve the authenticated user id via the normal RLS-respecting
 * `createClient()` / `auth.getUser()` path, then pass that id here.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parses ADMIN_USER_IDS into a set of lowercase UUIDs. Malformed entries
 * (extra whitespace, empty segments, non-UUID garbage) are silently dropped
 * rather than throwing — a misconfigured env var must fail closed (nobody is
 * admin), never fail open or crash the route.
 */
export function parseAdminUserIds(raw: string | undefined | null): Set<string> {
  if (!raw) return new Set();
  const ids = new Set<string>();
  for (const part of raw.split(',')) {
    const trimmed = part.trim().toLowerCase();
    if (trimmed && UUID_RE.test(trimmed)) ids.add(trimmed);
  }
  return ids;
}

/** True if `userId` is in the ADMIN_USER_IDS allowlist. Case-insensitive. */
export function isAdminId(userId: string | null | undefined, rawAllowlist: string | undefined | null): boolean {
  if (!userId) return false;
  const trimmed = userId.trim().toLowerCase();
  if (!UUID_RE.test(trimmed)) return false;
  return parseAdminUserIds(rawAllowlist).has(trimmed);
}

/** Convenience wrapper reading ADMIN_USER_IDS from process.env directly. */
export function isAdminUser(userId: string | null | undefined): boolean {
  return isAdminId(userId, process.env.ADMIN_USER_IDS);
}

/**
 * Separate, smaller allowlist for the site-content editor (app/admin/content),
 * deliberately independent from ADMIN_USER_IDS. A non-developer who only
 * needs to edit UI copy should not also gain access to /admin/analytics
 * (user counts, revenue-adjacent event data, per-user activity rows) — see
 * docs/plans/SITE_CONTENT_SYSTEM_PLAN.md section 6.1. Every existing admin is
 * implicitly a content editor too (ADMIN_USER_IDS is checked first below),
 * so this is additive, never a narrower replacement for ADMIN_USER_IDS.
 *
 * Same non-`NEXT_PUBLIC_` / fail-closed / never-logged rules as ADMIN_USER_IDS apply.
 */
export function isContentEditorId(
  userId: string | null | undefined,
  rawAdminAllowlist: string | undefined | null,
  rawContentAllowlist: string | undefined | null
): boolean {
  if (!userId) return false;
  if (isAdminId(userId, rawAdminAllowlist)) return true;
  const trimmed = userId.trim().toLowerCase();
  if (!UUID_RE.test(trimmed)) return false;
  return parseAdminUserIds(rawContentAllowlist).has(trimmed);
}

/** Convenience wrapper reading ADMIN_USER_IDS + CONTENT_EDITOR_USER_IDS from process.env directly. */
export function isContentEditorUser(userId: string | null | undefined): boolean {
  return isContentEditorId(userId, process.env.ADMIN_USER_IDS, process.env.CONTENT_EDITOR_USER_IDS);
}
