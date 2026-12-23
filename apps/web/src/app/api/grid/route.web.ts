import { fromTeam } from '@cs/grid/team';
import { LAST_GOOD } from '@/lib/grid';
export const maxDuration = 150;
const BASE = process.env.GRID_API_BASE ?? 'https://eight04hacks-api.onrender.com/api/v1';
/** One answer shared by everyone, asked for once an hour. Visitors already have the last good copy on screen while this runs. */
export async function GET() {
  for (let t = 0; t < 2; t++) {
    try {
      const r = await fetch(`${BASE}/grid/status`, {
        signal: AbortSignal.timeout(70_000),
        next: { revalidate: 3600, tags: ['grid'] },
      });
      if (!r.ok) throw new Error(String(r.status));
      const grid = fromTeam(await r.json());
      return Response.json(
        { grid, fresh: Date.now() - new Date(grid.madeAt).getTime() < 2 * 3600e3 },
        { headers: { 'cache-control': 'public, max-age=60' } },
      );
    } catch (e) {
      console.warn('Grid API:', e instanceof Error ? e.message : 'no answer');
    }
  }
  return Response.json({ grid: LAST_GOOD, fresh: false });
}
