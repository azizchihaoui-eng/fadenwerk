'use client';

import { useState } from 'react';
import { CONTACT_TOPICS, contactSchema } from '@fadenwerk/shared';
import { useAccount } from '@/components/account/AccountProvider';
import { Button } from '@/components/ui/Button';
import { apiFetch } from '@/lib/client-api';
import { ErrorSummary, SelectField, TextArea, TextField } from './Fields';
import { useForm } from './useForm';
import styles from './forms.module.scss';

const LABELS = { name: 'Name', email: 'E-mail', topic: 'Topic', orderNumber: 'Order number', message: 'Your message' };

export function ContactForm() {
  const { user } = useAccount();
  const form = useForm(contactSchema, { name: user?.name ?? '', email: user?.email ?? '', topic: '', orderNumber: '', message: '' });
  const [reference, setReference] = useState<string | null>(null);

  if (reference) {
    return (
      <div className={styles.success} role="status">
        <strong>Message received</strong>
        <p>
          Your reference is <b className="tabular">{reference}</b>. Our team usually answers within one working day. (This is a demo: the
          message is stored, but nobody will reply.)
        </p>
      </div>
    );
  }

  const topic = form.values.topic;
  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={form.submit(async (data) => {
        const result = await apiFetch<{ reference: string }>('/forms/contact', { method: 'POST', body: JSON.stringify(data) });
        if (!result.ok) return result;
        setReference(result.data.reference);
      })}
    >
      <ErrorSummary form={form} labels={LABELS} />
      <div className={styles.row}>
        <TextField form={form} name="name" label={LABELS.name} autoComplete="name" />
        <TextField form={form} name="email" label={LABELS.email} type="email" autoComplete="email" inputMode="email" />
      </div>
      <SelectField form={form} name="topic" label={LABELS.topic} options={CONTACT_TOPICS} />
      {topic === 'order' || topic === 'returns' ? (
        <TextField form={form} name="orderNumber" label={LABELS.orderNumber} optional hint="Like FW-10482. You’ll find it in your order confirmation." autoCapitalize="characters" />
      ) : null}
      <TextArea form={form} name="message" label={LABELS.message} rows={6} maxLength={2000} />
      <Button type="submit" disabled={form.submitting}>
        {form.submitting ? 'Sending…' : 'Send message'}
      </Button>
    </form>
  );
}
