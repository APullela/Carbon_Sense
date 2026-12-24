/** Two carbon columns side by side, drawn to scale from zero, so a small difference looks small. */
const W = 52,
  D = 17,
  TALL = 200;
export type Side = { grams: number; name: string };
export function Versus({ a, b }: { a: Side; b: Side }) {
  const top = Math.max(a.grams, b.grams, 1),
    cleaner = a.grams <= b.grams ? a : b;
  return (
    <figure className="versus">
      <svg
        viewBox="0 0 320 300"
        role="img"
        aria-label={`${a.name}, ${Math.round(a.grams)} grams. ${b.name}, ${Math.round(b.grams)} grams.`}
      >
        {[a, b].map((s, i) => {
          const x = 80 + i * 160,
            y = 262 - (s.grams / top) * TALL,
            [lid, left, right] = s === cleaner ? ['#F2F8FF', '#A9D2FF', '#6AA8FF'] : ['#EEFF00', '#BFD300', '#8E9C00'];
          return (
            <g key={i}>
              <path d={`M${x - W} ${y}V262L${x - W / 2} ${262 + D}V${y + D}Z`} fill={right} />
              <path d={`M${x + W} ${y}V262L${x + W / 2} ${262 + D}V${y + D}Z`} fill={right} />
              <path d={`M${x - W / 2} ${y + D}H${x + W / 2}V${262 + D}H${x - W / 2}Z`} fill={left} />
              <path
                d={`M${x - W} ${y}L${x - W / 2} ${y - D}H${x + W / 2}L${x + W} ${y}L${x + W / 2} ${y + D}H${x - W / 2}Z`}
                fill={lid}
              />
              <text x={x} y={y - D - 14}>
                {Math.round(s.grams)} g
              </text>
              <text x={x} y={226} className="who">
                {s.name}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>Drawn to scale, from zero.</figcaption>
    </figure>
  );
}
