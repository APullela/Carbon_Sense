import { z } from 'zod';
import { answer } from '@/lib/server/answer';
import { makeClub, Sticker } from '@/lib/server/clubs';

export const dynamic = 'force-dynamic';
/** Is there a database? */
export const GET = (req: Request) =>
  answer(req, { what: 'club-on', most: 300, minutes: 10, off: { on: false } }, async () => ({ on: true }));
/** Make a club. A whole class can share one internet address, so the limits are roomy. */
export const POST = (req: Request) =>
  answer(req, { what: 'make', most: 10, minutes: 60, body: z.object({ sticker: Sticker }) }, (db, b) =>
    makeClub(db, b.sticker),
  );
