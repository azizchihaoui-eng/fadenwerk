import Fastify, { type FastifyServerOptions } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import type { CartRepository } from './cart/repository';
import type { CatalogueRepository } from './catalogue/repository';
import { ApiError } from './errors';
import type { HealthCheck } from './health';
import { cartRoutes } from './routes/cart';
import { catalogueRoutes } from './routes/catalogue';

export interface AppDeps {
  catalogue: CatalogueRepository;
  carts: CartRepository;
  health: HealthCheck;
  corsOrigins: string[];
  /** Set the Secure flag on cookies (true behind HTTPS). */
  secureCookies?: boolean;
  logger?: FastifyServerOptions['logger'];
  /** Requests per minute per IP. */
  rateLimit?: number;
}

/**
 * Builds the Fastify app from its dependencies. Tests pass in fakes;
 * server.ts passes the real Postgres-backed implementations.
 */
export async function buildApp(deps: AppDeps) {
  const app = Fastify({ logger: deps.logger ?? false });

  await app.register(cookie);
  await app.register(cors, { origin: deps.corsOrigins, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE'] });
  await app.register(rateLimit, { max: deps.rateLimit ?? 300, timeWindow: '1 minute' });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.statusCode).send({ error: error.code, message: error.message, ...error.details });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'invalid_request',
        message: 'Some parameters are invalid.',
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

  await app.register(catalogueRoutes, { prefix: '/api/v1', catalogue: deps.catalogue });
  await app.register(cartRoutes, { prefix: '/api/v1', carts: deps.carts, secureCookies: deps.secureCookies ?? false });

  return app;
}
