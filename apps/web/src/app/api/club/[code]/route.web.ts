import { z } from 'zod';
import { answer } from '@/lib/server/answer';
import { addTicket, Code, join, Key, look, Refused, removeClub, removeTicket, Sticker } from '@/lib/server/clubs';

export const dynamic = 'force-dynamic';
type Where = { params: Promise<{ code: string }> };
const Do = z.discriminatedUnion('do', [
  z.object({ do: z.literal('join'), sticker: Sticker }),
  z.object({ do: z.literal('add'), key: Key, ticket: z.string().max(5000) }),
  z.object({ do: z.literal('remove-ticket'), key: Key, id: z.string().max(40) }),
  z.object({ do: z.literal('remove-club'), key: Key }),
]);
async function code({ params }: Where) {
  const q = Code.safeParse((await params).code);
  if (!q.success) throw new Refused(404, 'There’s no club with that code.');
  return q.data;
}

export const GET = (req: Request, at: Where) =>
  answer(req, { what: 'look', most: 400, minutes: 10 }, async (db) => look(db, await code(at)));
export const POST = (req: Request, at: Where) =>
  answer(req, { what: 'change', most: 150, minutes: 60, body: Do }, async (db, b) => {
    const c = await code(at);
    if (b.do === 'join') return join(db, c, b.sticker);
    if (b.do === 'add') return addTicket(db, c, b.key, b.ticket);
    if (b.do === 'remove-ticket') return removeTicket(db, c, b.key, b.id);
    return removeClub(db, c, b.key);
  });
