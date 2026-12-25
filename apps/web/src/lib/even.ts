/** The tile under the lights reaches this far beyond the outer ones, in steps from one light to the next. */
export const EDGE = 0.85;
/** `n` lights on one tile of at most `w` by `h`, as far apart as they fit, but never further than `most`. The widest rows win. */
export function spread(n: number, w: number, h: number, most: number) {
  const gapOf = (cols: number) => Math.min(w / (cols - 1 + 2 * EDGE), h / (Math.ceil(n / cols) - 1 + 2 * EDGE), most);
  let cols = 1;
  for (let c = 2; c <= n; c++) if (gapOf(c) >= gapOf(cols) - 1e-6) cols = c;
  return { cols, rows: Math.max(1, Math.ceil(n / cols)), gap: n ? gapOf(cols) : most };
}
