import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@fadenwerk/shared';
import { buildApp } from '../src/app';
import { hashPassword, verifyPassword } from '../src/auth/password';
import { hashToken, newToken, type SessionStore } from '../src/auth/sessions';
import type { UserRepository } from '../src/auth/users';
import { EMPTY_CART, type CartRepository } from '../src/cart/repository';
import type { CatalogueRepository } from '../src/catalogue/repository';
import { channelFor } from '../src/checkout/service';
import { mockCharge } from '../src/checkout/mock-payment';
import { ApiError } from '../src/errors';

const mira: SessionUser = { id: 7, name: 'Mira Hoffmann', email: 'mira@example.com', role: 'customer' };

describe('passwords and tokens', () => {
  it('hashes with argon2id and verifies only the right password', async () => {
    const stored = await hashPassword('correct horse battery');
    expect(stored.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(stored, 'correct horse battery')).toBe(true);
    expect(await verifyPassword(stored, 'wrong password!!')).toBe(false);
  });

  it('treats a missing account like a wrong password', async () => {
    expect(await verifyPassword(null, 'anything at all')).toBe(false);
  });

  it('creates long random session tokens and stores only a hash', () => {
    const a = newToken();
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(newToken()).not.toBe(a);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).not.toContain(a);
  });
});

describe('mock payment', () => {
  const card = (number: string) => ({ method: 'card' as const, card: { name: 'Mira', number, expiry: '12/30', cvc: '123' } });

  it('captures a valid card and keeps only brand and last four digits', () => {
    const result = mockCharge(card('4242424242424242'), 5900);
    expect(result).toMatchObject({ ok: true, status: 'captured', brand: 'visa', last4: '4242' });
    expect(JSON.stringify(result)).not.toContain('424242424242');
  });

  it('declines the declined test card', () => {
    expect(mockCharge(card('4000000000000002'), 5900)).toMatchObject({ ok: false, code: 'card_declined' });
  });

  it('authorises invoice payments without card data', () => {
    expect(mockCharge({ method: 'invoice' }, 5900)).toMatchObject({ ok: true, status: 'authorized', last4: null });
  });
});

describe('sales channel', () => {
  it('records phones as mobile web and everything else as web', () => {
    expect(channelFor('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148')).toBe('mobile_web');
    expect(channelFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('web');
    expect(channelFor(undefined)).toBe('web');
  });
});

describe('auth routes', () => {
  const sessions = {
    create: vi.fn<SessionStore['create']>(async () => ({ token: 'tok_123', expiresAt: new Date() })),
    find: vi.fn<SessionStore['find']>(async (token) => (token === 'valid' ? mira : null)),
    destroy: vi.fn<SessionStore['destroy']>(async () => {}),
  };
  const users = {
    findByEmail: vi.fn<UserRepository['findByEmail']>(async () => null),
    create: vi.fn<UserRepository['create']>(async ({ name, email }) => ({ id: 9, name, email, role: 'customer' as const })),
    recordLogin: vi.fn<UserRepository['recordLogin']>(async () => {}),
  };
  const carts = {
    getCart: vi.fn(async () => EMPTY_CART),
    addItem: vi.fn(),
    setQuantity: vi.fn(),
    claimForUser: vi.fn<CartRepository['claimForUser']>(async () => 'c0ffee00-0000-4000-8000-000000000001'),
  } as unknown as CartRepository;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp({
      catalogue: {} as CatalogueRepository,
      carts,
      users,
      sessions,
      health: async () => ({ status: 'ok', database: 'ok', demoData: true, time: '' }),
      corsOrigins: ['http://localhost:3000'],
    });
  });
  afterAll(() => app.close());
  beforeEach(() => vi.clearAllMocks());

  it('registers, signs in with an httpOnly session cookie and claims the guest bag', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { name: 'Mira Hoffmann', email: 'Mira@Example.com', password: 'a long passphrase' },
      cookies: { fw_cart: 'guest-cart' },
    });
    expect(res.statusCode).toBe(201);
    expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ email: 'mira@example.com' }));
    expect(users.create.mock.calls[0]![0].passwordHash).toMatch(/^\$argon2id\$/);
    const cookies = String(res.headers['set-cookie']);
    expect(cookies).toMatch(/fw_session=tok_123;.*HttpOnly/);
    expect(cookies).toContain('SameSite=Lax');
    expect(carts.claimForUser).toHaveBeenCalledWith('guest-cart', 9);
    expect(res.json()).not.toHaveProperty('passwordHash');
  });

  it('refuses short passwords with a field message', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { name: 'M', email: 'm@example.com', password: 'short' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().issues[0]).toMatchObject({ path: 'password' });
  });

  it('reports a taken e-mail on the e-mail field', async () => {
    users.create.mockRejectedValueOnce(new ApiError(409, 'email_taken', 'exists', { field: 'email' }));
    const res = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { name: 'Mira', email: 'm@example.com', password: 'long enough pass' } });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: 'email_taken', field: 'email' });
  });

  it('gives the same answer for an unknown e-mail and a wrong password', async () => {
    const unknown = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'nobody@example.com', password: 'whatever123' } });
    users.findByEmail.mockResolvedValueOnce({ ...mira, passwordHash: await hashPassword('the right one!') });
    const wrong = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: mira.email, password: 'not the right one' } });
    expect(unknown.statusCode).toBe(401);
    expect(wrong.statusCode).toBe(401);
    expect(unknown.json()).toEqual(wrong.json());
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('logs in with the right password, replacing any old session', async () => {
    users.findByEmail.mockResolvedValueOnce({ ...mira, passwordHash: await hashPassword('the right one!') });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: mira.email, password: 'the right one!' },
      cookies: { fw_session: 'old-session' },
    });
    expect(res.statusCode).toBe(200);
    expect(sessions.destroy).toHaveBeenCalledWith('old-session');
    expect(res.json()).toEqual(mira);
  });

  it('knows who is signed in, and answers 401 otherwise', async () => {
    expect((await app.inject({ url: '/api/v1/auth/me', cookies: { fw_session: 'valid' } })).json()).toEqual(mira);
    expect((await app.inject({ url: '/api/v1/auth/me' })).statusCode).toBe(401);
  });

  it('logs out by deleting the session and both cookies', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/auth/logout', cookies: { fw_session: 'valid' } });
    expect(res.statusCode).toBe(204);
    expect(sessions.destroy).toHaveBeenCalledWith('valid');
    const cookies = String(res.headers['set-cookie']);
    expect(cookies).toMatch(/fw_session=;/);
    expect(cookies).toMatch(/fw_cart=;/);
  });

  it('refuses write requests from a foreign origin (CSRF)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { origin: 'https://evil.example' },
      cookies: { fw_session: 'valid' },
    });
    expect(res.statusCode).toBe(403);
    expect(sessions.destroy).not.toHaveBeenCalled();
    const ok = await app.inject({ method: 'POST', url: '/api/v1/auth/logout', headers: { origin: 'http://localhost:3000' } });
    expect(ok.statusCode).toBe(204);
  });
});
