import { afterEach, describe, expect, it, vi } from 'vitest';
import { within } from './within';
const any = Object.getOwnPropertyDescriptor(AbortSignal, 'any')!;
afterEach(() => {
  Object.defineProperty(AbortSignal, 'any', any);
});
describe.each([
  ['a new browser', false],
  ['a browser without AbortSignal.any', true],
])('%s', (_, old) => {
  const ready = () => {
    if (old) Reflect.deleteProperty(AbortSignal, 'any');
  };
  it('ends when the first one ends, with its reason', () => {
    ready();
    const c = new AbortController(),
      s = within(60_000, c.signal);
    expect(s.aborted).toBe(false);
    c.abort('gone');
    expect([s.aborted, s.reason]).toEqual([true, 'gone']);
  });
  it('has ended already when the first one had', () => {
    ready();
    expect(within(60_000, AbortSignal.abort('before')).reason).toBe('before');
  });
  it('ends when the time is up', async () => {
    ready();
    const s = within(5, new AbortController().signal);
    await vi.waitFor(() => expect(s.aborted).toBe(true));
    expect(s.reason.name).toBe('TimeoutError');
  });
});
