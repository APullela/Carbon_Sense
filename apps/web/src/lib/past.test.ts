import { beforeEach, expect, it, vi } from 'vitest';
import { dayAt, forgetLooks, keepLook, looksAt, turn, type Look } from './past';
const look = (on: string, repeats = 10, of = 100, stopped = 0): Look => ({ on, of, repeats, stopped });
beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  });
});
it('keeps one look a day, the last one, and at most eight', () => {
  keepLook('A/b', look('2026-12-01', 3));
  keepLook('a/B', look('2026-12-01', 5));
  expect(looksAt('a/b')).toEqual([look('2026-12-01', 5)]);
  for (let d = 2; d < 12; d++) keepLook('a/b', look(`2026-12-${String(d).padStart(2, '0')}`));
  expect(looksAt('a/b').map((l) => l.on.slice(-2))).toEqual(['04', '05', '06', '07', '08', '09', '10', '11']);
  expect(looksAt('a/c')).toEqual([]);
  forgetLooks('a/b');
  expect(looksAt('a/b')).toEqual([]);
});
it('leaves out what can’t be true', () => {
  localStorage.setItem('cs-past:a/b', JSON.stringify([look('2026-12-01', 5, 3), look('soon'), look('2026-12-02')]));
  expect(looksAt('a/b')).toEqual([look('2026-12-02')]);
  localStorage.setItem('cs-past:a/b', '{"no":1}');
  expect(looksAt('a/b')).toEqual([]);
});
it('compares shares, and a stopped repeat didn’t run', () => {
  expect(turn([look('2026-12-01', 10), look('2026-12-08', 10, 100, 9)])).toBe('less');
  expect(turn([look('2026-12-01', 10), look('2026-12-08', 20, 200)])).toBe('same');
  expect(turn([look('2026-12-01', 10), look('2026-12-08', 10, 50)])).toBe('more');
});
it('uses the visitor’s own day', () => expect(dayAt(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05'));
