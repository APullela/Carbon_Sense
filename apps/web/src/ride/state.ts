import { cell } from '@/lib/env';
/** flat: the poster. ride: in 3D. wait: 3D is on its way. */
export const viewCell = cell<'wait' | 'flat' | 'ride'>('wait');
export const stopCell = cell('start');
/** True while nobody touches the ride and it draws nothing. */
export const restCell = cell(false);
/** Why the page went flat by itself. Without a reason it looks broken. */
export const whyCell = cell('');
/** True once the gate stops the repeats, and the lit cells of the land go out. */
export const gateCell = cell(false);
export const rideDo: {
  go: ((id: string) => void) | null;
  toggle: (() => Promise<void> | void) | null;
  /** 1 while the wasteful loop is the one on show, 0 once it's fixed. */
  heat: ((v: number) => void) | null;
  /** Lays the whole world flat for a moment, then rolls it up again. */
  fold: (() => void) | null;
  /** Rides to one standing thing, if it isn't already in view. */
  see: ((el: Element) => boolean) | null;
} = { go: null, toggle: null, heat: null, fold: null, see: null };
/** Both wheels share one angle, so the flat one and the 3D one never disagree. */
/** `calm`: how fast time runs in the ride. It goes to 0 when nobody touches the page. */
export const spin = { a: 0, calm: 1, held: false, ring: false, focus: { hours: -1, give: -1 } };
/** What the visitor is trying on the "How it works" stop. */
/** Counted while you look at that stop: triangles, drawings and milliseconds. */
export const factsCell = cell<{ triangles: number; calls: number; ms: number } | null>(null);
export const made = { bones: false, hour: -1 };
