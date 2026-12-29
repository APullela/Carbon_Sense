export type Spot = { x: number; y: number };
/**
 * Dots on a line, piled up where they would cover each other. `at` holds places from 0 to 1, in rising order.
 * Every dot keeps its exact place from left to right and only moves up. It answers in the units of `wide`; `y` is the height of its middle.
 */
export function pileUp(at: number[], wide: number, r: number): Spot[] {
  const done: Spot[] = [],
    apart = r * 2;
  for (const a of at) {
    const x = r + a * (wide - apart),
      // A dot can rest on the floor, or on any neighbor that it would touch there.
      near = done.filter((d) => Math.abs(d.x - x) < apart),
      tries = [r, ...near.map((d) => d.y + Math.sqrt(apart ** 2 - (d.x - x) ** 2))].sort((p, q) => p - q),
      y = tries.find((t) => near.every((d) => Math.hypot(d.x - x, d.y - t) > apart - 1e-6))!;
    done.push({ x, y });
  }
  return done;
}
/** The same, with the largest dots that still fit under `high`. */
export function fit(at: number[], wide: number, high: number, most: number): { r: number; spots: Spot[] } {
  let r = most,
    spots = pileUp(at, wide, r);
  while (r > 2 && Math.max(0, ...spots.map((s) => s.y + r)) > high) {
    r -= 0.5;
    spots = pileUp(at, wide, r);
  }
  return { r, spots };
}
