/** The game on Learn: you are the gate, and decide for each check whether it has to run. */
export type Turn = {
  /** Stands for the files: the same letters mean the same files. */ files: string;
  passes: boolean;
};
/** How a round is made. A number is a set of files, and a minus means that this check fails. */
const ROUND = [1, 2, 1, -3, 3, 4, 2, -5, -5, 5, 4, 1] as const;
/** Which of 25 dots are lit: the code as a picture, the same on the left and the right. */
export const dots = (code: string) => {
  const bits = parseInt(code, 16) ^ (parseInt([...code].reverse().join(''), 16) >> 3);
  return Array.from({ length: 25 }, (_, i) => {
    const x = i % 5,
      column = x > 2 ? 4 - x : x;
    return ((bits >> (Math.floor(i / 5) * 3 + column)) & 1) === 1;
  });
};
const picture = (code: string) => dots(code).join(),
  /** Neither nearly empty nor nearly full, so that people can tell two of them apart. */
  clear = (code: string) => {
    const n = dots(code).filter(Boolean).length;
    return n > 7 && n < 18;
  };
/** A code like the ones that real gates compare, only shorter. Two neighbors differ in a single letter, as after a small change. */
const codes = (random: () => number) => {
  const all = '0123456789abcdef',
    one = () => all[Math.floor(random() * 16)]!,
    any = (): string => {
      const code = Array.from({ length: 6 }, one).join('');
      return clear(code) ? code : any();
    },
    out = [any()];
  while (out.length < 5) {
    const next = [...out.at(-1)!];
    next[Math.floor(random() * 6)] = one();
    const code = next.join('');
    if (clear(code) && !out.some((o) => picture(o) === picture(code))) out.push(code);
  }
  return out;
};
export const round = (random: () => number = Math.random): Turn[] => {
  const c = codes(random);
  // A check that failed once and passes on the same files later: that happens in real projects, and it's why only a pass counts.
  return ROUND.map((n) => ({ files: c[Math.abs(n) - 1]!, passes: n > 0 }));
};
export type Seen = Turn;
/** What the real gate does: it skips only what has already passed on the same files. */
export const maySkip = (seen: readonly Seen[], t: Turn) => seen.some((s) => s.files === t.files && s.passes);
/** Why, in words. */
export const why = (seen: readonly Seen[], t: Turn) =>
  maySkip(seen, t)
    ? 'These files had already passed.'
    : seen.some((s) => s.files === t.files)
      ? 'These files ran before, but they failed. Only a pass counts.'
      : 'Nobody had checked these files yet.';
