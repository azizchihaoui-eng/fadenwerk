import { defineConfig } from 'vitest/config';

// Unit tests: no database needed.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    exclude: ['test/**/*.int.test.ts', 'node_modules/**'],
  },
});
