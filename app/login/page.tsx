import { Suspense } from 'react';
import type { Metadata } from 'next';
import AuthForm from '@/components/AuthForm';

// Unique title + canonical so auth pages don't duplicate the site-wide
// default metadata. Not noindexed: a branded "careermaxxing login" query
// should be able to land here.
export const metadata: Metadata = {
  title: 'Log in | Careermaxxing',
  description: 'Log in to your Careermaxxing account.',
  alternates: { canonical: '/login' },
};

export default function LoginPage() {
  return (
    <Suspense>
      <AuthForm mode="login" />
    </Suspense>
  );
}
