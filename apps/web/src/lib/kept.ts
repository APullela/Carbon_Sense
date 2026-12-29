import { store } from './env';
import { many } from './count';
/** One thing that this site keeps in the visitor's own browser, in plain words. */
export type Kept = {
  key: string;
  what: string;
  more: string;
  /** Nobody can bring this back, not even we. */ once?: boolean;
};
const size = (text: string) => {
  try {
    const x: unknown = JSON.parse(text);
    return x && typeof x === 'object' ? Object.keys(x).length : 0;
  } catch {
    return 0;
  }
};
/** What a saved line means, or null when it is ours but says nothing. */
export function plain(key: string, text: string): Kept | null {
  if (!key.startsWith('cs-') || !text || ['{}', '[]', 'null'].includes(text)) return null;
  const at = key.indexOf(':'),
    kind = at < 0 ? key : key.slice(0, at),
    name = at < 0 ? '' : key.slice(at + 1),
    n = size(text),
    say = (what: string, more: string, once?: boolean): Kept => ({ key, what, more, ...(once ? { once } : {}) });
  if (kind === 'cs-club')
    return name
      ? say(`Your place in the club ${name}`, 'With the key that lets you add tickets', true)
      : say('The last club you opened', text);
  if (kind === 'cs-last') return say('The last project you looked up', text);
  if (kind === 'cs-past') return say(`Your looks at ${name}`, many(n, 'day'));
  if (kind === 'cs-fine') return say(`What you called fine in ${name}`, many(n, 'finding'));
  if (kind === 'cs-runs') return say(`How often ${name} runs`, many(n, 'answer'));
  if (kind === 'cs-meeting') return say('Your club’s meeting', 'Its length, and when it began');
  if (kind === 'cs-job') return say('Your job on Clean hours', 'Its length and its hours');
  if (kind === 'cs-home') return say('Your machines at home', many(n, 'machine'));
  if (kind === 'cs-sound') return say('Sound is on', 'A setting');
  if (kind === 'cs-flat') return say('The first page lies flat', 'A setting');
  return say('Something from an older version', key);
}
/** Everything there is, read again each time. */
export function allKept(): Kept[] {
  try {
    return Object.keys(localStorage)
      .sort()
      .map((k) => plain(k, store.get(k) ?? ''))
      .filter((k) => k !== null);
  } catch {
    // A private window can forbid even looking. Then nothing was kept either.
    return [];
  }
}
