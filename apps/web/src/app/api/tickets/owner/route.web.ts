import { z } from 'zod';
import { answer } from '@/lib/server/answer';
import { allShared, isOwner, Refused, showFront, unshare } from '@/lib/server/clubs';

export const dynamic = 'force-dynamic';
const Id = z.string().max(40),
  key = z.string().max(200),
  Do = z.discriminatedUnion('do', [
    z.object({ do: z.literal('list'), key }),
    z.object({ do: z.literal('show'), key, id: Id }),
    z.object({ do: z.literal('remove'), key, id: Id }),
  ]);
/** Only the site's owner gets in here, with the words they put in OWNER_KEY. Every answer is the new list. */
export const POST = (req: Request) =>
  answer(req, { what: 'owner', most: 60, minutes: 10, body: Do }, async (db, b) => {
    if (!isOwner(b.key)) throw new Refused(403, 'Those aren’t the owner’s words, or OWNER_KEY isn’t set up yet.');
    if (b.do === 'show') await showFront(db, b.id);
    if (b.do === 'remove') await unshare(db, b.id);
    return allShared(db);
  });
