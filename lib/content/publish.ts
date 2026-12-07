import { findManifestEntry, keyFileSegments, keyToFilePath } from '@/content/manifest';
import { CONTENT_TOKENS, extractTokenNames } from '@/content/tokens';

/**
 * Pure, dependency-free helpers for validating and applying a batch of
 * content edits — shared by app/api/admin/content/route.ts and its tests.
 * Deliberately has NO knowledge of GitHub; it only knows how to turn
 * `{ key, value }` pairs into updated file contents, matching the schema
 * rule that leaves are strings-only (docs/plans/SITE_CONTENT_SYSTEM_PLAN.md
 * section 1.2).
 */

export interface ContentChange {
  key: string;
  value: string;
}

export interface ValidationError {
  key: string;
  message: string;
}

const MAX_CHANGES_PER_BATCH = 100;

/**
 * Validates a batch of changes against the manifest: known key, string
 * value, non-empty, within maxLength, and every {{token}} both globally
 * known AND explicitly allowlisted for that specific key. Returns every
 * violation found (not just the first) so the admin UI can flag every
 * offending field in one pass.
 */
export function validateChanges(changes: ContentChange[]): ValidationError[] {
  const errors: ValidationError[] = [];

  if (changes.length === 0) {
    return [{ key: '', message: 'no changes submitted' }];
  }
  if (changes.length > MAX_CHANGES_PER_BATCH) {
    return [{ key: '', message: `too many changes in one batch (max ${MAX_CHANGES_PER_BATCH})` }];
  }

  const seen = new Set<string>();
  for (const change of changes) {
    if (seen.has(change.key)) {
      errors.push({ key: change.key, message: 'duplicate key in this batch' });
      continue;
    }
    seen.add(change.key);

    const entry = findManifestEntry(change.key);
    if (!entry) {
      errors.push({ key: change.key, message: 'unknown content key' });
      continue;
    }
    if (typeof change.value !== 'string') {
      errors.push({ key: change.key, message: 'value must be a string' });
      continue;
    }
    if (change.value.length === 0) {
      errors.push({ key: change.key, message: 'value must not be empty' });
      continue;
    }
    if (change.value.length > entry.maxLength) {
      errors.push({ key: change.key, message: `value exceeds max length of ${entry.maxLength} (got ${change.value.length})` });
      continue;
    }

    const allowed = new Set(entry.tokens ?? []);
    for (const tokenName of extractTokenNames(change.value)) {
      if (!(tokenName in CONTENT_TOKENS)) {
        errors.push({ key: change.key, message: `unknown token {{${tokenName}}}` });
      } else if (!allowed.has(tokenName as never)) {
        errors.push({ key: change.key, message: `token {{${tokenName}}} is not allowed for this key` });
      }
    }
  }

  return errors;
}

/** Every distinct content/*.json file path a batch of changes touches. */
export function touchedFilePaths(changes: ContentChange[]): string[] {
  return Array.from(new Set(changes.map((c) => keyToFilePath(c.key))));
}

function setLeaf(root: unknown, path: string[], value: string, key: string): void {
  let cursor: Record<string, unknown> = root as Record<string, unknown>;
  for (let i = 0; i < path.length - 1; i++) {
    const next = cursor[path[i]];
    if (next === null || typeof next !== 'object' || Array.isArray(next)) {
      throw new Error(`content key "${key}" does not resolve to an existing object path`);
    }
    cursor = next as Record<string, unknown>;
  }
  const last = path[path.length - 1];
  if (typeof cursor[last] !== 'string') {
    throw new Error(`content key "${key}" does not resolve to an existing string leaf`);
  }
  cursor[last] = value;
}

/**
 * Applies a validated batch of changes to already-loaded file contents
 * (path -> raw JSON text) and returns the updated file contents, serialized
 * with a stable, fixed format (2-space indent, trailing newline) so commit
 * diffs show only the changed line. Callers must run validateChanges() first
 * — this function still defends against a key resolving to a non-existing
 * leaf (e.g. a manifest/JSON drift), since that is a structural violation
 * the JSON-parse step can't catch on its own.
 */
export function applyChangesToFiles(fileContents: Record<string, string>, changes: ContentChange[]): Record<string, string> {
  const parsed: Record<string, unknown> = {};
  for (const [path, text] of Object.entries(fileContents)) {
    parsed[path] = JSON.parse(text);
  }

  for (const change of changes) {
    const filePath = keyToFilePath(change.key);
    const { jsonPath } = keyFileSegments(change.key);
    if (!(filePath in parsed)) {
      throw new Error(`file "${filePath}" for key "${change.key}" was not provided`);
    }
    setLeaf(parsed[filePath], jsonPath, change.value, change.key);
  }

  const result: Record<string, string> = {};
  for (const [path, obj] of Object.entries(parsed)) {
    result[path] = `${JSON.stringify(obj, null, 2)}\n`;
  }
  return result;
}
