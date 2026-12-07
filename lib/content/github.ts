import { withTimeout } from '@/lib/withTimeout';

/**
 * Thin, hand-rolled REST client for the GitHub API — used ONLY by the
 * site-content editor (app/admin/content, app/api/admin/content) to read and
 * commit content/*.json files. Matches this repo's existing convention of
 * hand-rolled fetch() calls for external providers (see lib/ai.ts's Gemini
 * calls) rather than adding an SDK dependency like Octokit.
 *
 * Every function here is server-only. GITHUB_CONTENT_TOKEN must never reach
 * client code or appear in a thrown error message returned to the browser.
 *
 * Write flow uses the Git Data API (blobs -> tree -> commit -> ref update)
 * rather than the simpler single-file Contents API PUT, because a batched
 * edit can span multiple content/*.json files and needs to land as ONE
 * atomic commit — see docs/plans/SITE_CONTENT_SYSTEM_PLAN.md section 4.4.
 */

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_API_VERSION = '2022-11-28';
const REQUEST_TIMEOUT_MS = 15_000;

export class GithubContentConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GithubContentConfigError';
  }
}

/** Thrown for any non-2xx GitHub response that isn't the specific ref-update conflict below. */
export class GithubContentError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GithubContentError';
    this.status = status;
  }
}

/** Thrown specifically when the branch moved since `expectedHeadSha` was read — the concurrency guard. */
export class GithubContentConflictError extends Error {
  constructor(message = 'The content branch changed since this edit was loaded.') {
    super(message);
    this.name = 'GithubContentConflictError';
  }
}

export interface GithubContentConfig {
  token: string;
  /** "owner/repo" */
  repo: string;
  branch: string;
}

/** Reads + validates GITHUB_CONTENT_* env vars. Throws GithubContentConfigError if any is missing/malformed. */
export function getContentConfig(): GithubContentConfig {
  const token = process.env.GITHUB_CONTENT_TOKEN;
  const repo = process.env.GITHUB_CONTENT_REPO;
  const branch = process.env.GITHUB_CONTENT_BRANCH || 'main';
  if (!token) throw new GithubContentConfigError('GITHUB_CONTENT_TOKEN is not set');
  if (!repo || !repo.includes('/')) throw new GithubContentConfigError('GITHUB_CONTENT_REPO must be set as "owner/repo"');
  return { token, repo, branch };
}

async function githubRequest(
  config: GithubContentConfig,
  path: string,
  init?: { method?: string; body?: unknown }
): Promise<unknown> {
  const res = await withTimeout(
    fetch(`${GITHUB_API_BASE}${path}`, {
      method: init?.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': GITHUB_API_VERSION,
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init?.body ? JSON.stringify(init.body) : undefined,
    }),
    REQUEST_TIMEOUT_MS,
    `GitHub API request to ${path} timed out`
  );

  if (!res.ok) {
    // Never surface the token; the fetch() call above is the only place it's used.
    let bodyText = '';
    try {
      bodyText = await res.text();
    } catch {
      // ignore — best-effort diagnostic only
    }
    throw new GithubContentError(`GitHub API ${init?.method ?? 'GET'} ${path} failed with ${res.status}: ${bodyText.slice(0, 500)}`, res.status);
  }
  if (res.status === 204) return null;
  return res.json();
}

export interface ContentFileRead {
  /** Repo-relative path, e.g. "content/shared/footer.json" */
  path: string;
  /** Decoded UTF-8 file contents. */
  content: string;
  /** Blob sha at read time — informational only; the write path re-reads fresh content anyway. */
  sha: string;
}

/** Reads one file's raw content from the given branch via the Contents API. */
export async function readContentFile(path: string, config: GithubContentConfig): Promise<ContentFileRead> {
  const data = (await githubRequest(
    config,
    `/repos/${config.repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}?ref=${encodeURIComponent(config.branch)}`
  )) as { content: string; encoding: string; sha: string };
  if (data.encoding !== 'base64') {
    throw new GithubContentError(`Unexpected encoding "${data.encoding}" for ${path}`, 500);
  }
  const content = Buffer.from(data.content, 'base64').toString('utf8');
  return { path, content, sha: data.sha };
}

/** Reads multiple files in parallel. Throws if any single file fails to load. */
export async function readContentFiles(paths: string[], config: GithubContentConfig): Promise<ContentFileRead[]> {
  return Promise.all(paths.map((p) => readContentFile(p, config)));
}

export interface BranchHead {
  /** The branch's current commit sha — this is the concurrency token clients hold onto. */
  commitSha: string;
  /** The tree sha of that commit's root — needed as `base_tree` for a new tree. */
  treeSha: string;
}

/** Current HEAD commit + its root tree sha for the configured branch. */
export async function getBranchHead(config: GithubContentConfig): Promise<BranchHead> {
  const ref = (await githubRequest(config, `/repos/${config.repo}/git/ref/heads/${encodeURIComponent(config.branch)}`)) as {
    object: { sha: string };
  };
  const commitSha = ref.object.sha;
  const commit = (await githubRequest(config, `/repos/${config.repo}/git/commits/${commitSha}`)) as { tree: { sha: string } };
  return { commitSha, treeSha: commit.tree.sha };
}

export interface CommitFileChange {
  /** Repo-relative path, e.g. "content/shared/footer.json" */
  path: string;
  /** Full new file content (already serialized). */
  content: string;
}

export interface CommitResult {
  commitSha: string;
  commitUrl: string;
  /** The new branch head sha after this commit — pass back to the client as the next concurrency token. */
  newHeadSha: string;
}

/**
 * Commits one or more full file contents as a single atomic commit, using
 * the Git Data API (blob -> tree -> commit -> ref). Fails with
 * GithubContentConflictError if `expectedHeadSha` no longer matches the
 * branch's actual head (someone else published, or a developer pushed code)
 * — callers should re-read fresh content and retry once, per
 * docs/plans/SITE_CONTENT_SYSTEM_PLAN.md section 4.5.
 */
export async function commitContentChanges(
  changes: CommitFileChange[],
  opts: { message: string; expectedHeadSha: string; baseTreeSha: string },
  config: GithubContentConfig
): Promise<CommitResult> {
  if (changes.length === 0) throw new Error('commitContentChanges called with no changes');

  const blobs = await Promise.all(
    changes.map(async (change) => {
      const blob = (await githubRequest(config, `/repos/${config.repo}/git/blobs`, {
        method: 'POST',
        body: { content: change.content, encoding: 'utf-8' },
      })) as { sha: string };
      return { path: change.path, sha: blob.sha };
    })
  );

  const tree = (await githubRequest(config, `/repos/${config.repo}/git/trees`, {
    method: 'POST',
    body: {
      base_tree: opts.baseTreeSha,
      tree: blobs.map((b) => ({ path: b.path, mode: '100644', type: 'blob', sha: b.sha })),
    },
  })) as { sha: string };

  const commit = (await githubRequest(config, `/repos/${config.repo}/git/commits`, {
    method: 'POST',
    body: {
      message: opts.message,
      tree: tree.sha,
      parents: [opts.expectedHeadSha],
    },
  })) as { sha: string; html_url: string };

  try {
    await githubRequest(config, `/repos/${config.repo}/git/refs/heads/${encodeURIComponent(config.branch)}`, {
      method: 'PATCH',
      body: { sha: commit.sha, force: false },
    });
  } catch (err) {
    // A 422/409 here means the branch moved since expectedHeadSha was read —
    // the commit object above is now an orphan (harmless; GitHub garbage-
    // collects unreferenced commits/trees/blobs) and nothing was published.
    if (err instanceof GithubContentError && (err.status === 422 || err.status === 409)) {
      throw new GithubContentConflictError();
    }
    throw err;
  }

  return {
    commitSha: commit.sha,
    commitUrl: commit.html_url,
    newHeadSha: commit.sha,
  };
}
