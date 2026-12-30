import { expect, test } from 'vitest';
import { apply, hunks } from './patch.ts';
test('changes go in from the bottom up, and lines from Windows keep their endings', () => {
  const edits = [
    { line: 1, remove: 0, add: ['top'] },
    { line: 2, remove: 1, add: ['B', 'more'] },
  ];
  expect(apply('a\nb\nc', edits)).toBe('top\na\nB\nmore\nc');
  expect(apply('a\r\nb\r\nc', edits)).toBe('top\r\na\r\nB\r\nmore\r\nc');
});
test('the picture of a change shows old, new and the lines around them', () => {
  const [h, ...more] = hunks('a\nb\nc\nd\ne', [{ line: 3, remove: 1, add: ['C'] }], 1);
  expect(more).toEqual([]);
  expect(h!.lines.map((l) => `${l.kind} ${l.text}`)).toEqual(['same b', 'old c', 'new C', 'same d']);
});
