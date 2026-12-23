import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { SETUP } from './schema';

export type Db = PgDatabase<PgQueryResultHKT, Record<string, never>>;
let opened: Promise<Db | null> | null = null;

export async function prepare(db: Db) {
  for (const command of SETUP) await db.execute(sql.raw(command));
  return db;
}

async function open(): Promise<Db | null> {
  if (process.env.DATABASE_URL) {
    const [{ neon }, { drizzle }] = await Promise.all([import('@neondatabase/serverless'), import('drizzle-orm/neon-http')]);
    return prepare(drizzle(neon(process.env.DATABASE_URL)) as unknown as Db);
  }
  // On the owner's own computer, clubs can be tried without an account. Never on the real site.
  if (process.env.CS_LOCAL_DB && !process.env.VERCEL) {
    const [{ PGlite }, { drizzle }] = await Promise.all([import('@electric-sql/pglite'), import('drizzle-orm/pglite')]);
    return prepare(drizzle(new PGlite(process.env.CS_LOCAL_DB)) as unknown as Db);
  }
  return null;
}

/** The database, or null when the owner hasn't set one up. The rest of the site works without it. */
export function database() {
  opened ??= open().catch((e: unknown) => {
    opened = null; // try again next time
    console.error('Database:', e instanceof Error ? e.message.split('\n')[0] : 'no answer');
    throw new Error('off');
  });
  return opened;
}
