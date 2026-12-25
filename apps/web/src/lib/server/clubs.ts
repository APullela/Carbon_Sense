import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { compare, RUNS, type Runs } from '@cs/energy';
import type { RuleId } from '@cs/scan';
import { RULES } from '@cs/scan/rules';
import { ANIMALS, COLORS, LETTERS, type Animal, type Color } from '../../content/stickers';
import type { Db } from './db';
import { clubs, members, tickets } from './schema';

export const MOST_MEMBERS = 48;
export const MOST_TICKETS = 300;
export const FRONT = 'front';
/** Shared tickets wait here until the owner has seen them. Club codes have six letters, so neither name can be a club. */
const WAITING = 'waiting';
const MOST_WAITING = 200;
const YEAR = 365 * 24 * 3600e3;

/** Something went wrong in a way we can explain to the person. */
export class Refused extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const secret = () => randomBytes(24).toString('base64url');
const same = (key: string, stored: string) => timingSafeEqual(Buffer.from(hash(key)), Buffer.from(stored));
const isDouble = (e: unknown) => {
  for (let x = e as { code?: string; cause?: unknown } | undefined; x; x = x.cause as typeof x)
    if (x.code === '23505') return true;
  return false;
};

export const Sticker = z.object({
  color: z.enum(Object.keys(COLORS) as [Color]),
  animal: z.enum(Object.keys(ANIMALS) as [Animal]),
});
export const Code = z.string().regex(new RegExp(`^[${LETTERS}]{6}$`));
export const Key = z.string().regex(/^[\w-]{32}$/);

/** The only computers we accept, so this can never carry a name or a message. */
const MACHINE = /^(Apple M\d{1,2}( (Pro|Max|Ultra))?|Intel Mac|Linux PC|Windows PC|Other computer)$/;
const Raw = z.object({
  r: z.string().refine((r) => Object.hasOwn(RULES, r)),
  u: z.string().refine((u) => Object.hasOwn(RUNS, u)),
  h: z.enum(['measured', 'estimated']),
  m: z.string().regex(MACHINE),
  a: z.iso.datetime(),
  f: z.string().regex(/^[0-9a-f]{32}$/),
  p: z.array(z.tuple([z.number().positive().max(1e9), z.number().positive().max(1e9)])).length(12),
});

export type Proved = {
  rule: RuleId;
  runs: Runs;
  how: 'measured' | 'estimated';
  machine: string;
  fix: string;
  count: number;
  before: number;
  after: number;
  percent: { low: number; middle: number; high: number };
  measuredAt: Date;
};

/** Reads a ticket code and works the answer out again from its 24 measurements. We never take the ticket's word for it. */
export function readTicket(code: string, now = Date.now()): Proved {
  const m = /^\s*CS1\.([\w-]{40,4000})\s*$/.exec(code);
  if (!m) throw new Refused(400, 'That isn’t a ticket code. It starts with CS1 and a dot.');
  let v: unknown;
  try {
    v = JSON.parse(Buffer.from(m[1]!, 'base64url').toString('utf8'));
  } catch {
    v = null;
  }
  const q = Raw.safeParse(v);
  if (!q.success) throw new Refused(400, 'That ticket code is damaged. Copy the whole code again.');
  const t = q.data,
    at = Date.parse(t.a);
  if (at > now + 24 * 3600e3 || at < now - 2 * YEAR) throw new Refused(400, 'The date on that ticket can’t be right.');
  const c = compare(
    t.p.map((x) => x[0]),
    t.p.map((x) => x[1]),
  );
  if (c.answer !== 'proved')
    throw new Refused(400, 'Only proved fixes count, and these runs don’t show a clear saving.');
  const { low, middle, high } = c.percent;
  // We can't see the computer, but we can refuse what no script does.
  if (middle > 99.9 || c.before > (t.h === 'measured' ? 1e6 : 1e5))
    throw new Refused(400, 'Those numbers are too big to be one run of a script.');
  // Ten watts for a busy core is the most we count. No computer here uses more than a kilowatt all year.
  const watts = (c.before * (t.h === 'measured' ? 1 : 10) * RUNS[t.u as Runs].year) / (365 * 24 * 3600);
  if (watts > 1000) throw new Refused(400, 'One computer can’t run something that big that often.');
  return {
    rule: t.r as RuleId,
    runs: t.u as Runs,
    how: t.h,
    machine: t.m,
    fix: t.f,
    count: c.runs,
    before: c.before,
    after: c.after,
    percent: { low, middle, high },
    measuredAt: new Date(at),
  };
}

export async function makeClub(db: Db, sticker: z.infer<typeof Sticker>) {
  await removeOld(db);
  const owner = secret();
  for (let tries = 0; tries < 6; tries++) {
    const code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    const made = await db
      .insert(clubs)
      .values({ code, ownerKey: hash(owner) })
      .onConflictDoNothing()
      .returning({ code: clubs.code });
    if (made.length) return { ...(await join(db, code, sticker)), owner };
  }
  throw new Refused(503, 'We couldn’t find a free code. Try again.');
}

async function find(db: Db, code: string) {
  const [club] = await db.select().from(clubs).where(eq(clubs.code, code));
  if (!club || club.usedAt.getTime() < Date.now() - YEAR) throw new Refused(404, 'There’s no club with that code.');
  return club;
}

export async function join(db: Db, code: string, sticker: z.infer<typeof Sticker>) {
  await find(db, code);
  const all = await db.select({ id: members.id }).from(members).where(eq(members.club, code));
  if (all.length >= MOST_MEMBERS) throw new Refused(409, 'This club is full.');
  const key = secret();
  try {
    await db
      .insert(members)
      .values({ id: randomBytes(9).toString('base64url'), club: code, memberKey: hash(key), ...sticker });
  } catch (e) {
    if (isDouble(e)) throw new Refused(409, 'Somebody here already has that sticker. Pick another color or animal.');
    throw e;
  }
  return { code, key, sticker };
}

export async function look(db: Db, code: string) {
  const club = await find(db, code);
  // A visit counts as use, written down at most once a day.
  if (club.usedAt.getTime() < Date.now() - 24 * 3600e3)
    await db.update(clubs).set({ usedAt: new Date() }).where(eq(clubs.code, code));
  const [people, list] = await Promise.all([
    db
      .select({ id: members.id, color: members.color, animal: members.animal })
      .from(members)
      .where(eq(members.club, code)),
    db.select().from(tickets).where(eq(tickets.club, code)).orderBy(desc(tickets.addedAt)).limit(MOST_TICKETS),
  ]);
  const by = new Map(people.map((p) => [p.id, { id: p.id, color: p.color as Color, animal: p.animal as Animal }]));
  const sticker = (m?: { color: Color; animal: Animal }) => (m ? { color: m.color, animal: m.animal } : null);
  return {
    code,
    members: [...by.values()],
    tickets: list.map((t) => ({ ...open(t), by: sticker(by.get(t.member ?? '')) })),
  };
}

const open = (t: typeof tickets.$inferSelect) => ({
  id: t.id,
  rule: t.rule as RuleId,
  runs: t.runs as Runs,
  how: t.how as Proved['how'],
  machine: t.machine,
  count: t.count,
  before: t.before,
  after: t.after,
  percent: t.percent,
  measuredAt: t.measuredAt.toISOString(),
});
export type ClubTicket = ReturnType<typeof open>;
export type ClubView = Awaited<ReturnType<typeof look>>;

async function add(db: Db, club: string, member: string | null, t: Proved) {
  try {
    await db.insert(tickets).values({ id: randomBytes(9).toString('base64url'), club, member, ...t });
  } catch (e) {
    if (isDouble(e)) throw new Refused(409, 'This fix is already here. The same fix can’t count twice.');
    throw e;
  }
}

export async function addTicket(db: Db, code: string, key: string, ticket: string) {
  await find(db, code);
  const [me] = await db
    .select()
    .from(members)
    .where(and(eq(members.club, code), eq(members.memberKey, hash(key))));
  if (!me) throw new Refused(403, 'Join the club first.');
  const proved = readTicket(ticket);
  const have = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.club, code));
  if (have.length >= MOST_TICKETS)
    throw new Refused(409, `This club has ${MOST_TICKETS} tickets, which is the most it can hold.`);
  await add(db, code, me.id, proved);
}

async function owned(db: Db, code: string, key: string) {
  const club = await find(db, code);
  if (!same(key, club.ownerKey)) throw new Refused(403, 'Only the person who made this club can do that.');
}

export async function removeTicket(db: Db, code: string, key: string, id: string) {
  await owned(db, code, key);
  await db.delete(tickets).where(and(eq(tickets.club, code), eq(tickets.id, id)));
}

/** Takes somebody out, with their tickets, so one person can't fill a club for good. The owner's own sticker stays. */
export async function removeMember(db: Db, code: string, key: string, id: string) {
  await owned(db, code, key);
  await db.delete(tickets).where(and(eq(tickets.club, code), eq(tickets.member, id)));
  await db.delete(members).where(and(eq(members.club, code), eq(members.id, id)));
}

export async function removeClub(db: Db, code: string, key: string) {
  await owned(db, code, key);
  await db.delete(tickets).where(eq(tickets.club, code));
  await db.delete(clubs).where(eq(clubs.code, code));
}

/** Clubs nobody opened for a year go, with everything in them. */
export async function removeOld(db: Db) {
  const old = await db
    .delete(clubs)
    .where(lt(clubs.usedAt, new Date(Date.now() - YEAR)))
    .returning({ code: clubs.code });
  for (const { code } of old) await db.delete(tickets).where(eq(tickets.club, code));
  return old.length;
}

/** Nobody gets in until the owner has set words of at least 16 letters. */
export const isOwner = (key: string, want = process.env.OWNER_KEY ?? '') => want.length >= 16 && same(key, hash(want));
const inPlace = (db: Db, place: string) =>
  db.select().from(tickets).where(eq(tickets.club, place)).orderBy(desc(tickets.addedAt));
/** Puts a ticket in the owner's list. It shows on the front page only once the owner says so. */
export async function shareFront(db: Db, ticket: string) {
  const t = readTicket(ticket),
    [there] = await db
      .select({ id: tickets.id })
      .from(tickets)
      .where(and(eq(tickets.club, FRONT), eq(tickets.fix, t.fix)));
  if (there) throw new Refused(409, 'This fix is already here. The same fix can’t count twice.');
  if ((await db.$count(tickets, eq(tickets.club, WAITING))) >= MOST_WAITING)
    throw new Refused(409, 'Many tickets are waiting to be looked at. Try again another day.');
  await add(db, WAITING, null, t);
}
export async function allShared(db: Db) {
  const [waiting, shown] = await Promise.all([inPlace(db, WAITING), inPlace(db, FRONT)]);
  return { waiting: waiting.map(open), front: shown.map(open) };
}
export const showFront = (db: Db, id: string) =>
  db
    .update(tickets)
    .set({ club: FRONT })
    .where(and(eq(tickets.club, WAITING), eq(tickets.id, id)));
/** Only shared tickets. A club's own tickets can't be reached from here. */
export const unshare = (db: Db, id: string) =>
  db.delete(tickets).where(and(inArray(tickets.club, [WAITING, FRONT]), eq(tickets.id, id)));
export async function front(db: Db) {
  const [list, [n]] = await Promise.all([
    db.select().from(tickets).where(eq(tickets.club, FRONT)).orderBy(desc(tickets.addedAt)).limit(4),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(tickets)
      .where(eq(tickets.club, FRONT)),
  ]);
  return { all: n?.n ?? 0, tickets: list.map(open) };
}
