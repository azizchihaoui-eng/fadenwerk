import Fastify, { type FastifyServerOptions } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import type { CatalogueRepository } from './catalogue/repository';
import type { HealthCheck } from './health';
import { catalogueRoutes } from './routes/catalogue';

export interface AppDeps {
  catalogue: CatalogueRepository;
  health: HealthCheck;
  corsOrigins: string[];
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

  await app.register(cors, { origin: deps.corsOrigins, credentials: true });
  await app.register(rateLimit, { max: deps.rateLimit ?? 300, timeWindow: '1 minute' });

  app.setErrorHandler((error, request, reply) => {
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

  return app;
}
