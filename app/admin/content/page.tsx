import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isContentEditorUser } from '@/lib/admin';
import { distinctContentFilePaths } from '@/content/manifest';
import { getContentConfig, getBranchHead, readContentFiles, GithubContentConfigError } from '@/lib/content/github';
import ContentEditorClient from '@/components/ContentEditorClient';

export const dynamic = 'force-dynamic';

/**
 * Site-content editor — lets a content editor (isContentEditorUser: every
 * ADMIN_USER_IDS entry, plus the separate CONTENT_EDITOR_USER_IDS allowlist)
 * search, edit, and publish the text in content/*.json without touching
 * code. See docs/plans/SITE_CONTENT_SYSTEM_PLAN.md for the full design.
 *
 * Authorization follows app/admin/analytics/page.tsx's pattern exactly:
 * RLS-respecting client resolves identity first, a non-editor gets a generic
 * 404 (never a custom "access denied" page that would confirm this route
 * exists), and content only loads after both checks pass.
 *
 * Reads content fresh from GitHub on every request (force-dynamic) rather
 * than from this app's own bundled @/content import — the bundled import
 * reflects whatever was live at THIS deployment's build time, which during
 * the few minutes after another editor's publish is stale. See plan section
 * 6.3 for why that distinction matters here specifically.
 */
export default async function ContentEditorPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  if (!isContentEditorUser(user.id)) notFound();

  let configError: string | null = null;
  let files: Record<string, unknown> = {};
  let headSha = '';
  let loadError: string | null = null;

  try {
    const config = getContentConfig();
    const paths = distinctContentFilePaths();
    const [head, fileList] = await Promise.all([getBranchHead(config), readContentFiles(paths, config)]);
    headSha = head.commitSha;
    for (const f of fileList) files[f.path] = JSON.parse(f.content);
  } catch (err) {
    if (err instanceof GithubContentConfigError) {
      configError = 'GitHub publishing is not configured yet. Set GITHUB_CONTENT_TOKEN, GITHUB_CONTENT_REPO, and GITHUB_CONTENT_BRANCH.';
    } else {
      console.error('content editor: failed to load content from GitHub:', err);
      loadError = "Couldn't load content from GitHub. Try reloading the page.";
    }
  }

  if (configError || loadError) {
    return (
      <main className="mx-auto max-w-lg px-6 py-20 text-center">
        <h1 className="text-xl font-semibold text-navy">Site Content Editor</h1>
        <p className="mt-4 text-sm text-slate">{configError ?? loadError}</p>
      </main>
    );
  }

  return <ContentEditorClient initialFiles={files} initialHeadSha={headSha} />;
}
