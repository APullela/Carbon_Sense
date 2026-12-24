import { colorOf, type Animal, type Color } from '@/content/stickers';
import { Face } from './Sticker';

const R = 50,
  W = R * Math.sqrt(3),
  WIDE = 6,
  hex = (x: number, y: number, r: number) =>
    [0, 1, 2, 3, 4, 5]
      .map((k) => {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`;
      })
      .join(' ');
/** A club's honeycomb. Each proved fix fills one cell with the sticker of whoever proved it, and the comb always has a free row. */
export function Comb({ cells, words }: { cells: ({ color: Color; animal: Animal } | null)[]; words: string }) {
  const rows = Math.max(3, Math.floor(cells.length / WIDE) + 2),
    all = Array.from({ length: rows * WIDE }, (_, i) => {
      const row = Math.floor(i / WIDE);
      return {
        x: W * (0.5 + (i % WIDE) + (row % 2 ? 0.5 : 0)) + 4,
        y: R * (1 + row * 1.5) + 4,
        who: cells[i],
        on: i < cells.length,
      };
    });
  return (
    <svg
      className="comb"
      viewBox={`0 0 ${(W * (WIDE + 0.5) + 8).toFixed(0)} ${(R * (0.5 + rows * 1.5) + 8).toFixed(0)}`}
      role="img"
      aria-label={words}
    >
      {all.map(({ x, y, who, on }, i) => (
        <g key={i} data-on={on || undefined}>
          <polygon
            points={hex(x, y, R - 3)}
            style={on ? { fill: who ? colorOf(who.color).fill : '#EEFF00' } : undefined}
          />
          {on && who && (
            <g transform={`translate(${x - 28} ${y - 28}) scale(.7)`}>
              <Face animal={who.animal} />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
