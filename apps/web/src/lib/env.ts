export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Less movement asked for, or high contrast colors, where a floor that tilts behind plates of words can't be read. */
export const stillPlease = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches;
export const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private window */
    }
  },
  drop(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* private window */
    }
  },
};
export class Spring {
  v = 0;
  constructor(
    public x: number,
    public to = x,
    public k = 260,
    public c = 26,
  ) {}
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt * 240)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (this.to - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.to - this.x) < 0.001 && Math.abs(this.v) < 0.01) {
      this.x = this.to;
      this.v = 0;
      return false;
    }
    return true;
  }
}
/** A value anyone can read and listen to, inside React or out of it. */
export function cell<T>(start: T) {
  let v = start;
  const subs = new Set<() => void>();
  return {
    /** What the server drew with. The browser has to start from the same value. */
    first: start,
    get: () => v,
    set(n: T) {
      if (Object.is(n, v)) return;
      v = n;
      subs.forEach((f) => f());
    },
    on(f: () => void) {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
  };
}
