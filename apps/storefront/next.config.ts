import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const here = path.dirname(fileURLToPath(import.meta.url));
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Self-contained server bundle for the Docker image
  output: 'standalone',
  outputFileTracingRoot: path.join(here, '../..'),
  // The shared package ships TypeScript source.
  transpilePackages: ['@fadenwerk/shared'],
  sassOptions: {
    // Lets every module write `@use 'fw' as fw;` for tokens and mixins.
    loadPaths: [path.join(here, 'src/styles')],
  },
  turbopack: {
    root: path.join(here, '../..'),
  },
  // Browser calls go to /api on the same origin; Next proxies them to the API.
  // Same origin means the httpOnly bag cookie just works, with no CORS.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          // Browsers ignore this on plain-http localhost; on the public HTTPS site it pins HTTPS
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
