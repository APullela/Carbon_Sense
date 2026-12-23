import { laterFromTeam } from '@cs/grid/team';
import { BASE } from '@/lib/server/team';
export const maxDuration = 90;
/** The next three days, for jobs that can wait that long. Nobody gets an old copy of this one: a guess about days ahead goes stale. */
export async function GET() {
  try {
    const r = await fetch(`${BASE}/carbon/forecast?hours=72`, {
      signal: AbortSignal.timeout(70_000),
      next: { revalidate: 3600, tags: ['grid'] },
    });
    if (!r.ok) throw new Error(String(r.status));
    const later = laterFromTeam(await r.json());
    if (Date.now() - new Date(later.hours[0]!.at).getTime() > 3 * 3600e3) throw new Error('Too old');
    return Response.json(later, { headers: { 'cache-control': 'public, max-age=60' } });
  } catch (e) {
    console.warn('Grid API, three days:', e instanceof Error ? e.message : 'no answer');
    return Response.json({ error: 'The three-day forecast didn’t answer.' }, { status: 503 });
  }
}
