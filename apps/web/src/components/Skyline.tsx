/** The carbon columns from the ride, drawn flat, at the bottom of every page. The lit ones are repeats. */
const W = 34, // half the width of one column
  D = 11; // how far its top leans toward you
const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const PAINT = [
  ['#0C1548', '#070B2B', '#040720'],
  ['#0A1040', '#070B2B', '#03051A'],
  ['#0A1C9C', '#0C1548', '#0A1040'],
] as const;
const HOT = ['#EEFF00', '#BFD300', '#8E9C00'] as const;
/** Two rows: the far one is taller and darker, the near one stands in front of it. */
const COLUMNS = [0, 1].flatMap((row) =>
  Array.from({ length: 38 }, (_, i) => {
    const n = i + row * 100,
      hill = 0.5 + 0.5 * Math.sin(i * 0.42 + row * 2.1);
    return {
      key: n,
      x: i * W * 2 + (row ? W : 0) - W,
      y: Math.round((row ? 112 : 52) - hill * (row ? 34 : 38) - dice(n) * 22),
      // One in twelve is lit, the same as beside the road.
      paint: (i + row * 6) % 12 === 5 ? HOT : row ? PAINT[Math.floor(dice(n + 0.3) * 2)]! : PAINT[2],
    };
  }),
);
export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 2500 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {COLUMNS.map(({ key, x, y, paint: [top, left, right] }) => (
        <g key={key}>
          <path d={`M${x - W} ${y}V180H${x}V${y + D}Z`} fill={left} />
          <path d={`M${x + W} ${y}V180H${x}V${y + D}Z`} fill={right} />
          <path
            d={`M${x - W} ${y}L${x - W / 2} ${y - D}H${x + W / 2}L${x + W} ${y}L${x} ${y + D}Z`}
            fill={top}
            className={top === HOT[0] ? 'lid' : undefined}
          />
        </g>
      ))}
    </svg>
  );
}
