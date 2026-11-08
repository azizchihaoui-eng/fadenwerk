'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loginSchema, PASSWORD_MIN, registerSchema } from '@fadenwerk/shared';
import { ErrorSummary, TextField } from '@/components/forms/Fields';
import { useForm } from '@/components/forms/useForm';
import styles from '@/components/forms/forms.module.scss';
import { Button } from '@/components/ui/Button';
import { useAccount } from './AccountProvider';

/** Only same-site paths, so ?next= can't send someone to another website. */
export function safeNext(next: string | null | undefined, fallback = '/account'): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

export function LoginForm({ next }: { next?: string }) {
  const { login } = useAccount();
  const router = useRouter();
  const form = useForm(loginSchema, { email: '', password: '' });
  const labels = { email: 'E-mail', password: 'Password' };

  return (
    <form className={styles.form} noValidate onSubmit={form.submit(async (data) => {
      const result = await login(data);
      if (!result.ok) return result;
      router.push(safeNext(next));
    })}>
      <ErrorSummary form={form} labels={labels} />
      <TextField form={form} name="email" label={labels.email} type="email" autoComplete="email" inputMode="email" />
      <PasswordField form={form} name="password" label={labels.password} autoComplete="current-password" />
      <Button type="submit" full disabled={form.submitting}>
        {form.submitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const { register } = useAccount();
  const router = useRouter();
  const form = useForm(registerSchema, { name: '', email: '', password: '' });
  const labels = { name: 'Name', email: 'E-mail', password: 'Password' };

  return (
    <form className={styles.form} noValidate onSubmit={form.submit(async (data) => {
      const result = await register(data);
      if (!result.ok) return result;
      router.push(safeNext(next));
    })}>
      <ErrorSummary form={form} labels={labels} />
      <TextField form={form} name="name" label={labels.name} autoComplete="name" />
      <TextField form={form} name="email" label={labels.email} type="email" autoComplete="email" inputMode="email" />
      <PasswordField
        form={form}
        name="password"
        label={labels.password}
        autoComplete="new-password"
        hint={`At least ${PASSWORD_MIN} characters. A short sentence works well.`}
      />
      <Button type="submit" full disabled={form.submitting}>
        {form.submitting ? 'Creating account…' : 'Create account'}
      </Button>
      <p className={styles.hint}>
        By creating an account you agree to the <Link href="/legal/terms">terms</Link> and <Link href="/legal/privacy">privacy notice</Link>.
      </p>
    </form>
  );
}

/** Password input with a show/hide toggle (helps people on phones avoid typos). */
function PasswordField(props: Parameters<typeof TextField>[0]) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      spellCheck={false}
      trailing={
        <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible} aria-label="Show password">
          {visible ? 'Hide' : 'Show'}
        </button>
      }
    />
  );
}
