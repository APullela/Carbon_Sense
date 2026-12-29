/** Round examples, not counts of a real place. */
export const CROWD = [
  ['A street', 40],
  ['A school’s families', 900],
  ['A town', 15_000],
] as const;
export const MOST = CROWD[2][1];
/** A slider that is as far from 1 to 10 homes as from 1,000 to 10,000. It stops at numbers that are easy to say. */
export const STEPS = [1, 2, 5, 10, 20, 40, 100, 200, 500, 900, 2000, 5000, 10_000, MOST] as const;
const TURN = Math.PI * (3 - Math.sqrt(5));
/** Where home number `i` stands, counted from the middle of town outwards. The homes are about one step apart, like the seeds of a sunflower. */
export const homeAt = (i: number) => {
  const r = Math.sqrt(i + 0.5) * 0.56;
  return [Math.cos(i * TURN) * r, Math.sin(i * TURN) * r] as const;
};
/** How far from the middle the last of `n` homes stands. */
export const reach = (n: number) => Math.sqrt(n) * 0.56;
