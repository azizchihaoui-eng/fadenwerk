import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { loginSchema, registerSchema } from '@fadenwerk/shared';
import { clearSessionCookie, requireUser, setSessionCookie } from '../auth/context';
import { hashPassword, verifyPassword } from '../auth/password';
import { SESSION_COOKIE, type SessionStore } from '../auth/sessions';
import type { UserRepository } from '../auth/users';
import type { CartRepository } from '../cart/repository';
import { ApiError } from '../errors';
import { CART_COOKIE, setCartCookie } from './cart';

interface Options {
  users: UserRepository;
  sessions: SessionStore;
  carts: CartRepository;
  secureCookies: boolean;
}

/** Brute-force protection on top of the global limit. */
const STRICT = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

export const authRoutes: FastifyPluginAsync<Options> = async (app, { users, sessions, carts, secureCookies }) => {
  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
  });

  const signIn = async (request: FastifyRequest, reply: FastifyReply, userId: number) => {
    // Always a fresh session id on login (no session fixation)
    await sessions.destroy(request.cookies[SESSION_COOKIE]);
    const { token } = await sessions.create(userId, request.headers['user-agent']);
    setSessionCookie(reply, token, secureCookies);
    // The guest bag becomes the customer's bag (merged with one left on another device)
    const cartId = await carts.claimForUser(request.cookies[CART_COOKIE], userId);
    if (cartId) setCartCookie(reply, cartId, secureCookies);
  };

  app.post('/auth/register', STRICT, async (request, reply) => {
    const input = registerSchema.parse(request.body ?? {});
    const user = await users.create({ name: input.name, email: input.email, passwordHash: await hashPassword(input.password) });
    await signIn(request, reply, user.id);
    return reply.status(201).send(user);
  });

  app.post('/auth/login', STRICT, async (request, reply) => {
    const input = loginSchema.parse(request.body ?? {});
    const found = await users.findByEmail(input.email);
    const ok = await verifyPassword(found?.passwordHash, input.password);
    if (!found || !ok) {
      // One message for both cases, so the form doesn't reveal which e-mails have accounts
      throw new ApiError(401, 'invalid_credentials', 'That e-mail and password don’t match. Please try again.');
    }
    await signIn(request, reply, found.id);
    await users.recordLogin(found.id);
    return { id: found.id, name: found.name, email: found.email, role: found.role };
  });

  app.post('/auth/logout', async (request, reply) => {
    await sessions.destroy(request.cookies[SESSION_COOKIE]);
    clearSessionCookie(reply, secureCookies);
    // The bag belongs to the account now; a shared computer shouldn't keep showing it
    reply.clearCookie(CART_COOKIE, { path: '/' });
    return reply.status(204).send();
  });

  app.get('/auth/me', async (request) => requireUser(request));
};
