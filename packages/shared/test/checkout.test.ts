import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addressSchema,
  cardBrand,
  cardSchema,
  checkoutSchema,
  contactSchema,
  emailSchema,
  expiryValid,
  luhnValid,
  newsletterSchema,
  passwordSchema,
  registerSchema,
  shippingCost,
  TEST_CARDS,
} from '../src';

afterEach(() => vi.useRealTimers());

describe('shipping cost', () => {
  it('keeps standard delivery free from €60', () => {
    expect(shippingCost('standard', 5999)).toBe(495);
    expect(shippingCost('standard', 6000)).toBe(0);
  });

  it('always charges €9.95 for express', () => {
    expect(shippingCost('express', 2000)).toBe(995);
    expect(shippingCost('express', 20000)).toBe(995);
  });
});

describe('card checks', () => {
  it('validates the Luhn check digit', () => {
    expect(luhnValid(TEST_CARDS.success.replace(/ /g, ''))).toBe(true);
    expect(luhnValid(TEST_CARDS.declined.replace(/ /g, ''))).toBe(true);
    expect(luhnValid('4242424242424241')).toBe(false);
    expect(luhnValid('abc')).toBe(false);
  });

  it('recognises the card brand', () => {
    expect(cardBrand('4242424242424242')).toBe('visa');
    expect(cardBrand('5555555555554444')).toBe('mastercard');
    expect(cardBrand('378282246310005')).toBe('amex');
  });

  it('accepts this month or later as expiry, nothing in the past', () => {
    const now = new Date('2026-11-15T12:00:00Z');
    expect(expiryValid('11/26', now)).toBe(true);
    expect(expiryValid('01/27', now)).toBe(true);
    expect(expiryValid('10/26', now)).toBe(false);
    expect(expiryValid('13/27', now)).toBe(false);
    expect(expiryValid('1127', now)).toBe(false);
  });

  it('normalises spaces in the card number and reports clear errors', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
    const ok = cardSchema.parse({ name: 'Mira Hoffmann', number: '4242 4242 4242 4242', expiry: '12/28', cvc: '123' });
    expect(ok.number).toBe('4242424242424242');
    const bad = cardSchema.safeParse({ name: 'M', number: '4242 4242 4242 4241', expiry: '01/20', cvc: '12' });
    expect(bad.success).toBe(false);
    const fields = bad.error!.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(['name', 'number', 'expiry', 'cvc']));
  });
});

describe('account schemas', () => {
  it('normalises e-mail addresses', () => {
    expect(emailSchema.parse('  Mira.Hoffmann@Example.COM ')).toBe('mira.hoffmann@example.com');
    expect(emailSchema.safeParse('not-an-email').success).toBe(false);
  });

  it('asks for at least 10 characters in a password, nothing else', () => {
    expect(passwordSchema.safeParse('short').success).toBe(false);
    expect(passwordSchema.safeParse('long enough phrase').success).toBe(true);
    expect(registerSchema.safeParse({ name: 'Mira', email: 'm@example.com', password: 'aaaaaaaaaa' }).success).toBe(true);
  });

  it('only accepts German 5-digit postcodes', () => {
    const base = { name: 'Mira Hoffmann', line1: 'Lindenstraße 4', city: 'Hamburg' };
    expect(addressSchema.parse({ ...base, postalCode: '20457' })).toMatchObject({ country: 'DE', postalCode: '20457' });
    expect(addressSchema.safeParse({ ...base, postalCode: '2045' }).success).toBe(false);
    expect(addressSchema.safeParse({ ...base, postalCode: '20457', country: 'FR' }).success).toBe(false);
  });
});

describe('checkout schema', () => {
  const valid = {
    email: 'mira@example.com',
    shippingAddress: { name: 'Mira Hoffmann', line1: 'Lindenstraße 4', postalCode: '20457', city: 'Hamburg' },
    shippingMethod: 'standard',
    payment: { method: 'invoice' },
    idempotencyKey: '6f1c1f0e-3b1a-4a4e-9a51-2d7c1e9b0a11',
  };

  it('accepts invoice without card details', () => {
    expect(checkoutSchema.parse(valid).newsletter).toBe(false);
  });

  it('requires card details for card payment', () => {
    expect(checkoutSchema.safeParse({ ...valid, payment: { method: 'card' } }).success).toBe(false);
  });

  it('rejects an unknown delivery option or missing idempotency key', () => {
    expect(checkoutSchema.safeParse({ ...valid, shippingMethod: 'drone' }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, idempotencyKey: 'abc' }).success).toBe(false);
  });
});

describe('forms', () => {
  it('validates the contact form, with an optional order number', () => {
    const base = { name: 'Mira', email: 'mira@example.com', topic: 'order', message: 'Where is my parcel please?' };
    expect(contactSchema.parse({ ...base, orderNumber: ' fw-10482 ' }).orderNumber).toBe('FW-10482');
    expect(contactSchema.parse({ ...base, orderNumber: '' }).orderNumber).toBeUndefined();
    expect(contactSchema.safeParse({ ...base, orderNumber: '12345' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...base, message: 'hi' }).success).toBe(false);
  });

  it('validates the newsletter sign-up', () => {
    expect(newsletterSchema.parse({ email: 'A@B.de' }).email).toBe('a@b.de');
    expect(newsletterSchema.parse({ email: 'a@b.de', department: '' }).department).toBeUndefined();
    expect(newsletterSchema.parse({ email: 'a@b.de', department: 'men' }).department).toBe('men');
    expect(newsletterSchema.safeParse({ email: 'a@b.de', department: 'kids' }).success).toBe(false);
  });
});
