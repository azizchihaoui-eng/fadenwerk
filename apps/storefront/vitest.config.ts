import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // tsconfig says jsx: "preserve" (Next compiles JSX itself); tests need it transformed.
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: { '@': path.join(here, 'src') },
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
