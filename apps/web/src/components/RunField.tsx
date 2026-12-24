/** One dot for each check, oldest first. A repeat is yellow. With the gate on, or when a real gate stopped it, it's only a ring. */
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
  const n = Math.max(Math.min(12, wide), Math.min(wide, Math.ceil(Math.sqrt(cells.length * shape)))),
    S = 20,
    rows = Math.ceil(cells.length / n),
    dot = (i: number, r: number) => {
      const x = (i % n) * S + S * 0.5,
        y = Math.floor(i / n) * S + S * 0.5;
      return `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
    },
    path = (hot: boolean | 'stopped') => cells.map((c, i) => (c === hot ? dot(i, hot ? 8.4 : 7.6) : '')).join('');
  return (
    <svg
      className="runs"
      preserveAspectRatio="xMinYMid"
      data-gate={gate ? '' : undefined}
      viewBox={`0 0 ${n * S} ${rows * S}`}
      role="img"
      aria-label={say}
    >
      <path className="runs-ok" d={path(false)} />
      <path className="runs-again" d={path(true)} />
      <path className="runs-stopped" d={path('stopped')} />
    </svg>
  );
}
