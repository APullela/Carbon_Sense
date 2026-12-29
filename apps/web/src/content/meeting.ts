/** A first meeting for a club, a class or a team. The minutes are our suggestion. Nobody has measured them. */
export const STEPS = [
  {
    name: 'See the problem',
    what: 'Go through the talk together, slide by slide.',
    path: '/demo',
    go: 'Open the talk',
    /** Something to play once the talk is over. */
    also: { path: '/learn#be-the-gate', go: 'Play: be the gate' },
  },
  {
    name: 'Look inside a project',
    what: 'In pairs, pick a project that everybody knows. How much of its work does it do twice?',
    path: '/repeats',
    go: 'Open Repeats',
  },
  {
    name: 'Find something to fix',
    what: 'Paste a check file, or a small program that one of you wrote. The scanner marks the lines.',
    path: '/scan',
    go: 'Open Scan code',
  },
  {
    name: 'Fix it and prove it',
    what: 'Change one thing. Then run the old way and the new way on one computer, and get a ticket.',
    path: '/scan',
    go: 'Open Scan code',
  },
  {
    name: 'Show each other',
    what: 'Add the tickets to your club. Each one lights one more dot of your animal.',
    path: '/club',
    go: '',
  },
] as const;
export const LENGTHS = [30, 45, 60] as const;
export type Length = (typeof LENGTHS)[number];
/** Minutes for each step. */
export const PLAN: Record<Length, readonly number[]> = {
  30: [3, 6, 7, 10, 4],
  45: [3, 9, 11, 16, 6],
  60: [3, 12, 15, 22, 8],
};
/** Where a meeting is after so many milliseconds: which step (5 when it is over), how much of that step is done, and the seconds left in it. */
export function where(length: Length, ms: number) {
  let from = 0;
  for (const [i, min] of PLAN[length].entries()) {
    const all = min * 60_000;
    if (ms < from + all)
      return { step: i, done: (ms - from) / all, left: Math.ceil((from + all - ms) / 1000), ends: from + all };
    from += all;
  }
  return { step: STEPS.length, done: 1, left: 0, ends: from };
}
export type Meeting = {
  length: Length;
  /** When it last went on, or 0 while it rests. */ from: number;
  /** Milliseconds before that. */ ran: number;
};
/** Where the browser keeps it. */
export const MEETING = 'cs-meeting';
export const FRESH: Meeting = { length: 45, from: 0, ran: 0 };
/** What the browser remembers, if it makes sense. A meeting from yesterday doesn't go on. */
export function readMeeting(text: string | null, now: number): Meeting {
  try {
    const m = JSON.parse(text ?? 'null') as Meeting | null;
    if (!m || !LENGTHS.includes(m.length) || !(m.ran >= 0) || !(m.from >= 0) || m.from > now) return FRESH;
    if (m.from && now - m.from > 6 * 3_600_000) return { ...FRESH, length: m.length };
    return { length: m.length, from: m.from, ran: m.ran };
  } catch {
    return FRESH;
  }
}
