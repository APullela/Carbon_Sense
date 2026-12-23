import { cell } from '@/lib/env';
/** flat: the poster. ride: in 3D. wait: 3D is on its way. */
export const viewCell = cell<'wait' | 'flat' | 'ride'>('wait');
export const stopCell = cell('start');
export const rideDo: {
  go: ((id: string) => void) | null;
  toggle: (() => void) | null;
  freeze: ((year: number) => void) | null;
} = { go: null, toggle: null, freeze: null };
/** Both wheels share one angle, so the flat one and the 3D one never disagree. */
export const spin = { a: 0, held: false, focus: { hours: -1, give: -1 } };
