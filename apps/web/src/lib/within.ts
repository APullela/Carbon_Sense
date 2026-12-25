/** Ends when `signal` ends, or after so many milliseconds. Browsers from before 2024, such as an iPad with iOS 16, have no `AbortSignal.any`. */
export function within(ms: number, signal: AbortSignal): AbortSignal {
  const both = [signal, AbortSignal.timeout(ms)];
  if ('any' in AbortSignal) return AbortSignal.any(both);
  const c = new AbortController();
  for (const s of both) {
    if (s.aborted) c.abort(s.reason);
    else s.addEventListener('abort', () => c.abort(s.reason), { once: true, signal: c.signal });
  }
  return c.signal;
}
