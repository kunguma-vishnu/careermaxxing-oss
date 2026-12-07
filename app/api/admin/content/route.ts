import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isContentEditorUser } from '@/lib/admin';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rateLimit';
import { withDetail } from '@/lib/debug';
import { trackServerEvent } from '@/lib/analytics/server';
import {
  getContentConfig,
  getBranchHead,
  readContentFiles,
  commitContentChanges,
  GithubContentConfigError,
  GithubContentConflictError,
  GithubContentError,
} from '@/lib/content/github';
import { validateChanges, applyChangesToFiles, touchedFilePaths, type ContentChange } from '@/lib/content/publish';
import { distinctContentFilePaths } from '@/content/manifest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Admin-only site-content editor API (app/admin/content). See
 * docs/plans/SITE_CONTENT_SYSTEM_PLAN.md sections 3-4 for the full design.
 *
 * GET  — current content/*.json files + the branch head sha (the client's
 *        concurrency token), read fresh from GitHub every time. Never served
 *        from this app's own bundled @/content import — see plan section
 *        6.3 for why that would be actively misleading mid-build.
 * PATCH — batched publish: validate every {key,value} change against
 *        content/manifest.ts, apply them to fresh file contents, and commit
 *        atomically via the Git Data API. See plan section 4.3-4.5 for the
 *        validation/error-handling contract this implements.
 */

async function requireContentEditor() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Not signed in.' }, { status: 401 }) } as const;
  if (!isContentEditorUser(user.id)) return { error: NextResponse.json({ error: 'Not authorized.' }, { status: 403 }) } as const;
  return { userId: user.id } as const;
}

export async function GET() {
  const auth = await requireContentEditor();
  if ('error' in auth) return auth.error;

  let config;
  try {
    config = getContentConfig();
  } catch (err) {
    console.error('content editor: GitHub not configured:', err);
    return NextResponse.json(withDetail({ error: "Publishing isn't configured right now. Contact the developer." }, err), { status: 500 });
  }

  try {
    const paths = distinctContentFilePaths();
    const [head, files] = await Promise.all([getBranchHead(config), readContentFiles(paths, config)]);
    const filesByPath: Record<string, unknown> = {};
    for (const f of files) filesByPath[f.path] = JSON.parse(f.content);
    return NextResponse.json({ files: filesByPath, headSha: head.commitSha }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('content editor: failed to load content from GitHub:', err);
    return NextResponse.json(withDetail({ error: "Couldn't reach GitHub. Try again." }, err), { status: 502 });
  }
}

interface PublishBody {
  headSha?: unknown;
  message?: unknown;
  changes?: unknown;
}

function parseChanges(raw: unknown): ContentChange[] | null {
  if (!Array.isArray(raw)) return null;
  const changes: ContentChange[] = [];
  for (const item of raw) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof (item as { key?: unknown }).key !== 'string' ||
      typeof (item as { value?: unknown }).value !== 'string'
    ) {
      return null;
    }
    changes.push({ key: (item as { key: string }).key, value: (item as { value: string }).value });
  }
  return changes;
}

/** One attempt at reading fresh files + committing. Throws GithubContentConflictError if the ref moved underneath us. */
async function attemptPublish(config: ReturnType<typeof getContentConfig>, changes: ContentChange[], message: string) {
  const head = await getBranchHead(config);
  const paths = touchedFilePaths(changes);
  const files = await readContentFiles(paths, config);
  const fileContents: Record<string, string> = {};
  for (const f of files) fileContents[f.path] = f.content;

  const updated = applyChangesToFiles(fileContents, changes);
  const commitChanges = Object.entries(updated).map(([path, content]) => ({ path, content }));

  return commitContentChanges(commitChanges, { message, expectedHeadSha: head.commitSha, baseTreeSha: head.treeSha }, config);
}

export async function PATCH(req: Request) {
  const auth = await requireContentEditor();
  if ('error' in auth) return auth.error;
  const { userId } = auth;

  const rl = await checkRateLimit(userId, 'content_publish', RATE_LIMITS.content_publish);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many publishes in a short window. Wait a bit and try again.' },
      { status: 429, headers: rl.retryAfterSeconds ? { 'Retry-After': String(rl.retryAfterSeconds) } : undefined }
    );
  }

  const body = (await req.json().catch(() => null)) as PublishBody | null;
  if (!body || typeof body.headSha !== 'string' || !body.headSha) {
    return NextResponse.json({ error: 'Missing headSha. Reload the editor and try again.' }, { status: 400 });
  }
  const changes = parseChanges(body.changes);
  if (!changes) {
    return NextResponse.json({ error: 'Malformed changes payload.' }, { status: 400 });
  }

  const validationErrors = validateChanges(changes);
  if (validationErrors.length > 0) {
    return NextResponse.json({ error: 'Some changes are invalid.', validationErrors }, { status: 400 });
  }

  let config;
  try {
    config = getContentConfig();
  } catch (err) {
    console.error('content editor: GitHub not configured:', err);
    return NextResponse.json(withDetail({ error: "Publishing isn't configured right now. Contact the developer." }, err), { status: 500 });
  }

  // Coarse conflict check: if the branch has moved since the client's own
  // baseline, surface it immediately rather than silently merging over
  // changes the editor never saw — see plan section 4.5's conflict handling.
  let currentHead;
  try {
    currentHead = await getBranchHead(config);
  } catch (err) {
    console.error('content editor: failed to read branch head:', err);
    return NextResponse.json(withDetail({ error: "Couldn't reach GitHub. Nothing was saved. Try again." }, err), { status: 502 });
  }
  if (currentHead.commitSha !== body.headSha) {
    return NextResponse.json(
      { error: 'Someone else changed content since you opened this page. Reload and reapply your edit.', conflict: true },
      { status: 409 }
    );
  }

  const keys = changes.map((c) => c.key);
  const message =
    typeof body.message === 'string' && body.message.trim()
      ? body.message.trim()
      : `content: ${changes.length} change${changes.length === 1 ? '' : 's'} — ${keys[0]}`;
  const fullMessage = `${message}\n\nKeys:\n${keys.map((k) => `- ${k}`).join('\n')}`;

  try {
    let result;
    try {
      result = await attemptPublish(config, changes, fullMessage);
    } catch (err) {
      if (err instanceof GithubContentConflictError) {
        // Narrow race: another publish landed between our head-check above
        // and the ref update. Retry exactly once against fresh state —
        // plan section 4.5.
        result = await attemptPublish(config, changes, fullMessage);
      } else {
        throw err;
      }
    }

    await trackServerEvent({
      eventName: 'content_published',
      userId,
      route: '/admin/content',
      component: 'ContentEditorClient',
      action: 'publish',
      status: 'success',
      metadata: { keys, commit_sha: result.commitSha, file_count: touchedFilePaths(changes).length },
    });

    return NextResponse.json({ commitSha: result.commitSha, commitUrl: result.commitUrl, headSha: result.newHeadSha });
  } catch (err) {
    await trackServerEvent({
      eventName: 'content_publish_failed',
      userId,
      route: '/admin/content',
      component: 'ContentEditorClient',
      action: 'publish',
      status: 'error',
      metadata: { keys },
    });

    if (err instanceof GithubContentConflictError) {
      console.error('content editor: publish conflicted twice in a row:', err);
      return NextResponse.json({ error: err.message, conflict: true }, { status: 409 });
    }
    if (err instanceof GithubContentConfigError) {
      console.error('content editor: GitHub not configured:', err);
      return NextResponse.json(withDetail({ error: "Publishing isn't configured right now. Contact the developer." }, err), { status: 500 });
    }
    if (err instanceof GithubContentError) {
      console.error('content editor: GitHub API error during publish:', err);
      return NextResponse.json(withDetail({ error: "Couldn't reach GitHub. Nothing was saved. Try again." }, err), { status: 502 });
    }
    console.error('content editor: publish failed:', err);
    return NextResponse.json(withDetail({ error: 'Publish failed. Nothing was saved. Try again.' }, err), { status: 500 });
  }
}
