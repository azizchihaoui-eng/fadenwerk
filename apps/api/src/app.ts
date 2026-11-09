import Fastify, { type FastifyServerOptions } from 'fastify';
import cookie from '@fastify/cookie';
import websocket from '@fastify/websocket';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import type { AddressRepository } from './account/addresses';
import type { OrderRepository } from './account/orders';
import type { WishlistRepository } from './account/wishlist';
import './auth/context';
import { STAFF_COOKIE } from './admin/staff';
import { adminRoutes, type AdminDeps } from './routes/admin';
import { SESSION_COOKIE, type SessionStore } from './auth/sessions';
import type { UserRepository } from './auth/users';
import type { CartRepository } from './cart/repository';
import type { CatalogueRepository } from './catalogue/repository';
import type { CheckoutService } from './checkout/service';
import { ApiError } from './errors';
import type { FormsRepository } from './forms/repository';
import type { HealthCheck } from './health';
import { accountRoutes } from './routes/account';
import { authRoutes } from './routes/auth';
import { cartRoutes } from './routes/cart';
import { catalogueRoutes } from './routes/catalogue';
import { checkoutRoutes } from './routes/checkout';
import { formRoutes } from './routes/forms';
import type { ChatHub } from './chat/hub';
import type { ChatRepository } from './chat/repository';
import type { DeliveryRepository } from './admin/deliveries';
import type { ReturnService } from './returns/service';
import { chatRoutes } from './routes/chat';
import { returnRoutes } from './routes/returns';

export interface AppDeps {
  catalogue: CatalogueRepository;
  carts: CartRepository;
  health: HealthCheck;
  corsOrigins: string[];
  // Accounts, checkout and forms. Optional so focused tests can leave them out; server.ts passes all.
  users?: UserRepository;
  sessions?: SessionStore;
  orders?: OrderRepository;
  addresses?: AddressRepository;
  wishlist?: WishlistRepository;
  checkout?: CheckoutService;
  forms?: FormsRepository;
  /** Back office. Optional like the others; server.ts passes it. */
  admin?: Omit<AdminDeps, 'secureCookies' | 'users' | 'sessions'>;
  returns?: ReturnService;
  deliveries?: DeliveryRepository;
  chats?: ChatRepository;
  hub?: ChatHub;
  /** Set the Secure flag on cookies (true behind HTTPS). */
  secureCookies?: boolean;
  /** Trust X-Forwarded-For (only behind a proxy that sets it). */
  trustProxy?: boolean;
  logger?: FastifyServerOptions['logger'];
  /** Requests per minute per IP. */
  rateLimit?: number;
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Builds the Fastify app from its dependencies. Tests pass in fakes;
 * server.ts passes the real Postgres-backed implementations.
 */
export async function buildApp(deps: AppDeps) {
  const app = Fastify({ logger: deps.logger ?? false, trustProxy: deps.trustProxy ?? false });
  const secureCookies = deps.secureCookies ?? false;

  await app.register(cookie);
  await app.register(websocket, { options: { maxPayload: 16 * 1024 } });
  await app.register(cors, { origin: deps.corsOrigins, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  // Key by client IP; injected test sockets have none, so fall back to one shared bucket
  await app.register(rateLimit, { max: deps.rateLimit ?? 300, timeWindow: '1 minute', keyGenerator: (request) => request.ip ?? 'unknown' });

  // CSRF: cookies are SameSite=Lax and bodies must be JSON; on top, writes from a foreign origin are refused.
  app.addHook('onRequest', async (request) => {
    const origin = request.headers.origin;
    if (WRITE_METHODS.has(request.method) && origin && !deps.corsOrigins.includes(origin)) {
      throw new ApiError(403, 'forbidden_origin', 'This request came from a site that isn’t allowed.');
    }
  });

  // Who is signed in (null for guests)
  app.decorateRequest('user', null);
  app.decorateRequest('staff', null);
  app.addHook('onRequest', async (request) => {
    request.user = deps.sessions ? await deps.sessions.find(request.cookies[SESSION_COOKIE]) : null;
    // Staff use their own cookie; requireStaff() also checks the role
    request.staff = deps.sessions && request.url.startsWith('/api/v1/admin') ? await deps.sessions.find(request.cookies[STAFF_COOKIE]) : null;
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.statusCode).send({ error: error.code, message: error.message, ...error.details });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'invalid_request',
        message: 'Some fields need your attention.',
        issues: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      });
    }
    const status = (error as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      return reply.status(status).send({ error: (error as { code?: string }).code ?? 'bad_request', message: (error as Error).message });
    }
    request.log.error(error);
    return reply.status(500).send({ error: 'internal_error', message: 'Something went wrong on our side. Please try again.' });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({ error: 'not_found', message: `No route for ${request.method} ${request.url}` }),
  );

  app.get('/api/v1/health', async (_request, reply) => {
    const health = await deps.health();
    return reply.status(health.status === 'ok' ? 200 : 503).send(health);
  });

  const prefix = '/api/v1';
  await app.register(catalogueRoutes, { prefix, catalogue: deps.catalogue });
  await app.register(cartRoutes, { prefix, carts: deps.carts, secureCookies });
  if (deps.users && deps.sessions) {
    await app.register(authRoutes, { prefix, users: deps.users, sessions: deps.sessions, carts: deps.carts, secureCookies });
  }
  if (deps.orders && deps.addresses && deps.wishlist) {
    await app.register(accountRoutes, { prefix, orders: deps.orders, addresses: deps.addresses, wishlist: deps.wishlist });
  }
  if (deps.checkout) await app.register(checkoutRoutes, { prefix, checkout: deps.checkout });
  if (deps.forms) await app.register(formRoutes, { prefix, forms: deps.forms });
  if (deps.returns && deps.deliveries) await app.register(returnRoutes, { prefix, returns: deps.returns, deliveries: deps.deliveries });
  if (deps.chats && deps.hub && deps.admin) {
    await app.register(chatRoutes, { prefix, chats: deps.chats, hub: deps.hub, db: deps.admin.db, corsOrigins: deps.corsOrigins, secureCookies });
  }
  if (deps.admin && deps.users && deps.sessions) {
    await app.register(adminRoutes, { prefix, ...deps.admin, users: deps.users, sessions: deps.sessions, secureCookies });
  }

  return app;
}
