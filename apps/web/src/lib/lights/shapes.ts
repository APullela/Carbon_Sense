import { cell, clamp } from '../env';
import { HOT, LIGHTS, N, PROJECTS, random } from './data';
/**
 * A shape says where every light goes. `p`: x, y, z and size. `c`: heat, how bright, mint, and how late it leaves.
 * The camera stands 10 in front of the middle, so the window shows about 9.3 from top to bottom.
 * Everything stands in rows, balls, lanes or spirals. Order is what makes 14,303 dots look like one thing.
 */
export type Shape = {
  p: Float32Array;
  c: Float32Array;
  move: Move;
  /** What it turns around. */ middle?: [number, number];
  /** The size of a solid ball in the middle, which hides what is behind it. Below zero: the size of a molecule of three solid balls. */ ball?: number;
  /** Things in it that have a name: the middle, seen from what it turns around, and the radius. */ tags?: [
    x: number,
    y: number,
    z: number,
    r: number,
  ][];
};
/** How it moves by itself: waves like cloth, streams sideways, turns like a planet, and how far that planet leans. */
export type Move = [wave: number, stream: number, orbit: number, lean: number];
export type View = {
  /** Half of what the camera sees at distance 10. */ w: number;
  h: number;
  /** A tall, narrow window. */ tall: boolean;
  /** Only every 4th light is drawn. */ few: boolean;
};
export const view = (width: number, height: number, few = false): View => {
  const h = 4.663;
  return { w: (h * width) / Math.max(1, height), h, tall: width < height * 0.95, few };
};
type One = [x: number, y: number, z: number, size: number, heat: number, bright: number, mint: number, late: number];
function build(move: Move, f: (i: number) => One, middle?: [number, number], ball = 0): Shape {
  const p = new Float32Array(N * 4),
    c = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const o = f(i);
    p.set(o.slice(0, 4), i * 4);
    c.set(o.slice(4), i * 4);
  }
  return { p, c, move, middle, ball };
}
const STILL: Move = [0, 0, 0, 0],
  TAU = Math.PI * 2,
  GOLD = Math.PI * (3 - Math.sqrt(5)),
  part = (x: number) => x - Math.floor(x),
  /** Two numbers from 0 to 1 that fill a square evenly, however many you take. */
  even = (k: number): [number, number] => [part(0.5 + k * 0.7548776662466927), part(0.5 + k * 0.5698402909980532)];
const QUARTER = Math.ceil(N / 4),
  share = (p: (typeof PROJECTS)[number]) => p.repeats / p.checks,
  /** The projects, those with the most repeats first. */
  ORDER = PROJECTS.map((_, i) => i).sort(
    (a, b) => share(PROJECTS[b]!) - share(PROJECTS[a]!) || PROJECTS[b]!.checks - PROJECTS[a]!.checks,
  ),
  /** Where each light stands in a row that keeps projects together. Inside a project the repeats are mixed in evenly. */
  PLACE = (() => {
    const at = new Uint16Array(N),
      r = random(5);
    for (let s = 0; s < 4; s++) {
      const by: number[][] = PROJECTS.map(() => []);
      for (let i = s * QUARTER; i < Math.min(N, (s + 1) * QUARTER); i++) by[LIGHTS[i]!.project]!.push(i);
      let k = 0;
      for (const p of ORDER) {
        const m = by[p]!;
        for (let i = m.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [m[i], m[j]] = [m[j]!, m[i]!];
        }
        for (const i of m) at[i] = k++;
      }
    }
    return at;
  })();
/** Boxes of words inside one part of the page, as [left, top, right, bottom] in pixels from the top of that part. */
const partOf = (id: string) => (typeof document === 'undefined' ? null : document.getElementById(id));
const wordsOf = (id: string): number[][] => {
  const el = partOf(id);
  if (!el) return [];
  const top = el.getBoundingClientRect().top;
  return [...el.querySelectorAll('[data-calm]')]
    .map((x) => x.getBoundingClientRect())
    .filter((q) => q.width)
    .map((q) => [q.left, q.top - top, q.right, q.bottom - top]);
};
/** The largest empty space between boxes of words, from top to bottom. */
const room = (words: number[][], end: number): [number, number] => {
  let at = 70,
    best: [number, number] = [0, 0];
  for (const [, t, , b] of [...words, [0, end + 24, 0, end]].sort((x, y) => x[1]! - y[1]!)) {
    if (t! - at > best[1] - best[0]) best = [at, t!];
    at = Math.max(at, b!);
  }
  return [best[0] + 22, best[1] - 26];
};
/**
 * Every check, side by side on one wide cloth that moves slowly. Only used when a project's name can't be drawn. No light is behind the words: every row begins where they end.
 */
export function cloth(v: View, id = ''): Shape {
  const words = wordsOf(id),
    // How far the words reach to the right, for every 8 pixels from the top, and smooth so it looks like one shore.
    STEP = 8,
    n = Math.ceil((innerHeight * 1.8) / STEP),
    // On a phone the words fill the whole width, so the cloth lies in the largest gap between them.
    gap = v.tall && words.length ? room(words, partOf(id)!.offsetHeight) : null,
    reach = Array.from({ length: n }, (_, i) =>
      Math.max(
        -0.06 * innerWidth,
        ...(gap ? [] : words).filter(([, t, , b]) => i * STEP > t! - 110 && i * STEP < b! + 110).map((w) => w[2]! + 44),
      ),
    ),
    shore = reach.map((_, i) => {
      let sum = 0,
        all = 0;
      for (let d = -12; d <= 12; d++) {
        const w = 13 - Math.abs(d);
        sum += reach[Math.max(0, Math.min(n - 1, i + d))]! * w;
        all += w;
      }
      return sum / all;
    }),
    // A narrower cloth has fewer columns and more rows.
    share =
      shore.slice(0, Math.ceil(innerHeight / STEP)).reduce((a, x) => a + 1 - x / innerWidth, 0) /
      Math.ceil(innerHeight / STEP),
    half = gap
      ? Math.round(Math.sqrt((QUARTER * innerWidth * 1.12) / Math.max(60, gap[1] - gap[0])))
      : Math.round((v.tall ? 54 : 88) * Math.sqrt(Math.max(0.2, Math.min(1, share)))),
    tall = Math.ceil(QUARTER / half);
  return build([gap ? 0.09 : v.tall ? 0.42 : 0.5, 0, 0, 0], (i) => {
    const s = Math.floor(i / QUARTER),
      a = (half - 1 - Math.floor(PLACE[i]! / tall)) * 2 + (s & 1),
      far = ((PLACE[i]! % tall) * 2 + (s >> 1)) / (tall * 2),
      // Rows get further apart towards the back, so on the window they look evenly spaced.
      z = gap ? 2 - 8 * far : 5.2 - 25 * far ** 1.7,
      wide = (10 - z) / 10,
      y = gap
        ? (1 - ((gap[1] + (gap[0] - gap[1]) * far) / innerHeight) * 2) * v.h * wide
        : (v.tall ? -4.1 : -3.5) + far * (v.tall ? 9.4 : 5.6),
      from =
        shore[Math.max(0, Math.min(n - 1, Math.round(((1 - y / wide / v.h) / 2) * (innerHeight / STEP))))]! /
        innerWidth,
      x = from + (1.06 - from) * ((a + 0.5) / (half * 2)),
      hot = LIGHTS[i]!.hot;
    return [
      (x * 2 - 1) * v.w * wide,
      y,
      z,
      gap ? (hot ? 0.62 : 0.36) * wide : (hot ? 1.25 : 0.8) * (0.5 + wide * 0.42) * (0.75 + 0.25 * share),
      hot ? 1 : 0,
      hot ? 1 : 0.62 * (1 - far * 0.55),
      0,
      1 - a / (half * 2),
    ];
  });
}
/** Where the first picture has room: beside the words, or between them on a phone. In units of the picture. */
function free(v: View, id: string): Room {
  const words = wordsOf(id),
    unit = (v.h * 2) / innerHeight;
  if (v.tall) {
    const [a, b] = words.length ? room(words, partOf(id)!.offsetHeight) : [innerHeight * 0.55, innerHeight * 0.8];
    return { x: 0, y: v.h - ((a + b) / 2) * unit, w: v.w * 0.94, h: ((b - a) / 2) * unit };
  }
  const left =
      Math.max(
        innerWidth * 0.5,
        // Only words beside the picture count, not a line far below it.
        ...words.filter((w) => w[1]! < innerHeight * 0.72).map((w) => w[2]!),
      ) + 50,
    right = innerWidth - 40;
  return {
    x: ((left + right) / 2) * unit - v.w,
    y: v.h - innerHeight * 0.5 * unit,
    w: ((right - left) / 2) * unit,
    h: innerHeight * 0.4 * unit,
  };
}
/** Every light's number among the repeats, or among the others. */
const NTH = (() => {
  const at = new Uint16Array(N);
  let hot = 0,
    cold = 0;
  for (let i = 0; i < N; i++) at[i] = LIGHTS[i]!.hot ? hot++ : cold++;
  return at;
})();
/** Place `k` of `n` on a ball with radius 1, wound evenly from one end to the other. */
const onBall = (k: number, n: number): [number, number, number] => {
  const up = 1 - (2 * (k + 0.5)) / n,
    q = Math.sqrt(Math.max(0, 1 - up * up));
  return [Math.cos(k * GOLD) * q, up, Math.sin(k * GOLD) * q];
};
/** How far apart the balls of the molecule stand. The shader knows this number too. */
export const APART = 1.3;
/** How far the molecule sways, and how far it looks to the side in between, in radians. */
export const SWAY = 0.34,
  ASIDE = 0.12;
/** The opening: one molecule of CO₂. The repeats are its carbon, and every other check is in the two oxygens and the bonds. */
export function molecule(v: View, id = ''): Shape {
  const r = free(v, id),
    few = v.few ? 0.72 : 1,
    // Its names stand under it.
    label = ((v.h * 2) / innerHeight) * (v.tall ? 34 : 62);
  let u = Math.min(r.w / 1.94, (r.h - label / 2) * 0.95);
  // What is nearer looks larger. So it shrinks until both ends stay inside, however it sways.
  const ends = () => {
    let from = 1e9,
      to = -1e9;
    for (const yaw of [ASIDE - SWAY, ASIDE, ASIDE + SWAY])
      for (const side of [-1, 1]) {
        const c = Math.cos(yaw) * APART * u * side,
          near = 10 / (10 - Math.abs(Math.sin(yaw)) * APART * u);
        from = Math.min(from, r.x + (c - 0.64 * u) * near);
        to = Math.max(to, r.x + (c + 0.64 * u) * near);
      }
    return [from, to] as const;
  };
  const least = r.x - r.w,
    most = r.x + r.w;
  for (let k = 0; k < 80; k++) {
    const [from, to] = ends();
    if (to - from > most - least) u *= 0.985;
    else if (from >= least - 0.01 && to <= most + 0.01) break;
    r.x += ((most - to + least - from) / 2) * 0.7;
  }
  r.y += label / 2;
  const O = 0.64 * u,
    C = 0.5 * u,
    // Smaller balls have smaller lights, so you still see each of them.
    dot = few * Math.min(1.1, u / (v.few ? 0.95 : 1.25));
  const s: Shape = build(
    [0, 0, 0.14, 0.2],
    (i) => {
      // A phone draws the first quarter, and spreads just those.
      const hot = LIGHTS[i]!.hot,
        all = Math.ceil((hot ? HOT.length : N - HOT.length) / (v.few ? 4 : 1)),
        // The projects are mixed, so when some of them fly off, each ball thins evenly and stays a ball.
        k = ((NTH[i]! % all) * 1009) % all;
      if (hot) {
        const [x, y, z] = onBall(k, all);
        return [r.x + x * C, r.y + y * C, z * C, 1.3 * dot, 1, 1, 0, 0.35 + x * 0.15];
      }
      if (k % 9 === 8) {
        // Two bonds on each side, from the skin of one ball to the skin of the next.
        const m = Math.floor(k / 9),
          side = m & 1 ? 1 : -1,
          rod = m & 2 ? 1 : -1,
          a = (m >> 2) * GOLD;
        return [
          r.x + side * (0.47 + ((m >> 2) / (all / 36)) * 0.21) * u,
          r.y + (rod * 0.17 + Math.cos(a) * 0.05) * u,
          Math.sin(a) * 0.05 * u,
          0.42 * dot,
          0,
          0.55,
          0,
          0.5 + side * 0.2,
        ];
      }
      const m = k - Math.floor(k / 9),
        side = m & 1 ? 1 : -1,
        [x, y, z] = onBall(m >> 1, Math.ceil((all * 8) / 18));
      return [
        r.x + (side * APART + x * 0.64) * u,
        r.y + y * O,
        z * O,
        0.62 * dot,
        0,
        0.8,
        0,
        0.5 + side * 0.34 + x * 0.15,
      ];
    },
    [r.x, r.y],
    -u,
  );
  s.tags = [
    [-APART * u, 0, 0, O],
    [0, 0, 0, C],
    [APART * u, 0, 0, O],
  ];
  return s;
}
export type Group = { project: number; x: number; y: number; r: number };
export type Room = { x: number; y: number; w: number; h: number };
const spacious = (v: View): Room => {
  // The bar below the slides of the demo stands in front of the lights.
  const bar = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.deck-bar'),
    up = bar ? (bar.offsetHeight / innerHeight) * v.h : 0;
  const words = v.tall && typeof document !== 'undefined' && document.querySelector<HTMLElement>('.names-say');
  if (words) {
    // On a phone the circles begin where the words end, and don't stand further apart than they need to.
    const unit = (v.h * 2) / innerHeight,
      a = words.offsetTop + words.offsetHeight + 22,
      b = Math.min(innerHeight - (bar?.offsetHeight ?? 0) - 30, a + innerWidth * 1.3);
    return { x: 0, y: v.h - ((a + b) / 2) * unit, w: v.w * 0.9, h: ((b - a) / 2) * unit };
  }
  return v.tall ? { x: 0, y: up - 2, w: v.w * 0.9, h: 2.3 - up } : { x: 0, y: up - 1.5, w: v.w * 0.9, h: 3 - up };
};
/** Names are shown from 940 wide, like in the styles, and then one has to fit under each project. */
export const hasNames = () => typeof innerWidth === 'undefined' || innerWidth >= 940;
/** Where each project stands: in rows, the most repeats first. Its size is how many checks we read. */
export function groups(v: View, room = spacious(v)): Group[] {
  const n = PROJECTS.length,
    cols = room.w / room.h < 1.1 ? 6 : room.w / room.h < 1.9 ? 9 : 11,
    rows = Math.ceil(n / cols),
    W = (room.w * 2) / cols,
    H = (room.h * 2) / rows,
    most = Math.max(...PROJECTS.map((p) => p.checks)),
    named = hasNames(),
    big = named ? Math.min(W * 0.46, H * 0.355) : Math.min(W, H) * 0.44;
  return ORDER.map((project, k) => ({
    project,
    x: room.x - room.w + ((k % cols) + 0.5) * W,
    y: room.y + room.h - (Math.floor(k / cols) + (named ? 0.41 : 0.5)) * H,
    r: big * Math.sqrt(Math.max(0.035, PROJECTS[project]!.checks / most)),
  }));
}
/** 2. One disc for each project, wound like the seeds of a sunflower. Its repeats are the heart. */
export function clusters(v: View, room?: Room): Shape {
  const at = groups(v, room).sort((a, b) => a.project - b.project);
  return build(STILL, (i) => {
    const l = LIGHTS[i]!,
      g = at[l.project]!,
      d = Math.sqrt((l.nth + 0.5) / PROJECTS[l.project]!.checks),
      some = v.few ? 4 : 1,
      a = Math.floor(l.nth / some) * GOLD,
      // Never so large that a light touches the next one.
      gap = g.r * Math.sqrt((Math.PI * some) / PROJECTS[l.project]!.checks),
      room = ((gap / v.h / 2) * 0.4) / 0.0029 / (v.few ? 1.5 : 1);
    return [
      g.x + Math.cos(a) * d * g.r,
      g.y + Math.sin(a) * d * g.r,
      0,
      Math.min((l.hot ? 0.74 : 0.56) * (v.few ? 0.8 : 1), room),
      l.hot ? 1 : 0,
      l.hot ? 1 : 0.72,
      0,
      ((g.x / v.w + 1) * 0.5 + d * 0.3) / 1.3,
    ];
  });
}
/** 3. "1 in 13" as a picture: thirteen balls with the same number of checks in each, and one of them is all the repeats. */
export function thirteen(v: View, id = 'reveal'): Shape {
  const r = free(v, id),
    rows = [4, 5, 4],
    u = Math.min(r.w / 5, r.h / 2.74),
    spots = rows.flatMap((n, q) =>
      Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * 2, (1 - q) * 1.74] as const),
    ),
    mid = 6,
    rest = spots.filter((_, i) => i !== mid),
    // A phone draws the first quarter of the lights, and they have to fill the balls too.
    some = v.few ? 4 : 1,
    big = 0.9 * u,
    dot = Math.min(1, u * 1.1) * (v.few ? 1.25 : 1);
  return build(STILL, (i) => {
    const k = NTH[i]!,
      hot = LIGHTS[i]!.hot,
      [cx, cy] = hot ? spots[mid]! : rest[k % rest.length]!,
      m = hot ? k : Math.floor(k / rest.length),
      n = (hot ? HOT.length : (N - HOT.length) / rest.length) / some,
      // Only the side that can be seen, so every light is in view and the ball looks solid.
      out = 1 - Math.min(1, (m + 0.5) / n),
      q = Math.sqrt(1 - out * out),
      x = Math.cos(m * GOLD) * q,
      y = Math.sin(m * GOLD) * q,
      // Light falls on it from the top left.
      lit = Math.max(0, x * -0.45 + y * 0.6 + out * 0.66);
    // Each ball is seen from right in front, or those near the edge of the window would look like eggs.
    const straight = 1 - (out * big) / 10;
    return [
      (r.x + cx * u) * straight + x * big,
      (r.y + cy * u) * straight + y * big,
      out * big,
      (hot ? 1.05 : 0.68) * dot * (0.75 + 0.4 * lit),
      hot ? 1 : 0,
      hot ? 0.4 + 0.6 * lit : 0.24 + 0.76 * lit,
      0,
      hot ? 0.4 : (cx / 8 + 0.5) * 0.7,
    ];
  });
}
/** 4. A stream with one lane for each project, the busiest in the middle. Everything runs towards the gate. */
export const lanes = (v: View): Shape => {
  const place = new Map<number, number>();
  PROJECTS.map((p, i) => ({ i, n: p.checks }))
    .sort((a, b) => b.n - a.n)
    .forEach(({ i }, k) => place.set(i, (k % 2 ? 1 : -1) * Math.ceil(k / 2)));
  const mid = v.tall ? 0.45 : -0.35,
    gap = v.tall ? 0.082 : 0.079;
  return build([0, 0.32, 0, 0], (i) => {
    const l = LIGHTS[i]!,
      lane = place.get(l.project)!,
      n = PROJECTS[l.project]!.checks,
      // Repeats came at any time, and the file doesn't say when. So they are spread evenly over their lane.
      x = (part((l.nth + 0.5) * 0.6180339887 + lane * 0.137) * 2 - 1) * v.w * 1.04;
    return [
      x,
      mid + lane * gap,
      0,
      l.hot ? 1.25 : 0.52,
      l.hot ? 1 : 0,
      l.hot ? 1 : 0.4 + 0.35 * Math.min(1, n / 500),
      0,
      (x / v.w + 1) * 0.3 + Math.abs(lane) / 60,
    ];
  });
};
/** 4, on a computer: the same lanes wound into a rope that twists towards the gate. Too fine for the few lights of a phone. */
export const rope = (v: View): Shape => {
  if (v.few || v.tall) return lanes(v);
  const lane = new Map(
      PROJECTS.map((p, i) => ({ i, n: p.checks }))
        .sort((a, b) => b.n - a.n)
        .map(({ i }, k) => [i, k]),
    ),
    big = 1.55;
  return build([0, 0.32, 0, 0], (i) => {
    const l = LIGHTS[i]!,
      k = lane.get(l.project)!,
      // As in the lanes: the file doesn't say when a repeat ran, so they are spread evenly.
      x = part((l.nth + 0.5) * 0.6180339887 + k * 0.137) * 2 - 1,
      a = part(k * 0.6180339887) * TAU + x * 5,
      near = Math.cos(a);
    return [
      x * v.w * 1.04,
      -0.35 + Math.sin(a) * big,
      near * big,
      l.hot ? 1.25 : 0.62,
      l.hot ? 1 : 0,
      // The far side is dim, so the near one reads as a surface.
      l.hot ? 0.65 + 0.35 * near : 0.14 + 0.68 * ((near + 1) / 2) ** 2,
      0,
      (x + 1) * 0.3,
    ];
  });
};
/** 6. A ring of 24 hours made of fine rays. The cleaner an hour is, the longer its rays. `clean`: 0 to 1 for each hour. */
export function ring(v: View, clean: number[], best: number, length: number): Shape {
  const x = v.tall ? 0 : v.w * 0.42,
    // A phone held sideways. The same as in the styles, like `--r` below.
    low = !v.tall && innerHeight <= 520,
    y = v.tall ? 1.3 : low ? 0 : -0.35,
    inner = v.tall
      ? // In a window that is nearly square, the hours below the ring need room above the words.
        Math.min(v.w * 0.5, innerWidth < 600 ? 99 : ((0.562 * innerHeight - 258) / 1.58) * ((v.h * 2) / innerHeight))
      : Math.min(low ? 1.817 : 2.05, ((0.29 * innerWidth - 56) / 1.54) * ((v.h * 2) / innerHeight)),
    RAYS = 9;
  return build(
    STILL,
    (i) => {
      const h = i % 24,
        k = Math.floor(i / 24),
        ray = k % RAYS,
        out = part((Math.floor(k / RAYS) + 0.5) * 0.6180339887),
        good = clean[h]!,
        // Hour 0, which is now, is at the top. The hours go round like on a clock.
        a = TAU / 4 - ((h + 0.5 + ((ray + 0.5) / RAYS - 0.5) * 0.8) / 24) * TAU,
        d = inner * (1 + (0.07 + 0.33 * good) * out),
        mine = h >= best && h < best + length;
      return [
        x + Math.cos(a) * d,
        y + Math.sin(a) * d,
        0,
        (mine ? 0.62 : 0.5) * (v.few ? 0.62 : 1),
        0,
        mine ? 1 : 0.62,
        mine ? 1 : 0,
        h / 26,
      ];
    },
    [x, y],
  );
}
/** 7. The lights write a word, in even rows like the dots of a printed picture. */
export function word(
  v: View,
  ink: { dots: [number, number][]; ratio: number },
  up = v.tall ? 1.6 : 1.05,
  size = v.few ? 0.38 : 0.44,
  /** Half of the height it may take. */
  most = 1.2,
): Shape {
  const w = Math.min(v.w * 0.88, ink.ratio * Math.min(1.2, most)),
    h = w / ink.ratio,
    n = Math.max(1, ink.dots.length);
  return build(STILL, (i) => {
    const k = mixed(i),
      [a, b] = ink.dots[k % n] ?? [0.5, 0.5];
    return [(a * 2 - 1) * w, up - (b * 2 - 1) * h, 0, size, 0, k < n ? 0.95 : 0, 0, a * 0.8 + part(i * 0.618) * 0.2];
  });
}
/** About `count` dots in even rows inside the letters of a word. Needs a browser. */
export function inkOf(name: string, tall: boolean, count: number): { dots: [number, number][]; ratio: number } {
  // A narrow window gets two lines: cut at a capital letter or a dash, whichever is nearest to the middle.
  const cuts = [...name].flatMap((x, i) => (i > 1 && i < name.length - 1 && /[A-Z\-_.]/.test(x) ? [i] : [])),
    cut = cuts.sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0] ?? 0,
    lines = tall && name.length > 7 && cut ? [name.slice(0, cut), name.slice(cut)] : [name],
    c = document.createElement('canvas'),
    size = 200,
    x = c.getContext('2d', { willReadFrequently: true })!,
    font = `600 ${size}px "Geist Variable", Arial, sans-serif`;
  x.font = font;
  c.width = Math.ceil(Math.max(...lines.map((l) => x.measureText(l).width))) + 8;
  c.height = Math.ceil(size * 1.05 * lines.length);
  x.font = font;
  x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, 4, size * 1.05 * (i + 0.5)));
  const px = x.getImageData(0, 0, c.width, c.height).data,
    on = (a: number, b: number) => px[(Math.floor(b) * c.width + Math.floor(a)) * 4 + 3]! > 128;
  let area = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i]! > 128) area++;
  const step = Math.sqrt(area / count) * 1.01,
    dots: [number, number][] = [];
  for (let b = step / 2; b < c.height; b += step)
    for (let a = step / 2; a < c.width; a += step) if (on(a, b)) dots.push([a / c.width, b / c.height]);
  return { dots, ratio: c.width / c.height };
}
export type Mine = { hot: boolean; mint?: boolean };
/** Somebody's own checks, in even rows, oldest first. Each light is one real check, and all the others leave. `box`: their part of the window, from -1 to 1. */
export function own(v: View, mine: Mine[], box: Room, lit = true): Shape {
  const n = mine.length,
    W = box.w * v.w * 2,
    H = box.h * v.h * 2,
    cols = Math.max(1, Math.ceil(Math.sqrt((n * W) / H))),
    gap = Math.min(W / cols, H / Math.ceil(Math.max(1, n) / cols), 0.62),
    rows = Math.ceil(n / cols),
    x0 = box.x * v.w - ((cols - 1) * gap) / 2,
    y0 = box.y * v.h + ((rows - 1) * gap) / 2,
    size = Math.min(4.6, gap * 8),
    // The hot ones light up one after another, oldest first.
    order = new Map(mine.flatMap((m, i) => (m.hot ? [i] : [])).map((i, k, all) => [i, k / Math.max(1, all.length)]));
  return build(STILL, (i) => {
    const m = mine[i];
    if (!m) {
      return gone(v, i);
    }
    const hot = m.hot && lit;
    return [
      x0 + (i % cols) * gap,
      y0 - Math.floor(i / cols) * gap,
      0,
      size * (hot ? 1.1 : 0.72),
      hot ? 1 : 0,
      hot ? 1 : 0.8,
      m.mint ? 1 : 0,
      hot ? order.get(i)! : (i / Math.max(1, n)) * 0.6,
    ];
  });
}
/** For the big window: the same projects as balls in a deep room. */
/** `heart` is how far the ball of repeats inside reaches. */
export function deepGroups(v: View): (Group & { z: number; heart: number })[] {
  const wide = v.tall ? 3.4 : 6.4;
  return PROJECTS.map((p, project) => ({ p, project }))
    .sort((a, b) => b.p.checks - a.p.checks)
    .map(({ p, project }, k) => {
      const d = Math.sqrt((k + 0.3) / PROJECTS.length) * wide,
        a = k * GOLD,
        r = 0.036 * Math.sqrt(p.checks) * (v.tall ? 0.6 : 0.82);
      return {
        project,
        x: Math.cos(a) * d,
        y: Math.sin(k * 1.7) * 1.5 * (0.4 + d / wide),
        z: Math.sin(a) * d,
        r,
        heart: p.repeats ? r * Math.max(0.2, Math.cbrt(p.repeats / p.checks) * 0.9) : 0,
      };
    });
}
export function galaxy(v: View): Shape {
  const at = deepGroups(v).sort((a, b) => a.project - b.project);
  return build(STILL, (i) => {
    const l = LIGHTS[i]!,
      g = at[l.project]!,
      p = PROJECTS[l.project]!,
      some = v.few ? 4 : 1,
      // Repeats are a ball inside, and the other checks a thin shell around it.
      n = Math.ceil((l.hot ? p.repeats : p.checks - p.repeats) / some),
      k = Math.floor((l.hot ? l.nth : l.nth - p.repeats) / some),
      [x, y, z] = onBall(k, n),
      d = l.hot ? g.heart : g.r;
    return [g.x + x * d, g.y + y * d, g.z + z * d, l.hot ? 0.8 : 0.5, l.hot ? 1 : 0, l.hot ? 1 : 0.6, 0, (k / n) * 0.8];
  });
}
/**
 * The room between two pictures, which the camera flies through. Every project is one ball with its repeats inside, and none stands on the
 * way itself. For every light: its place beside the way, how deep it stands from 0 to 1, and its heat. From 2 on, its project stays in the
 * old picture and the camera flies past it there.
 */
export function between(v: View): Float32Array {
  const out = new Float32Array(N * 4),
    some = v.few ? 4 : 1,
    n = PROJECTS.length,
    place = new Map(
      PROJECTS.map((_, i) => i)
        .sort((a, b) => part(a * 0.6180339887) - part(b * 0.6180339887))
        .map((p, k) => [p, k]),
    );
  for (let i = 0; i < N; i++) {
    const l = LIGHTS[i]!,
      p = PROJECTS[l.project]!,
      k = place.get(l.project)!,
      r = 0.036 * Math.sqrt(p.checks) * (v.tall ? 0.7 : 1),
      heart = p.repeats ? r * Math.max(0.2, Math.cbrt(p.repeats / p.checks) * 0.9) : 0,
      all = Math.ceil((l.hot ? p.repeats : p.checks - p.repeats) / some),
      [x, y, z] = onBall(Math.floor((l.hot ? l.nth : l.nth - p.repeats) / some), all),
      d = l.hot ? heart : r,
      a = k * GOLD,
      aside = r + (v.tall ? 0.9 : 1.5) + part(k * 0.7548776662) * (v.tall ? 1.4 : 3);
    out.set(
      [
        Math.cos(a) * aside * (v.tall ? 0.8 : 1.35) + x * d,
        Math.sin(a) * aside + y * d,
        ((k + 0.5) / n) ** 0.72 + (z * d) / 43,
        (l.hot ? 1 : 0) + (k % 4 === 2 ? 2 * (1 + ((k >> 2) % 9)) : 0),
      ],
      i * 4,
    );
  }
  return out;
}
/** The lights of the first quarter in another order, so any few of them come from every project. A picture then fills evenly in flight. */
const mixed = (i: number) => (i < QUARTER ? (i * 1597) % QUARTER : i);
/** How many things one light of a pile stands for on this screen. */
export const pileCell = cell(1);
/**
 * Piles: every `.pile` on the page says how many lights belong in it, and they fill it from the bottom in even rows.
 * Piles of one group use the same distance between lights, so a pile twice as full is really twice as much.
 * `full` keeps room for more, `cols` makes a row mean something, and `points` puts the lights on a drawing.
 */
export function piles(v: View, inside: ParentNode = document, down = 0): Shape {
  const els = [...inside.querySelectorAll<HTMLElement>('.pile')],
    num = (el: HTMLElement, k: string) => Number(el.dataset[k] ?? 0),
    few = v.few && els.reduce((s, el) => s + num(el, 'n'), 0) > N / 4 ? 4 : 1,
    all = els
      .map((el) => {
        const q = el.getBoundingClientRect(),
          n = Math.round(num(el, 'n') / few);
        return {
          x: q.left + scrollX,
          y: q.top + scrollY - down,
          w: q.width,
          h: q.height,
          n,
          full: Math.max(n, Math.round(num(el, 'full') / few)),
          cols: num(el, 'cols'),
          rows: num(el, 'rows'),
          hot: Math.round(num(el, 'hot') / few),
          mint: Math.round(num(el, 'mint') / few),
          dim: el.dataset.dim !== undefined,
          top: el.dataset.top !== undefined,
          drip: Number(el.dataset.drip ?? 0) * few,
          group: el.dataset.group ?? '',
          points: el.dataset.points ? (JSON.parse(el.dataset.points) as [number, number][]) : null,
        };
      })
      .filter((e) => e.n && e.w && e.h),
    gaps = new Map<string, number>(),
    at: One[] = [];
  if (inside === document) pileCell.set(few);
  for (const e of all) {
    if (e.points) continue;
    // The widest distance at which whole rows still fit.
    let g = e.rows
      ? Math.min(e.h / e.rows, e.w / Math.ceil(e.n / e.rows))
      : e.cols
        ? e.w / e.cols
        : Math.sqrt((e.w * e.h) / e.full);
    while (!e.cols && !e.rows && Math.floor(e.w / g) * Math.floor(e.h / g) < e.full) g *= 0.985;
    gaps.set(e.group, Math.min(gaps.get(e.group) ?? Math.max(34, innerWidth / 42), g));
  }
  for (const e of all) {
    const gap = e.points ? Math.min(e.w, e.h) / 34 : gaps.get(e.group)!,
      cols = e.cols || Math.max(1, Math.floor(e.w / gap)),
      x0 = e.x + (e.w - (cols - 1) * gap) / 2,
      // On a drawing the lights are as large as the space to the next one allows, so you can count them.
      next = (e.points ?? [])
        .slice(1)
        .map((q, k) => Math.hypot((q[0] - e.points![k]![0]) * e.w, (q[1] - e.points![k]![1]) * e.h)),
      near = next.length ? Math.min(gap, next.sort((a, b) => a - b)[next.length >> 1]! * 1.35) : gap,
      size = (near * 0.34) / (0.0029 * innerHeight) / (v.few ? 1.5 : 1);
    for (let k = 0; k < e.n && at.length < N; k++) {
      const row = Math.floor(k / cols),
        q = e.points?.[k],
        x = q ? e.x + q[0] * e.w : e.rows ? e.x + (Math.floor(k / e.rows) + 0.5) * gap : x0 + (k % cols) * gap,
        y = q
          ? e.y + q[1] * e.h
          : e.rows
            ? e.y + e.h / 2 + ((k % e.rows) - (e.rows - 1) / 2) * gap
            : e.top
              ? e.y + gap * (row + 0.5)
              : e.y + e.h - gap * (row + 0.5),
        // The hot ones lie on top, because they are what could go. On a drawing the first ones are lit.
        hot = !q && k >= e.n - e.hot,
        mint = q ? k < e.mint : !hot && k >= e.n - e.hot - e.mint;
      at.push([
        ((x / innerWidth) * 2 - 1) * v.w,
        (1 - (y / innerHeight) * 2) * v.h,
        0,
        size * (hot || (q && mint) ? 1.12 : 1),
        hot ? 1 : 0,
        hot || mint ? 1 : e.dim ? 0.3 : 0.75,
        mint ? 1 : 0,
        // One that lands at its own moment, or all of them from left to right.
        e.drip ? 2 + (k + 1) * e.drip : (x / innerWidth) * 0.6 + part(k * 0.618) * 0.2,
      ]);
    }
  }
  return build(STILL, (i) => at[inside === document ? i : mixed(i)] ?? gone(v, i));
}
/** The same, for one part of the first page. Its top is the top of the picture, because the picture scrolls with it. */
export const pilesOf =
  (id: string) =>
  (v: View): Shape => {
    const part = document.getElementById(id);
    return part ? piles(v, part, part.getBoundingClientRect().top + scrollY) : build(STILL, (i) => gone(v, i));
  };
type Twig = { from: number[]; to: number[]; wide: number };
/** The branches of a tree about 2 high, the trunk first. Always the same tree. */
const TWIGS = (() => {
  const all: Twig[] = [],
    chance = random(9),
    grow = (from: number[], way: number[], long: number, wide: number, more: number) => {
      const to = from.map((x, k) => x + way[k]! * long);
      all.push({ from, to, wide });
      if (!more) return;
      const arms = more > 3 ? 4 : 3,
        first = chance() * TAU;
      for (let k = 0; k < arms; k++) {
        const a = first + ((k + chance() * 0.25) / arms) * TAU,
          lean = (more > 4 ? 0.66 : 0.5) + chance() * 0.2,
          d = [way[0]! + Math.cos(a) * lean, way[1]! * 0.9 + 0.1, way[2]! + Math.sin(a) * lean],
          one = Math.hypot(...d);
        grow(
          to,
          d.map((x) => x / one),
          long * (more > 4 ? 0.72 : 0.74 + chance() * 0.1),
          wide * 0.62,
          more - 1,
        );
      }
    };
  grow([0, -1.02, 0], [0, 1, 0], 0.6, 0.078, 5);
  return all;
})();
/** Near the end: a tree. Its leaves are the repeats, and they are green, because they never have to run. Every other check is its wood. */
export function tree(v: View, id = ''): Shape {
  const r = free(v, id),
    u = Math.min(r.w * (v.tall ? 0.7 : 0.75), r.h * 0.98),
    dot = v.few ? 0.95 : Math.min(1, u / 2.2),
    ends = TWIGS.filter((t) => t.wide < 0.012),
    sums: number[] = [];
  let sum = 0;
  // As many lights on every branch as it has bark.
  for (const { from, to, wide } of TWIGS)
    sums.push((sum += Math.hypot(...to.map((x, k) => x - from[k]!)) * Math.max(wide, v.few ? 0.006 : 0.013)));
  return build(
    [0, 0, 0.16, 0],
    (i) => {
      const k = NTH[i]!,
        hot = LIGHTS[i]!.hot;
      let t: Twig, q: number, turn: number;
      if (hot) {
        t = ends[Math.floor(part(k * 0.6180339887) * ends.length)]!;
        const [a] = even(k);
        q = 0.35 + a * 0.65;
        turn = a * TAU;
      } else {
        // A phone draws the first quarter of the lights, and that has to be a whole tree too.
        const all = Math.ceil((N - HOT.length) / (v.few ? 4 : 1)),
          at = (((k % all) + 0.5) / all) * sum;
        let low = 0,
          high = sums.length - 1;
        while (low < high) {
          const m = (low + high) >> 1;
          if (sums[m]! < at) low = m + 1;
          else high = m;
        }
        t = TWIGS[low]!;
        // Wound evenly up the branch.
        const below = low ? sums[low - 1]! : 0;
        q = (at - below) / (sums[low]! - below);
        turn = k * GOLD;
      }
      const round = hot ? 0.045 : t.wide * (1 - q * 0.38),
        [x, y, z] = t.from.map((p, m) => p + (t.to[m]! - p) * q) as [number, number, number];
      return [
        r.x + (x + Math.cos(turn) * round) * u,
        r.y + y * u,
        (z + Math.sin(turn) * round) * u,
        (hot ? 1.3 : 0.52) * dot,
        0,
        // Thin twigs are darker, so the leaves stand out.
        hot ? 1 : t.wide < 0.012 ? 0.45 : 0.72,
        hot ? 1 : 0,
        // It grows from the ground up.
        clamp((y + 1.1) / 2.3),
      ];
    },
    [r.x, r.y],
  );
}
/** Lights that this page has no use for wait below the window. */
const gone = (v: View, i: number): One => [(even(i)[0] * 2 - 1) * v.w * 1.4, -v.h * 1.3, 0, 0.5, 0, 0, 0, even(i)[0]];
