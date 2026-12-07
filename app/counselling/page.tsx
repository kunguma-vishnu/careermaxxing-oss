import type { Metadata } from 'next';
import ComingSoonFeature from '@/components/ComingSoonFeature';
import { comingSoon } from '@/content';

// Signed-in-only route: access is enforced by middleware.ts (it redirects
// signed-out visitors to /login). The shared <SiteNav> in app/layout.tsx
// provides the nav, so this page no longer reads the session itself.
export const metadata: Metadata = {
  title: 'Counselling | Careermaxxing',
  description: '1:1 career counselling calls to work through your specific situation. Coming soon.',
};

export default function CounsellingPage() {
  return (
    <ComingSoonFeature
      eyebrow={comingSoon.counselling.eyebrow}
      title={comingSoon.counselling.title}
      description={comingSoon.counselling.description}
      viewEvent="counselling_page_viewed"
      clickEvent="counselling_interest_clicked"
    />
  );
}
