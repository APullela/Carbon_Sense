import { index, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

/** One coding club, class or team. There are no names and no emails anywhere in here. */
export const clubs = pgTable('clubs', {
  code: text('code').primaryKey(),
  ownerKey: text('owner_key').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  usedAt: timestamp('used_at', { withTimezone: true }).notNull().defaultNow(),
});

export const members = pgTable(
  'members',
  {
    id: text('id').primaryKey(),
    club: text('club')
      .notNull()
      .references(() => clubs.code, { onDelete: 'cascade' }),
    animal: text('animal').notNull(),
    color: text('color').notNull(),
    memberKey: text('member_key').notNull(),
  },
  (t) => [uniqueIndex('one_sticker_each').on(t.club, t.animal, t.color)],
);

/** A proved fix. `club` is "waiting" when somebody shared it for the front page, and "front" once the owner has said yes. */
export const tickets = pgTable(
  'tickets',
  {
    id: text('id').primaryKey(),
    club: text('club').notNull(),
    member: text('member'),
    rule: text('rule').notNull(),
    runs: text('runs').notNull(),
    how: text('how').notNull(),
    machine: text('machine').notNull(),
    fix: text('fix').notNull(),
    count: integer('count').notNull(),
    before: real('before').notNull(),
    after: real('after').notNull(),
    percent: jsonb('percent').$type<{ low: number; middle: number; high: number }>().notNull(),
    measuredAt: timestamp('measured_at', { withTimezone: true }).notNull(),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('one_fix_once').on(t.club, t.fix), index('newest').on(t.club, t.addedAt)],
);

/** The same tables as plain commands. The site runs these by itself the first time, so nobody has to set the database up by hand. */
export const SETUP = [
  `create table if not exists clubs (code text primary key, owner_key text not null, created_at timestamptz not null default now(), used_at timestamptz not null default now())`,
  `create table if not exists members (id text primary key, club text not null references clubs(code) on delete cascade, animal text not null, color text not null, member_key text not null)`,
  `create unique index if not exists one_sticker_each on members (club, animal, color)`,
  `create table if not exists tickets (id text primary key, club text not null, member text, rule text not null, runs text not null, how text not null, machine text not null, fix text not null, count integer not null, before real not null, after real not null, percent jsonb not null, measured_at timestamptz not null, added_at timestamptz not null default now())`,
  `create unique index if not exists one_fix_once on tickets (club, fix)`,
  `create index if not exists newest on tickets (club, added_at)`,
];
