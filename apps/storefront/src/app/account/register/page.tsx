import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/account/AuthForms';
import { safeNext } from '@/lib/redirect';
import { AuthPage } from '@/components/account/AuthPage';
import { getSessionUser } from '@/lib/api';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getSessionUser()) redirect(safeNext(next));
  return (
    <AuthPage
      title="Create an account"
      switchText="Already have an account?"
      switchHref={`/account/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}
      switchLabel="Sign in"
    >
      <RegisterForm next={next} />
    </AuthPage>
  );
}
