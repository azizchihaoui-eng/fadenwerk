import { createPool } from '@fadenwerk/db';
import { buildApp } from './app';
import { createCartRepository } from './cart/repository';
import { createCatalogueRepository } from './catalogue/repository';
import { loadConfig } from './config';
import { createHealthCheck } from './health';

const config = loadConfig();
const pool = createPool(config.DATABASE_URL);

const app = await buildApp({
  catalogue: createCatalogueRepository(pool),
  carts: createCartRepository(pool),
  health: createHealthCheck(pool),
  corsOrigins: config.CORS_ORIGINS,
  secureCookies: config.SECURE_COOKIES,
  logger: { level: config.LOG_LEVEL },
});

async function shutdown(signal: string) {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ port: config.API_PORT, host: config.API_HOST });
