import type { NextConfig } from 'next';
import path from 'node:path';
const dev = process.env.NODE_ENV !== 'production';
const csp = ["default-src 'self'", `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "worker-src 'self' blob:", `connect-src 'self' https://api.github.com https://raw.githubusercontent.com${dev ? ' ws:' : ''}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
const config: NextConfig = {
  transpilePackages: ['@cs/grid', '@cs/energy', '@cs/scan'], turbopack: { root: path.resolve(import.meta.dirname, '../..') }, poweredByHeader: false, devIndicators: false,
  headers: async () => [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }] }],
};
export default config;
