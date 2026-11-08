'use client';

import { useState } from 'react';
import { newsletterSchema } from '@fadenwerk/shared';
import { Button, cx } from '@/components/ui/Button';
import { apiFetch } from '@/lib/client-api';
import { TextField } from './Fields';
import { useForm } from './useForm';
import styles from './forms.module.scss';

/** Footer sign-up. Same schema as the API; success replaces the form with a clear message. */
export function NewsletterForm() {
  const form = useForm(newsletterSchema, { email: '', department: '' });
  const [done, setDone] = useState<string | null>(null);

  if (done) {
    return (
      <div className={styles.success} role="status">
        <strong>You’re on the list</strong>
        <p>
          We’ve saved <b>{done}</b>. A real shop would now e-mail you a link to confirm; this demo sends no e-mails.
        </p>
      </div>
    );
  }

  return (
    <form
      className={cx(styles.form, styles.newsletter)}
      noValidate
      onSubmit={form.submit(async (data) => {
        const result = await apiFetch('/forms/newsletter', { method: 'POST', body: JSON.stringify(data) });
        if (!result.ok) return result;
        setDone(data.email);
      })}
    >
      <fieldset className={styles.prefs}>
        <legend>Newsletter: new arrivals and stories, about twice a month</legend>
        <div>
          {[
            { value: '', label: 'Everything' },
            { value: 'women', label: 'Women' },
            { value: 'men', label: 'Men' },
          ].map((o) => (
            <label key={o.value}>
              <input
                type="radio"
                className="input-cover"
                name="newsletter-department"
                checked={form.values.department === o.value}
                onChange={() => form.set('department', o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className={styles.inline}>
        <TextField form={form} name="email" label="Your e-mail for the newsletter" type="email" autoComplete="email" inputMode="email" />
        <Button type="submit" disabled={form.submitting}>
          {form.submitting ? 'Signing up…' : 'Sign up'}
        </Button>
      </div>
      {form.formError || form.errors.department ? (
        <p className={styles.error} role="alert">
          {form.formError ?? form.errors.department}
        </p>
      ) : null}
      <p className={styles.hint}>You can unsubscribe at any time. See our privacy notice.</p>
    </form>
  );
}
