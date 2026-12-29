import { EDGE, spread } from '../even';
import { cell, clamp } from '../env';
import { HOT, LIGHTS, N, PROJECTS, random } from './data';
import type { Tile } from './tiles';
/**
 * A shape says where every light goes. `p`: x, y, z and size. `c`: heat, how bright, mint, and how late it leaves.
 * The camera stands 10 in front of the middle, so the window shows about 9.3 from top to bottom.
 * Everything stands in rows, balls, lanes or spirals. Order is what makes 14,303 dots look like one thing.
 */
export type Shape = {
  p: Float32Array;
  c: Float32Array;
  move: Move;
  /** The disc a light turns with, slowly and by itself: its middle, how fast, and how far out the light is, from 0 to 1. */ whirl?: Float32Array;
  /** Its discs are real balls, and the third number of a light is how high it is over the middle. So far they lean towards you, from 0,
   * seen from above, to a quarter turn, seen from the side. `ball`: you can't see through it. */ lean?: {
    by: number;
    ball: boolean;
  };
  /** Half the width it streams across. */ belt?: number;
  /** What it turns around. */ middle?: [number, number];
  /** The low tiles it lies on, on the floor of the first page. */ tiles?: Tile[];
  /** The lines of its own floor: where one crossing is, and how large a square is. */ grid?: [
    x: number,
    y: number,
    w: number,
    h: number,
  ];
  /** Things in it that have a name: the middle, how far below it the name hangs, and the radius if that is another. */ tags?: [
    x: number,
    y: number,
    z: number,
    r: number,
    own?: number,
  ][];
};
/** How it moves by itself: sways in the wind, or streams sideways. */
export type Move = [wave: number, stream: number];
export type View = {
  /** Half of what the camera sees at distance 10. */ w: number;
  h: number;
  /** The part of the window the picture has, in pixels. On the road of the first page that is less than all of it. */ W: number;
  H: number;
  /** A tall, narrow window. */ tall: boolean;
  /** Only every 4th light is drawn. */ few: boolean;
};
/** `tall`: the shape of the whole window, which is what the styles go by too. */
export const view = (width: number, height: number, few = false, tall = width < height * 0.95): View => {
  const h = 4.663;
  return { w: (h * width) / Math.max(1, height), h, W: width, H: height, tall, few };
};
/** How fast a disc turns, in radians a second. Neighbours turn against each other, and small ones are quicker. */
const speed = (k: number, r: number) => ((k & 1 ? -1 : 1) * 0.26) / Math.sqrt(Math.max(0.12, r));
/** `f`: which disc a light belongs to. Nothing: it stays where it is. */
function whirls(s: Shape, f: (i: number) => { x: number; y: number; r: number; k: number } | null): Shape {
  const w = (s.whirl = new Float32Array(N * 4));
  for (let i = 0; i < N; i++) {
    const g = f(i);
    if (!g) continue;
    const far = Math.hypot(s.p[i * 4]! - g.x, s.p[i * 4 + 1]! - g.y);
    w.set([g.x, g.y, speed(g.k, g.r), Math.min(1, far / g.r)], i * 4);
  }
  return s;
}
/** Where the window shows a light of something that leans, and how bright it is there. The graphics chip does the same sum. */
export function leaned({ by, ball }: NonNullable<Shape['lean']>, x: number, y: number, up: number) {
  const C = Math.cos(by),
    S = Math.sin(by),
    Y = y * C + up * S,
    Z = up * C - y * S,
    r = Math.hypot(x, Y, Z) || 1,
    k = clamp((Z / r + 0.1) / 0.3);
  return {
    x,
    y: Y,
    lit: ball ? k * k * (3 - 2 * k) * (0.34 + 0.76 * Math.max(0, (-0.4 * x + 0.6 * Y + 0.69 * Z) / r)) : 1,
  };
}
/** In high contrast colors the page can be white, and then the lights need a dark tile behind them. */
const onTiles = () => typeof matchMedia === 'undefined' || matchMedia('(forced-colors: active)').matches;
type One = [x: number, y: number, z: number, size: number, heat: number, bright: number, mint: number, late: number];
function build(move: Move, f: (i: number) => One, middle?: [number, number]): Shape {
  const p = new Float32Array(N * 4),
    c = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const o = f(i);
    p.set(o.slice(0, 4), i * 4);
    c.set(o.slice(4), i * 4);
  }
  return { p, c, move, middle };
}
const STILL: Move = [0, 0];
export const TAU = Math.PI * 2,
  GOLD = Math.PI * (3 - Math.sqrt(5)),
  part = (x: number) => x - Math.floor(x),
  /** Two numbers from 0 to 1 that fill a square evenly, however many you take. */
  even = (k: number): [number, number] => [part(0.5 + k * 0.7548776662466927), part(0.5 + k * 0.5698402909980532)];
const share = (p: (typeof PROJECTS)[number]) => p.repeats / p.checks;
/** The projects, those with the most repeats first. */
export const ORDER = PROJECTS.map((_, i) => i).sort(
  (a, b) => share(PROJECTS[b]!) - share(PROJECTS[a]!) || PROJECTS[b]!.checks - PROJECTS[a]!.checks,
);
const QUARTER = Math.ceil(N / 4),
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
const partOf = (id: string) =>
  typeof document === 'undefined' ? null : (document.getElementById(id)?.querySelector<HTMLElement>('.scene') ?? null);
/** On a big screen parts of a page are drawn larger, and these numbers don't know that. */
const grown = (e: HTMLElement) => (e as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
/** Something centered with `translate: -50%` lies that much of its own size away from where the layout says. */
let halves = new WeakMap<HTMLElement, [number, number]>();
export const remeasure = () => void (halves = new WeakMap());
const half = (e: HTMLElement) => {
  let q = halves.get(e);
  if (!q) {
    const [x = '', y = ''] = getComputedStyle(e).translate.split(' '),
      of = (s: string) => (s.endsWith('%') ? parseFloat(s) / 100 : 0);
    halves.set(e, (q = [of(x), of(y)]));
  }
  return q;
};
/** Where something lies in its section, in pixels: left, top, right, bottom. Also while that section lies tilted on the floor. */
export const boxIn = (el: HTMLElement, root: HTMLElement): [number, number, number, number] => {
  let x = 0,
    y = 0;
  for (let e: HTMLElement | null = el; e && e !== root && root.contains(e); e = e.offsetParent as HTMLElement | null) {
    const [across, down] = half(e);
    x += (e.offsetLeft + across * e.offsetWidth) * grown(e);
    y += (e.offsetTop + down * e.offsetHeight) * grown(e);
  }
  return [x, y, x + el.offsetWidth * grown(el), y + el.offsetHeight * grown(el)];
};
const wordsOf = (id: string): number[][] => {
  const el = partOf(id);
  return el
    ? [...el.querySelectorAll<HTMLElement>('[data-calm]')].filter((x) => x.offsetWidth).map((x) => boxIn(x, el))
    : [];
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
    n = Math.ceil((v.H * 1.8) / STEP),
    // On a phone the words fill the whole width, so the cloth lies in the largest gap between them.
    gap = v.tall && words.length ? room(words, partOf(id)!.offsetHeight) : null,
    reach = Array.from({ length: n }, (_, i) =>
      Math.max(
        -0.06 * v.W,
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
    share = shore.slice(0, Math.ceil(v.H / STEP)).reduce((a, x) => a + 1 - x / v.W, 0) / Math.ceil(v.H / STEP),
    half = gap
      ? Math.round(Math.sqrt((QUARTER * v.W * 1.12) / Math.max(60, gap[1] - gap[0])))
      : Math.round((v.tall ? 54 : 88) * Math.sqrt(Math.max(0.2, Math.min(1, share)))),
    tall = Math.ceil(QUARTER / half);
  return build([gap ? 0.09 : v.tall ? 0.42 : 0.5, 0], (i) => {
    const s = Math.floor(i / QUARTER),
      a = (half - 1 - Math.floor(PLACE[i]! / tall)) * 2 + (s & 1),
      far = ((PLACE[i]! % tall) * 2 + (s >> 1)) / (tall * 2),
      // Rows get further apart towards the back, so on the window they look evenly spaced.
      z = gap ? 2 - 8 * far : 5.2 - 25 * far ** 1.7,
      wide = (10 - z) / 10,
      y = gap
        ? (1 - ((gap[1] + (gap[0] - gap[1]) * far) / v.H) * 2) * v.h * wide
        : (v.tall ? -4.1 : -3.5) + far * (v.tall ? 9.4 : 5.6),
      from = shore[Math.max(0, Math.min(n - 1, Math.round(((1 - y / wide / v.h) / 2) * (v.H / STEP))))]! / v.W,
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
/** The dark board of a part of the first page, which its picture lies on: its place without a rim of `rim` pixels, in units of the picture. */
export const boardOf = (v: View, id: string, rim = 0): Room | null => {
  const root = partOf(id),
    el = root?.querySelector<HTMLElement>('.board');
  if (!root || !el?.offsetWidth) return null;
  const [l, t, r, b] = boxIn(el, root),
    unit = (v.h * 2) / v.H;
  return {
    x: ((l + r) / 2) * unit - v.w,
    y: v.h - ((t + b) / 2) * unit,
    w: ((r - l) / 2 - rim) * unit,
    h: ((b - t) / 2 - rim) * unit,
  };
};
/** Where the first picture has room: beside the words, or between them on a phone. In units of the picture. */
function free(v: View, id: string): Room {
  const board = boardOf(v, id, 22);
  if (board) return board;
  const words = wordsOf(id),
    unit = (v.h * 2) / v.H;
  if (v.tall) {
    const [a, b] = words.length ? room(words, partOf(id)!.offsetHeight) : [v.H * 0.55, v.H * 0.8];
    return { x: 0, y: v.h - ((a + b) / 2) * unit, w: v.w * 0.94, h: ((b - a) / 2) * unit };
  }
  const left =
      Math.max(
        v.W * 0.5,
        // Only words beside the picture count, not a line far below it.
        ...words.filter((w) => w[1]! < v.H * 0.72).map((w) => w[2]!),
      ) + 50,
    right = v.W - 40;
  return {
    x: ((left + right) / 2) * unit - v.w,
    y: v.h - v.H * 0.5 * unit,
    w: ((right - left) / 2) * unit,
    h: v.H * 0.4 * unit,
  };
}
/** Every light's number among the repeats, or among the others. */
export const NTH = (() => {
  const at = new Uint16Array(N);
  let hot = 0,
    cold = 0;
  for (let i = 0; i < N; i++) at[i] = LIGHTS[i]!.hot ? hot++ : cold++;
  return at;
})();
/** How far apart the discs of the molecule stand. */
export const APART = 1.3;
/** The opening: one molecule of CO₂, lying flat. The repeats are its carbon, and every other check is in the two oxygens and the bonds. */
export function molecule(v: View, id = ''): Shape {
  const r = free(v, id),
    few = v.few ? 0.72 : 1,
    // Its names stand under it. On the first page they are buttons with a line below, so they need more room.
    links = typeof document !== 'undefined' && !!partOf(id)?.querySelector('.tags[data-links]'),
    label = ((v.h * 2) / v.H) * (links ? (v.tall || v.H <= 520 ? 78 : 118) : v.tall ? 34 : 62),
    u = Math.min(r.w / 1.96, (r.h - label / 2) * 0.95),
    O = 0.64 * u,
    C = 0.5 * u,
    // Smaller discs have smaller lights, so you still see each of them.
    dot = few * Math.min(1.1, u / (v.few ? 0.95 : 1.25)),
    IN = 0.97;
  r.y += label / 2;
  const s: Shape = build(STILL, (i) => {
    // A phone draws the first quarter, and spreads just those.
    const hot = LIGHTS[i]!.hot,
      all = Math.ceil((hot ? HOT.length : N - HOT.length) / (v.few ? 4 : 1)),
      // The projects are mixed, so when some of them fly off, each disc thins evenly and stays a disc.
      k = ((NTH[i]! % all) * 1009) % all;
    if (hot) {
      const [x, up, y] = onBall(k, all);
      return [r.x + x * C * IN, r.y + y * C * IN, up * C * IN, 1.25 * dot, 1, 1, 0, 0.35 + x * 0.15];
    }
    if (k % 24 === 23) {
      // Two bonds on each side, from the edge of one disc to the edge of the next.
      const m = Math.floor(k / 24),
        side = m & 1 ? 1 : -1,
        rod = m & 2 ? 1 : -1,
        n = Math.ceil(all / 96),
        q = (m >> 2) % n,
        round = ((q % 5) - 2) / 2;
      return [
        r.x + side * (0.47 + ((q + 0.5) / n) * 0.19) * u,
        r.y + (rod * 0.15 + round * 0.042) * u,
        0,
        0.44 * dot,
        0,
        0.3 + 0.5 * Math.sqrt(1 - round * round * 0.8),
        0,
        0.5 + side * 0.2,
      ];
    }
    const m = k - Math.floor(k / 24),
      side = m & 1 ? 1 : -1,
      [x, up, y] = onBall(m >> 1, Math.ceil((all * 23) / 48));
    return [
      r.x + (side * APART + x * 0.64 * IN) * u,
      r.y + y * O * IN,
      up * O * IN,
      0.58 * dot,
      0,
      0.92,
      0,
      0.5 + side * 0.34 + x * 0.15,
    ];
  });
  whirls(s, (i) => {
    if (LIGHTS[i]!.hot) return { x: r.x, y: r.y, r: C, k: 1 };
    // The bonds lie between the discs, and stay.
    const x = (s.p[i * 4]! - r.x) / u;
    return Math.abs(x) < APART - 0.64 ? null : { x: r.x + Math.sign(x) * APART * u, y: r.y, r: O, k: 0 };
  });
  // They stand on the road at the same place as the balls.
  for (let i = 0; i < N; i++) if (!s.whirl![i * 4 + 2]) s.whirl![i * 4 + 1] = r.y;
  s.tags = [
    [r.x - APART * u, r.y, 0, O],
    // All three names stand on one line.
    [r.x, r.y, 0, O, C],
    [r.x + APART * u, r.y, 0, O],
  ];
  s.lean = { by: 1.05, ball: true };
  if (!onTiles()) return s;
  s.tiles = [
    ...[-1, 1].flatMap((side) =>
      [-1, 1].map((rod): Tile => [r.x + side * 0.57 * u, r.y + rod * 0.15 * u, 0.12 * u, 0.055 * u, 0.02 * u, 0, 0]),
    ),
    [r.x - APART * u, r.y, O, O, O, 0, 0],
    [r.x, r.y, C, C, C, 0, 1],
    [r.x + APART * u, r.y, O, O, O, 0, 0],
  ];
  return s;
}
export type Group = { project: number; x: number; y: number; r: number };
export type Room = { x: number; y: number; w: number; h: number };
const spacious = (v: View): Room => {
  const board = boardOf(v, 'projects', 14);
  if (board) return board;
  // The bar below the slides of the demo stands in front of the lights.
  const bar = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.deck-bar'),
    up = bar ? (bar.offsetHeight / v.H) * v.h : 0;
  const words =
    (v.tall || lying()) && typeof document !== 'undefined' && document.querySelector<HTMLElement>('.names-say');
  if (words) {
    // On a phone the circles begin where the words end, and don't stand further apart than they need to.
    const unit = (v.h * 2) / v.H,
      a = words.offsetTop + words.offsetHeight + 22,
      b = Math.min(v.H - (bar?.offsetHeight ?? 0) - 30, a + v.W * 1.3);
    return { x: 0, y: v.h - ((a + b) / 2) * unit, w: v.w * 0.9, h: ((b - a) / 2) * unit };
  }
  // In a low, narrow window the words need two lines, so the circles begin a bit further down.
  const say = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.names-say'),
    roof = say ? v.h - ((say.offsetTop + say.offsetHeight + 16) * v.h * 2) / v.H : 9,
    [low, high] = v.tall ? [up * 2 - 4.3, 0.3] : [up * 2 - 4.5, 1.5],
    top = Math.max(low + 2, Math.min(high, roof));
  return { x: 0, y: (top + low) / 2, w: v.w * 0.9, h: (top - low) / 2 };
};
/** A phone held sideways. Below the dock and the words there is only room for the circles. The talk has no dock there. */
const lying = () =>
  typeof innerWidth !== 'undefined' &&
  innerHeight <= 520 &&
  innerWidth / innerHeight >= 0.95 &&
  !document.querySelector('.deck');
/** Names are shown from 700 wide, like in the styles, and then one has to fit under each project. */
export const hasNames = () => typeof innerWidth === 'undefined' || (innerWidth >= 700 && !lying());
/** How far the tile of a project reaches beyond its lights: 5 pixels. */
const rimOf = (v: View) => (v.h * 2 * 5) / v.H;
/** On the finder, a row lower than this has no names, because they would leave little room for the circles. In pixels. */
export const NAMED = 60;
/** Where each project stands: in rows, the most repeats first. Its size is how many checks we read. */
export function groups(v: View, room = spacious(v), least = 0): Group[] {
  const n = PROJECTS.length,
    // The finder has room for names only from 940 wide, as in the styles.
    names = hasNames() && (!least || typeof innerWidth === 'undefined' || innerWidth >= 940),
    // Without names, as many in a row as leave the most room for each.
    roomFor = (c: number) => Math.min(room.w / c, room.h / Math.ceil(n / c)),
    cols = !names
      ? [5, 6, 7, 8, 9, 10, 11, 14, 21].reduce((a, b) => (roomFor(b) > roomFor(a) ? b : a))
      : // A tablet has room for six long names in a row, also where the road is over them.
        room.w / room.h < (v.tall && !least ? 1.7 : 1.1)
        ? 6
        : room.w / room.h < 1.9
          ? 9
          : 11,
    rows = Math.ceil(n / cols),
    W = (room.w * 2) / cols,
    H = (room.h * 2) / rows,
    most = Math.max(...PROJECTS.map((p) => p.checks)),
    named = names && (H * v.H) / 2 / v.h >= least,
    // Never so large that two tiles touch.
    big = Math.min(
      // A name is 20 pixels high, or 17 on the finder, and stands under the tile, not on it.
      named
        ? Math.min(
            W * 0.46,
            H * 0.355,
            H * 0.59 - rimOf(v) * 4.4,
            H * 0.59 - rimOf(v) - ((least ? 18 : 24) * v.h * 2) / v.H,
          )
        : Math.min(W, H) * 0.44,
      (Math.min(W, H) / 2 - rimOf(v)) * 0.94,
    );
  return ORDER.map((project, k) => ({
    project,
    x: room.x - room.w + ((k % cols) + 0.5) * W,
    y: room.y + room.h - (Math.floor(k / cols) + (named ? 0.41 : 0.5)) * H,
    r: big * Math.sqrt(Math.max(0.035, PROJECTS[project]!.checks / most)),
  }));
}
/** Place `k` of `n` on a ball with radius 1, wound evenly from one end to the other. */
export const onBall = (k: number, n: number): [number, number, number] => {
  const up = 1 - (2 * (k + 0.5)) / n,
    q = Math.sqrt(Math.max(0, 1 - up * up));
  return [Math.cos(k * GOLD) * q, up, Math.sin(k * GOLD) * q];
};
/**
 * Place `m` of `n` on clear rings between two radii: across, up, and which part of the way out it is. Rings are further apart than the lights on them,
 * so the eye sees rings and not a cloud, and every ring has as many lights as it is long.
 */
function ringed(m: number, n: number, from: number, to: number, side: number) {
  if (n < 2 && !from) return { x: 0, y: 0, angle: 0, out: 0 };
  const apart = Math.sqrt((1.75 * Math.PI * (to * to - from * from)) / n),
    all = Math.max(1, Math.round((to - from) / apart)),
    step = (to - from) / all,
    /** How many lights the first `j` rings hold. */
    before = (j: number) => Math.round((n * j * (from + (j * step) / 2)) / (all * (from + (all * step) / 2)));
  let j = 0;
  while (j < all - 1 && before(j + 1) <= m) j++;
  const out = from + (j + 0.5) * step,
    // Each ring begins a little further round, and that is the swirl.
    angle = (((m - before(j)) / Math.max(1, before(j + 1) - before(j))) * TAU + j * 0.42) * side;
  return { x: Math.cos(angle) * out, y: Math.sin(angle) * out, angle, out };
}
/** For the lights a phone draws: the how many-th of its project and its color each one is, and how many there are of those. Counted once. */
const SHARES = (() => {
  const nth = new Uint16Array(QUARTER),
    all = new Map<number, number>(),
    key = (l: (typeof LIGHTS)[number]) => l.project * 2 + +l.hot;
  for (let i = 0; i < QUARTER; i++) {
    const n = all.get(key(LIGHTS[i]!)) ?? 0;
    nth[i] = n;
    all.set(key(LIGHTS[i]!), n + 1);
  }
  return { nth, all: (l: (typeof LIGHTS)[number]) => all.get(key(l)) ?? 1 };
})();
/**
 * The place of one check in the disc of its project, which is 1 wide on each side and lies flat: across and up. The repeats are the rings in the
 * middle, and the other checks are the rings around them. As much of the disc is orange as there are repeats. `side`: which way it turns, 1 or -1.
 */
export function disc(i: number, few: boolean, side: number) {
  const l = LIGHTS[i]!,
    p = PROJECTS[l.project]!,
    share = few && i < QUARTER,
    heart = p.repeats === p.checks ? 1 : Math.sqrt(p.repeats / p.checks) * 0.96,
    n = share ? SHARES.all(l) : l.hot ? p.repeats : p.checks - p.repeats,
    k = share ? SHARES.nth[i]! : l.hot ? l.nth : l.nth - p.repeats,
    // A dark line keeps the two colors apart.
    q = ringed(k, n, l.hot || !heart ? 0 : heart + 0.05, l.hot ? heart : 1, side);
  return {
    at: [q.x, q.y] as const,
    // Two soft arms, or nobody would see a ring turn.
    bright: l.hot ? 1 : 0.76 + 0.24 * Math.cos(2 * q.angle - q.out * 5 * side),
    part: q.out,
  };
}
/** 2. One flat disc for each project. Its repeats are in the middle. */
export const clusters = (v: View, room?: Room, least = 0): Shape => discs(v, groups(v, room, least));
function discs(v: View, all: Group[]): Shape {
  const nth = new Map(all.map((g, k) => [g.project, k])),
    of = (i: number) => {
      const k = nth.get(LIGHTS[i]!.project)!;
      return { ...all[k]!, k };
    },
    s = build(STILL, (i) => {
      const l = LIGHTS[i]!,
        g = of(i),
        some = v.few ? 4 : 1,
        q = disc(i, v.few, speed(g.k, 1) < 0 ? 1 : -1),
        // Never so large that a light touches the next one.
        gap = g.r * Math.sqrt((Math.PI * some) / PROJECTS[l.project]!.checks),
        room = ((gap / v.h / 2) * 0.4) / 0.0029 / (v.few ? 1.5 : 1);
      return [
        g.x + q.at[0] * g.r,
        g.y + q.at[1] * g.r,
        0,
        Math.min((l.hot ? 0.74 : 0.56) * (v.few ? 0.8 : 1), room),
        l.hot ? 1 : 0,
        // The graphics chip adds the two arms.
        0.95,
        0,
        ((g.x / v.w + 1) * 0.5 + q.part * 0.3) / 1.3,
      ];
    });
  whirls(s, of);
  if (!onTiles()) return s;
  const edge = rimOf(v);
  s.tiles = all.map((g) => [g.x, g.y, g.r + edge, g.r + edge, g.r + edge, 0, 0]);
  return s;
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
    // A phone draws the first quarter of the lights, and they have to fill the discs too.
    some = v.few ? 4 : 1,
    big = 0.9 * u,
    dot = Math.min(1, u * 1.1) * (v.few ? 1.25 : 1);
  const s = build(STILL, (i) => {
    const k = NTH[i]!,
      hot = LIGHTS[i]!.hot,
      [cx, cy] = hot ? spots[mid]! : rest[k % rest.length]!,
      m = hot ? k : Math.floor(k / rest.length),
      n = (hot ? HOT.length : (N - HOT.length) / rest.length) / some,
      [x, up, y] = onBall(Math.min(m, Math.ceil(n) - 1), Math.ceil(n)),
      d = big * 0.92;
    return [
      r.x + cx * u + x * d,
      r.y + cy * u + y * d,
      up * d,
      0.95 * dot,
      hot ? 1 : 0,
      hot ? 1 : 0.92,
      0,
      hot ? 0.4 : (cx / 8 + 0.5) * 0.7,
    ];
  });
  whirls(s, (i) => {
    const k = LIGHTS[i]!.hot ? mid : spots.indexOf(rest[NTH[i]! % rest.length]!),
      [x, y] = spots[k]!;
    return { x: r.x + x * u, y: r.y + y * u, r: big, k };
  });
  s.lean = { by: 1.05, ball: true };
  if (!onTiles()) return s;
  s.tiles = spots.map(([x, y], k) => [r.x + x * u, r.y + y * u, big, big, big, 0, k === mid ? 1 : 0]);
  return s;
}
/** 4. A stream with one lane for each project, the busiest in the middle. Everything runs towards the gate. */
export const lanes = (v: View): Shape => {
  const board = boardOf(v, 'gate', 10),
    wide = board?.w ?? v.w * 1.04;
  const place = new Map<number, number>();
  PROJECTS.map((p, i) => ({ i, n: p.checks }))
    .sort((a, b) => b.n - a.n)
    .forEach(({ i }, k) => place.set(i, (k % 2 ? 1 : -1) * Math.ceil(k / 2)));
  const words = wordsOf('gate'),
    unit = (v.h * 2) / v.H,
    // On a phone its tile lies between the sentence above it and the number below it.
    top = (words[1]?.[3] ?? 0) + 14,
    room = v.tall && words[2] ? words[2][1]! - 12 - top : 0,
    mid = board ? board.y : room > 50 ? v.h - (top + room / 2) * unit : v.tall ? 0.45 : -0.35,
    gap = board
      ? (board.h * 0.94) / 22
      : room > 50
        ? Math.min(0.1, (room * unit) / 50)
        : Math.min(
            v.tall ? 0.082 : 0.079,
            // Its tile begins below the words.
            words[0] ? Math.max(0.03, (v.h - (words[0][3]! + 14) * unit - mid) / 25) : 1,
          );
  const s = build([0, 0.32], (i) => {
    const l = LIGHTS[i]!,
      lane = place.get(l.project)!,
      n = PROJECTS[l.project]!.checks,
      // Repeats came at any time, and the file doesn't say when. So they are spread evenly over their lane.
      x = (part((l.nth + 0.5) * 0.6180339887 + lane * 0.137) * 2 - 1) * wide;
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
  s.belt = wide;
  return s;
};
/** 4, on a computer: the same lanes wound into a rope that twists towards the gate. Too fine for the few lights of a phone. */
export const rope = (v: View): Shape => {
  const board = boardOf(v, 'gate', 10);
  // On the road there is always room for a rope.
  if (v.tall || (v.few && !board)) return lanes(v);
  const lane = new Map(
      PROJECTS.map((p, i) => ({ i, n: p.checks }))
        .sort((a, b) => b.n - a.n)
        .map(({ i }, k) => [i, k]),
    ),
    wide = board?.w ?? v.w * 1.04,
    big = board ? board.h * 0.9 : 1.55;
  const s = build([0, 0.32], (i) => {
    const l = LIGHTS[i]!,
      k = lane.get(l.project)!,
      // As in the lanes: the file doesn't say when a repeat ran, so they are spread evenly.
      x = part((l.nth + 0.5) * 0.6180339887 + k * 0.137) * 2 - 1,
      a = part(k * 0.6180339887) * TAU + x * 5,
      near = Math.cos(a);
    return [
      x * wide,
      (board?.y ?? -0.35) + Math.sin(a) * big,
      near * (board ? 0.3 : 1.55),
      l.hot ? 1.25 : 0.62,
      l.hot ? 1 : 0,
      // The far side is dim, so the near one reads as a surface.
      l.hot ? 0.65 + 0.35 * near : 0.14 + 0.68 * ((near + 1) / 2) ** 2,
      0,
      (x + 1) * 0.3,
    ];
  });
  s.belt = wide;
  return s;
};
/** 6. A ring of 24 hours made of fine rays. The cleaner an hour is, the longer its rays. `clean`: 0 to 1 for each hour. */
export function ring(v: View, clean: number[], best: number, length: number): Shape {
  const board = boardOf(v, 'clean'),
    x = board ? board.x : v.tall ? 0 : v.w * 0.42,
    // A phone held sideways. The same as in the styles, like `--r` below.
    low = !v.tall && innerHeight <= 520,
    // A phone with a road, where a section has less than the whole window.
    less = v.tall && v.W < 600 && v.H < innerHeight * 0.97,
    y = board ? board.y : less ? 0.48 * v.h : v.tall ? 1.3 : low ? 0 : -0.35,
    // The hours stand around it: 1.54 times as far out, and half a word more.
    inner = board
      ? Math.min(board.w - (52 * v.h * 2) / v.H, board.h - (26 * v.h * 2) / v.H) / 1.54
      : v.tall
        ? // In a window that is nearly square, the hours below the ring need room above the words.
          Math.min(v.w * (less ? 0.42 : 0.5), innerWidth < 600 ? 99 : ((0.562 * v.H - 258) / 1.58) * ((v.h * 2) / v.H))
        : Math.min(low ? 1.817 : 2.05, ((0.29 * v.W - 56) / 1.54) * ((v.h * 2) / v.H)),
    RAYS = 9;
  const s = build(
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
        mine ? 1 : 0.42,
        mine ? 1 : 0,
        h / 26,
      ];
    },
    [x, y],
  );
  const out = inner * (1.11 + 0.33 * Math.max(...clean));
  s.tiles = [[x, y, out, out, out, inner * 0.95, 0]];
  return s;
}
/** 7. The lights write a word, in even rows like the dots of a printed picture. */
export function word(
  v: View,
  ink: { dots: [number, number][]; ratio: number },
  up = v.tall ? 1.6 : 1.05,
  size = v.few ? 0.38 : 0.44,
  /** Half of the height it may take. */
  most = 1.2,
  id = '',
  /** How far beside the middle, and half of the width it may take. */
  side = 0,
  wide = v.w * 0.88,
): Shape {
  let w = Math.min(wide, ink.ratio * Math.min(1.2, most)),
    h = w / ink.ratio;
  const board = boardOf(v, id, 40);
  if (board) {
    w = Math.min(board.w, ink.ratio * board.h);
    h = w / ink.ratio;
    up = board.y;
  }
  const below = v.tall || board ? [] : wordsOf(id).map((q) => q[1]!);
  if (below.length) {
    // In a low window it has to fit between the menu and the first words below it.
    const unit = (v.h * 2) / v.H,
      end = v.h - (Math.min(...below) - 26) * unit,
      top = v.h - 40 * unit,
      TILE = 1.15;
    if (up - h * TILE < end) {
      h = Math.max(0.1, Math.min(h, (top - end) / 2 / TILE));
      w = h * ink.ratio;
      up = end + h * TILE;
    }
  }
  const n = Math.max(1, ink.dots.length);
  const s = build(STILL, (i) => {
    const k = mixed(i),
      [a, b] = ink.dots[k % n] ?? [0.5, 0.5];
    return [
      (board?.x ?? side) + (a * 2 - 1) * w,
      up - (b * 2 - 1) * h,
      0,
      size,
      0,
      k < n ? 0.95 : 0,
      0,
      a * 0.8 + part(i * 0.618) * 0.2,
    ];
  });
  return s;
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
    { cols, rows, gap } = spread(n, W, H, 0.62),
    // It begins where the words below it begin.
    x0 = box.x * v.w - W / 2 + EDGE * gap,
    // A few rows lie right above those words, and not in the middle of an empty window.
    cy = box.y * v.h - Math.max(0, H / 2 - ((rows - 1) / 2 + EDGE) * gap),
    y0 = cy + ((rows - 1) * gap) / 2,
    size = (gap * 0.3) / (0.0058 * v.h) / (v.few ? 1.5 : 1),
    // The hot ones light up one after another, oldest first.
    order = new Map(mine.flatMap((m, i) => (m.hot ? [i] : [])).map((i, k, all) => [i, k / Math.max(1, all.length)]));
  const s = build(STILL, (i) => {
    const m = mine[i];
    if (!m) {
      return gone(v, i);
    }
    const hot = m.hot && lit;
    return [
      x0 + (i % cols) * gap,
      y0 - Math.floor(i / cols) * gap,
      0,
      size * (hot ? 1.1 : 1),
      hot ? 1 : 0,
      hot ? 1 : 0.75,
      m.mint ? 1 : 0,
      hot ? order.get(i)! : (i / Math.max(1, n)) * 0.6,
    ];
  });
  if (n) {
    const w = ((cols - 1) / 2 + EDGE) * gap;
    s.tiles = [[x0 - EDGE * gap + w, cy, w, ((rows - 1) / 2 + EDGE) * gap, EDGE * 0.8 * gap, 0, 0]];
  }
  return s;
}
/** The map of Explore: every project has its own square of the floor, in the order of the circles on the page. In front of it its name has room. */
export function mapped(v: View): { at: Group[]; grid: NonNullable<Shape['grid']> } {
  const vw = typeof innerWidth === 'undefined' ? 1440 : innerWidth,
    vh = typeof innerHeight === 'undefined' ? 900 : innerHeight,
    unit = (v.h * 2) / vh,
    plan = (cols: number) => {
      const rows = Math.ceil(PROJECTS.length / cols),
        // On a wide window the button at the top right stands beside the last circle and not on it.
        W = (vw * (vw < 1100 ? 0.96 : 0.84)) / cols,
        big = W * 0.4,
        // Below each circle there is room for its name on up to three lines, and what part of it was repeats.
        H = big * 2 + (vw < 1800 ? 104 : 128);
      // How wide a square looks once the camera is high enough for all rows.
      return { cols, rows, W, big, H, seen: W / Math.max(1, (rows * H) / (vh - 90)) };
    },
    // In a low window four long rows leave more room for the names than five short ones.
    [nine, eleven] = [plan(9), plan(11)],
    { cols, rows, W, big, H } = vw < 600 ? plan(3) : vw < 1100 ? plan(6) : eleven.seen > nine.seen ? eleven : nine,
    most = Math.max(...PROJECTS.map((p) => p.checks));
  return {
    grid: [(-cols / 2) * W * unit, (-rows / 2) * H * unit, W * unit, H * unit],
    at: ORDER.map((project, k) => ({
      project,
      x: ((k % cols) + 0.5 - cols / 2) * W * unit,
      y: ((rows / 2 - Math.floor(k / cols)) * H - big - 14) * unit,
      r: big * Math.sqrt(Math.max(0.035, PROJECTS[project]!.checks / most)) * unit,
    })),
  };
}
export function map(v: View): Shape {
  const m = mapped(v),
    s = discs(v, m.at),
    edge = rimOf(v);
  s.tiles = m.at.map((g) => [g.x, g.y, g.r + edge, g.r + edge, g.r + edge, 0, 0]);
  return Object.assign(s, { grid: m.grid });
}
/** The lights of the first quarter in another order, so any few of them come from every project. A picture then fills evenly in flight. */
export const mixed = (i: number) => (i < QUARTER ? (i * 1597) % QUARTER : i);
/** How many things one light of a pile stands for on this screen. */
export const pileCell = cell(1);
/**
 * Piles: every `.pile` on the page says how many lights belong in it, and they fill it from the bottom in even rows.
 * Piles of one group use the same distance between lights, so a pile twice as full is really twice as much.
 * `full` keeps room for more, `cols` makes a row mean something, and `points` puts the lights on a drawing.
 */
export function piles(v: View, inside: HTMLElement | Document = document): Shape {
  const els = [...inside.querySelectorAll<HTMLElement>('.pile')],
    num = (el: HTMLElement, k: string) => Number(el.dataset[k] ?? 0),
    few = v.few && els.reduce((s, el) => s + num(el, 'n'), 0) > N / 4 ? 4 : 1,
    all = els
      .map((el) => {
        const q = el.getBoundingClientRect(),
          [x, y] = inside === document ? [q.left + scrollX, q.top + scrollY] : boxIn(el, inside as HTMLElement),
          n = Math.round(num(el, 'n') / few);
        return {
          x,
          y,
          w: el.offsetWidth * grown(el),
          h: el.offsetHeight * grown(el),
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
    /** Where some lights are white, because they are saved or clean, the others step back. */
    saved = all.some((e) => e.mint > 0),
    gaps = new Map<string, number>(),
    slabs: Tile[] = [],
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
    gaps.set(e.group, Math.min(gaps.get(e.group) ?? Math.max(34, v.W / 42), g));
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
      from = at.length,
      size = (near * 0.34) / (0.0029 * v.H) / (v.few ? 1.5 : 1);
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
        ((x / v.W) * 2 - 1) * v.w,
        (1 - (y / v.H) * 2) * v.h,
        0,
        size * (hot || (q && mint) ? 1.12 : 1),
        hot ? 1 : 0,
        hot || mint ? 1 : e.dim ? 0.3 : saved ? 0.45 : 0.75,
        mint ? 1 : 0,
        // One that lands at its own moment, or all of them from left to right.
        e.drip ? 2 + (k + 1) * e.drip : (x / v.W) * 0.6 + part(k * 0.618) * 0.2,
      ]);
    }
    const mine = at.slice(from),
      side = (k: 0 | 1, most: boolean) => Math[most ? 'max' : 'min'](...mine.map((o) => o[k])),
      [l, r, b, t] = [side(0, false), side(0, true), side(1, false), side(1, true)],
      edge = (gap * 0.85 * v.h * 2) / v.H;
    slabs.push([
      (l + r) / 2,
      (b + t) / 2,
      (r - l) / 2 + edge,
      (t - b) / 2 + edge,
      edge * 0.8,
      0,
      // A tile has the color of most of its lights.
      e.points ? 0 : e.hot * 2 > e.n ? 1 : e.mint * 2 > e.n ? 2 : 0,
    ]);
  }
  const s = build(STILL, (i) => at[inside === document ? i : mixed(i)] ?? gone(v, i));
  s.tiles = slabs;
  return s;
}
/** The same, for one part of the first page. Its top is the top of the picture, because the picture scrolls with it. */
export const pilesOf =
  (id: string) =>
  (v: View): Shape => {
    const part = partOf(id);
    return part ? piles(v, part) : build(STILL, (i) => gone(v, i));
  };
type Twig = { from: number[]; to: number[]; wide: number };
/** The branches of a tree about 2 high, the trunk first. Always the same tree. */
export const TWIGS = (() => {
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
/** Near the end: a tree. Its leaves are the repeats, orange as everywhere, so no light changes its color on the way here. Every other check is its wood. */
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
  const s = build(
    // A little wind in its crown.
    [0.02, 0],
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
        // Pressed flat like a leaf in a book, seen a little from the side.
        r.x + (x + z * 0.18 + Math.cos(turn) * round) * u,
        r.y + y * u,
        0,
        (hot ? 1.3 : 0.52) * dot,
        hot ? 1 : 0,
        // Thin twigs are darker, so the leaves stand out.
        hot ? 1 : t.wide < 0.012 ? 0.45 : 0.72,
        0,
        // It grows from the ground up.
        clamp((y + 1.1) / 2.3),
      ];
    },
    [r.x, r.y],
  );
  return s;
}
/** Lights that this page has no use for wait below the window. */
const gone = (v: View, i: number): One => [(even(i)[0] * 2 - 1) * v.w * 1.4, -v.h * 1.3, 0, 0.5, 0, 0, 0, even(i)[0]];
