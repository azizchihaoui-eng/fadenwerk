import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Integration tests run against the seeded database from `npm run db:up && npm run db:seed`.
const envFile = new URL('../../.env', import.meta.url);
if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    include: ['test/**/*.int.test.ts'],
    testTimeout: 15_000,
  },
});
