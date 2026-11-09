import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { staffLoginSchema } from '@fadenwerk/shared';
import { Button } from '@/components/ui';
import { useSignIn, useStaff } from '@/lib/staff';
import styles from './pages.module.scss';

const DEMO = [
  { email: 'mara@fadenwerk.example', role: 'Admin: everything' },
  { email: 'tobias@fadenwerk.example', role: 'Support: orders, cancel, customers' },
  { email: 'jan@fadenwerk.example', role: 'Warehouse: fulfil orders, stock' },
];

// Local builds list the demo accounts; a public deployment (own passwords) builds with VITE_DEMO_LOGINS=false
const SHOW_DEMO_LOGINS = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_DEMO_LOGINS !== 'false';

export function LoginPage() {
  const { data: staff } = useStaff();
  const signIn = useSignIn();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (staff) return <Navigate to={from} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = staffLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    signIn.mutate(parsed.data);
  };

  return (
    <div className={styles.login}>
      <form className={styles.loginCard} onSubmit={submit} noValidate>
        <div className={styles.loginBrand}>
          <span>Fadenwerk</span> Office
        </div>
        <h1>Sign in to the back office</h1>
        {signIn.error ? (
          <p className={styles.formError} role="alert">
            {signIn.error.message}
          </p>
        ) : null}
        <label className={styles.loginField}>
          <span>E-mail</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
          {errors.email ? <small id="email-error">{errors.email}</small> : null}
        </label>
        <label className={styles.loginField}>
          <span>Password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} />
          {errors.password ? <small id="password-error">{errors.password}</small> : null}
        </label>
        <Button type="submit" variant="primary" disabled={signIn.isPending}>
          {signIn.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
        {SHOW_DEMO_LOGINS ? (
          <div className={styles.demoAccounts}>
            <p>
              Demo accounts, password <code>fadenwerk-staff</code>:
            </p>
            <ul>
              {DEMO.map((d) => (
                <li key={d.email}>
                  <button type="button" onClick={() => { setEmail(d.email); setPassword('fadenwerk-staff'); }}>
                    {d.email}
                  </button>{' '}
                  <span>{d.role}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </form>
    </div>
  );
}
