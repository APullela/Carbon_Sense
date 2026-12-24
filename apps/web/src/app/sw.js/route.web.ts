import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const dynamic = 'force-static';
const walk = (dir: string, url: string): string[] => {
  try {
    return readdirSync(dir).flatMap((n) =>
      statSync(join(dir, n)).isDirectory() ? walk(join(dir, n), `${url}/${n}`) : [`${url}/${n}`],
    );
  } catch {
    return [];
  }
};

/** The part that runs in the browser's background. `FILES` and `NAME` are filled in when the site is built. */
const WORKER = `
const PAGES = ['/demo', '/', '/repeats', '/scan', '/clean-hours', '/home', '/learn', '/how-we-know'];
const kept = (path) => path.startsWith('/_next/static/') || path.startsWith('/ts/') || path.startsWith('/things/') || path === '/icon.svg';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('cs-') && n !== NAME) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (kept(url.pathname)) {
    // These files never change under the same name, so the saved copy is always right.
    e.respondWith((async () => {
      const c = await caches.open(NAME), had = await c.match(url.pathname);
      // A new Response has no address of its own, so a worker keeps the full address it was opened with.
      if (had) return new Response(had.body, { status: had.status, headers: had.headers });
      const r = await fetch(e.request);
      if (r.ok) await c.put(url.pathname, r.clone());
      return r;
    })());
  } else if (e.request.mode === 'navigate') {
    // Pages come from the internet first, and from the saved copy when it's gone.
    e.respondWith((async () => {
      const c = await caches.open(NAME);
      try {
        const r = await fetch(e.request, { signal: AbortSignal.timeout(6000) });
        if (r.ok) await c.put(url.pathname, r.clone());
        return r;
      } catch {
        return (await c.match(url.pathname)) ?? (await c.match('/demo')) ?? Response.error();
      }
    })());
  }
});
// The demo page asks for everything at once, so it can run with the internet off.
self.addEventListener('message', (e) => {
  if (e.data !== 'keep') return;
  e.waitUntil((async () => {
    const c = await caches.open(NAME), have = new Set((await c.keys()).map((r) => new URL(r.url).pathname)), want = [...PAGES, ...FILES.filter((f) => !have.has(f))];
    let done = 0, ok = true;
    const next = async () => { for (let f = want.pop(); f; f = want.pop()) { try { const r = await fetch(f); if (!r.ok) throw 0; await c.put(f, r); } catch { if (!have.has(f)) ok = false; } done++; } };
    await Promise.all([next(), next(), next(), next()]);
    e.source?.postMessage({ kept: ok, files: done });
  })());
});`;

export function GET() {
  const files = [
    ...walk(join(process.cwd(), '.next/static'), '/_next/static').filter((f) => !f.endsWith('.map')),
    ...walk(join(process.cwd(), 'public/ts'), '/ts'),
    ...walk(join(process.cwd(), 'public/things'), '/things'),
    '/icon.svg',
  ];
  let sum = 5381;
  for (const c of files.join() + WORKER) sum = ((sum * 33) ^ c.charCodeAt(0)) >>> 0;
  return new Response(`const NAME = 'cs-${sum.toString(36)}', FILES = ${JSON.stringify(files)};${WORKER}`, {
    headers: {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-cache',
      'service-worker-allowed': '/',
    },
  });
}
