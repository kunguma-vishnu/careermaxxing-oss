'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { trackEvent } from '@/lib/analytics/client';

/**
 * Fires `page_view` on mount and on every client-side navigation. Mounted
 * once in app/layout.tsx so every route gets it for free — no need to add
 * this to individual page.tsx files. Renders nothing.
 */
export default function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    trackEvent('page_view');
    // trackEvent reads window.location.pathname itself; re-firing when
    // `pathname` changes is what makes client-side navigations count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return null;
}
