/** Is this cell of the land lit? One in twelve is, in an even honeycomb, because one check in twelve is a repeat. `i` counts along a row, `j` counts rows. */
export const isLit = (i: number, j: number) => {
  const q = i - (j >> 1);
  return q % 2 === 0 && (j - q) % 6 === 0;
};
