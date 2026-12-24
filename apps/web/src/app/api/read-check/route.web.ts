import { z } from 'zod';
import { secretIn } from '@/lib/secrets';
import { no, ours, readJson, tooMany } from '@/lib/server/limit';
import { readCheck } from '@/lib/server/reader';
export const maxDuration = 45;
export const dynamic = 'force-dynamic';
const key = () => process.env.GROQ_API_KEY?.trim() ?? '',
  Ask = z.object({ file: z.string().min(1).max(30_000), yes: z.literal(true) });
export async function GET() {
  return Response.json({ on: !!key() }, { headers: { 'cache-control': 'no-store' } });
}
export async function POST(req: Request) {
  if (!key()) return no(404, 'The AI isn’t switched on here.');
  if (!(await ours())) return no(403, 'Only this site may ask.');
  if (await tooMany('read', 20, 60)) return no(429, 'That’s twenty this hour. Try again later.');
  const q = Ask.safeParse(await readJson(req, 80_000));
  if (!q.success) return no(400, 'We couldn’t read that request. A check can be 30,000 letters long at most.');
  if (secretIn(q.data.file))
    return no(400, 'There’s something here that looks like a key or a password, so we didn’t send it.');
  const r = await readCheck(q.data.file, key());
  return r.ok ? Response.json({ jobs: r.jobs }, { headers: { 'cache-control': 'no-store' } }) : no(r.status, r.error);
}
