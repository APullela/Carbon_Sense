import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { removeOld } from '@/lib/server/clubs';
import { database } from '@/lib/server/db';
import { no } from '@/lib/server/limit';

export const dynamic = 'force-dynamic';
const h = (s: string) => createHash('sha256').update(s).digest();
/** Vercel calls this once a day with the owner's secret: ask for new grid numbers, and remove clubs nobody used for a year. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(h(req.headers.get('authorization') ?? ''), h(`Bearer ${secret}`)))
    return no(404, 'Not found');
  revalidateTag('grid', 'max');
  const db = await database().catch(() => null);
  return Response.json({ grid: 'asked', clubsRemoved: db ? await removeOld(db) : 0 });
}
