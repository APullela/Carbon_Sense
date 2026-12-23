import { z } from 'zod';
import { answer } from '@/lib/server/answer';
import { front, shareFront } from '@/lib/server/clubs';

export const dynamic = 'force-dynamic';
/** Tickets people chose to show on the front page. */
export const GET = (req: Request) =>
  answer(req, { what: 'front', most: 400, minutes: 10, off: { all: 0, tickets: [] } }, (db) => front(db));
export const POST = (req: Request) =>
  answer(req, { what: 'share', most: 10, minutes: 60, body: z.object({ ticket: z.string().max(5000) }) }, (db, b) =>
    shareFront(db, b.ticket),
  );
