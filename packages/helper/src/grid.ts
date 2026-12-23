import type { Grid } from '@cs/grid';
import { fromTeam } from '@cs/grid/team';
const BASE = process.env.GRID_API_BASE ?? 'https://eight04hacks-api.onrender.com/api/v1';
let kept: { grid: Grid; at: number } | null = null;
/** The team's API, asked at most once an hour from this computer. */
export async function getGrid(tries = 2): Promise<Grid | null> {
  if (kept && Date.now() - kept.at < 3600e3) return kept.grid;
  for (let i = 0; i < tries; i++)
    try {
      const r = await fetch(`${BASE}/grid/status`, { signal: AbortSignal.timeout(70_000) });
      if (!r.ok) throw new Error(String(r.status));
      const grid = fromTeam(await r.json());
      kept = { grid, at: Date.now() };
      return grid;
    } catch {
      /* once more, then stop */
    }
  return null;
}
