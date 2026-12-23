import { createHash, randomBytes } from 'node:crypto';
import { headers } from 'next/headers';
const salt = randomBytes(16),
  seen = new Map<string, { n: number; end: number }>();
/** Counts by a scrambled address that can't be turned back, kept only in memory. Each server counts for itself. */
export async function tooMany(what: string, most: number, minutes: number) {
  const h = await headers(),
    ip = (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? 'local').trim(),
    k = createHash('sha256').update(salt).update(`${what}|${ip}`).digest('base64'),
    now = Date.now(),
    s = seen.get(k);
  if (seen.size > 20_000) for (const [a, b] of seen) if (b.end < now) seen.delete(a);
  if (!s || s.end < now) {
    seen.set(k, { n: 1, end: now + minutes * 60e3 });
    return false;
  }
  s.n++;
  return s.n > most;
}
/** Changes are only taken from our own pages. */
export async function ours() {
  const h = await headers(),
    o = h.get('origin');
  return !!o && URL.canParse(o) && new URL(o).host === (h.get('x-forwarded-host') ?? h.get('host'));
}
export const no = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });
export async function readJson(r: Request, most = 20_000): Promise<unknown> {
  if (!/^application\/json/.test(r.headers.get('content-type') ?? '')) return null;
  const t = await r.text();
  if (t.length > most) return null;
  try {
    return JSON.parse(t) as unknown;
  } catch {
    return null;
  }
}
