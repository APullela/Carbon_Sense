/** One hexagon for each check, oldest first. A repeat is lit. With the gate on, or when a real gate stopped it, it's only an outline. */
export function RunField({
  cells,
  gate = false,
  say,
  wide = 44,
  shape = 3.4,
}: {
  cells: (boolean | 'stopped')[];
  gate?: boolean;
  say: string;
  wide?: number;
  /** How many times wider than tall. */
  shape?: number;
}) {
  const n = Math.max(12, Math.min(wide, Math.ceil(Math.sqrt(cells.length * shape)))),
    S = 20,
    R = 10.3,
    H = S * 0.866,
    rows = Math.ceil(cells.length / n),
    hex = (i: number, r: number) => {
      const y = Math.floor(i / n),
        x = (i % n) * S + (y & 1 ? S / 2 : 0) + S * 0.55,
        cy = y * H + 12;
      return `M${Array.from({ length: 6 }, (_, k) => {
        const a = ((k * 60 + 30) * Math.PI) / 180;
        return `${(x + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
      }).join('L')}Z`;
    },
    path = (hot: boolean | 'stopped') => cells.map((c, i) => (c === hot ? hex(i, R - (hot ? 0.6 : 1.6)) : '')).join('');
  return (
    <svg
      className="runs"
      preserveAspectRatio="xMinYMid"
      data-gate={gate ? '' : undefined}
      viewBox={`0 0 ${n * S + S * 0.6} ${rows * H + 8}`}
      role="img"
      aria-label={say}
    >
      <path className="runs-ok" d={path(false)} />
      <path className="runs-again" d={path(true)} />
      <path className="runs-stopped" d={path('stopped')} />
    </svg>
  );
}
