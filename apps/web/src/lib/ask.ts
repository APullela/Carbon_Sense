export const DOWN = 'The club server isn’t answering. Check your internet and try again.';

/** Asks our server, and always comes back with an answer or a plain sentence. */
export async function ask<T>(
  url: string,
  body?: object,
): Promise<{ ok: true; value: T } | { ok: false; status: number; words: string }> {
  try {
    const r = await fetch(url, {
      method: body ? 'POST' : 'GET',
      signal: AbortSignal.timeout(15_000),
      ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    const v = (await r.json()) as T & { error?: string };
    return r.ok ? { ok: true, value: v } : { ok: false, status: r.status, words: v.error ?? DOWN };
  } catch {
    return { ok: false, status: 0, words: DOWN };
  }
}
