'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  checkoutSchema,
  formatPrice,
  SHIPPING_METHOD_INFO,
  SHIPPING_METHODS,
  shippingCost,
  TEST_CARDS,
  type Address,
  type PlaceOrderResponse,
  type SessionUser,
  type ShippingMethod,
} from '@fadenwerk/shared';
import { useCart } from '@/components/cart/CartProvider';
import { Checkbox, ErrorSummary, TextField } from '@/components/forms/Fields';
import { useForm, type FormValues } from '@/components/forms/useForm';
import formStyles from '@/components/forms/forms.module.scss';
import { ProductPhoto } from '@/components/product/ProductPhoto';
import { ProductVisual } from '@/components/product/ProductVisual';
import { Button, ButtonLink, cx } from '@/components/ui/Button';
import { CheckIcon } from '@/components/ui/icons';
import { apiFetch } from '@/lib/client-api';
import styles from './checkout.module.scss';

type Step = 'address' | 'delivery' | 'payment';
const STEPS: Array<{ id: Step; label: string }> = [
  { id: 'address', label: 'Address' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'payment', label: 'Payment' },
];

const LABELS: Record<string, string> = {
  email: 'E-mail',
  'shippingAddress.name': 'Full name',
  'shippingAddress.line1': 'Street and house number',
  'shippingAddress.line2': 'Address line 2',
  'shippingAddress.postalCode': 'Postcode',
  'shippingAddress.city': 'Town or city',
  shippingMethod: 'Delivery option',
  'payment.card.name': 'Name on card',
  'payment.card.number': 'Card number',
  'payment.card.expiry': 'Expiry date',
  'payment.card.cvc': 'Security code',
  payment: 'Payment',
};

const ADDRESS_FIELDS = ['email', 'shippingAddress.name', 'shippingAddress.line1', 'shippingAddress.line2', 'shippingAddress.postalCode', 'shippingAddress.city'];
const CARD_FIELDS = ['payment.card.name', 'payment.card.number', 'payment.card.expiry', 'payment.card.cvc'];

/** "4242424242424242" → "4242 4242 4242 4242" while typing. */
const formatCardNumber = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
/** "1228" → "12/28" while typing. */
const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

function addressValues(a: Pick<Address, 'name' | 'line1' | 'line2' | 'postalCode' | 'city'> | null): FormValues {
  return {
    'shippingAddress.name': a?.name ?? '',
    'shippingAddress.line1': a?.line1 ?? '',
    'shippingAddress.line2': a?.line2 ?? '',
    'shippingAddress.postalCode': a?.postalCode ?? '',
    'shippingAddress.city': a?.city ?? '',
  };
}

export function CheckoutFlow({ user, addresses }: { user: SessionUser | null; addresses: Address[] }) {
  const router = useRouter();
  const { cart, ready, reload } = useCart();
  const preferred = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
  const [step, setStep] = useState<Step>('address');
  const [done, setDone] = useState<Set<Step>>(new Set());
  const [savedAddressId, setSavedAddressId] = useState<number | 'new'>(preferred?.id ?? 'new');
  const headings = useRef<Record<Step, HTMLHeadingElement | null>>({ address: null, delivery: null, payment: null });

  const form = useForm(checkoutSchema, {
    email: user?.email ?? '',
    ...addressValues(preferred),
    shippingMethod: 'standard',
    'payment.method': 'card',
    'payment.card.name': '',
    'payment.card.number': '',
    'payment.card.expiry': '',
    'payment.card.cvc': '',
    newsletter: false,
    idempotencyKey: '',
  });
  const v = form.values;

  // One key per visit to the checkout: retries and double clicks can never create two orders
  const setValue = form.set;
  useEffect(() => {
    setValue('idempotencyKey', crypto.randomUUID());
  }, [setValue]);
  const method = v.shippingMethod as ShippingMethod;
  const shipping = shippingCost(method, cart.subtotal);
  const blocked = cart.lines.some((l) => l.problem !== null);

  const go = (next: Step) => {
    setStep(next);
    requestAnimationFrame(() => headings.current[next]?.focus());
  };

  const complete = (current: Step, fields: string[], next: Step) => {
    if (!form.validateFields(fields)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setDone((d) => new Set(d).add(current));
    go(next);
  };

  const chooseSaved = (id: number | 'new') => {
    setSavedAddressId(id);
    const a = id === 'new' ? null : addresses.find((x) => x.id === id) ?? null;
    for (const [key, value] of Object.entries(addressValues(a))) form.set(key, value);
  };

  if (ready && cart.lines.length === 0) {
    return (
      <div className={styles.emptyState}>
        <h1>Your bag is empty</h1>
        <p>Add something you like, then come back to check out.</p>
        <ButtonLink href="/women/all?sort=newest">Discover new in</ButtonLink>
      </div>
    );
  }

  const placeOrder = form.submit(async (data) => {
    const result = await apiFetch<PlaceOrderResponse>('/checkout/orders', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!result.ok) {
      if (result.error === 'cart_empty') router.push('/cart');
      if (result.error === 'stock_changed') await reload();
      return result;
    }
    await reload();
    router.push(`/checkout/confirmation/${result.data.number}?token=${encodeURIComponent(result.data.accessToken)}`);
  });

  const stepIndex = STEPS.findIndex((s) => s.id === step);

  return (
    <div className={styles.layout}>
      <div className={styles.main}>
        <h1 className={styles.title}>Checkout</h1>

        <ol className={styles.stepper} aria-label="Checkout steps">
          {[...STEPS, { id: 'done' as const, label: 'Done' }].map((s, i) => {
            const state = i < stepIndex ? 'done' : i === stepIndex ? 'now' : 'todo';
            return (
              <li key={s.id} className={styles[state]} aria-current={state === 'now' ? 'step' : undefined}>
                <span className={styles.node} aria-hidden="true">
                  {state === 'done' ? <CheckIcon size={12} strokeWidth={3} /> : null}
                </span>
                <span>{s.label}</span>
              </li>
            );
          })}
        </ol>

        <form noValidate onSubmit={placeOrder} className={styles.form}>
          <ErrorSummary form={form} labels={LABELS} />

          {/* ---------- 1. Address ---------- */}
          <section className={cx(styles.section, step === 'address' && styles.open)} aria-labelledby="step-address">
            <div className={styles.sectionHead}>
              <h2 id="step-address" tabIndex={-1} ref={(el) => { headings.current.address = el; }}>
                <span className={styles.stepNo}>1</span> Contact and address
              </h2>
              {step !== 'address' && done.has('address') ? (
                <button type="button" className={styles.change} onClick={() => go('address')}>
                  Change<span className="visually-hidden"> address</span>
                </button>
              ) : null}
            </div>
            {step === 'address' ? (
              <div className={formStyles.form}>
                {!user ? (
                  <p className={styles.muted}>
                    Have an account? <Link href="/account/login?next=/checkout">Sign in</Link> for saved addresses, or continue as a guest.
                  </p>
                ) : null}
                <TextField
                  form={form}
                  name="email"
                  label={LABELS.email!}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  hint="For your order confirmation and tracking link."
                />
                {addresses.length > 0 ? (
                  <fieldset className={styles.saved}>
                    <legend>Deliver to</legend>
                    {addresses.map((a) => (
                      <label key={a.id} className={styles.radioCard}>
                        <input type="radio" name="saved-address" checked={savedAddressId === a.id} onChange={() => chooseSaved(a.id)} />
                        <span>
                          <b>{a.name}</b>
                          <span className={styles.muted}>
                            {a.line1}, {a.postalCode} {a.city}
                          </span>
                        </span>
                      </label>
                    ))}
                    <label className={styles.radioCard}>
                      <input type="radio" name="saved-address" checked={savedAddressId === 'new'} onChange={() => chooseSaved('new')} />
                      <span>
                        <b>A new address</b>
                      </span>
                    </label>
                  </fieldset>
                ) : null}
                {savedAddressId === 'new' ? (
                  <>
                    <TextField form={form} name="shippingAddress.name" label={LABELS['shippingAddress.name']!} autoComplete="shipping name" />
                    <TextField form={form} name="shippingAddress.line1" label={LABELS['shippingAddress.line1']!} autoComplete="shipping address-line1" />
                    <TextField form={form} name="shippingAddress.line2" label={LABELS['shippingAddress.line2']!} autoComplete="shipping address-line2" optional hint="Floor, c/o, company" />
                    <div className={formStyles.row}>
                      <TextField
                        form={form}
                        name="shippingAddress.postalCode"
                        label={LABELS['shippingAddress.postalCode']!}
                        autoComplete="shipping postal-code"
                        inputMode="numeric"
                        maxLength={5}
                      />
                      <TextField form={form} name="shippingAddress.city" label={LABELS['shippingAddress.city']!} autoComplete="shipping address-level2" />
                    </div>
                    <p className={styles.muted}>We currently deliver to Germany.</p>
                  </>
                ) : null}
                <Button onClick={() => complete('address', ADDRESS_FIELDS, 'delivery')}>Continue to delivery</Button>
              </div>
            ) : done.has('address') ? (
              <p className={styles.recap}>
                {v.email}
                <br />
                {v['shippingAddress.name']}, {v['shippingAddress.line1']}, {v['shippingAddress.postalCode']} {v['shippingAddress.city']}
              </p>
            ) : null}
          </section>

          {/* ---------- 2. Delivery ---------- */}
          <section className={cx(styles.section, step === 'delivery' && styles.open)} aria-labelledby="step-delivery">
            <div className={styles.sectionHead}>
              <h2 id="step-delivery" tabIndex={-1} ref={(el) => { headings.current.delivery = el; }}>
                <span className={styles.stepNo}>2</span> Delivery
              </h2>
              {step !== 'delivery' && done.has('delivery') ? (
                <button type="button" className={styles.change} onClick={() => go('delivery')}>
                  Change<span className="visually-hidden"> delivery</span>
                </button>
              ) : null}
            </div>
            {step === 'delivery' ? (
              <div className={formStyles.form}>
                <fieldset className={styles.saved}>
                  <legend className="visually-hidden">Delivery option</legend>
                  {SHIPPING_METHODS.map((m) => {
                    const cost = shippingCost(m, cart.subtotal);
                    return (
                      <label key={m} className={styles.radioCard}>
                        <input type="radio" name="shippingMethod" checked={method === m} onChange={() => form.set('shippingMethod', m)} />
                        <span>
                          <b>{SHIPPING_METHOD_INFO[m].label}</b>
                          <span className={styles.muted}>{SHIPPING_METHOD_INFO[m].eta}</span>
                        </span>
                        <span className={cx(styles.price, 'tabular')}>{cost === 0 ? 'Free' : formatPrice(cost)}</span>
                      </label>
                    );
                  })}
                </fieldset>
                <Button onClick={() => complete('delivery', ['shippingMethod'], 'payment')}>Continue to payment</Button>
              </div>
            ) : done.has('delivery') ? (
              <p className={styles.recap}>
                {SHIPPING_METHOD_INFO[method].label}, {SHIPPING_METHOD_INFO[method].eta} · {shipping === 0 ? 'Free' : formatPrice(shipping)}
              </p>
            ) : null}
          </section>

          {/* ---------- 3. Payment ---------- */}
          <section className={cx(styles.section, step === 'payment' && styles.open)} aria-labelledby="step-payment">
            <div className={styles.sectionHead}>
              <h2 id="step-payment" tabIndex={-1} ref={(el) => { headings.current.payment = el; }}>
                <span className={styles.stepNo}>3</span> Payment
              </h2>
            </div>
            {step === 'payment' ? (
              <div className={formStyles.form}>
                <p className={styles.testCards}>
                  <span className="care-label">Test payment</span> No real money is taken. Use <b className="tabular">{TEST_CARDS.success}</b> with any
                  future date and any 3 digits. <span className="tabular">{TEST_CARDS.declined}</span> is declined.
                </p>
                <fieldset className={styles.saved}>
                  <legend className="visually-hidden">Payment method</legend>
                  <label className={styles.radioCard}>
                    <input type="radio" name="payment.method" checked={v['payment.method'] === 'card'} onChange={() => form.set('payment.method', 'card')} />
                    <span>
                      <b>Card</b>
                      <span className={styles.muted}>Visa, Mastercard, American Express</span>
                    </span>
                  </label>
                  <label className={styles.radioCard}>
                    <input type="radio" name="payment.method" checked={v['payment.method'] === 'invoice'} onChange={() => form.set('payment.method', 'invoice')} />
                    <span>
                      <b>Invoice</b>
                      <span className={styles.muted}>Pay within 14 days of delivery</span>
                    </span>
                  </label>
                </fieldset>

                {v['payment.method'] === 'card' ? (
                  <div className={styles.card}>
                    <TextField form={form} name="payment.card.name" label={LABELS['payment.card.name']!} autoComplete="cc-name" />
                    <TextField
                      form={form}
                      name="payment.card.number"
                      label={LABELS['payment.card.number']!}
                      autoComplete="cc-number"
                      inputMode="numeric"
                      onChange={(e) => form.set('payment.card.number', formatCardNumber(e.target.value))}
                    />
                    <div className={styles.cardRow}>
                      <TextField
                        form={form}
                        name="payment.card.expiry"
                        label={LABELS['payment.card.expiry']!}
                        hint="MM/YY"
                        autoComplete="cc-exp"
                        inputMode="numeric"
                        onChange={(e) => form.set('payment.card.expiry', formatExpiry(e.target.value))}
                      />
                      <TextField
                        form={form}
                        name="payment.card.cvc"
                        label={LABELS['payment.card.cvc']!}
                        hint="3 or 4 digits"
                        autoComplete="cc-csc"
                        inputMode="numeric"
                        maxLength={4}
                      />
                    </div>
                  </div>
                ) : null}

                {form.errors.payment ? (
                  <p className={styles.paymentError} role="alert">
                    {form.errors.payment}
                  </p>
                ) : null}

                <Checkbox form={form} name="newsletter" label="Send me the Fadenwerk newsletter" hint="New arrivals and stories, about twice a month." />

                {blocked ? (
                  <p className={styles.paymentError} role="alert">
                    Some items changed while you were checking out. <Link href="/cart">Review your bag</Link> to continue.
                  </p>
                ) : null}

                <Button type="submit" full disabled={form.submitting || blocked || !ready}>
                  {form.submitting ? 'Placing your order…' : `Pay ${formatPrice(cart.subtotal + shipping)}`}
                </Button>
                <p className={styles.legal}>
                  By placing your order you agree to the <Link href="/legal/terms">terms</Link>. Free returns within 30 days.
                </p>
              </div>
            ) : null}
          </section>
        </form>
      </div>

      <aside className={styles.summary} aria-labelledby="summary-title">
        <h2 id="summary-title">
          Your order <span className={cx(styles.muted, 'tabular')}>({cart.itemCount})</span>
        </h2>
        <ul role="list" className={styles.lines}>
          {cart.lines.map((l) => (
            <li key={l.sku}>
              <span className={styles.thumb}>
                {l.image ? <ProductPhoto image={l.image} sizes="56px" /> : <ProductVisual category={l.category} colour={l.colour.hex} />}
                <span className={styles.qty} aria-label={`Quantity ${l.quantity}`}>
                  {l.quantity}
                </span>
              </span>
              <span className={styles.lineText}>
                <span>{l.name}</span>
                <span className={styles.muted}>
                  {l.colour.name} · {l.size}
                </span>
                {l.problem ? <span className={styles.lineProblem}>{l.problem === 'out_of_stock' ? 'Sold out' : `Only ${l.maxQuantity} left`}</span> : null}
              </span>
              <span className="tabular">{formatPrice(l.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className={styles.totals}>
          <div>
            <dt>Subtotal</dt>
            <dd className="tabular">{formatPrice(cart.subtotal)}</dd>
          </div>
          <div>
            <dt>{SHIPPING_METHOD_INFO[method].label}</dt>
            <dd className="tabular">{shipping === 0 ? 'Free' : formatPrice(shipping)}</dd>
          </div>
          <div className={styles.total}>
            <dt>
              Total <span className={styles.muted}>incl. VAT</span>
            </dt>
            <dd className="tabular">{formatPrice(cart.subtotal + shipping)}</dd>
          </div>
        </dl>
        <Link href="/cart" className={styles.editBag}>
          Edit bag
        </Link>
      </aside>
    </div>
  );
}
