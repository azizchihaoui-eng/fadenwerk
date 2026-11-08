'use client';

import { useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPrice, RETURN_REASON_LABELS, RETURN_REASONS, returnRequestSchema, type OrderItem } from '@fadenwerk/shared';
import { Button, cx } from '@/components/ui/Button';
import { apiFetch } from '@/lib/client-api';
import formStyles from '@/components/forms/forms.module.scss';
import styles from './returns.module.scss';

interface Line {
  selected: boolean;
  quantity: number;
  reason: string;
  comment: string;
}

/**
 * "Start a return": pick items, how many, and why. Validated with the same schema as the API.
 * Guests pass the token from their private order link.
 */
export function ReturnForm({ orderNumber, items, token }: { orderNumber: string; items: OrderItem[]; token?: string }) {
  const router = useRouter();
  const id = useId();
  const returnable = items.filter((i) => i.returnable > 0);
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Record<number, Line>>(() =>
    Object.fromEntries(returnable.map((i) => [i.id, { selected: false, quantity: i.returnable, reason: '', comment: '' }])),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ rmaNumber: string; refundEstimate: number } | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  if (returnable.length === 0 && !done) return null;

  const update = (itemId: number, patch: Partial<Line>) => {
    setLines((prev) => ({ ...prev, [itemId]: { ...prev[itemId]!, ...patch } }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[`reason-${itemId}`];
      delete next.items;
      return next;
    });
  };

  const selected = returnable.filter((i) => lines[i.id]!.selected);
  const estimate = selected.reduce((sum, i) => sum + i.unitPrice * lines[i.id]!.quantity, 0);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const payload = {
      token,
      items: selected.map((i) => ({
        orderItemId: i.id,
        quantity: lines[i.id]!.quantity,
        reason: lines[i.id]!.reason || undefined,
        comment: lines[i.id]!.comment.trim() || undefined,
      })),
    };
    const result = returnRequestSchema.safeParse(payload);
    if (!result.success) {
      const found: Record<string, string> = {};
      for (const issue of result.error.issues) {
        // items.<index>.reason → reason-<orderItemId>
        const [first, index, field] = issue.path.map(String);
        const key = first === 'items' && field ? `${field}-${selected[Number(index)]!.id}` : 'items';
        found[key] ??= issue.message;
      }
      setErrors(found);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setSubmitting(true);
    const res = await apiFetch<{ rmaNumber: string; refundEstimate: number }>(`/orders/${encodeURIComponent(orderNumber)}/returns`, {
      method: 'POST',
      body: JSON.stringify(result.data),
    });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.message);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setDone(res.data);
    router.refresh(); // the order page re-renders with the new return listed
    requestAnimationFrame(() => doneRef.current?.focus());
  }

  if (done) {
    return (
      <div ref={doneRef} tabIndex={-1} className={styles.done} role="status">
        <p className="care-label">{done.rmaNumber}</p>
        <h3>Your return is registered</h3>
        <p>
          Pack the items in their original packaging and drop the parcel at any DHL point. We’ve e-mailed you a free return label.
          Once the parcel has arrived and been checked, we’ll refund about <strong className="tabular">{formatPrice(done.refundEstimate)}</strong>{' '}
          to your original payment method.
        </p>
        <p className={styles.demo}>Demo shop: no e-mail is sent and no label is created.</p>
      </div>
    );
  }

  const errorCount = Object.keys(errors).length;

  return (
    <div className={styles.wrap}>
      {!open ? (
        <Button variant="secondary" onClick={() => setOpen(true)} aria-expanded={false} aria-controls={`${id}-form`}>
          Start a return
        </Button>
      ) : (
        <form id={`${id}-form`} className={styles.form} onSubmit={submit} noValidate aria-labelledby={`${id}-title`}>
          <h3 id={`${id}-title`}>Which items are you sending back?</h3>

          {errorCount > 0 || formError ? (
            <div ref={summaryRef} tabIndex={-1} role="alert" className={formStyles.summary}>
              {formError ? (
                <p>{formError}</p>
              ) : (
                <>
                  <h2>{errorCount === 1 ? 'Please check one thing' : `Please check ${errorCount} things`}</h2>
                  <ul>
                    {Object.entries(errors).map(([key, message]) => {
                      const item = returnable.find((i) => key.endsWith(`-${i.id}`));
                      const target = key === 'items' ? `${id}-item-${returnable[0]!.id}` : `${id}-${key}`;
                      return (
                        <li key={key}>
                          <a
                            href={`#${target}`}
                            onClick={(e) => {
                              e.preventDefault();
                              document.getElementById(target)?.focus();
                            }}
                          >
                            {item ? `${item.name}: ` : ''}
                            {message}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          ) : null}

          <ul role="list" className={styles.lines}>
            {returnable.map((item) => {
              const line = lines[item.id]!;
              const reasonError = errors[`reason-${item.id}`];
              return (
                <li key={item.id} className={cx(styles.line, line.selected && styles.selected)}>
                  <div className={styles.pick}>
                    <input
                      type="checkbox"
                      id={`${id}-item-${item.id}`}
                      checked={line.selected}
                      onChange={(e) => update(item.id, { selected: e.target.checked })}
                    />
                    <label htmlFor={`${id}-item-${item.id}`}>
                      <span className={styles.name}>{item.name}</span>
                      <span className={styles.meta}>
                        {item.colour} · {item.size} · <span className="tabular">{formatPrice(item.unitPrice)}</span>
                      </span>
                    </label>
                  </div>
                  {line.selected ? (
                    <div className={styles.details}>
                      {item.returnable > 1 ? (
                        <div className={formStyles.field}>
                          <label htmlFor={`${id}-qty-${item.id}`} className={formStyles.label}>
                            How many
                          </label>
                          <select
                            id={`${id}-qty-${item.id}`}
                            className={cx(formStyles.input, formStyles.select)}
                            value={line.quantity}
                            onChange={(e) => update(item.id, { quantity: Number(e.target.value) })}
                          >
                            {Array.from({ length: item.returnable }, (_, n) => n + 1).map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                      <div className={cx(formStyles.field, reasonError && formStyles.invalid)}>
                        <label htmlFor={`${id}-reason-${item.id}`} className={formStyles.label}>
                          Reason
                        </label>
                        <select
                          id={`${id}-reason-${item.id}`}
                          className={cx(formStyles.input, formStyles.select)}
                          value={line.reason}
                          required
                          aria-invalid={reasonError ? true : undefined}
                          aria-describedby={reasonError ? `${id}-reason-${item.id}-error` : undefined}
                          onChange={(e) => update(item.id, { reason: e.target.value })}
                        >
                          <option value="">Please choose</option>
                          {RETURN_REASONS.map((r) => (
                            <option key={r} value={r}>
                              {RETURN_REASON_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        {reasonError ? (
                          <p id={`${id}-reason-${item.id}-error`} className={formStyles.error}>
                            <span aria-hidden="true">!</span> {reasonError}
                          </p>
                        ) : null}
                      </div>
                      <div className={cx(formStyles.field, styles.comment)}>
                        <label htmlFor={`${id}-comment-${item.id}`} className={formStyles.label}>
                          Anything we should know? <span className={formStyles.optional}>(optional)</span>
                        </label>
                        <input
                          id={`${id}-comment-${item.id}`}
                          className={formStyles.input}
                          maxLength={500}
                          value={line.comment}
                          onChange={(e) => update(item.id, { comment: e.target.value })}
                        />
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className={styles.footer}>
            <p aria-live="polite">
              {selected.length === 0 ? (
                'Tick the items you want to return.'
              ) : (
                <>
                  Estimated refund <strong className="tabular">{formatPrice(estimate)}</strong>
                  <span className={styles.meta}> · delivery costs aren’t refunded</span>
                </>
              )}
            </p>
            <div className={styles.actions}>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} aria-disabled={submitting}>
                {submitting ? 'Registering…' : 'Register return'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
