import { Suspense } from 'react';
import type { Metadata } from 'next';
import AuthForm from '@/components/AuthForm';

export const metadata: Metadata = {
  title: 'Sign up free | Careermaxxing',
  description: 'Create a free Careermaxxing account and get your first AI resume analysis at no cost.',
  alternates: { canonical: '/signup' },
};

export default function SignupPage() {
  return (
    <Suspense>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
