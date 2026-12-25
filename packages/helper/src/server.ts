import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import { basename, extname, join, relative, sep } from 'node:path';
import type { AddressInfo } from 'node:net';
import { isLock, wanted } from '@cs/scan/files';
import { about, putOnBranch } from './branch.ts';
import { checkFolder, inside, type Change } from './copies.ts';
import { getGrid } from './grid.ts';
import { machine } from './measure.ts';
import { prove, refuse, RUNS } from './prove.ts';
const TYPE: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
};
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
const same = (a: string, b: string) => {
  const h = (x: string) => createHash('sha256').update(x).digest();
  return timingSafeEqual(h(a), h(b));
};
async function body(req: IncomingMessage) {
  let n = 0;
  const all: Buffer[] = [];
  for await (const c of req) {
    n += (c as Buffer).length;
    if (n > 2e6) throw new Error('That’s too much at once.');
    all.push(c as Buffer);
  }
  return JSON.parse(Buffer.concat(all).toString() || '{}') as Record<string, unknown>;
}
/** Files worth reading in the project. At most 3,000, and never through a link. */
export async function projectFiles(folder: string) {
  const out: { path: string; text: string }[] = [],
    locks: string[] = [];
  let all = 0;
  const walk = async (d: string) => {
    for (const e of await readdir(d, { withFileTypes: true })) {
      const full = join(d, e.name),
        path = relative(folder, full).split(sep).join('/');
      if (e.isDirectory()) {
        if (!wanted(`${path}/x.py`, 1) || (e.name.startsWith('.') && e.name !== '.github')) continue;
        await walk(full);
      } else if (e.isFile()) {
        all++;
        if (isLock(path)) locks.push(path);
        if (out.length < 3000 && wanted(path, (await stat(full)).size))
          out.push({ path, text: await readFile(full, 'utf8') });
      }
    }
  };
  await walk(folder);
  return { files: out, all, locks };
}
export async function serve(folder: string, site: string, o: { port?: number; prove?: typeof prove } = {}) {
  checkFolder(folder);
  const token = randomBytes(24).toString('base64url');
  let busy: AbortController | null = null,
    port = 0;
  const say = (res: ServerResponse, code: number, v: unknown) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(v));
  };
  /** Every file as the page last got it. A fix only knows line numbers, so in a file that changed since then it would hit the wrong lines. */
  const given = new Map<string, string>(),
    mark = (text: string) => createHash('sha256').update(text).digest('base64');
  const changes = async (v: unknown): Promise<Change[]> => {
    if (!Array.isArray(v) || !v.length || v.length > 50) throw new Error('There is no fix to use yet.');
    const out: Change[] = [];
    for (const c of v as Change[]) {
      if (typeof c?.file !== 'string' || !Array.isArray(c.edits)) throw new Error('That change is broken.');
      const was = given.get(c.file);
      if (was && was !== mark(await readFile(await inside(folder, c.file), 'utf8')))
        throw new Error(`${c.file} has changed since the scan. Scan again.`);
      out.push({ file: c.file, edits: c.edits });
    }
    return out;
  };
  const server = createServer(
    (req, res) =>
      void (async () => {
        const own = [`127.0.0.1:${port}`, `localhost:${port}`],
          url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
        res.setHeader('content-security-policy', CSP);
        res.setHeader('x-content-type-options', 'nosniff');
        res.setHeader('referrer-policy', 'no-referrer');
        res.setHeader('cross-origin-resource-policy', 'same-origin');
        // Another website can point its own name at this address, so the name has to be ours too.
        if (!own.includes(req.headers.host ?? '')) return say(res, 403, { error: 'Wrong address.' });
        if (req.headers.origin && !own.some((h) => req.headers.origin === `http://${h}`))
          return say(res, 403, { error: 'Only CarbonSense’s own page may ask.' });
        if (url.pathname.startsWith('/api/local/')) {
          if (!same(String(req.headers['x-carbonsense-token'] ?? ''), token))
            return say(res, 401, {
              error: 'Open the address the terminal shows. This page doesn’t have today’s token.',
            });
          const what = url.pathname.slice(11);
          if (req.method === 'GET' && what === 'hello') {
            const pkg = await readFile(join(folder, 'package.json'), 'utf8')
              .then((t) => JSON.parse(t) as { scripts?: Record<string, string> })
              .catch(() => null);
            return say(res, 200, {
              folder,
              name: basename(folder),
              // `npm init` writes a test that only says there is none.
              scripts: Object.entries(pkg?.scripts ?? {})
                .filter(([, does]) => !/no test specified/.test(does))
                .map(([name]) => name)
                .slice(0, 40),
              git: (await about(folder)).git,
              machine: machine(),
              runs: RUNS,
            });
          }
          if (req.method === 'GET' && what === 'files') {
            const found = await projectFiles(folder);
            given.clear();
            for (const f of found.files) given.set(f.path, mark(f.text));
            return say(res, 200, found);
          }
          if (req.method !== 'POST') return say(res, 405, { error: 'No.' });
          if (!/^application\/json/.test(req.headers['content-type'] ?? '')) return say(res, 415, { error: 'No.' });
          const b = await body(req);
          if (what === 'stop') {
            busy?.abort();
            return say(res, 200, { ok: true });
          }
          if (what === 'branch') {
            if (b.yes !== true) return say(res, 400, { error: 'Say yes first.' });
            return say(
              res,
              200,
              await putOnBranch(folder, await changes(b.changes), String(b.message ?? 'Waste less work').slice(0, 200)),
            );
          }
          if (what === 'prove') {
            const command = String(b.command ?? ''),
              no = refuse(command);
            if (no) return say(res, 400, { error: no });
            if (b.yes !== true || b.folder !== folder)
              return say(res, 400, { error: 'Say yes to this command and folder first.' });
            if (busy) return say(res, 409, { error: 'A test is already running. Wait for it, or stop it.' });
            const list = await changes(b.changes);
            // Somebody else may have started one in the meantime.
            if (busy) return say(res, 409, { error: 'A test is already running. Wait for it, or stop it.' });
            busy = new AbortController();
            const stop = busy;
            res.on('close', () => stop.abort());
            res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
            try {
              for await (const s of (o.prove ?? prove)(folder, command, list, { signal: stop.signal }))
                res.write(`${JSON.stringify(s)}\n`);
            } catch (e) {
              if (!res.destroyed)
                res.write(
                  `${JSON.stringify({ kind: 'error', message: e instanceof Error ? e.message : 'It stopped.' })}\n`,
                );
            } finally {
              busy = null;
              res.end();
            }
            return;
          }
          return say(res, 404, { error: 'No such thing.' });
        }
        if (url.pathname === '/api/grid') {
          const grid = await getGrid();
          return grid ? say(res, 200, { grid, fresh: true }) : say(res, 503, { error: 'No answer from the grid API.' });
        }
        if (url.pathname.startsWith('/api/')) return say(res, 404, { error: 'This part only works on the website.' });
        if (req.method !== 'GET' && req.method !== 'HEAD') return say(res, 405, { error: 'No.' });
        const path = decodeURIComponent(url.pathname);
        if (path.includes('\0') || path.split('/').includes('..')) return say(res, 400, { error: 'No.' });
        for (const p of path === '/' ? ['index.html'] : [path, `${path}.html`, join(path, 'index.html')]) {
          const full = join(site, p);
          if (!full.startsWith(site + sep)) continue;
          try {
            if (!(await stat(full)).isFile()) continue;
            const data = await readFile(full);
            res.writeHead(200, {
              'content-type': TYPE[extname(full)] ?? 'application/octet-stream',
              'cache-control': path.startsWith('/_next/static/') ? 'max-age=3600' : 'no-store',
            });
            return void res.end(req.method === 'HEAD' ? undefined : data);
          } catch {
            /* try the next name */
          }
        }
        const lost = await readFile(join(site, '404.html')).catch(() => Buffer.from('Not found'));
        res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        res.end(lost);
      })().catch((e: unknown) => {
        if (!res.headersSent) say(res, 400, { error: e instanceof Error ? e.message : 'Something went wrong.' });
        else res.end();
      }),
  );
  await new Promise<void>((ok, no) => {
    server.once('error', no);
    server.listen(o.port ?? 0, '127.0.0.1', ok);
  });
  port = (server.address() as AddressInfo).port;
  return {
    port,
    token,
    url: `http://127.0.0.1:${port}/scan#t=${token}`,
    close: () =>
      new Promise<void>((ok) => {
        busy?.abort();
        server.closeAllConnections();
        server.close(() => ok());
      }),
  };
}
