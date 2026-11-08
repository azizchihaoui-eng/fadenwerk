import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.join(here, 'src') },
  },
  css: {
    preprocessorOptions: {
      // Lets every module write `@use 'fw' as fw;` for the shared tokens and mixins
      scss: { loadPaths: [path.join(here, 'src/styles')] },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Same origin for the browser, so the httpOnly staff cookie just works
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:4000' },
  },
  preview: {
    port: 5173,
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:4000' },
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
