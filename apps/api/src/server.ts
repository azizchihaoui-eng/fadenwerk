import { createPool } from '@fadenwerk/db';
import { buildApp } from './app';
import { loadConfig } from './config';
import { createServices } from './services';

const config = loadConfig();
const pool = createPool(config.DATABASE_URL);

const app = await buildApp({
  ...createServices(pool),
  corsOrigins: config.CORS_ORIGINS,
  secureCookies: config.SECURE_COOKIES,
  trustProxy: config.TRUST_PROXY,
  logger: { level: config.LOG_LEVEL },
});

// Remove expired sessions once an hour
const cleanup = setInterval(() => {
  pool.query('delete from sessions where expires_at < now()').catch((error) => app.log.warn(error, 'session cleanup failed'));
}, 60 * 60 * 1000);
cleanup.unref();

async function shutdown(signal: string) {
  app.log.info(`${signal} received, shutting down`);
  clearInterval(cleanup);
  await app.close();
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ port: config.API_PORT, host: config.API_HOST });
