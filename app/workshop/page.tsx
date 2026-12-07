import type { Metadata } from 'next';
import ComingSoonFeature from '@/components/ComingSoonFeature';
import { comingSoon } from '@/content';

// Signed-in-only route: access is enforced by middleware.ts (it redirects
// signed-out visitors to /login). The shared <SiteNav> in app/layout.tsx
// provides the nav, so this page no longer reads the session itself.
export const metadata: Metadata = {
  title: 'Workshop | Careermaxxing',
  description: 'Live workshops on resume strategy, interview performance, and career positioning. Coming soon.',
};

export default function WorkshopPage() {
  return (
    <ComingSoonFeature
      eyebrow={comingSoon.workshop.eyebrow}
      title={comingSoon.workshop.title}
      description={comingSoon.workshop.description}
      viewEvent="workshop_page_viewed"
      clickEvent="workshop_interest_clicked"
    />
  );
}
