import type { NextConfig } from 'next';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
const dev = process.env.NODE_ENV !== 'production';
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
const config: NextConfig = {
  transpilePackages: ['@cs/grid', '@cs/energy', '@cs/scan', '@cs/repeats'],
  // The tests need tools that only this computer and GitHub have. `npm run types` checks them, and the build checks the site.
  typescript: { tsconfigPath: 'tsconfig.build.json' },
  turbopack: { root: path.resolve(import.meta.dirname, '../..') },
  poweredByHeader: false,
  devIndicators: false,
  // `npm run dev` only wakes the page up for addresses it knows. These are this computer's own, so a phone on the same Wi-Fi can open it.
  allowedDevOrigins: Object.values(networkInterfaces()).flatMap((n) => (n ?? []).map((x) => x.address)),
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
};
export default config;
