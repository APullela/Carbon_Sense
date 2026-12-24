import type { NextConfig } from 'next';
import path from 'node:path';
const dev = process.env.NODE_ENV !== 'production',
  helper = process.env.CS_HELPER === '1';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "worker-src 'self' blob:",
  `connect-src 'self' https://api.github.com https://raw.githubusercontent.com${dev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
// The helper carries a plain copy of the pages. Server parts are named route.web.ts, so that copy leaves them out.
const config: NextConfig = {
  pageExtensions: helper ? ['tsx'] : ['web.ts', 'tsx', 'ts'],
  ...(helper ? { output: 'export' as const, distDir: '.next-helper' } : {}),
  env: { NEXT_PUBLIC_HELPER: helper ? '1' : '' },
  transpilePackages: ['@cs/grid', '@cs/energy', '@cs/scan', '@cs/repeats'],
  turbopack: { root: path.resolve(import.meta.dirname, '../..') },
  poweredByHeader: false,
  serverExternalPackages: ['@electric-sql/pglite'],
  devIndicators: false,
  ...(helper
    ? {}
    : {
        headers: async () => [
          {
            source: '/(.*)',
            headers: [
              { key: 'Content-Security-Policy', value: csp },
              { key: 'X-Content-Type-Options', value: 'nosniff' },
              { key: 'Referrer-Policy', value: 'no-referrer' },
              { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
            ],
          },
        ],
      }),
};
export default config;
