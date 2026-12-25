import type { Rule, RuleId } from './types.ts';
/** `weight` is how bad the pattern usually is, from 1 to 10. It only sorts the list. It is never shown as a saving. */
export const RULES: Record<RuleId, Rule> = {
  'busy-polling': {
    name: 'This loop never rests',
    why: 'It keeps asking “ready yet?” many times a second, so the processor can’t go to sleep.',
    fineWhen: 'The wait is a second or more, or it grows.',
    weight: 10,
  },
  'network-in-loop': {
    name: 'Asks the web again and again',
    why: 'Every trip round the loop sends a new request and waits for it. Many small trips cost more than one big one.',
    fineWhen: 'There are only a few fixed items, or it already asks in batches.',
    weight: 8,
  },
  'n-plus-one-query': {
    name: 'One question for each row',
    why: 'It asks the database once for every item, when one question could bring back all of them.',
    fineWhen: 'The loop is over a few known items.',
    weight: 8,
  },
  'nested-loop': {
    name: 'Compares everything with everything',
    why: 'Twice as many items means four times as much work.',
    fineWhen: 'Either list is small and fixed, or the inner loop walks inside the outer item.',
    weight: 6,
  },
  'uncached-recompute': {
    name: 'Does the same work twice',
    why: 'The answer can’t change between trips round the loop, but it works it out again each time.',
    fineWhen: 'The input changes every time.',
    weight: 7,
  },
  'string-concat-loop': {
    name: 'Builds text one piece at a time',
    why: 'Each piece can copy everything written so far.',
    fineWhen: 'There are fewer than about 100 pieces.',
    weight: 3,
  },
  'regex-in-loop': {
    name: 'Makes the same pattern each time',
    why: 'The search pattern is built again on every trip, though it never changes.',
    fineWhen: 'The pattern changes.',
    weight: 3,
  },
  'parse-in-loop': {
    name: 'Unpacks the same data in a loop',
    why: 'It reads the same data from text again on every trip.',
    fineWhen: 'Each item is different.',
    weight: 6,
  },
  'verbose-logging': {
    name: 'Writes everything down',
    why: 'Debug messages are always on, so every small step gets written out.',
    fineWhen: 'It’s only on in development.',
    weight: 3,
  },
  'heavy-dependency': {
    name: 'A truck to carry one letter',
    why: 'It loads a very large library to use one or two small parts of it.',
    fineWhen: 'It’s used in many places.',
    weight: 4,
  },
  'ci-no-cache': {
    name: 'Downloads everything every time',
    why: 'Every run downloads the same packages again.',
    fineWhen: 'Nothing is installed.',
    weight: 6,
  },
  'ci-no-path-filter': {
    name: 'Tests everything for a typo',
    why: 'Changing a word in the README runs all of this again.',
    fineWhen: 'The project is small, or this check has to pass before a change can go in.',
    weight: 3,
  },
  'ci-no-cancel': {
    name: 'Keeps old runs going',
    why: 'When you push twice, the first run keeps going even though nobody needs its answer.',
    fineWhen: 'Every run must finish, such as a release.',
    weight: 4,
  },
};
/** The patterns we look for in Java. The others were never tried there. */
export const JAVA: RuleId[] = [
  'busy-polling',
  'network-in-loop',
  'n-plus-one-query',
  'regex-in-loop',
  'string-concat-loop',
  'uncached-recompute',
];
