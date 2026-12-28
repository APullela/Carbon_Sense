import { clamp } from '../env';
import { LOW, TALL } from './bend';
import { HOT, LIGHTS, N, PROJECTS } from './data';
import { APART, boxIn, even, GOLD, inkOf, mixed, NTH, onBall, ORDER, part, disc, TAU, TWIGS } from './shapes';
/**
 * The pictures of the first page as real things in a room: balls, flat discs, a rope, a ring of bars, a tree. They float just above the page.
 * Every place comes from the page itself: `.fig` and `.pile` boxes say where a picture stands and how wide it is, so words and pictures never drift apart.
 *
 * Everything is counted in window heights. A light has a group, like a ball, and a place in that group. `down`: how far down its section.
 */
export type Figure = {
  /** In its group: across, up, towards you, and its size. */ p: Float32Array;
  /** The middle of its group: across from the middle of the page, down its section, how high, and how fast the group turns. */ whirl: Float32Array;
  /** Heat, how bright, mint, and how late it leaves. */ c: Float32Array;
  /** What the whole picture turns around. */ middle: [across: number, down: number];
  /** Shaded like something solid: from 0 to 1. Or -1 for discs that lie flat on the page. */ solid: number;
  /** How the whole picture turns by itself: swinging this far to both sides, or round and round this fast. */ sway: number;
  round: number;
  /** It runs sideways this fast, over this half width. */ stream: number;
  wide: number;
  /** Something in it moves all the time, so it has to be drawn again and again. */ moves: boolean;
  /** Soft shadows on the page: middle, half the size, how round, how soft, the hole in it, how dark. */ shade: Shade[];
  /** Dark balls inside, so a round thing hides what is behind it: middle, how high, half the size. */ cores: [
    x: number,
    down: number,
    up: number,
    r: number,
  ][];
  /** From where to where it stands in its section, for the scrolling. */ top: number;
  end: number;
};
export type Shade = [
  x: number,
  down: number,
  w: number,
  d: number,
  round: number,
  soft: number,
  hole: number,
  dark: number,
];
type One = {
  /** The middle of its group. */ x: number;
  down: number;
  up: number;
  /** Its place in the group: across, up, towards you. */ o?: [number, number, number];
  spin?: number;
  size: number;
  hot?: boolean;
  mint?: boolean;
  bright: number;
  late: number;
};
type Box = { x: number; y: number; w: number; h: number; top: number; end: number };
const make = (f: (i: number) => One | null, more: Partial<Figure> & { box: Box }): Figure => {
  const p = new Float32Array(N * 4),
    whirl = new Float32Array(N * 4),
    c = new Float32Array(N * 4),
    { box, ...rest } = more;
  let moves = !!(more.stream || more.sway || more.round);
  for (let i = 0; i < N; i++) {
    const o = f(i);
    if (!o) {
      // This picture has no use for it. It waits beside the page, in the dark.
      const [a, b] = even(i);
      whirl.set([(a < 0.5 ? -1 : 1) * (1.3 + a), box.y + b - 0.5, 0.2 + b, 0], i * 4);
      c[i * 4 + 3] = b;
      continue;
    }
    p.set([...(o.o ?? [0, 0, 0]), o.size], i * 4);
    whirl.set([o.x, o.down, o.up, o.spin ?? 0], i * 4);
    if (o.spin) moves = true;
    c.set([o.hot ? 1 : 0, o.bright, o.mint ? 1 : 0, o.late], i * 4);
  }
  return {
    p,
    whirl,
    c,
    middle: [box.x, box.y],
    solid: 0,
    sway: 0,
    round: 0,
    stream: 0,
    wide: 0,
    shade: [],
    cores: [],
    moves,
    top: box.top,
    end: box.end,
    ...rest,
  };
};
/** A soft shadow under something `r` wide that floats `up` high. The light comes from the left and the front. */
const under = (x: number, down: number, r: number, up: number, dark = 0.5): Shade => [
  x + up * 0.24,
  down - up * 0.2,
  r * 0.9,
  r * 0.9,
  r * 0.9,
  0.02 + up * 0.42,
  0,
  dark,
];
/** Where a box of the page stands in its section, in window heights. Down the page it's longer, like the words. */
export const boxOf = (el: HTMLElement, scene: HTMLElement, H: number): Box => {
  const [l, t, r, b] = boxIn(el, scene);
  return {
    x: ((l + r) / 2 - scene.offsetWidth / 2) / H,
    y: (TALL * (t + b)) / 2 / H,
    w: (r - l) / H,
    h: (TALL * (b - t)) / H,
    top: (TALL * t) / H,
    end: (TALL * b) / H,
  };
};
/** `few`: a phone draws the first quarter of the lights, and that has to be a whole picture too. `H`: how high the window is, in pixels. */
export type Room = { scene: HTMLElement; H: number; few: boolean };
export type Maker = (r: Room) => Figure | null;
const boxed =
  (f: (box: Box, few: number, room: Room) => Figure): Maker =>
  (r) => {
    const el = r.scene.querySelector<HTMLElement>('.fig');
    return el && el.offsetWidth ? f(boxOf(el, r.scene, r.H), r.few ? 4 : 1, r) : null;
  };
/** The place of light `i` in a mixed row of its own kind, and how many there are. When some of them fly off, a ball thins evenly and stays a ball. */
const mixedOf = (i: number, few: number): [k: number, all: number] => {
  const all = Math.ceil((LIGHTS[i]!.hot ? HOT.length : N - HOT.length) / few);
  return [((NTH[i]! % all) * 1009) % all, all];
};
/** 1. One molecule of CO₂: three round balls. The repeats are its carbon, and every other check is in the two oxygens and the bonds. */
export const molecule = boxed((box, few) => {
  const u = box.w / (2 * (APART + 0.64)),
    O = 0.64 * u,
    C = 0.5 * u,
    up = O + 0.05,
    dot = clamp(u / 0.26, 0.55, 1.15) * (few > 1 ? 1.25 : 1),
    at = (k: number) => box.x + k * APART * u;
  return make(
    (i) => {
      const [k, all] = mixedOf(i, few);
      if (LIGHTS[i]!.hot) {
        const [x, y, z] = onBall(k, all);
        return {
          x: box.x,
          down: box.y,
          up,
          o: [x * C, y * C, z * C],
          spin: 0.22,
          size: 1.25 * dot,
          hot: true,
          bright: 1,
          late: 0.4 + x * 0.2,
        };
      }
      if (k % 9 === 8) {
        // Two bonds on each side, from the skin of one ball to the skin of the next.
        const m = Math.floor(k / 9),
          side = m & 1 ? 1 : -1,
          rod = m & 2 ? 1 : -1,
          a = (m >> 2) * GOLD;
        return {
          x: box.x + side * (0.45 + ((m >> 2) / (all / 36)) * 0.24) * u,
          down: box.y,
          up: up + rod * 0.16 * u,
          o: [0, Math.cos(a) * 0.055 * u, Math.sin(a) * 0.055 * u],
          size: 0.62 * dot,
          bright: 0.85,
          late: 0.5 + side * 0.2,
        };
      }
      const m = k - Math.floor(k / 9),
        side = m & 1 ? 1 : -1,
        [x, y, z] = onBall(m >> 1, Math.ceil((all * 8) / 18));
      return {
        x: at(side),
        down: box.y,
        up,
        o: [x * O, y * O, z * O],
        spin: side * 0.16,
        size: 0.8 * dot,
        bright: 0.95,
        late: 0.5 + side * 0.3 + x * 0.15,
      };
    },
    {
      box: { ...box, top: box.y - O, end: box.y + O },
      solid: 1,
      sway: 0.3,
      cores: [-1, 0, 1].map((k) => [at(k), box.y, up, (k ? O : C) * 0.97]),
      shade: [under(at(-1), box.y, O, up), under(at(0), box.y, C, up), under(at(1), box.y, O, up)],
    },
  );
});
/** 2. One flat disc for each project, inside its own ring on the page. Its repeats are the rings in the middle, and every other check is around them. */
export const discs: Maker = ({ scene, H, few }) => {
  const at = new Map<number, Box>();
  scene.querySelectorAll<HTMLElement>('[data-p] > i').forEach((e) => {
    at.set(Number(e.parentElement!.dataset.p), boxOf(e, scene, H));
  });
  if (at.size < PROJECTS.length) return null;
  const all = [...at.values()],
    side = (k: 'x' | 'top' | 'end', most: boolean) => Math[most ? 'max' : 'min'](...all.map((b) => b[k])),
    box = {
      x: 0,
      y: (side('top', false) + side('end', true)) / 2,
      w: 0,
      h: 0,
      top: side('top', false),
      end: side('end', true),
    },
    wide = side('x', true) - side('x', false) || 1,
    nth = new Map(ORDER.map((p, k) => [p, k])),
    some = few ? 4 : 1,
    /** As high over the page as their rings. */
    float = (LOW * clamp(H / 900, 0.6, 1.25)) / H;
  return make(
    (i) => {
      const l = LIGHTS[i]!,
        q = at.get(l.project)!,
        p = PROJECTS[l.project]!,
        r = q.w * 0.47,
        g = disc(i, few, nth.get(l.project)! & 1 ? -1 : 1),
        turn = (((nth.get(l.project)! & 1 ? -1 : 1) * 0.026) / Math.sqrt(Math.max(0.012, r))) * 1.6,
        late = ((q.x - side('x', false)) / wide) * 0.75 + g.part * 0.25,
        // Never so large that a light touches the next one.
        room = clamp((r * Math.sqrt((Math.PI * some) / p.checks)) / 0.0078, 0.3, 1);
      return {
        x: q.x,
        down: q.y,
        up: float,
        o: [g.at[0] * r, 0, g.at[1] * r],
        spin: turn,
        size: (l.hot ? 0.95 : 0.72) * room,
        hot: l.hot,
        bright: g.bright,
        late,
      };
    },
    { box, solid: -1, shade: all.map((b) => under(b.x, b.y, b.w * 0.5, float, 0.4)) },
  );
};
/** 3. "1 in 13": thirteen balls with the same number of checks in each, and one of them is all the repeats. */
export const thirteen = boxed((box, few) => {
  const rows = [4, 5, 4],
    // They are as far apart down the page as they need to be, so no ball hides the next one.
    r = Math.min(box.w / 10.9, box.h / 7.4),
    spots = rows.flatMap((n, q) =>
      Array.from({ length: n }, (_, k) => [box.x + (k - (n - 1) / 2) * 2.22 * r, box.y + (q - 1) * 2.7 * r] as const),
    ),
    mid = 6,
    rest = spots.filter((_, i) => i !== mid),
    up = r + 0.022,
    dot = clamp(r / 0.055, 0.6, 1.2) * (few > 1 ? 1.2 : 1);
  return make(
    (i) => {
      const k = NTH[i]!,
        hot = LIGHTS[i]!.hot,
        [x, down] = hot ? spots[mid]! : rest[k % rest.length]!,
        n = Math.ceil((hot ? HOT.length : (N - HOT.length) / rest.length) / few),
        q = onBall((hot ? k : Math.floor(k / rest.length)) % n, n);
      return {
        x,
        down,
        up,
        o: [q[0] * r, q[1] * r, q[2] * r],
        spin: hot ? 0.3 : (k % rest.length) & 1 ? -0.2 : 0.2,
        size: (hot ? 1 : 0.76) * dot,
        hot,
        bright: 1,
        late: clamp(0.5 + (x - box.x) / box.w) * 0.8,
      };
    },
    {
      box: { ...box, top: box.y - 3.7 * r, end: box.y + 3.7 * r },
      solid: 1,
      cores: spots.map(([x, y]) => [x, y, up, r * 0.96]),
      shade: spots.map(([x, y]) => under(x, y, r, up)),
    },
  );
});
/** 4. One lane for each project, wound into a thick rope that runs through the gate. */
export const rope = boxed((box, few, { scene, H }) => {
  const lane = new Map(
      PROJECTS.map((p, i) => ({ i, n: p.checks }))
        .sort((a, b) => b.n - a.n)
        .map(({ i }, k) => [i, k]),
    ),
    wide = (scene.offsetWidth / 2 / H) * 1.03,
    r = Math.min(0.1, box.h * 0.4),
    up = r + 0.02;
  return make(
    (i) => {
      const l = LIGHTS[i]!,
        k = lane.get(l.project)!,
        // The file doesn't say when a repeat ran, so they are spread evenly over their lane.
        x = part((l.nth + 0.5) * 0.6180339887 + k * 0.137) * 2 - 1,
        a = part(k * 0.6180339887) * TAU + x * wide * 2.6;
      return {
        x: x * wide,
        down: box.y,
        up,
        o: [0, Math.sin(a) * r, Math.cos(a) * r],
        size: (l.hot ? 1.5 : 0.78) * (few > 1 ? 1.1 : 1),
        hot: l.hot,
        bright: 1,
        late: (x + 1) * 0.5,
      };
    },
    {
      box,
      solid: 0.85,
      stream: 0.034,
      wide,
      shade: [[0, box.y - 0.03, wide * 1.2, r * 0.8, 0.01, 0.05, 0, 0.5]],
    },
  );
});
/**
 * Boxes on the page that fill up with `n` lights each. `rows`: so many lights are one step in time, and stand together like a slice of a wall. The
 * others are stacked like bricks. The numbers are the same as in the flat picture.
 */
export const stacks: Maker = ({ scene, H, few }) => {
  const els = [...scene.querySelectorAll<HTMLElement>('.pile')].filter((e) => e.offsetWidth);
  if (!els.length) return null;
  const num = (e: HTMLElement, k: string) => Number(e.dataset[k] ?? 0),
    some = few && els.reduce((s, e) => s + num(e, 'n'), 0) > N / 4 ? 4 : 1,
    all = els.map((e) => ({ e, box: boxOf(e, scene, H), n: Math.round(num(e, 'n') / some), rows: num(e, 'rows') })),
    // Bricks that can be compared are equally large.
    gap = Math.min(0.032, ...all.filter((q) => !q.rows).map((q) => Math.cbrt((q.box.w * q.box.h * 0.1) / q.n))),
    at: One[] = [],
    shade: Shade[] = [];
  for (const { e, box, n, rows } of all) {
    const hot = Math.round(num(e, 'hot') / some),
      mint = Math.round(num(e, 'mint') / some),
      drip = num(e, 'drip') * some,
      slices = rows && Math.ceil(n / rows),
      wide = rows ? box.w / slices : gap,
      // A slice is two deep.
      cols = rows ? 2 : Math.max(1, Math.floor(box.w / gap)),
      deep = rows ? 2 : Math.max(1, Math.floor(box.h / gap)),
      tall = rows ? Math.min(wide * 0.95, 0.024) : gap,
      from = at.length;
    for (let k = 0; k < n && at.length < N; k++) {
      const one = rows ? k % rows : k,
        level = Math.floor(one / (rows ? deep : cols * deep)),
        x = rows
          ? box.x - box.w / 2 + (Math.floor(k / rows) + 0.5) * wide
          : box.x + ((one % cols) - (cols - 1) / 2) * gap,
        z = rows ? (one % 2) - 0.5 : (Math.floor(one / cols) % deep) - (deep - 1) / 2,
        isHot = k >= n - hot,
        isMint = !isHot && k >= n - hot - mint;
      at.push({
        x,
        down: box.y + z * (rows ? 0.026 : gap),
        up: 0.03 + level * tall,
        size: clamp((rows ? Math.min(wide, 0.024) : gap) / 0.0165, 0.5, 1.7) * (isHot ? 1.15 : 1),
        hot: isHot,
        mint: isMint,
        // The upper lights are bright and the lower ones dim, so you see how high it is.
        bright: (isHot || isMint ? 1 : 0.9) * (rows ? (z < 0 ? 0.6 : 1) : k + cols * deep >= n ? 1 : 0.34),
        // One that lands at its own moment, or all of them from left to right.
        late: drip ? 2 + (k + 1) * drip : (0.5 + x / 2) * 0.85 + part(k * 0.618) * 0.1,
      });
    }
    const mine = at.slice(from);
    if (!mine.length) continue;
    const w = Math.max(...mine.map((o) => Math.abs(o.x - box.x))),
      d = Math.max(...mine.map((o) => Math.abs(o.down - box.y)));
    shade.push([box.x + 0.012, box.y - 0.012, w + 0.012, d + 0.012, 0.012, 0.03, 0, 0.55]);
  }
  const top = Math.min(...all.map((q) => q.box.top)),
    end = Math.max(...all.map((q) => q.box.end));
  return make((i) => at[mixed(i)] ?? null, { box: { x: 0, y: (top + end) / 2, w: 1, h: end - top, top, end }, shade });
};
/** 7. The next 24 hours as a ring of bars that stand on the page. The cleaner an hour is, the higher its bar. `clean`: 0 to 1 for each hour. */
export const ring = (clean: () => { clean: number[]; best: number; length: number }): Maker =>
  boxed((box, few) => {
    const { clean: good, best, length } = clean(),
      r = box.w / 2,
      RAYS = few > 1 ? 4 : 6,
      DEEP = 3;
    return make(
      (i) => {
        const h = i % 24,
          k = Math.floor(i / 24),
          n = Math.ceil(N / few / 24),
          col = k % (RAYS * DEEP),
          level = (Math.floor(k / (RAYS * DEEP)) + 0.5) / Math.ceil(n / (RAYS * DEEP)),
          // Hour 0, which is now, is at the far end. The hours go round like on a clock.
          a = ((h + 0.5 + (((col % RAYS) + 0.5) / RAYS - 0.5) * 0.74) / 24) * TAU,
          // As close behind each other as beside each other, so an hour is one block and not three rings.
          deep = Math.floor(col / RAYS),
          d = r * (0.93 + 0.042 * deep),
          mine = h >= best && h < best + length;
        return {
          x: box.x + Math.sin(a) * d,
          down: box.y - Math.cos(a) * d,
          up: 0.02 + level * r * (0.1 + 0.36 * good[h]!),
          size: (mine ? 0.9 : 0.72) * (few > 1 ? 1.2 : 1),
          mint: mine,
          bright: (mine ? 0.75 : 0.42) + 0.4 * level - 0.09 * (DEEP - 1 - deep),
          late: h / 26,
        };
      },
      {
        box,
        shade: [[box.x + 0.02, box.y - 0.016, r * 1.12, r * 1.12, r * 1.12, 0.04, r * 0.88, 0.5]],
      },
    );
  });
/** 8. A tree. Its leaves are the repeats, and they are green, because they never have to run. Every other check is its wood. */
export const tree = boxed((box, few) => {
  const u = Math.min(box.w / 2.1, box.h / 2),
    ends = TWIGS.filter((t) => t.wide < 0.012),
    sums: number[] = [];
  let sum = 0;
  // As many lights on every branch as it has bark.
  for (const { from, to, wide } of TWIGS)
    sums.push((sum += Math.hypot(...to.map((x, k) => x - from[k]!)) * Math.max(wide, few > 1 ? 0.006 : 0.013)));
  const foot = Math.min(...TWIGS.map((t) => t.from[1]!)),
    dot = clamp(u / 0.24, 0.6, 1.2) * (few > 1 ? 1.3 : 1);
  return make(
    (i) => {
      const k = NTH[i]!,
        hot = LIGHTS[i]!.hot;
      let t = ends[Math.floor(part(k * 0.6180339887) * ends.length)]!,
        q = 0.35 + even(k)[0] * 0.65,
        turn = even(k)[0] * TAU;
      if (!hot) {
        const all = Math.ceil((N - HOT.length) / few),
          at = (((k % all) + 0.5) / all) * sum;
        let low = 0,
          high = sums.length - 1;
        while (low < high) {
          const m = (low + high) >> 1;
          if (sums[m]! < at) low = m + 1;
          else high = m;
        }
        t = TWIGS[low]!;
        const below = low ? sums[low - 1]! : 0;
        q = (at - below) / (sums[low]! - below);
        turn = k * GOLD;
      }
      const round = hot ? 0.045 : t.wide * (1 - q * 0.38),
        [x, y, z] = t.from.map((p, m) => p + (t.to[m]! - p) * q) as [number, number, number];
      return {
        x: box.x + (x + Math.cos(turn) * round) * u,
        down: box.y + (z + Math.sin(turn) * round) * u,
        up: 0.012 + (y - foot) * u,
        size: (hot ? 1.5 : 0.62) * dot,
        mint: hot,
        // Thin twigs are darker, so the leaves stand out.
        bright: hot ? 1 : t.wide < 0.012 ? 0.5 : 0.85,
        // It grows from the ground up.
        late: clamp((y - foot) / 2.3),
      };
    },
    {
      box: { ...box, top: box.y - u * 0.5, end: box.y + u * 0.3 },
      round: 0.07,
      shade: [
        [box.x + 0.1, box.y - 0.1, u * 0.62, u * 0.45, u * 0.45, 0.17, 0, 0.42],
        [box.x + 0.012, box.y - 0.01, u * 0.1, u * 0.08, u * 0.08, 0.05, 0, 0.6],
      ],
    },
  );
});
/** 9. The lights write a name. The letters lie over the page like all other words, and are three lights thick. */
export const letters = (name: () => string): Maker =>
  boxed((box, few, { H, scene }) => {
    const LAYERS = 3,
      ink = inkOf(name(), scene.offsetWidth < H * 0.95, Math.floor(N / few / LAYERS)),
      n = ink.dots.length;
    if (!n) return tree({ H, scene, few: few > 1 })!;
    const w = Math.min(box.w, box.h * ink.ratio),
      h = w / ink.ratio,
      rows = ink.dots.map((q) => q[1]),
      [top, low] = [Math.min(...rows), Math.max(...rows)],
      gap = Math.sqrt((w * h * 0.35) / n);
    return make(
      (i) => {
        const k = mixed(i),
          q = ink.dots[k % n]!,
          level = Math.floor(k / n);
        if (level >= LAYERS) return null;
        return {
          x: box.x + (q[0] - 0.5) * w,
          down: box.y + (q[1] - (top + low) / 2) * h,
          up: 0.045 + level * 0.011,
          size: clamp(gap / 0.0105, 0.4, 1.25) * (few > 1 ? 1.15 : 1),
          bright: [0.32, 0.55, 1][level]!,
          late: q[0] * 0.75 + part(i * 0.618) * 0.25,
        };
      },
      { box, shade: [[box.x + 0.02, box.y - 0.01, w * 0.48, ((low - top) * h) / 2, 0.02, 0.05, 0, 0.45]] },
    );
  });
