'use client';

import { useMemo, useState, useEffect, useCallback } from 'react';
import { CONTENT_MANIFEST, keyFileSegments, type ContentEntry, type ContentAudience } from '@/content/manifest';
import { extractTokenNames, CONTENT_TOKENS } from '@/content/tokens';
import ActionSearchBar from '@/components/kokonutui/action-search-bar';

/**
 * Interactive site-content editor. Rendered by app/admin/content/page.tsx
 * (server component; handles auth + the initial GitHub read). This client
 * component owns: search/filter, inline edit, the batched "dirty tray",
 * the review-and-publish modal, and conflict/error recovery.
 *
 * Design reference: docs/plans/SITE_CONTENT_SYSTEM_PLAN.md section 3.
 * Key decision this implements: edits are BATCHED, not saved individually —
 * every save is a production deploy (a Vercel rebuild), so unbatched saves
 * would fire one rebuild per keystroke-adjacent edit. See plan section 6.2.
 */

interface Props {
  initialFiles: Record<string, unknown>;
  initialHeadSha: string;
}

type AudienceFilter = 'all' | ContentAudience;

function getLeaf(files: Record<string, unknown>, entry: ContentEntry): string {
  const { file, jsonPath } = pathFor(entry);
  let cursor: unknown = files[file];
  for (const segment of jsonPath) {
    if (cursor === null || typeof cursor !== 'object') return '';
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  return typeof cursor === 'string' ? cursor : '';
}

function pathFor(entry: ContentEntry): { file: string; jsonPath: string[] } {
  const { audience, file, jsonPath } = keyFileSegments(entry.key);
  return { file: `content/${audience}/${file}.json`, jsonPath };
}

/** "shared.nav" -> "Shared / Nav" — grouping label for the left-rail tree. */
function pageLabel(entry: ContentEntry): string {
  const parts = entry.key.split('.');
  const file = parts[1] ?? '';
  return file
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[-_]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

const AUDIENCE_LABEL: Record<ContentAudience, string> = {
  public: 'Public',
  app: 'Signed-in',
  shared: 'Shared',
};

interface PublishResult {
  commitSha: string;
  commitUrl: string;
  headSha: string;
}

export default function ContentEditorClient({ initialFiles, initialHeadSha }: Props) {
  const [files, setFiles] = useState(initialFiles);
  const [headSha, setHeadSha] = useState(initialHeadSha);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('all');
  const [pageFilter, setPageFilter] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [lastPublish, setLastPublish] = useState<PublishResult | null>(null);
  const [reloading, setReloading] = useState(false);

  const dirtyKeys = Object.keys(edits);
  const isDirty = dirtyKeys.length > 0;

  useEffect(() => {
    if (!isDirty) return;
    function handler(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const currentValue = useCallback(
    (entry: ContentEntry) => (entry.key in edits ? edits[entry.key] : getLeaf(files, entry)),
    [edits, files]
  );

  const pages = useMemo(() => {
    const set = new Map<string, number>();
    for (const entry of CONTENT_MANIFEST) {
      const label = `${AUDIENCE_LABEL[keyFileSegments(entry.key).audience]} / ${pageLabel(entry)}`;
      set.set(label, (set.get(label) ?? 0) + 1);
    }
    return Array.from(set.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, []);

  const audienceCounts = useMemo(() => {
    const counts: Record<AudienceFilter, number> = { all: CONTENT_MANIFEST.length, public: 0, app: 0, shared: 0 };
    for (const entry of CONTENT_MANIFEST) counts[keyFileSegments(entry.key).audience]++;
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CONTENT_MANIFEST.filter((entry) => {
      const audience = keyFileSegments(entry.key).audience;
      if (audienceFilter !== 'all' && audience !== audienceFilter) return false;
      const label = `${AUDIENCE_LABEL[audience]} / ${pageLabel(entry)}`;
      if (pageFilter && label !== pageFilter) return false;
      if (!q) return true;
      const value = currentValue(entry);
      return (
        entry.key.toLowerCase().includes(q) ||
        entry.label.toLowerCase().includes(q) ||
        entry.where.toLowerCase().includes(q) ||
        value.toLowerCase().includes(q)
      );
    });
  }, [search, audienceFilter, pageFilter, currentValue]);

  function startEdit(entry: ContentEntry) {
    setExpandedKey(entry.key);
  }

  function setEditValue(entry: ContentEntry, value: string) {
    const baseline = getLeaf(files, entry);
    setEdits((prev) => {
      const next = { ...prev };
      if (value === baseline) delete next[entry.key];
      else next[entry.key] = value;
      return next;
    });
  }

  function discardEdit(key: string) {
    setEdits((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function tokenErrorsFor(entry: ContentEntry, value: string): string[] {
    const allowed = new Set(entry.tokens ?? []);
    const errors: string[] = [];
    for (const name of extractTokenNames(value)) {
      if (!(name in CONTENT_TOKENS)) errors.push(`Unknown token {{${name}}}`);
      else if (!allowed.has(name as never)) errors.push(`{{${name}}} isn't allowed for this field`);
    }
    return errors;
  }

  async function refetchFromGithub() {
    setReloading(true);
    try {
      const res = await fetch('/api/admin/content', { cache: 'no-store' });
      if (!res.ok) throw new Error('reload failed');
      const data = (await res.json()) as { files: Record<string, unknown>; headSha: string };
      setFiles(data.files);
      setHeadSha(data.headSha);
      setConflict(false);
    } catch {
      setPublishError("Couldn't reload from GitHub. Try again.");
    } finally {
      setReloading(false);
    }
  }

  async function publish() {
    setPublishing(true);
    setPublishError(null);
    try {
      const changes = dirtyKeys.map((key) => ({ key, value: edits[key] }));
      const res = await fetch('/api/admin/content', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headSha, message: commitMessage || undefined, changes }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setConflict(true);
        return;
      }
      if (!res.ok) {
        setPublishError(data?.error ?? 'Publish failed. Try again.');
        return;
      }
      setLastPublish(data as PublishResult);
      setHeadSha((data as PublishResult).headSha);
      setEdits({});
      setCommitMessage('');
      // Re-fetch so the editor's baseline reflects what's actually committed.
      const res2 = await fetch('/api/admin/content', { cache: 'no-store' });
      if (res2.ok) {
        const fresh = (await res2.json()) as { files: Record<string, unknown>; headSha: string };
        setFiles(fresh.files);
        setHeadSha(fresh.headSha);
      }
    } catch {
      setPublishError("Couldn't reach the server. Nothing was saved. Try again.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 pt-8 pb-32">
      <h1 className="mt-6 text-2xl font-semibold text-navy">Site Content</h1>
      <p className="mt-1 text-sm text-slate">
        Edit the text shown on the site. Publishing commits directly to the live site's repository and triggers a
        rebuild. Changes go live in a couple of minutes, not instantly.
      </p>

      {lastPublish && (
        <div className="mt-4 rounded-[10px] border border-hairline bg-success-soft px-4 py-3 text-sm text-ink">
          Published as commit{' '}
          <a href={lastPublish.commitUrl} target="_blank" rel="noreferrer" className="font-mono text-primary underline">
            {lastPublish.commitSha.slice(0, 7)}
          </a>
          . Live in about 2 minutes, once the site rebuilds.
        </div>
      )}

      {conflict && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-[10px] border border-hairline bg-danger-soft px-4 py-3 text-sm text-ink">
          <span>Someone else changed content since you opened this page. Your unsaved edits are kept. Reload to see the latest, then publish again.</span>
          <button
            onClick={refetchFromGithub}
            disabled={reloading}
            className="flex-none rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-on-primary disabled:opacity-60"
          >
            {reloading ? 'Reloading…' : 'Reload'}
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        {/* Left rail: audience + page filters */}
        <aside className="flex flex-col gap-4">
          <div>
            <p className="readout mb-2 text-mist">Audience</p>
            <div className="flex flex-col gap-1">
              {(['all', 'public', 'app', 'shared'] as AudienceFilter[]).map((a) => (
                <button
                  key={a}
                  onClick={() => setAudienceFilter(a)}
                  className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm ${
                    audienceFilter === a ? 'bg-primary/10 font-medium text-primary' : 'text-slate hover:bg-primary/5'
                  }`}
                >
                  <span>{a === 'all' ? 'All' : AUDIENCE_LABEL[a]}</span>
                  <span className="text-xs text-mist">{audienceCounts[a]}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="readout mb-2 text-mist">Page</p>
            <div className="flex max-h-96 flex-col gap-1 overflow-y-auto">
              <button
                onClick={() => setPageFilter(null)}
                className={`rounded-md px-2.5 py-1.5 text-left text-sm ${
                  pageFilter === null ? 'bg-primary/10 font-medium text-primary' : 'text-slate hover:bg-primary/5'
                }`}
              >
                All pages
              </button>
              {pages.map(([label, count]) => (
                <button
                  key={label}
                  onClick={() => setPageFilter(label)}
                  className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm ${
                    pageFilter === label ? 'bg-primary/10 font-medium text-primary' : 'text-slate hover:bg-primary/5'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  <span className="ml-2 flex-none text-xs text-mist">{count}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main list */}
        <div>
          <ActionSearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by page, label, or the text itself…"
            autoFocus
          />

          <p className="mt-3 text-xs text-mist">
            {filtered.length} of {CONTENT_MANIFEST.length} fields
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {filtered.map((entry) => {
              const audience = keyFileSegments(entry.key).audience;
              const value = currentValue(entry);
              const dirty = entry.key in edits;
              const expanded = expandedKey === entry.key;
              const errors = expanded ? tokenErrorsFor(entry, value) : [];

              return (
                <div key={entry.key} className={`panel p-4 ${dirty ? 'border-primary' : ''}`}>
                  <button onClick={() => (expanded ? setExpandedKey(null) : startEdit(entry))} className="flex w-full items-start justify-between gap-3 text-left">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-navy">{entry.label}</span>
                        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] uppercase tracking-wide text-mist">
                          {AUDIENCE_LABEL[audience]}
                        </span>
                        {dirty && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">Edited</span>}
                      </div>
                      <p className="mt-1 truncate text-xs text-mist">{entry.where}</p>
                      {!expanded && <p className="mt-1.5 truncate text-sm text-slate">{value}</p>}
                      <p className="mt-1 font-mono text-[10px] text-mist">{entry.key}</p>
                    </div>
                    <a
                      href={entry.route + (entry.anchor ?? '')}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex-none text-xs text-primary hover:underline"
                    >
                      View on site ↗
                    </a>
                  </button>

                  {expanded && (
                    <div className="mt-3">
                      {entry.multiline ? (
                        <textarea
                          value={value}
                          onChange={(e) => setEditValue(entry, e.target.value)}
                          rows={4}
                          className="w-full rounded-md border border-hairline bg-bg px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                        />
                      ) : (
                        <input
                          type="text"
                          value={value}
                          onChange={(e) => setEditValue(entry, e.target.value)}
                          className="w-full rounded-md border border-hairline bg-bg px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                        />
                      )}
                      <div className="mt-1.5 flex items-center justify-between text-xs">
                        <span className={value.length > entry.maxLength ? 'text-danger' : 'text-mist'}>
                          {value.length} / {entry.maxLength}
                        </span>
                        {dirty && (
                          <button onClick={() => discardEdit(entry.key)} className="text-danger hover:underline">
                            Discard change
                          </button>
                        )}
                      </div>
                      {errors.length > 0 && (
                        <ul className="mt-1.5 flex flex-col gap-0.5 text-xs text-danger">
                          {errors.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && <p className="py-10 text-center text-sm text-mist">No fields match this search.</p>}
          </div>
        </div>
      </div>

      {/* Dirty tray */}
      {isDirty && !reviewOpen && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-hairline bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
            <span className="text-sm text-ink">
              {dirtyKeys.length} unsaved change{dirtyKeys.length === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => setEdits({})} className="rounded-md px-3 py-1.5 text-sm text-slate hover:bg-primary/5">
                Discard all
              </button>
              <button onClick={() => setReviewOpen(true)} className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-on-primary hover:bg-primary-dark">
                Review &amp; publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review modal */}
      {reviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-[14px] bg-surface p-6 shadow-card">
            <h2 className="text-lg font-semibold text-navy">Review changes</h2>
            <p className="mt-1 text-sm text-slate">These will be committed as one change to the live site.</p>

            <div className="mt-4 flex flex-col gap-4">
              {dirtyKeys.map((key) => {
                const entry = CONTENT_MANIFEST.find((e) => e.key === key)!;
                const before = getLeaf(files, entry);
                const after = edits[key];
                return (
                  <div key={key} className="rounded-md border border-hairline p-3">
                    <p className="text-sm font-medium text-navy">{entry.label}</p>
                    <p className="mt-1 rounded bg-danger-soft px-2 py-1 text-xs text-ink line-through decoration-danger/60">{before}</p>
                    <p className="mt-1 rounded bg-success-soft px-2 py-1 text-xs text-ink">{after}</p>
                  </div>
                );
              })}
            </div>

            <label className="mt-4 block text-xs text-mist">
              Commit message (optional)
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder={`content: ${dirtyKeys.length} change${dirtyKeys.length === 1 ? '' : 's'} (${dirtyKeys[0] ?? ''})`}
                className="mt-1 w-full rounded-md border border-hairline bg-bg px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
              />
            </label>

            {publishError && <p className="mt-3 text-sm text-danger">{publishError}</p>}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button onClick={() => setReviewOpen(false)} disabled={publishing} className="rounded-md px-4 py-2 text-sm text-slate hover:bg-primary/5">
                Back
              </button>
              <button
                onClick={async () => {
                  await publish();
                  setReviewOpen(false);
                }}
                disabled={publishing}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-dark disabled:opacity-60"
              >
                {publishing ? 'Publishing…' : `Publish ${dirtyKeys.length} change${dirtyKeys.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
