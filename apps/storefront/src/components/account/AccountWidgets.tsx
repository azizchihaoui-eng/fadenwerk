'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { addressSchema, type Address } from '@fadenwerk/shared';
import { ErrorSummary, TextField, Checkbox } from '@/components/forms/Fields';
import { useForm } from '@/components/forms/useForm';
import formStyles from '@/components/forms/forms.module.scss';
import { Button } from '@/components/ui/Button';
import { apiFetch } from '@/lib/client-api';
import { useAccount } from './AccountProvider';
import styles from './account.module.scss';

export function SignOutButton() {
  const { logout } = useAccount();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      size="small"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await logout();
      }}
    >
      {busy ? 'Signing out…' : 'Sign out'}
    </Button>
  );
}

const ADDRESS_LABELS = {
  name: 'Full name',
  line1: 'Street and house number',
  line2: 'Address line 2',
  postalCode: 'Postcode',
  city: 'Town or city',
};

/** Saved addresses: list, make default, remove, add. Changes re-render the page from the server. */
export function AddressBook({ addresses }: { addresses: Address[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(addresses.length === 0);
  const [busy, setBusy] = useState<number | null>(null);
  const form = useForm(addressSchema, { name: '', line1: '', line2: '', postalCode: '', city: '', isDefault: false });

  const act = async (id: number, request: Promise<unknown>) => {
    setBusy(id);
    await request;
    setBusy(null);
    router.refresh();
  };

  return (
    <div className={styles.addressBook}>
      {addresses.length > 0 ? (
        <ul role="list" className={styles.addressList}>
          {addresses.map((a) => (
            <li key={a.id} className={styles.addressCard} aria-busy={busy === a.id}>
              {a.isDefault ? <span className="care-label">Default</span> : null}
              <address className={styles.address}>
                {a.name}
                <br />
                {a.line1}
                {a.line2 ? (
                  <>
                    <br />
                    {a.line2}
                  </>
                ) : null}
                <br />
                {a.postalCode} {a.city}
              </address>
              <div className={styles.addressActions}>
                {!a.isDefault ? (
                  <button type="button" onClick={() => act(a.id, apiFetch(`/account/addresses/${a.id}/default`, { method: 'POST' }))}>
                    Make default
                  </button>
                ) : null}
                <button type="button" onClick={() => act(a.id, apiFetch(`/account/addresses/${a.id}`, { method: 'DELETE' }))}>
                  Remove<span className="visually-hidden"> address {a.line1}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>No saved addresses yet. The address of your first order is saved automatically.</p>
      )}

      {adding ? (
        <form
          className={formStyles.form}
          noValidate
          onSubmit={form.submit(async (data) => {
            const result = await apiFetch('/account/addresses', {
              method: 'POST',
              body: JSON.stringify({ ...data, isDefault: Boolean(form.values.isDefault) }),
            });
            if (!result.ok) return result;
            setAdding(false);
            router.refresh();
          })}
        >
          <h3>New address</h3>
          <ErrorSummary form={form} labels={ADDRESS_LABELS} />
          <TextField form={form} name="name" label={ADDRESS_LABELS.name} autoComplete="name" />
          <TextField form={form} name="line1" label={ADDRESS_LABELS.line1} autoComplete="address-line1" />
          <TextField form={form} name="line2" label={ADDRESS_LABELS.line2} autoComplete="address-line2" optional />
          <div className={formStyles.row}>
            <TextField form={form} name="postalCode" label={ADDRESS_LABELS.postalCode} autoComplete="postal-code" inputMode="numeric" maxLength={5} />
            <TextField form={form} name="city" label={ADDRESS_LABELS.city} autoComplete="address-level2" />
          </div>
          <Checkbox form={form} name="isDefault" label="Use as my default address" />
          <div className={styles.formActions}>
            <Button type="submit" disabled={form.submitting}>
              {form.submitting ? 'Saving…' : 'Save address'}
            </Button>
            {addresses.length > 0 ? (
              <Button variant="secondary" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      ) : (
        <Button variant="secondary" size="small" onClick={() => setAdding(true)}>
          Add an address
        </Button>
      )}
    </div>
  );
}
