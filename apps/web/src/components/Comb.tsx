import { colorOf, type Animal, type Color } from '@/content/stickers';
import { Face } from './Sticker';

const R = 50,
  W = R * 1.8,
  WIDE = 6;
/** A club's board. Each proved fix puts the sticker of whoever proved it on one spot, and there is always a free row. */
export function Comb({ cells, words }: { cells: ({ color: Color; animal: Animal } | null)[]; words: string }) {
  const rows = Math.max(3, Math.floor(cells.length / WIDE) + 2),
    all = Array.from({ length: rows * WIDE }, (_, i) => {
      const row = Math.floor(i / WIDE);
      return {
        x: W * (0.5 + (i % WIDE) + 0) + 4,
        y: R * (0.9 + row * 1.8) + 4,
        who: cells[i],
        on: i < cells.length,
      };
    });
  return (
    <svg
      className="comb"
      viewBox={`0 0 ${(W * WIDE + 8).toFixed(0)} ${(R * rows * 1.8 + 8).toFixed(0)}`}
      role="img"
      aria-label={words}
    >
      {all.map(({ x, y, who, on }, i) => (
        <g key={i} data-on={on || undefined}>
          <circle
            cx={x}
            cy={y}
            r={R - 9}
            style={on ? { fill: who ? colorOf(who.color).fill : '#F7C843' } : undefined}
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
