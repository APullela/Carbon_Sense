import { expect, test } from 'vitest';
import { LEMONADE } from '@/content/gate';
import read from '@data/ai-read.json';
import { marksOf, rowsOf, sentence } from './quoted';
test('finds the words of a real answer in the file', () => {
  const lines = LEMONADE.split('\n');
  const m = marksOf(LEMONADE, read.jobs);
  expect(m).toHaveLength(read.jobs.length);
  m.forEach((x, i) => expect(lines[x.line]!.slice(x.from, x.to)).toBe(read.jobs[i]!.quote));
});
const FILE = `on: push\nenv:\n  test: 1\njobs:\n  test:\n    steps:\n      - run: |\n          npm   ci\n          npm test\n  ship:\n    steps:\n      - run: npm test\n      - run: npm publish\n`;
test('looks only inside the job, and marks its name when there is no quote', () => {
  const m = marksOf(FILE, [
    { job: 'ship', verdict: 'does-more', quote: 'npm test' },
    { job: 'test', verdict: 'only-checks', quote: 'npm ci npm test' },
  ]);
  expect(m.map((x) => x.line)).toEqual([11, 7]);
  expect(marksOf(FILE, [{ job: 'test', verdict: 'not-sure', quote: '' }])[0]!.line).toBe(4);
  expect(marksOf(FILE, [{ job: 'gone', verdict: 'not-sure', quote: '' }])).toEqual([]);
});
test('a long file is shown only around the marks', () => {
  const m = marksOf(FILE, [{ job: 'ship', verdict: 'does-more', quote: 'npm publish' }]),
    rows = rowsOf(FILE, m, 5, 1);
  expect(rows).toEqual([
    { gap: 11 },
    { n: 12, text: '      - run: npm test', marks: [] },
    { n: 13, text: '      - run: npm publish', marks: m },
  ]);
  expect(rowsOf(FILE, m)).toHaveLength(13);
});
test('an answer reads as a sentence', () => {
  expect(sentence(' it only runs tests')).toBe('It only runs tests.');
  expect(sentence('It sends a message.')).toBe('It sends a message.');
  expect(sentence('')).toBe('');
});
