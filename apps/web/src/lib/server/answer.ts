import type { z } from 'zod';
import { Refused } from './clubs';
import { database, type Db } from './db';
import { no, ours, readJson, tooMany } from './limit';

type Rules<T> = {
  what: string;
  most: number;
  minutes: number;
  body?: z.ZodType<T>;
  /** What to say when there is no database. */ off?: unknown;
};

/** Every club address goes through here: right page, not too often, readable request, database on, and plain words when something fails. */
export async function answer<T = undefined>(
  req: Request,
  rules: Rules<T>,
  work: (db: Db, body: T) => Promise<unknown>,
) {
  if (req.method !== 'GET' && !(await ours())) return no(403, 'Only this site may ask.');
  if (await tooMany(rules.what, rules.most, rules.minutes))
    return no(429, 'That’s a lot at once. Wait a few minutes and try again.');
  let body = undefined as T;
  if (rules.body) {
    const q = rules.body.safeParse(await readJson(req));
    if (!q.success) return no(400, 'We couldn’t read that.');
    body = q.data;
  }
  try {
    const db = await database();
    if (!db) return rules.off ? Response.json(rules.off) : no(503, 'Clubs aren’t open yet.');
    return Response.json((await work(db, body)) ?? { ok: true }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    if (e instanceof Refused) return no(e.status, e.message);
    console.error('Clubs:', e instanceof Error ? e.message.split('\n')[0] : e);
    return no(503, 'The club server isn’t answering. Try again in a minute.');
  }
}
