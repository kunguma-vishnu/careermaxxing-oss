import Link from 'next/link';
import GoBackButton from '@/components/GoBackButton';
import NotFoundPrimaryAction from '@/components/NotFoundPrimaryAction';
import { notFound } from '@/content';

/**
 * Global App Router 404 — rendered for any unmatched route AND for any
 * explicit notFound() call (e.g. app/admin/analytics/page.tsx uses this to
 * show a non-admin visitor a generic 404 instead of an "access denied" page,
 * so it must never reveal that an admin route exists).
 *
 * MUST stay fully static (no cookies()/headers(), no force-dynamic): the
 * root not-found boundary is composed into every route's tree, so any
 * dynamic API usage here forces the ENTIRE app — including the public
 * /roadmap/* acquisition pages — into per-request dynamic rendering. The
 * signed-in "Go to Profile" nicety lives in <NotFoundPrimaryAction>, a
 * client island that checks the session after mount instead.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-[calc(100vh-1px)] flex-col items-center justify-center bg-bg px-6 py-20 text-center">
      <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-navy">
        <img src="/logo-mark.png" alt="" className="h-7 w-7 flex-none" />
        Careermaxxing
      </Link>

      <p className="mt-10 font-mono text-sm font-semibold uppercase tracking-widest text-primary">404</p>
      <h1 className="mt-3 text-2xl font-semibold text-navy sm:text-3xl">{notFound.heading}</h1>
      <p className="mt-2 max-w-sm text-sm text-slate">{notFound.body}</p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <NotFoundPrimaryAction />
        <GoBackButton />
      </div>
    </main>
  );
}
