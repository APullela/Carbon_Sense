import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addTicket,
  front,
  join,
  look,
  makeClub,
  readTicket,
  removeClub,
  removeMember,
  removeOld,
  removeTicket,
  allShared,
  isOwner,
  shareFront,
  showFront,
  unshare,
} from './clubs';
import { prepare, type Db } from './db';
import { clubs, tickets } from './schema';

let db: Db;
beforeAll(async () => {
  db = await prepare(drizzle(new PGlite()) as unknown as Db);
});

const fox = { color: 'yellow', animal: 'fox' } as const,
  owl = { color: 'sand', animal: 'owl' } as const;
const good = Array.from({ length: 12 }, (_, i) => [10 + i * 0.01, 5 + i * 0.01]);
/** A ticket like the site makes. `o` changes any part of it. */
const code = (o: object = {}, n = 1) =>
  'CS1.' +
  Buffer.from(
    JSON.stringify({
      r: 'parse-in-loop',
      u: 'daily',
      h: 'measured',
      m: 'Apple M5',
      a: new Date().toISOString(),
      f: String(n).padStart(32, '0'),
      p: good,
      ...o,
    }),
  ).toString('base64url');
const no = (p: Promise<unknown>) =>
  p.then(
    () => 'worked',
    (e: { status?: number }) => e.status,
  );

describe('reading a ticket', () => {
  it('works the answer out again from the runs', () => {
    const t = readTicket(code());
    expect(t.count).toBe(12);
    expect(t.percent.middle).toBeCloseTo(50, 0);
  });
  it.each([
    ['not a code', 'hello'],
    ['cut short', code().slice(0, 60)],
    ['no real difference', code({ p: good.map(([a]) => [a, a]) })],
    ['a worse result', code({ p: good.map(([a, b]) => [b, a]) })],
    ['too few runs', code({ p: good.slice(0, 5) })],
    ['words where the computer goes', code({ m: 'call me at 555' })],
    ['a rule we don’t have', code({ r: 'constructor' })],
    ['a date in the future', code({ a: '2099-01-01T00:00:00.000Z' })],
    ['more work than a script does', code({ h: 'estimated', p: good.map(([a, b]) => [a! * 1e5, b! * 1e5]) })],
    ['more than a computer can do in a year', code({ u: 'constantly', p: good.map(([a, b]) => [a! * 5e4, b! * 5e4]) })],
    ['zero energy', code({ p: good.map(([a]) => [a, 0]) })],
  ])('refuses %s', (_, c) => {
    expect(() => readTicket(c)).toThrow();
  });
});

describe('a club', () => {
  it('goes from start to finish', async () => {
    const made = await makeClub(db, fox),
      c = made.code;
    expect(c).toMatch(/^[A-Z]{6}$/);
    const me = await join(db, c, owl);
    expect(await no(join(db, c, owl))).toBe(409); // that sticker is taken
    await addTicket(db, c, me.key, code({}, 1));
    expect(await no(addTicket(db, c, made.key, code({}, 1)))).toBe(409); // the same fix, from somebody else
    await addTicket(db, c, made.key, code({}, 2));
    const seen = await look(db, c);
    expect(seen.members).toHaveLength(2);
    expect(seen.tickets.map((t) => t.by)).toEqual([fox, owl]);
    // Nothing secret leaves: no field for it, and not the secrets themselves. The ids are random letters, so they may spell anything.
    const sent = JSON.stringify(seen);
    expect(sent).not.toMatch(/"[^"]*(key|fix|owner)[^"]*":/i);
    for (const secret of [me.key, made.key, made.owner]) expect(sent).not.toContain(secret);
    expect(await no(removeTicket(db, c, me.key, seen.tickets[0]!.id))).toBe(403); // only the maker
    await removeTicket(db, c, made.owner, seen.tickets[0]!.id);
    expect((await look(db, c)).tickets).toHaveLength(1);
    expect(await no(removeClub(db, c, me.key))).toBe(403);
    await removeClub(db, c, made.owner);
    expect(await no(look(db, c))).toBe(404);
    expect(await db.select().from(tickets).where(eq(tickets.club, c))).toHaveLength(0);
  });
  it('keeps strangers and other clubs’ makers out', async () => {
    const a = await makeClub(db, fox),
      b = await makeClub(db, fox);
    expect(await no(addTicket(db, a.code, b.key, code({}, 3)))).toBe(403);
    expect(await no(removeClub(db, a.code, b.owner))).toBe(403);
    expect(await no(join(db, 'AAAAAA', owl))).toBe(404);
  });
  it('lets the maker take somebody out, and nobody else', async () => {
    const a = await makeClub(db, fox),
      me = await join(db, a.code, owl);
    await addTicket(db, a.code, me.key, code({}, 9));
    const id = (await look(db, a.code)).members.find((m) => m.animal === 'owl')!.id;
    expect(await no(removeMember(db, a.code, me.key, id))).toBe(403);
    await removeMember(db, a.code, a.owner, id);
    const seen = await look(db, a.code);
    expect(seen.members).toHaveLength(1);
    expect(seen.tickets).toHaveLength(0);
    await join(db, a.code, owl); // the sticker is free again
  });
  it('is gone after a year without a visit', async () => {
    const a = await makeClub(db, fox),
      b = await makeClub(db, fox);
    await addTicket(db, a.code, a.key, code({}, 4));
    await db
      .update(clubs)
      .set({ usedAt: new Date(Date.now() - 366 * 24 * 3600e3) })
      .where(eq(clubs.code, a.code));
    expect(await no(look(db, a.code))).toBe(404);
    expect(await removeOld(db)).toBe(1);
    expect(await db.select().from(tickets).where(eq(tickets.club, a.code))).toHaveLength(0);
    expect((await look(db, b.code)).members).toHaveLength(1);
  });
  it('takes one of two identical tickets sent at the same moment', async () => {
    const a = await makeClub(db, fox),
      both = await Promise.all([
        no(addTicket(db, a.code, a.key, code({}, 5))),
        no(addTicket(db, a.code, a.key, code({}, 5))),
      ]);
    expect(both.sort()).toEqual([409, 'worked'].sort());
  });
});

describe('the front page', () => {
  it('shows a shared ticket only after the owner says yes, and each fix once', async () => {
    await shareFront(db, code({}, 6));
    expect(await no(shareFront(db, code({}, 6)))).toBe(409);
    expect((await front(db)).all).toBe(0);
    const id = (await allShared(db)).waiting[0]!.id;
    await showFront(db, id);
    await showFront(db, id);
    const f = await front(db);
    expect(f.all).toBe(1);
    expect(f.tickets[0]!.rule).toBe('parse-in-loop');
    expect(await no(shareFront(db, code({}, 6)))).toBe(409);
    await unshare(db, id);
    expect(await allShared(db)).toEqual({ waiting: [], front: [] });
  });
  it('can’t touch a ticket that belongs to a club', async () => {
    const c = await makeClub(db, fox);
    await addTicket(db, c.code, c.key, code({}, 11));
    const id = (await look(db, c.code)).tickets[0]!.id;
    await showFront(db, id);
    await unshare(db, id);
    expect((await look(db, c.code)).tickets).toHaveLength(1);
    expect((await front(db)).all).toBe(0);
  });
  it('lets nobody in without the owner’s words', () => {
    expect(isOwner('', '')).toBe(false);
    expect(isOwner('short', 'short')).toBe(false);
    expect(isOwner('these are not the words', 'sixteen letters or more')).toBe(false);
    expect(isOwner('sixteen letters or more', 'sixteen letters or more')).toBe(true);
  });
});
