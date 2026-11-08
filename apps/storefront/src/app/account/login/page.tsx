import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/account/AuthForms';
import { safeNext } from '@/lib/redirect';
import { AuthPage } from '@/components/account/AuthPage';
import { getSessionUser } from '@/lib/api';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getSessionUser()) redirect(safeNext(next));
  return (
    <AuthPage
      title="Sign in"
      switchText="New here?"
      switchHref={`/account/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}
      switchLabel="Create an account"
    >
      <LoginForm next={next} />
    </AuthPage>
  );
}
