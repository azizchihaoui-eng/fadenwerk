'use client';

import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from '@/components/ui/Button';
import type { FormApi } from './useForm';
import styles from './forms.module.scss';

interface FieldBase {
  form: FormApi<unknown>;
  name: string;
  label: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
}

function FieldShell({ form, name, label, hint, optional, className, children }: FieldBase & { children: ReactNode }) {
  const id = form.fieldId(name);
  const error = form.errors[name];
  return (
    <div className={cx(styles.field, error && styles.invalid, className)}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {optional ? <span className={styles.optional}> (optional)</span> : null}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          <span aria-hidden="true">!</span> {error}
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = FieldBase &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'form' | 'name'> & {
    /** A control shown inside the input on the right, e.g. a show-password button. */
    trailing?: ReactNode;
  };

/** Label above, hint, input, error below, all wired with ARIA. */
export function TextField({ form, name, label, hint, optional, className, trailing, ...input }: TextFieldProps) {
  const props = form.input(name);
  const id = form.fieldId(name);
  const describedBy = [hint ? `${id}-hint` : null, props['aria-describedby']].filter(Boolean).join(' ') || undefined;
  const field = <input {...props} {...input} aria-describedby={describedBy} required={!optional} className={cx(styles.input, trailing ? styles.withTrailing : undefined)} />;
  return (
    <FieldShell form={form} name={name} label={label} hint={hint} optional={optional} className={className}>
      {trailing ? (
        <div className={styles.inputWrap}>
          {field}
          <div className={styles.trailing}>{trailing}</div>
        </div>
      ) : (
        field
      )}
    </FieldShell>
  );
}

export function TextArea({ form, name, label, hint, optional, className, rows = 5, maxLength }: FieldBase & { rows?: number; maxLength?: number }) {
  const props = form.input(name);
  const id = form.fieldId(name);
  const describedBy = [hint ? `${id}-hint` : null, props['aria-describedby']].filter(Boolean).join(' ') || undefined;
  const length = String(form.values[name] ?? '').length;
  return (
    <FieldShell form={form} name={name} label={label} hint={hint} optional={optional} className={className}>
      <textarea {...props} rows={rows} maxLength={maxLength} aria-describedby={describedBy} required={!optional} className={styles.input} />
      {maxLength ? (
        <p className={cx(styles.counter, 'tabular')} aria-live="polite">
          {length} / {maxLength}
        </p>
      ) : null}
    </FieldShell>
  );
}

export function SelectField({ form, name, label, hint, optional, className, options }: FieldBase & { options: ReadonlyArray<{ value: string; label: string }> }) {
  const props = form.input(name);
  return (
    <FieldShell form={form} name={name} label={label} hint={hint} optional={optional} className={className}>
      <select {...props} required={!optional} className={cx(styles.input, styles.select)}>
        <option value="">Please choose</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function Checkbox({ form, name, label, hint }: { form: FormApi<unknown>; name: string; label: ReactNode; hint?: string }) {
  const id = form.fieldId(name);
  return (
    <div className={styles.checkbox}>
      <input
        type="checkbox"
        id={id}
        checked={Boolean(form.values[name])}
        onChange={(e) => form.set(name, e.target.checked)}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      <label htmlFor={id}>
        {label}
        {hint ? (
          <span id={`${id}-hint`} className={styles.hint}>
            {hint}
          </span>
        ) : null}
      </label>
    </div>
  );
}

/** Shown after a failed submit: a focusable list of links to each field that needs attention. */
export function ErrorSummary({ form, labels }: { form: FormApi<unknown>; labels: Record<string, string> }) {
  const entries = Object.entries(form.errors);
  if (!form.submitted || (entries.length === 0 && !form.formError)) return null;
  return (
    <div id={`${form.formId}-summary`} className={styles.summary} role="alert" tabIndex={-1}>
      {entries.length > 0 ? (
        <>
          <h2>{entries.length === 1 ? 'Please check one field' : `Please check ${entries.length} fields`}</h2>
          <ul>
            {entries.map(([name, message]) => (
              <li key={name}>
                <a
                  href={`#${form.fieldId(name)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(form.fieldId(name))?.focus();
                  }}
                >
                  {labels[name] ?? name}: {message}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>{form.formError}</p>
      )}
    </div>
  );
}
