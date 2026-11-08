'use client';

import { useCallback, useId, useRef, useState, type ChangeEvent, type FocusEvent } from 'react';
import type { z } from 'zod';
import type { ApiFailure } from '@/lib/client-api';

/** Values are kept flat with dot paths ("shippingAddress.postalCode") and nested only for validation. */
export type FormValues = Record<string, string | boolean>;

export function unflatten(values: FormValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(values)) {
    const keys = path.split('.');
    let node = out;
    keys.slice(0, -1).forEach((k) => {
      node[k] = (node[k] as Record<string, unknown>) ?? {};
      node = node[k] as Record<string, unknown>;
    });
    node[keys[keys.length - 1]!] = value;
  }
  return out;
}

/** Zod issues → { "dot.path": "first message" } */
export function issuesToErrors(issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey> | string; message: string }>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = Array.isArray(issue.path) ? issue.path.map(String).join('.') : String(issue.path);
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export interface FormApi<T> {
  formId: string;
  values: FormValues;
  errors: Record<string, string>;
  /** Error summary is shown after a failed submit. */
  submitted: boolean;
  submitting: boolean;
  /** Message that doesn't belong to one field, e.g. "network error". */
  formError: string | null;
  set(name: string, value: string | boolean): void;
  fieldId(name: string): string;
  /** Props for a text input: value, change, validate on blur, ARIA wiring. */
  input(name: string): {
    id: string;
    name: string;
    value: string;
    onChange(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>): void;
    onBlur(e: FocusEvent): void;
    'aria-invalid': boolean | undefined;
    'aria-describedby': string | undefined;
  };
  /** Validates everything, then calls `onValid`; a returned ApiFailure is mapped onto the fields. */
  submit(onValid: (data: T) => Promise<ApiFailure | void>): (e?: { preventDefault(): void }) => Promise<void>;
  /** Validate only these fields (multi-step forms). Returns true when they're all fine. */
  validateFields(names: string[]): boolean;
  setServerFailure(failure: ApiFailure): void;
}

/**
 * Small form helper around one Zod schema, the same schema the API uses.
 * Errors show on blur once a field was touched, and all at once (with a summary) on submit.
 */
export function useForm<S extends z.ZodType>(schema: S, initial: FormValues): FormApi<z.infer<S>> {
  const formId = useId();
  const [values, setValues] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const validateAll = useCallback(() => {
    const result = schema.safeParse(unflatten(valuesRef.current));
    const errors: Record<string, string> = result.success ? {} : issuesToErrors(result.error.issues);
    return { data: result.success ? (result.data as z.infer<S>) : null, errors };
  }, [schema]);

  const fieldId = useCallback((name: string) => `${formId}-${name.replace(/\./g, '-')}`, [formId]);

  const validateFields = useCallback(
    (names: string[]) => {
      const { errors: all } = validateAll();
      setErrors((prev) => {
        const next = { ...prev };
        for (const n of names) {
          if (all[n]) next[n] = all[n]!;
          else delete next[n];
        }
        return next;
      });
      return names.every((n) => !all[n]);
    },
    [validateAll],
  );

  const set = useCallback((name: string, value: string | boolean) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    // Clear the error as soon as the shopper starts fixing it
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  const setServerFailure = useCallback(
    (failure: ApiFailure) => {
      if (failure.issues?.length) setErrors(issuesToErrors(failure.issues));
      else if (failure.field) setErrors({ [failure.field]: failure.message });
      else setFormError(failure.message);
      setSubmitted(true);
      requestAnimationFrame(() => document.getElementById(`${formId}-summary`)?.focus());
    },
    [formId],
  );

  return {
    formId,
    values,
    errors,
    submitted,
    submitting,
    formError,
    set,
    fieldId,
    validateFields,
    setServerFailure,
    input: (name) => ({
      id: fieldId(name),
      name,
      value: String(values[name] ?? ''),
      onChange: (e) => set(name, e.target.value),
      onBlur: () => {
        if (String(valuesRef.current[name] ?? '') !== '' || submitted) validateFields([name]);
      },
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `${fieldId(name)}-error` : undefined,
    }),
    submit: (onValid) => async (e) => {
      e?.preventDefault();
      setFormError(null);
      const { data, errors: found } = validateAll();
      setErrors(found);
      setSubmitted(true);
      if (!data) {
        // Move focus to the summary so keyboard and screen-reader users hear what to fix
        requestAnimationFrame(() => document.getElementById(`${formId}-summary`)?.focus());
        return;
      }
      setSubmitting(true);
      try {
        const failure = await onValid(data);
        if (failure) setServerFailure(failure);
      } finally {
        setSubmitting(false);
      }
    },
  };
}
