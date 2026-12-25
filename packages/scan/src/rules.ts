import type { Rule, RuleId } from './types.ts';
/** `weight` is how bad the pattern usually is, from 1 to 10. It only sorts the list. It is never shown as a saving. */
export const RULES: Record<RuleId, Rule> = {
  'busy-polling': {
    name: 'This loop never rests',
    why: 'It keeps asking “ready yet?” many times a second, so the processor can’t go to sleep.',
    fineWhen: 'The wait is a second or more, or it grows.',
    todo: 'Let it sleep between two looks, for a second if you can. A signal that wakes it up is better still. A game needs a clock, such as `clock.tick(60)` in pygame.',
    weight: 10,
  },
  'network-in-loop': {
    name: 'Asks the web again and again',
    why: 'Every trip round the loop sends a new request and waits for it. Many small trips cost more than one big one.',
    fineWhen: 'There are only a few fixed items, or it already asks in batches.',
    todo: 'See if the server takes many things in one request. If it doesn’t, keep the answers you got, so nothing is asked twice.',
    weight: 8,
  },
  'n-plus-one-query': {
    name: 'One question for each row',
    why: 'It asks the database once for every item, when one question could bring back all of them.',
    fineWhen: 'The loop is over a few known items.',
    todo: 'Collect the ids first and ask once, as in `WHERE id IN (…)`. To save many rows, hand them over together, as with `executemany` in Python.',
    weight: 8,
  },
  'nested-loop': {
    name: 'Compares everything with everything',
    why: 'Twice as many items means four times as much work.',
    fineWhen: 'Either list is small and fixed, or the inner loop walks inside the outer item.',
    todo: 'Put one of the two lists into a dictionary or a set first. Then finding a match takes one step, and not a walk through the whole list.',
    weight: 6,
  },
  'uncached-recompute': {
    name: 'Does the same work twice',
    why: 'The answer can’t change between trips round the loop, but it works it out again each time.',
    fineWhen: 'The input changes every time.',
    todo: 'Do it once, above the loop, and give the answer a name. A function that calls itself can keep the answers it has already worked out.',
    weight: 7,
  },
  'string-concat-loop': {
    name: 'Builds text one piece at a time',
    why: 'Each piece can copy everything written so far.',
    fineWhen: 'There are fewer than about 100 pieces.',
    todo: 'Collect the pieces in a list, and join them once after the loop. In Java, use a `StringBuilder`. On a web page, set `innerHTML` once, at the end.',
    weight: 3,
  },
  'regex-in-loop': {
    name: 'Makes the same pattern each time',
    why: 'The search pattern is built again on every trip, though it never changes.',
    fineWhen: 'The pattern changes.',
    todo: 'Make the pattern once, above the loop.',
    weight: 3,
  },
  'parse-in-loop': {
    name: 'Unpacks the same data in a loop',
    why: 'It reads the same data from text again on every trip.',
    fineWhen: 'Each item is different.',
    todo: 'Unpack it once, above the loop.',
    weight: 6,
  },
  'verbose-logging': {
    name: 'Writes everything down',
    why: 'Debug messages are always on, so every small step gets written out.',
    fineWhen: 'It’s only on in development.',
    todo: 'Set the level to info. Turn debug on only while you’re looking for a mistake.',
    weight: 3,
  },
  'heavy-dependency': {
    name: 'A truck to carry one letter',
    why: 'It loads a very large library to use one or two small parts of it.',
    fineWhen: 'It’s used in many places.',
    todo: 'See if the language can do this by itself. Python has `csv` and `statistics`, and JavaScript has array methods and `Intl`.',
    weight: 4,
  },
  'ci-no-cache': {
    name: 'Downloads everything every time',
    why: 'Every run downloads the same packages again.',
    fineWhen: 'Nothing is installed.',
    todo: 'Turn on the cache in the step that sets up the language, such as `cache: npm`.',
    weight: 6,
  },
  'ci-no-path-filter': {
    name: 'Tests everything for a typo',
    why: 'Changing a word in the README runs all of this again.',
    fineWhen: 'The project is small, or this check has to pass before a change can go in.',
    todo: 'Tell it which files don’t matter, with `paths-ignore`.',
    weight: 3,
  },
  'ci-no-cancel': {
    name: 'Keeps old runs going',
    why: 'When you push twice, the first run keeps going even though nobody needs its answer.',
    fineWhen: 'Every run must finish, such as a release.',
    todo: 'Give it a `concurrency` group with `cancel-in-progress: true`.',
    weight: 10,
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
