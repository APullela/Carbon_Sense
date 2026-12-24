/**
 * The ride. The road, the letters, the wheels and the coaster are drawn with WebGL. Signs and cards are the page's own elements,
 * carried to their place with the same camera as a CSS matrix, under a canvas that has a hole cut exactly where each of them stands.
 * So text is always sharp, and links, selecting, typing and focus are the browser's own, in every browser. See DECISIONS.md.
 */
import {
  Color,
  Group,
  Matrix4,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type MeshBasicMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { bestWindow, cabins } from '@cs/grid';
import { GROUND, STOPS } from '@/content/stops';
import { clamp, lerp, Spring, stillPlease, store } from '@/lib/env';
import { aheadLabel, giveCell, gridCell, pickedCell } from '@/lib/grid';
import { busy, leverCell, meter, pull, read } from '@/lib/meter';
import {
  buildCable,
  buildEdges,
  buildTell,
  buildWheel,
  buildWord,
  cutLetters,
  easel,
  hole,
  hourName,
  rail,
  oneLine,
  readWord,
  toss,
  keep,
  letGo,
  type Lettering,
  type Wheel3,
  type Word3,
} from './build';
import { buildBoom, type Boom } from './boom';
import { Atoms, inkFor, type Lay } from './atoms';
import { buildCoaster, buildTrains, type Chunk, type Track } from './coaster';
import { Light } from './light';
import { Film, Mirror, mirrored, STUDIO, studioLight } from './look';
import { buildMeter, type Meter3 } from './meter';
import { METER } from './meter-shape';
import { C, matte } from './paper';
import {
  bend,
  ease,
  flatDist,
  GLASS,
  GRAPHENE,
  hidden,
  look,
  onRoad,
  poses,
  reaches,
  RIDE,
  riseAt,
  sightY,
  stand,
  standing,
  sunk,
  tip,
  type Pose,
  U,
  unit,
} from './shape';
import { buildSky } from './sky';
import { factsCell, gateCell, made, restCell, rideDo, spin, stopCell, viewCell, whyCell } from './state';
import { cabAt, WHEELS, type WheelKind } from './wheel-shape';
import { buildWorld, tint, type World } from './world';

type Kind = 'word' | 'sign' | 'card' | 'wheel' | 'meter';
type Item = {
  el: HTMLElement;
  kind: Kind;
  stop: number;
  row: number;
  x: number;
  y: number;
  w: number;
  h: number;
  fcx: number;
  ffoot: number;
  cx: number;
  foot: number;
  /** Where the first row of its stop stands, if it is a word. */
  front: number;
  S: number;
  lean: number;
  lift: number;
  /** How far behind the near edge it may go, in windows, before its top would slide under the menu. There it lies down. */
  out: number;
  pop: number;
  /** The size it had when it was measured. */
  box: { w: number; h: number };
  wait: number;
  hover: Spring;
  group: Group;
  body: Group | null;
  word: Word3 | null;
  lettering: Lettering | null;
  wheel: Wheel3 | null;
  meter: Meter3 | null;
  seen: boolean;
};
type Stop = {
  el: HTMLElement;
  color: string;
  fy: number;
  fh: number;
  y0: number;
  y1: number;
  mesh: Mesh;
  items: Item[];
  at: number;
};
const BUTTONS = 'a,button,input,select,textarea,label,summary,[role="slider"],pre,code';

const TRAINS = 6;
type Hot = { kind: WheelKind | 'lever'; i: number; far?: boolean };

const HOT = STOPS.findIndex((x) => x.id === 'wasted');
/** The ride rests after this many milliseconds without a touch. */
const REST = 45_000;

const PASSED = new Color();
export class Ride {
  private gl: WebGLRenderer;
  private scene = new Scene();
  private cam = new PerspectiveCamera(RIDE.fov, 1, 8, 9000);
  private W = 0;
  private H = 0;
  private G = 0;
  private total = 0;
  private flatTotal = 0;
  private stops: Stop[] = [];
  private items: Item[] = [];
  private byEl = new Map<Element, Item>();
  private track: Track | null = null;
  private trains = buildTrains(TRAINS);
  private nose = new Vector3();
  /** How far along the rails the train is. */
  private run = -1;
  private tell = buildTell();
  private go3 = buildTell();
  private edges: ReturnType<typeof buildEdges> | null = null;
  private sky = buildSky();
  private light = new Light(this.scene);
  private land: World | null = null;
  private atoms: Atoms | null = null;
  private landKey = '';
  /** The numbers changed while the page lay flat. */
  private stale = false;
  /** While the page folds: where it is scrolled to lying flat, and where standing up, so the same thing stays in front of you. */
  private pair: { flat: number; ride: number } | null = null;
  /** The track, the curb and the posts, cut into pieces along the road. */
  private pieces: Chunk[] = [];
  private film: Film;
  private mirror = new Mirror();
  private cable: Mesh | null = null;
  private far: Wheel3 | null = null;
  private shiny: Texture | null = null;
  private hourAt = 0;
  private painted = 0;
  private t = 1;
  private to = 1;
  private on = false;
  private open = 0;
  private raf = 0;
  private last = 0;
  private y = 0;
  /** How fast the picture is following the page's own scrolling. */
  private vy = 0;
  /** The columns under the pointer rise. */
  private mouse = new Vector2(9, 9);
  private push = new Spring(0, 0, 60, 13);
  private sway = { x: new Spring(0, 0, 60, 14), y: new Spring(0, 0, 60, 14) };
  private poses = poses(900, 900);
  private dpr = 1;
  private card: Item | null = null;
  private cardK = new Spring(0, 0, 80, 18);
  private cardPose: Pose | null = null;
  private cardY = 0;
  private off: (() => void)[] = [];
  private ray = new Raycaster();
  private hot: Hot | null = null;
  private slow = 0;
  private tick = 0;
  /** How long a picture takes lately, in milliseconds. */
  private late = 17;
  /** How often this browser asks for a picture, in milliseconds. A phone or laptop that saves its battery asks half as often. */
  private beat = 17;
  /** While this is a list, nothing is drawn and we only count how often the browser asks. */
  private rest: number[] | null = null;
  private rested = -1e9;
  private was = 17;
  /** When somebody last touched the page, how fast time runs in the ride (0 while it rests), and that time in seconds. */
  private seen = 0;
  private calm = 1;
  private clock = 0;
  /** The most dots for each step of the page that this computer keeps up with. */
  private most = window.devicePixelRatio;
  /** Seconds of smooth pictures before it tries more dots again. Each time that was too much, it waits twice as long. */
  private patience = 3;
  private smooth = 0;
  private bad = 0;
  private boom: Boom | null = null;
  private heat = new Spring(gateCell.get() ? 0 : 1, gateCell.get() ? 0 : 1, 26, 8);
  private soon: Promise<void> | null = null;
  private again = 0;
  private dead = false;
  private lastHot = '';
  /** How far along the "unroll the road" show is, 0 when it isn't running. */
  private bow = 0;
  private shadowY = -1;
  stats = { fps: 0, frames: 0, ms: 0 };
  constructor(
    private main: HTMLElement,
    private canvas: HTMLCanvasElement,
    private spacer: HTMLElement,
    private hour: (h: number) => void,
    private lost: () => void,
  ) {
    this.gl = new WebGLRenderer({
      canvas,
      // The picture is drawn into the film first (look.ts), and that has its own smooth edges.
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.gl.info.autoReset = false;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    // Asking the graphics chip for error messages makes it stop and wait, so only do that while building the site.
    this.gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
    this.shiny = this.scene.environment = studioLight(this.gl);
    this.scene.environmentIntensity = 0.42;
    this.film = new Film();
    this.scene.add(this.sky.mesh, ...this.trains.meshes, this.tell.mesh, this.go3.mesh);
    this.listen();
  }

  // ---------- measuring the page, and giving everything room ----------
  private place(el: HTMLElement) {
    const r = el.getBoundingClientRect(),
      m = this.main.getBoundingClientRect();
    // Browsers draw boxes and letters on whole screen dots, so use the same dots.
    const d = window.devicePixelRatio || 1,
      dot = (v: number) => Math.round(v * d) / d;
    return { x: dot(r.left - m.left), y: dot(r.top - m.top), w: r.width, h: r.height };
  }
  private clear() {
    for (const i of this.items) {
      this.scene.remove(i.group);
      toss(i.group);
      i.el.style.transform = i.el.style.zIndex = '';
      delete i.el.dataset.away;
    }
    for (const s of this.stops) {
      this.scene.remove(s.mesh);
      toss(s.mesh);
    }
    this.unworld();
    this.items = [];
    this.stops = [];
    this.byEl.clear();
  }
  measure() {
    for (const _ of this.building());
  }
  /** The same work in steps. Between two steps the page can answer a press, which matters most on a slow computer. */
  private *building(): Generator<void> {
    const old = new Map(this.items.map((i) => [i.el, i.pop])),
      W = document.documentElement.clientWidth,
      H = window.innerHeight;
    this.clear();
    this.W = W;
    this.H = H;
    const G = (this.G = unit(W, H));
    this.poses = poses(H, G);
    this.sky.fit(W, H);
    this.light.fit(G, W, this.slow > 0 || W < 600);
    this.dpr = Math.min(this.best(), this.most);
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(W, H, false);
    this.film.cheap = this.slow > 2;
    this.film.fit(Math.round(W * this.dpr), Math.round(H * this.dpr));
    this.mirror.fit(W, H);
    U.uEdge.value = W / 2;
    U.uUnit.value = G / 900;
    U.uWide.value = W / H;
    this.cam.aspect = W / H;
    this.cam.near = Math.max(6, G * 0.02);
    this.cam.far = H * 14;
    this.cam.updateProjectionMatrix();
    U.uFlat.value = G * RIDE.flat;
    U.uR.value = G * RIDE.radius;
    const box = this.main.getBoundingClientRect(),
      grid = gridCell.get().grid;
    for (const [n, el] of [...this.main.querySelectorAll<HTMLElement>('[data-stop]')].entries()) {
      const p = this.place(el),
        tone = GROUND[STOPS[n]!.ground],
        color = tone.road,
        mesh = new Mesh(
          new PlaneGeometry(W, 1, 1, n ? 90 : 260).rotateX(-Math.PI / 2),
          onRoad(matte(color), '', 'graphene', GRAPHENE, '', { haze: 0.9, f: STUDIO + GLASS }),
        );
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      const stop: Stop = { el, color, fy: p.y, fh: p.h, y0: 0, y1: 0, mesh, items: [], at: 0 };
      this.stops.push(stop);
      el.querySelectorAll<HTMLElement>('[data-stand]').forEach((e, k) => {
        if (!e.offsetWidth) return;
        const q = this.place(e),
          kind = e.dataset.stand as Kind,
          group = new Group(),
          grow = Number(e.dataset.grow) || (kind === 'word' ? 1.12 : 1.16);
        const it: Item = {
          el: e,
          kind,
          stop: n,
          row: e.dataset.row ? Number(e.dataset.row) : k,
          ...q,
          fcx: q.x + q.w / 2 - W / 2,
          ffoot: q.y + q.h,
          cx: 0,
          foot: 0,
          front: 0,
          lift: 0,
          out: 9,
          S: grow,
          lean: kind === 'word' ? RIDE.word : kind === 'wheel' || kind === 'meter' ? RIDE.wheel : RIDE.board,
          box: { w: e.offsetWidth, h: e.offsetHeight },
          pop: old.get(e) ?? 0,
          wait: 0,
          hover: new Spring(0, 0, 200, 20),
          group,
          body: null,
          word: null,
          lettering: null,
          wheel: null,
          meter: null,
          seen: true,
        };
        if (kind === 'word') {
          const L = readWord(e, box),
            cx = (L.x0 + L.x1) / 2;
          it.lettering = L;
          it.fcx = cx - W / 2;
          // Standing up, a title is one line, so it stays low. On a phone the window is too narrow for that.
          const one = W < 600 || L.base - L.top < L.size ? null : oneLine(L);
          it.w = one ? one.w : L.x1 - L.x0;
          it.h = one ? L.size * 0.8 : L.base - L.top;
          it.ffoot = L.base;
          it.word = buildWord(L, cx, tone, one?.at);
          group.add(it.word.group);
        } else if (kind === 'meter') {
          const k2 = q.w / METER.w;
          it.meter = buildMeter(this.shiny);
          it.meter.group.scale.setScalar(k2);
          group.add(it.meter.group);
          it.ffoot = q.y + q.h;
        } else if (kind === 'wheel') {
          const wk = e.dataset.wheel as WheelKind,
            k2 = q.w / WHEELS[wk].box;
          it.wheel = buildWheel(wk, grid, wk === 'hours' ? this.picked() : giveCell.get());
          it.wheel.group.scale.setScalar(k2);
          group.add(it.wheel.group);
          it.ffoot = q.y + WHEELS[wk].base * k2;
          it.h = (WHEELS[wk].base - WHEELS[wk].top) * k2;
        } else {
          group.add(hole(q.w, q.h));
          it.body = kind === 'card' ? easel(q.w, q.h) : rail(q.w, q.h);
          group.add(it.body);
        }
        // The sheet for the mirror is only for the mirror. Titles stand so high that in the road they'd only be a smudge.
        group.traverse((o) => {
          if (kind !== 'word' && o.layers.mask !== 2 && !o.userData.hole) o.layers.enable(1);
        });
        stop.items.push(it);
        this.items.push(it);
        this.byEl.set(e, it);
        this.scene.add(group);
      });
      yield;
    }
    this.room();
    this.flatTotal = this.main.offsetHeight;
    yield* this.worlding();
    if (this.on) this.spacer.style.height = `${this.total}px`;
  }
  private picked() {
    const p = pickedCell.get();
    return p >= 0 ? p : cabins(gridCell.get().grid.next24).find((c) => c.best)!.i;
  }
  private unworld(all = true) {
    const out: Object3D[] = [
      ...this.pieces.map((c) => c.o),
      ...(this.track ? [this.track.shine] : []),
      ...(this.edges ? [this.edges.hours] : []),
    ];
    this.pieces = [];
    if (this.far) out.push(this.far.group);
    if (this.cable) out.push(this.cable);
    if (this.boom) out.push(this.boom.group);
    if (all && this.land)
      out.push(...this.land.chunks.map((c) => c.o), ...this.land.turn.map((t) => t.o), this.land.air.mesh);
    if (all && this.atoms) out.push(this.atoms.group);
    for (const m of out) {
      this.scene.remove(m);
      toss(m);
    }
    this.track = this.edges = this.cable = this.far = this.boom = null;
    if (all) {
      this.land = this.atoms = null;
      this.landKey = '';
    }
  }
  /** Everything that follows the numbers. The land is only built again when the fuels change, because it is the big part. */
  private world() {
    for (const _ of this.worlding());
  }
  private *worlding(): Generator<void> {
    const { W, H, G } = this,
      grid = gridCell.get().grid,
      best = bestWindow(
        grid.next24.map((h) => h.grams),
        3,
      )!,
      key = JSON.stringify([W, H, Math.round(this.total), grid.now.mix]);
    this.unworld(key !== this.landKey);
    this.track = buildCoaster(grid, W, H, G, this.total, best);
    yield;
    this.edges = buildEdges(grid, W, H, G, this.total, this.track, (y) =>
      inkFor(
        STOPS[
          Math.max(
            0,
            this.stops.findIndex((s) => y < s.y1),
          )
        ]!.ground,
      ),
    );
    this.pieces = [...this.track.parts, ...this.edges.curb];
    this.scene.add(...this.pieces.map((c) => c.o), this.track.shine, this.edges.hours);
    const m = this.items.find((i) => i.meter);
    if (m) {
      this.cable = buildCable(W, H, G, this.total, m.cx + m.w * m.S * 0.3, m.foot);
      this.scene.add(this.cable);
    }
    const cards = this.stops[HOT]!.items.filter((i) => i.kind !== 'word');
    this.boom = buildBoom(
      W * (W < 600 ? 0.39 : 0.437),
      Math.max(...cards.map((i) => i.foot)) + 0.075 * G,
      G,
      gateCell.get(),
    );
    this.scene.add(mirrored(this.boom.group));
    U.uGateAt.value = Math.max(...cards.map((i) => i.foot)) + 0.075 * G;
    U.uOut.value = gateCell.get() ? 1 : 0;
    this.far = buildWheel('hours', grid, this.picked());
    this.scene.add(mirrored(this.far.group));
    if (key !== this.landKey) {
      yield;
      this.landKey = key;
      this.land = buildWorld(
        grid,
        W,
        H,
        G,
        this.total,
        this.track,
        this.stops.map((s, n) => ({
          id: STOPS[n]!.id,
          // On a phone the road after the wheel has a sentence.
          gap: W < 600 && s.items.some((i) => i.wheel) ? null : this.gap(s),
          y0: s.y0,
          y1: s.y1,
          top: Math.min(...s.items.map((i) => (i.kind === 'word' ? 1e9 : i.foot - i.h * i.S * Math.cos(i.lean)))),
          side: (s.items.find((i) => i.kind === 'word')?.cx ?? 0) > 0 ? 1 : -1,
        })),
      );
      this.scene.add(...this.land.chunks.map((c) => c.o), ...this.land.turn.map((t) => t.o), this.land.air.mesh);
      yield;
      this.atoms = new Atoms(this.lays(), U.uUnit.value);
      this.scene.add(this.atoms.group);
    }
  }
  /** Every bare stretch of road gets the sentence its stop has for it. */
  private lays() {
    const { W, G } = this,
      u = G / 900,
      slim = W < 600,
      out: Lay[] = [],
      far = (i: Item) => i.foot - i.h * i.S * (i.kind === 'word' ? 1 : Math.cos(i.lean));
    this.stops.forEach((s, n) => {
      const own = s.items.filter((i) => i.kind !== 'word').sort((a, b) => a.foot - b.foot),
        next = this.stops[n + 1]?.items ?? [];
      s.el.querySelectorAll<HTMLElement>('[data-lay]').forEach((el) => {
        const kind = el.dataset.lay,
          before = kind === 'after' ? own.at(-1) : slim ? own.find((i) => i.wheel) : own[0],
          then = kind === 'after' ? next : own.filter((i) => i.foot > (before?.foot ?? 1e9) + 1);
        if (!before || !then.length || !el.textContent) return;
        // It starts where the road has its new color, or half of it would be ink on ink.
        const a = kind === 'after' ? s.y1 + 0.02 * G : before.foot + 0.09 * G,
          b = kind === 'beside' && !slim ? then[0]!.foot : Math.min(...then.map(far)) - 0.03 * G,
          h = Math.min(b - a, 0.92 * G);
        if (h < 0.3 * G) return;
        const y = kind === 'beside' && !slim ? (a + b) / 2 : b - h / 2,
          ground = STOPS[this.stops.findLastIndex((x) => x.y0 < y)]!.ground,
          // The model of the next stop stands on one side, and the sentence lies on the other. Beside a card it gets the free side.
          card = then[0]!,
          free = card.cx - (card.w * card.S) / 2 + W * 0.42,
          side = slim || kind === 'mid' ? 0 : (next.find((i) => i.kind === 'word')?.cx ?? 0) > 0 ? 1 : -1,
          x = kind === 'beside' && !slim ? -W * 0.42 + (free - 0.03 * W) / 2 : side < 0 ? -W * 0.105 : side * W * 0.135;
        out.push({
          text: el.textContent,
          twice: !!el.querySelector('em'),
          next: kind === 'after' ? next.find((i) => i.kind === 'word')?.front : undefined,
          x,
          y,
          w: kind === 'beside' && !slim ? free - 0.05 * W : slim ? W * 0.8 : side ? W * 0.52 : W * 0.74,
          h,
          from: new Vector3(side && kind !== 'beside' ? -side * W * 0.31 : x, 150 * u, y),
          ink: inkFor(ground),
          hot: ground === 'ember' ? '#FFFFFF' : C.sun,
        });
      });
    });
    return out;
  }
  /**
   * The bare road between the first thing you read at a stop and the second, or null when they stand side by side. You can look through
   * the wheel, so there it is the road after the wheel.
   */
  private gap(s: Stop) {
    const row = s.items.filter((i) => i.kind !== 'word').sort((a, b) => a.foot - b.foot),
      n = row[1]?.kind === 'wheel' ? 1 : 0,
      [p, q] = [row[n], row[n + 1]];
    return p && q && q.foot > p.foot + 1 ? { a: p.foot, b: q.foot - q.h * q.S * Math.cos(q.lean) } : null;
  }
  /**
   * Moves things apart for the ride, so nothing standing hides what is behind it. The poster keeps its own, tighter layout.
   * A title stands right on the top edge of its card.
   */
  private room() {
    const { W, G, H } = this,
      done: Item[] = [],
      sees = (1.107 * G * W * 0.95) / H;
    let start = 0,
      last0 = 0;
    const meet = (a: Item, b: Item) => Math.abs(a.cx - b.cx) < (a.w * a.S + b.w * b.S) / 2 + 8;
    this.stops.forEach((s, n) => {
      // On a phone or an upright tablet everything is one column, and a wheel in front of the big word would hide it. So it comes second.
      if (W < 940) {
        const f = s.items.findIndex((i) => i.kind !== 'word');
        if (s.items[f]?.kind === 'wheel' && s.items[f + 1]) s.items.splice(f + 1, 0, ...s.items.splice(f, 1));
      }
      // On a short window the first sign would push the headline up behind the menu, so everything there gets smaller.
      if (!n && W >= 600) for (const i of s.items) if (i.kind !== 'meter') i.S *= clamp(H / 850, 0.68, 1);
      const rows: Item[][] = [],
        words = s.items.filter((i) => i.kind === 'word');
      for (const i of s.items)
        if (i.kind !== 'word') {
          const r = rows.at(-1),
            free =
              r &&
              r[0]!.row === i.row &&
              r.every((o) => o.fcx + o.w / 2 <= i.fcx - i.w / 2 + 1 || o.fcx - o.w / 2 >= i.fcx + i.w / 2 - 1);
          if (free) r.push(i);
          else rows.push([i]);
        }
      let last = -1e9;
      rows.forEach((row, k) => {
        const x0 = Math.min(...row.map((i) => i.fcx - i.w / 2)),
          x1 = Math.max(...row.map((i) => i.fcx + i.w / 2)),
          wide = Math.max(Math.abs(x0), Math.abs(x1)) * 2,
          room = Math.min(W * 0.965, sees);
        for (const i of row) {
          i.S = Math.min(
            i.S,
            row.length > 1 ? room / wide : room / i.w,
            ((i.kind === 'wheel' ? 0.56 : i.kind === 'meter' ? 0.58 : 0.48) * (W < 600 ? 1.09 : 1) * G) / i.h,
          );
          const lim = Math.max(0, room / 2 - (i.w * i.S) / 2);
          i.cx = clamp(i.fcx * Math.min(1.12, Math.max(1, i.S)), -lim, lim);
        }
        // Side by side they must not touch once they have grown.
        for (let j = 1; j < row.length; j++) {
          const o = [...row].sort((p, q) => p.cx - q.cx),
            l = o[j - 1]!,
            r = o[j]!,
            over = l.cx + (l.w * l.S) / 2 + 14 - (r.cx - (r.w * r.S) / 2);
          if (over > 0) {
            const f = (r.cx - l.cx - 14) / ((l.w * l.S + r.w * r.S) / 2);
            l.S *= f;
            r.S *= f;
          }
        }
        // Enough of its own road behind the big word, so light words never stand in front of a light road.
        let foot = Math.max(start + G * (k || !n ? 0.2 : W < 600 ? 0.42 : 0.52), last + G * 0.2);
        if (!k) for (const w of words) this.hang(w, row, G);
        // Where the ride stops for it, all of it has to stand well below the menu. If it doesn't fit there, the whole row gets smaller.
        for (let t = 0; t < 24; t++) {
          const all = k ? row : [...row, ...words],
            peak = Math.min(
              ...all.map((i) => {
                const q = this.reach(i);
                return sightY(0.15 * G + q.back - (i.kind === 'word' ? i.foot : 0), q.h, G, H);
              }),
            );
          if (peak >= this.line + (W < 600 ? 0 : 0.09 * H)) break;
          for (const i of row) i.S *= 0.975;
          if (row.length > 1) {
            const mid = row.reduce((a, i) => a + i.cx, 0) / row.length;
            for (const i of row) i.cx = mid + (i.cx - mid) * 0.985;
          }
          if (!k)
            for (const w of words) {
              w.S *= 0.975;
              this.hang(w, row, G);
            }
        }
        const tall = k ? row : [...row, ...words];
        for (const i of tall) {
          const back = hidden((i.lift + i.h * i.S * Math.sin(i.lean)) / Math.sin(i.lean), i.lean, G);
          for (const o of done)
            if (o.kind !== 'word' && meet(o, i))
              foot = Math.max(foot, o.foot + Math.min(back + (i.kind === 'word' ? -i.foot : 0), G * 1.12) + G * 0.04);
        }
        // Room for the sentence on the road, and for the next big word, which lies there before it gets up.
        const lay = k
          ? s.el.querySelector(W >= 600 ? '[data-lay="mid"]' : rows[k - 1]![0]!.wheel ? '[data-lay="beside"]' : 'none')
          : n && this.stops[n - 1]!.el.querySelector('[data-lay="after"]');
        if (lay)
          foot = Math.max(
            foot,
            last0 +
              G * (W < 600 ? 0.98 : 0.76) +
              (k
                ? Math.max(...row.map((i) => i.h * i.S * Math.cos(i.lean)))
                : Math.max(...words.map((w) => w.h * w.S - w.foot))),
          );
        last0 = foot;
        for (const i of row) i.foot = foot;
        if (!k) for (const w of words) w.foot = foot + w.foot;
        done.push(...row);
        last = foot;
      });
      s.y0 = start;
      s.y1 = last + G * 0.16;
      const at = rows[0]![0]!.foot;
      if (n === 0) {
        const shift = H - G * 0.13 - at;
        for (const i of s.items) i.foot += shift;
        last0 += shift;
        s.y0 = -6 * H;
        s.y1 = Math.max(H, s.y1 + shift);
      }
      start = s.y1;
      s.at = n === 0 ? 0 : Math.max(0, at + G * 0.15 - H);
    });
    for (const i of this.items)
      i.front =
        i.kind === 'word'
          ? Math.min(...this.stops[i.stop]!.items.filter((o) => o.kind !== 'word').map((o) => o.foot))
          : i.foot;
    for (const i of this.items) {
      const q = this.reach(i);
      i.out = (reaches(this.line, q.back, q.h, G, H) + i.foot - i.front) / G;
    }
    // A title goes when its cards go, and they go when it does. Neither stands there without the other.
    for (const s of this.stops) {
      const front = s.items.find((i) => i.kind === 'word')?.front,
        group = s.items.filter((i) => i.front === front && !i.meter),
        out = Math.min(...group.map((i) => i.out));
      for (const i of group) i.out = out;
    }
    this.stops.at(-1)!.y1 += G * 0.1;
    this.total = this.stops.at(-1)!.y1;
  }
  /** Puts a title right on the top edge of the card in front of it. Phones get a margin beside the letters. */
  private hang(w: Item, row: Item[], G: number) {
    const slim = this.W < 600 ? 0.89 : 1,
      sees = Math.min(this.W * 0.94, (1.22 * G * this.W * 0.93) / this.H) * slim,
      left = w.lettering!.x0 - this.W / 2,
      // Cards grow on the ride, so a title that starts where its card starts has to move along with that edge.
      mate = row.find((o) => Math.abs(o.fcx - o.w / 2 - left) < 12),
      size = w.lettering!.size;
    // A title that is much wider than its card looks like it belongs to the card beside it.
    w.S = Math.min(
      w.S,
      sees / w.w,
      (0.105 * G) / size,
      mate && row.length > 1 ? (mate.w * mate.S * (row.some((o) => o.meter) ? 1.05 : 1.22)) / w.w : 9,
    );
    const lim = Math.max(0, sees / 2 - (w.w * w.S) / 2);
    w.cx = clamp(mate ? mate.cx - (mate.w * mate.S) / 2 + (w.w * w.S) / 2 : w.fcx, -lim, lim);
    const under = row.filter(
      (o) => Math.abs(o.cx - w.cx) < (o.w * o.S + w.w * w.S) / 2 - 12 && o.kind !== 'wheel' && o.kind !== 'meter',
    );
    let top = 0,
      back = 0;
    for (const o of under) {
      // The frame round a board is a little taller than the board.
      top = Math.max(top, (o.h + (o.kind === 'sign' ? 24 : 12)) * o.S * Math.sin(o.lean));
      back = Math.max(back, o.h * o.S * Math.cos(o.lean));
    }
    const low = /[gpy]/.test(w.el.textContent ?? '') ? 0.2 : 0;
    w.lift = top + size * w.S * low + G * 0.004;
    w.foot = -(back + size * w.S * 0.2 + G * 0.01);
  }
  /** How high something reaches above the road and how far behind its own foot, standing up. */
  private reach(i: Item) {
    const tall = i.h * i.S + (i.kind === 'word' ? 0 : 10);
    return { h: i.lift + tall * Math.sin(i.lean), back: tall * Math.cos(i.lean) };
  }
  /** What you read lies down before it gets higher in the window than this, in dots. The top fifth stays open: only the road and the
   * sky are there. */
  private get line() {
    return this.W < 600 ? Math.max(84, this.H * 0.2) : Math.max(96, this.H * 0.215);
  }
  private flatFrom(y: number) {
    const p = y + this.H * 0.5;
    for (const s of this.stops)
      if (p <= s.y1 || s === this.stops.at(-1)) {
        const a = Math.max(0, s.y0),
          k = clamp((p - a) / (s.y1 - a));
        return Math.round(clamp(s.fy + k * s.fh - this.H * 0.5, 0, Math.max(0, this.flatTotal - this.H)));
      }
    return 0;
  }

  // ---------- in and out ----------
  /** `opening` builds straight into the riding pose and lets everything stand up. */
  async enter(opening: boolean, atOnce = false) {
    if (this.on || this.dead) return;
    const y = window.scrollY;
    // The world is kept while the page lies flat, so standing up again starts at once.
    const kept = this.kept();
    if (!kept) await this.prepare();
    if (this.dead || this.on) return;
    if (!atOnce && !kept) {
      // The graphics chip prepares its programs in the background, and the drawn first picture stays until it's done.
      // They depend on where the picture goes, so the film has to be in place first. Otherwise every program gets built twice.
      this.gl.setRenderTarget(this.film.target);
      const ready = this.gl.compileAsync(this.scene, this.cam);
      this.gl.setRenderTarget(null);
      await ready.catch(() => {});
      // While 3D was loading, the person may have chosen the flat page.
      if (this.dead || this.on || (opening && document.documentElement.dataset.view === 'flat')) return;
      if (!this.kept()) await this.prepare();
      if (this.dead || this.on) return;
    }
    this.on = true;
    this.t = opening ? 1 : 0;
    this.to = 1;
    this.open = opening ? 0 : 1;
    this.y = opening ? y : this.across(y);
    this.pair = opening ? null : { flat: y, ride: this.y };
    const order = [...this.items]
      .sort((a, b) => b.foot - a.foot)
      .filter((i) => this.y + this.H - i.foot > -0.05 * this.G && this.y + this.H - i.foot < 3 * this.G);
    for (const i of this.items) {
      i.pop = opening ? 0 : this.goal(i, this.y + this.H);
      i.wait = 0;
    }
    order.forEach((i, k) => {
      i.wait = opening ? 0.08 + k * 0.11 : 0;
    });
    document.documentElement.dataset.view = 'ride';
    this.spacer.style.height = `${this.total}px`;
    window.scrollTo({ top: this.y, behavior: 'instant' });
    this.y = window.scrollY;
    if (this.pair) this.pair.ride = this.y;
    viewCell.set('ride');
    this.draw(0);
    this.wake();
  }
  /** Builds the world a step at a time. Whoever asks while it's being built waits for the same one. */
  private prepare() {
    return (this.soon ??= (async () => {
      const rest = () => new Promise((r) => setTimeout(r));
      await cutLetters([...this.main.querySelectorAll('.word')].map((e) => e.textContent));
      // New numbers or another window size can arrive halfway. Then it's built once more, so nobody rides through old hours.
      for (let n = 0; n < 3 && !this.dead && !this.kept(); n++) {
        this.stale = false;
        let t = performance.now();
        for (const _ of this.building()) {
          if (performance.now() - t < 12) continue;
          await rest();
          if (this.dead) return;
          t = performance.now();
        }
      }
    })().finally(() => (this.soon = null)));
  }
  private kept() {
    return (
      !!this.land &&
      !this.stale &&
      this.W === document.documentElement.clientWidth &&
      this.H === window.innerHeight &&
      Math.abs(this.flatTotal - this.main.offsetHeight) < 2 &&
      this.items.every((i) => i.el.offsetWidth === i.box.w && i.el.offsetHeight === i.box.h)
    );
  }
  /** From a place on the flat page to the same thing on the road: whatever is in the middle of the window stays in front of you. */
  private across(y: number) {
    if (y < this.H * 0.25) return 0;
    const mid = y + this.H * 0.5,
      far = (i: Item) => Math.max(0, Math.abs(mid - (i.ffoot - i.h / 2)) - i.h / 2),
      i = this.items.filter((o) => o.kind !== 'word').reduce((a, b) => (far(b) < far(a) ? b : a));
    return clamp(i.foot + 0.15 * this.G - this.H, 0, this.total - this.H);
  }
  private back(y: number) {
    if (y < this.H * 0.12) return 0;
    const at = y + this.H - 0.15 * this.G,
      i = this.items
        .filter((o) => o.kind !== 'word')
        .reduce((a, b) => (Math.abs(b.foot - at) < Math.abs(a.foot - at) ? b : a)),
      top = this.stops[i.stop]!.fy,
      first = i.ffoot - top < this.H * 1.1;
    return Math.round(clamp(first ? top : i.ffoot - i.h / 2 - this.H / 2, 0, Math.max(0, this.flatTotal - this.H)));
  }
  exit() {
    if (!this.on) return;
    const y = this.pair?.flat ?? this.back(window.scrollY);
    this.pair = null;
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.card = null;
    this.cardK.x = this.cardK.to = 0;
    for (const i of this.items) {
      i.el.style.transform = i.el.style.zIndex = '';
      delete i.el.dataset.away;
    }
    document.documentElement.dataset.view = 'flat';
    this.spacer.style.height = '';
    window.scrollTo({ top: y, behavior: 'instant' });
    spin.held = false;
    viewCell.set('flat');
    delete document.documentElement.dataset.card;
    document.documentElement.style.cursor = '';
  }
  toggle() {
    if (!this.on) {
      store.set('cs-view', 'ride');
      return this.enter(false);
    }
    this.to = this.to ? 0 : 1;
    if (!this.to && !this.pair) this.pair = { flat: this.back(this.y), ride: window.scrollY };
    store.set('cs-view', this.to ? 'ride' : 'flat');
    this.drop();
    this.wake();
  }
  destroy() {
    this.exit();
    this.dead = true;
    restCell.set(false);
    spin.calm = 1;
    this.off.forEach((f) => f());
    this.clear();
    this.film.dispose();
    this.gl.dispose();
    // Hand it back now. A browser keeps about 16 of these, and after that it shuts down the oldest one by itself.
    this.gl.forceContextLoss();
    rideDo.go = rideDo.toggle = rideDo.heat = rideDo.fold = rideDo.see = null;
  }
  go(id: string) {
    const s = this.stops.find((x) => x.el.id === id);
    if (!s) return;
    window.scrollTo({ top: this.on ? s.at : s.fy, behavior: stillPlease() ? 'instant' : 'smooth' });
  }

  private listen() {
    const add = (t: EventTarget, n: string, f: (e: never) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(n, f as EventListener, o);
      this.off.push(() => t.removeEventListener(n, f as EventListener, o));
    };
    rideDo.go = (id) => this.go(id);
    rideDo.toggle = () => this.toggle();
    rideDo.see = (el) => {
      const i = this.on && this.byEl.get(el);
      if (!i) return false;
      const s = window.scrollY + this.H - i.foot;
      if (s < 0.05 * this.G || s > 0.9 * this.G)
        window.scrollTo({
          top: Math.max(0, i.foot + 0.16 * this.G - this.H),
          behavior: stillPlease() ? 'instant' : 'smooth',
        });
      return true;
    };
    rideDo.fold = () => {
      if (this.on && this.t === 1 && this.bow === 0) this.bow = 0.0001;
    };
    rideDo.heat = (v) => {
      this.heat.to = v;
    };
    this.off.push(
      gridCell.on(() => {
        if (this.on) {
          this.world();
          this.rewheel('hours');
          this.wake();
        } else this.stale = true;
      }),
      pickedCell.on(() => {
        if (!this.on) this.stale = true;
        this.rewheel('hours');
        this.refar();
      }),
      giveCell.on(() => {
        if (!this.on) this.stale = true;
        this.rewheel('give');
      }),
    );
    for (const n of ['pointermove', 'pointerdown', 'click', 'wheel', 'touchstart', 'scroll', 'keydown', 'focusin'])
      add(window, n, () => this.wake(), { passive: true, capture: true });
    add(window, 'resize', () => {
      if (
        window.innerWidth === this.W &&
        Math.abs(window.innerHeight - this.H) < 130 &&
        matchMedia('(pointer:coarse)').matches
      )
        return;
      this.later();
    });
    const ro = new ResizeObserver(() => {
      // It also reports every box once at the start. Building the world twice would be exactly the waste this site is about.
      if (this.items.some((i) => Math.abs(i.el.offsetWidth - i.box.w) > 1 || Math.abs(i.el.offsetHeight - i.box.h) > 1))
        this.later();
    });
    this.main.querySelectorAll('[data-stand]').forEach((e) => ro.observe(e));
    this.off.push(() => ro.disconnect());
    // The graphics chip can take the picture away: a sleeping laptop, a full phone, a new driver.
    add(this.canvas, 'webglcontextlost', () => this.lost());
    add(document, 'visibilitychange', () => {
      if (document.hidden) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      } else this.wake();
    });
    add(
      window,
      'pointermove',
      (e: PointerEvent) => {
        if (!this.on || e.pointerType === 'touch') return;
        this.sway.x.to = (e.clientX / this.W - 0.5) * 44;
        this.sway.y.to = (0.5 - e.clientY / this.H) * 22;
        const el = (e.target as Element).closest?.('[data-stand="card"]');
        for (const i of this.items) if (i.kind === 'card') i.hover.to = i.el === el && !this.card ? 1 : 0;
        this.point(e);
      },
      { passive: true },
    );
    let down = { x: 0, y: 0 };
    add(window, 'pointerdown', (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
    });
    // Before any link hears it: a press on a cabin isn't for the card behind it. And a link too small to read on a card you passed was
    // hardly meant, so the card comes to you first.
    add(
      window,
      'click',
      (e: MouseEvent) => {
        const el = e.target as Element,
          it = this.on && !this.card && e.detail && this.byEl.get(el.closest?.('[data-stand="card"]') as Element);
        if (!it) return;
        const c = this.under(e.clientX, e.clientY, el),
          tiny = this.size(it) < 0.34 && !!el.closest(BUTTONS);
        if (!c && !tiny) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!c) this.lift(it);
        else if (c.kind === 'lever') pull();
        else this.pick(c.kind, c.i);
      },
      { capture: true },
    );
    add(window, 'click', (e: MouseEvent) => {
      if (!this.on || !e.detail || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const el = e.target as Element;
      if (el.closest?.('header,dialog,[data-flat]')) return;
      const c = this.under(e.clientX, e.clientY, el);
      if (c) {
        if (c.kind === 'lever') pull();
        else {
          this.pick(c.kind, c.i);
          if (c.far) this.go('clean');
        }
        return;
      }
      if (el.closest?.(BUTTONS) || !window.getSelection()?.isCollapsed) return;
      if (this.card) {
        this.drop();
        return;
      }
      const it = this.byEl.get(el.closest?.('[data-stand="card"]') as Element);
      if (it) this.lift(it);
      else if (!el.closest?.('[data-stand="sign"]') && !stillPlease()) {
        // The road is level near you, so the place under the pointer is where its ray meets the ground.
        this.ray.setFromCamera(new Vector2((e.clientX / this.W) * 2 - 1, 1 - (e.clientY / this.H) * 2), this.cam);
        const { origin: o, direction: d } = this.ray.ray,
          t = -o.y / d.y;
        if (t > 0) this.atoms?.ring(o.x + d.x * t, U.uNear.value + o.z + d.z * t);
      }
    });
    add(window, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.card && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        this.drop();
      }
    });
    add(this.main, 'focusin', (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!this.on) return;
      // Somebody moved on to something else, so the card they were reading goes back to its place.
      if (this.card && !this.card.el.contains(el)) this.drop();
      if (!el.matches(':focus-visible')) return;
      const it = this.byEl.get(el.closest('[data-stand]') as Element);
      if (!it) return;
      const s = window.scrollY + this.H - it.foot;
      if (s < 0.08 * this.G || s > 0.95 * this.G)
        window.scrollTo({ top: Math.max(0, it.foot + 0.24 * this.G - this.H), behavior: 'smooth' });
    });
  }
  private later() {
    window.clearTimeout(this.again);
    this.again = window.setTimeout(() => {
      if (this.on) {
        const at = this.stops.findIndex((s) => s.el.id === stopCell.get()),
          W = this.W,
          off = at >= 0 ? window.scrollY - this.stops[at]!.at : 0;
        keep();
        this.measure();
        if (W !== this.W && at > 0) window.scrollTo({ top: this.stops[at]!.at + off, behavior: 'instant' });
        this.draw(0);
        this.gl.setRenderTarget(this.film.target);
        this.gl.compile(this.scene, this.cam);
        this.gl.setRenderTarget(null);
        letGo();
      }
    }, 140);
  }
  private rewheel(kind: WheelKind) {
    if (!this.on) return;
    const i = this.items.find((x) => x.wheel?.kind === kind);
    if (!i?.wheel) return;
    const k = i.wheel.group.scale.x;
    i.group.remove(i.wheel.group);
    toss(i.wheel.group);
    i.wheel = buildWheel(kind, gridCell.get().grid, kind === 'hours' ? this.picked() : giveCell.get());
    i.wheel.group.scale.setScalar(k);
    i.group.add(i.wheel.group);
  }
  private refar() {
    if (!this.on || !this.far) return;
    this.scene.remove(this.far.group);
    toss(this.far.group);
    this.far = buildWheel('hours', gridCell.get().grid, this.picked());
    this.scene.add(mirrored(this.far.group));
  }
  private pick(kind: WheelKind, i: number) {
    (kind === 'hours' ? pickedCell : giveCell).set(i);
  }
  /** How big a card looks from here. At 1 it's as big as on the flat page. */
  private size(i: Item) {
    return (
      (i.group.scale.x * this.cam.projectionMatrix.elements[5]! * this.H) /
      2 /
      i.group.position.distanceTo(this.cam.position)
    );
  }
  private under(x: number, y: number, el: Element): Hot | null {
    if (el.closest?.('[data-stand="sign"],header,[data-flat]')) return null;
    // The page thinks every card is on top. A wheel or a lever that stands nearer than the card really covers it.
    const card = el.closest?.('[data-stand="card"]'),
      back = card ? (this.byEl.get(card)?.foot ?? Infinity) : -Infinity;
    this.ray.setFromCamera(new Vector2((x / this.W) * 2 - 1, 1 - (y / this.H) * 2), this.cam);
    const cab = (w: Wheel3) =>
      this.ray.intersectObjects(w.cabs as Object3D[], true).find((q) => q.object.userData.cab != null)?.object.userData
        .cab as number | undefined;
    for (const i of this.items) {
      if (!i.seen || i.foot <= back) continue;
      if (i.meter && this.ray.intersectObjects(i.meter.hit, true).length) return { kind: 'lever', i: 0 };
      const h = i.wheel && cab(i.wheel);
      if (h != null) return { kind: i.wheel!.kind, i: h };
    }
    const h = !card && this.far?.group.visible ? cab(this.far) : undefined;
    return h == null ? null : { kind: 'hours', i: h, far: true };
  }
  private point(e: PointerEvent) {
    this.hot = this.under(e.clientX, e.clientY, e.target as Element);
    this.mouse.set((e.clientX / this.W) * 2 - 1, 1 - (e.clientY / this.H) * 2);
    this.push.to = (e.target as Element).closest?.('[data-stand="card"],[data-stand="sign"],header') ? 0 : 1;
    spin.held = !!this.hot && this.hot.kind !== 'lever';
    const el = e.target as Element,
      card = !this.card && el.closest?.('[data-stand="card"]') && !el.closest?.(BUTTONS);
    const c = this.hot ? 'pointer' : card ? 'zoom-in' : '';
    if (c !== this.lastHot) {
      this.lastHot = c;
      document.documentElement.style.cursor = c;
    }
  }

  /** Flies the camera in until one card fills most of the screen. */
  private lift(i: Item) {
    this.card = i;
    this.cardY = window.scrollY;
    const th = tip(i.foot) + i.lean,
      up = new Vector3(0, Math.sin(th), -Math.cos(th)),
      n = new Vector3(0, Math.cos(th), Math.sin(th)),
      w = i.w * i.S,
      h = i.h * i.S,
      c = bend(i.cx, 0, i.foot).addScaledVector(up, h / 2);
    const d = Math.max(h / 0.76, (w / 0.86) * (this.H / this.W)) / 2 / Math.tan((RIDE.fov * Math.PI) / 360);
    this.cardPose = look(c.clone().addScaledVector(n, d), c, up);
    this.cardK.to = 1;
    document.documentElement.dataset.card = '';
    for (const x of this.items) x.hover.to = 0;
    this.wake();
  }
  private drop() {
    if (!this.card) return;
    this.card = null;
    this.cardK.to = 0;
    delete document.documentElement.dataset.card;
  }

  // ---------- every frame ----------
  wake() {
    if (this.on && !this.raf && !document.hidden) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.loop);
    }
    this.seen = performance.now();
    restCell.set(false);
  }
  private loop = (now: number) => {
    this.raf = 0;
    if (!this.on) return;
    const raw = this.last ? now - this.last : 16,
      dt = Math.min(0.05, raw / 1000);
    this.last = now;
    if (this.rest) {
      // The first few still wait for pictures from before.
      if (this.rest.push(raw) > 6) {
        this.beat = clamp(this.rest.slice(3).sort((x, y) => x - y)[1]!, 17, 51);
        this.rest = null;
        this.rested = now;
        this.late = this.beat;
        if (this.was > this.beat * 1.22) this.less();
      }
      this.raf = requestAnimationFrame(this.loop);
      return;
    }
    this.stats.fps = this.stats.fps ? this.stats.fps * 0.95 + (1000 / raw) * 0.05 : 60;
    this.stats.frames++;
    if (this.t !== this.to) {
      this.t = this.to > this.t ? Math.min(this.to, this.t + dt / 1.1) : Math.max(this.to, this.t - dt / 1.1);
      if (this.t === 0) {
        this.exit();
        return;
      }
    }
    if (this.t === 1) this.pair = null;
    // A page about computers that work for nothing shouldn't draw for nobody. It glides to a stop, and any touch wakes it.
    if (this.t !== this.to || this.bow || this.vy || leverCell.get() === 'on') this.seen = now;
    this.calm = now - this.seen > REST ? Math.max(0, this.calm - dt / 2) : Math.min(1, this.calm + dt / 0.3);
    this.clock += dt * this.calm;
    spin.calm = this.calm;
    const a = performance.now();
    this.draw(dt);
    const took = performance.now() - a;
    this.stats.ms = this.stats.ms * 0.95 + took * 0.05;
    busy(took);
    read(now);
    this.pace(raw);
    if (this.calm) this.raf = requestAnimationFrame(this.loop);
    else restCell.set(true);
  };
  /**
   * Smooth comes first. When pictures arrive late for about half a second, it draws fewer dots, one small step at a time, so you don't see
   * the change. After that it leaves out the shadows, and if even that isn't enough, it gives the flat page back.
   */
  private pace(ms: number) {
    // One long break is another program or a tab that was away, not a slow computer.
    if (ms > 200 || this.stats.frames < 40) return;
    this.late += (Math.min(ms, 60) - this.late) * 0.05;
    this.tick++;
    // It asks more often again, so the battery is charging.
    if (this.late < this.beat * 0.8) this.beat = Math.max(17, this.late);
    this.smooth = this.late < this.beat * 1.1 ? this.smooth + ms / 1000 : 0;
    // Only slowness without a break takes the ride away, not a few slow moments spread over a long visit.
    if (this.smooth > 1.5) this.bad = 0;
    if (this.smooth > this.patience && (this.light.cheap || this.dpr < this.best())) {
      this.more();
      return;
    }
    if (this.late < this.beat * 1.22 || this.tick < 34) return;
    this.tick = 0;
    this.was = this.late;
    this.late = this.beat;
    // Slow, or only asked less often? Draw nothing for a few frames and see. Saving the battery is no reason to make the ride ugly.
    if (performance.now() - this.rested > 6000) {
      this.rest = [];
      return;
    }
    this.less();
  }
  /** Drawing more dots than the screen has was too much once, so it isn't tried again. */
  private plain = false;
  /** As sharp as this screen can show. Only a very big window gets a little less, because the dots go up with its size.
   * An ordinary monitor has few dots, so edges look like stairs. There it may draw half as many again each way and shrink the picture,
   * but it starts without that, and only goes there when the pictures keep coming smoothly. */
  private best() {
    return Math.min(
      Math.max(this.plain ? 1 : 1.5, window.devicePixelRatio),
      Math.max(1, Math.min(2, Math.sqrt(7.5e6 / (this.W * this.H)))),
    );
  }
  /** After a slow spell, such as a nearly empty battery, everything comes back step by step. */
  private more() {
    this.smooth = 0;
    if (this.light.cheap) {
      this.slow = 0;
      this.light.cheap = this.film.cheap = false;
      this.film.fit(Math.round(this.W * this.dpr), Math.round(this.H * this.dpr));
    } else {
      this.most = this.dpr = Math.min(this.best(), this.dpr + 0.25);
      this.gl.setPixelRatio(this.dpr);
      this.gl.setSize(this.W, this.H, false);
      this.film.fit(Math.round(this.W * this.dpr), Math.round(this.H * this.dpr));
    }
  }
  private less() {
    this.smooth = 0;
    this.patience = Math.min(120, this.patience * 2);
    if (this.dpr > window.devicePixelRatio) this.plain = true;
    if (this.dpr > 1) {
      this.most = this.dpr = Math.max(1, this.dpr - 0.25);
      this.gl.setPixelRatio(this.dpr);
      this.gl.setSize(this.W, this.H, false);
      this.film.fit(Math.round(this.W * this.dpr), Math.round(this.H * this.dpr));
    } else if (!this.light.cheap) {
      this.slow = 3;
      this.light.cheap = this.film.cheap = true;
      this.film.fit(this.W, this.H);
    } else if (++this.bad > 8 && !store.get('cs-view') && !location.search.includes('keep')) {
      this.to = 0;
      whyCell.set('The ride was slow on this computer, so this is the flat view.');
    }
  }

  private A = new Matrix4();
  private B = new Matrix4();
  private v = new Vector3();
  draw(dt: number) {
    const { H, G, cam } = this,
      e = this.unrolled(dt) * ease(clamp(this.t));
    this.glide(dt, e);
    if (this.card && Math.abs(window.scrollY - this.cardY) > 24) this.drop();
    U.uBend.value = e;
    U.uNear.value = lerp(this.pair ? this.pair.flat + this.y - this.pair.ride : this.flatFrom(this.y), this.y, e) + H;
    this.open = Math.min(1, this.open + dt / 1.5);
    const { flat: p0, ride: p1 } = this.poses,
      sx = this.sway.x.step(dt),
      sy = this.sway.y.step(dt);
    void sx;
    void sy;
    cam.position.lerpVectors(p0.p, p1.p, e);
    cam.quaternion.slerpQuaternions(p0.q, p1.q, e);
    this.cardK.step(dt);
    const k = ease(clamp(this.cardK.x));
    if (k > 0 && this.cardPose) {
      cam.position.lerp(this.cardPose.p, k);
      cam.quaternion.slerp(this.cardPose.q, k);
    }
    if (!stillPlease()) {
      cam.position.x += this.sway.x.x * e * (1 - k);
      cam.position.y += this.sway.y.x * e * (1 - k);
    }
    cam.updateMatrixWorld();
    const near = U.uNear.value,
      // The menu moves on when the last cards lie down and the next title stands, not when the next ground comes into view.
      here = this.stops.findLast((s) => s.at < this.y + G * 0.35)?.el.id ?? 'start';
    stopCell.set(here);
    for (const s of this.stops) {
      const first = s === this.stops[0],
        a = lerp(first ? -6 * H : s.fy, s.y0, e),
        b = lerp(s.fy + s.fh, s.y1, e);
      s.mesh.position.z = (a + b) / 2;
      s.mesh.scale.z = b - a;
      s.mesh.visible = near - b < 6 * H && near - a > -H;
    }
    const all = clamp((this.open - 0.35) / 0.65),
      pop = e < 1 ? clamp((e - 0.3) / 0.7) : stand(all);
    const now = this.clock,
      still = stillPlease();
    if (!still) U.uTime.value = now % 3600;
    U.uLoad.value = meter.load;
    this.light.step(gridCell.get().grid, made.hour >= 0 ? made.hour : this.hourAt, e, dt, still);
    U.uPop.value = e < 1 ? pop : all;
    const up = Math.max(0.004, pop);
    // From here you never see further than about three screens up the road, so nothing beyond that is drawn.
    const far = (e < 1 ? 5.6 : 3.4) * G,
      show = (c: Chunk, ok: boolean) => {
        c.o.visible = ok && near - c.y1 < far && near - c.y0 > -0.5 * G;
      };
    for (const c of this.pieces) {
      show(c, e > 0.02 && pop > 0.005);
      c.o.scale.y = up;
    }
    for (const m of [this.track!.shine, this.edges!.hours]) {
      m.scale.y = up;
      m.visible = pop > 0.01 && e > 0.02;
    }
    if (this.cable) this.cable.visible = pop > 0.4;
    for (const c of this.land!.chunks) {
      show(c, e > 0.02);
      if (!c.o.userData.rises) c.o.scale.y = Math.max(0.004, Math.min(1, pop));
      // The shadow camera can't see further than this, so nothing beyond it needs to be drawn twice.
      if (c.casts) c.o.castShadow = near - c.y1 < 2.75 * G;
    }
    const g24 = gridCell.get().grid.next24,
      hourly = g24[clamp(Math.round(made.hour >= 0 ? made.hour : this.hourAt), 0, 23)]!.grams;
    this.land!.air.mesh.visible = e > 0.05;
    this.land!.air.step(near, hourly, pop * clamp((e - 0.4) / 0.6), still ? 0 : now, dt, this.blocks);
    (U.uMouse.value as Vector2).lerp(this.mouse, still ? 1 : Math.min(1, dt * 9));
    U.uLift.value = (this.push.step(dt), still || this.card ? 0 : this.push.x * e);
    (U.uCam.value as Matrix4).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    for (const t of this.land!.turn) {
      const s = near - t.y;
      t.o.visible = e > 0.05 && s > -0.5 * G && s < far;
      if (!t.o.visible) continue;
      const r = riseAt(t.x, t.y);
      bend(t.x, t.h * r, t.y, t.o.position);
      t.o.rotation.x = tip(t.y);
      t.o.scale.y = t.o.scale.x * Math.max(0.01, r * sunk(tip(t.y)));
      if (!still) t.spin(t.o as Group, now, dt, meter.load);
      const sign = t.o.userData.sign ? t.o : (t.o.userData.name as Object3D | undefined);
      if (!sign) continue;
      // The one under a model isn't placed anew for every picture, so it gets its full height back here.
      if (sign !== t.o) sign.scale.y = sign.scale.x;
      sign.updateWorldMatrix(true, false);
      this.signs.push(sign);
    }
    this.untangle(still ? 1 : 1 - Math.exp(-dt * 9));
    this.atoms!.step(
      near,
      G,
      e,
      clamp(this.open * 1.4 - 0.4),
      this.film.target.height,
      this.v
        .copy(this.light.sun.position)
        .sub(this.light.sun.target.position)
        .normalize()
        .transformDirection(cam.matrixWorldInverse),
      still,
      dt,
      this.W < 600,
    );
    this.heat.step(dt);
    U.uGate.value = 1 - clamp(this.heat.x);
    // The arms land first. Then the dark runs from them over the whole land, and every column hops as it passes.
    const shut = gateCell.get();
    this.shut = shut ? this.shut + dt : 0;
    if (still) U.uOut.value = shut ? 1 : 0;
    else if (!shut || this.shut > 0.32) U.uOut.value = clamp(U.uOut.value + ((shut ? 1 : -1) * dt) / 2.4);
    for (const i of this.items) this.raise(i, e, dt, near);
    this.backdrop(e, near, dt);
    this.boom!.step(gateCell.get(), dt, clamp((e - 0.5) / 0.5) * this.open);
    this.ride(e, pop, dt);
    this.paintSky(now);
    this.wire(made.bones);
    // While nothing scrolls, shadows only have to follow the train and the wheel, and every other picture is enough for that.
    this.gl.shadowMap.needsUpdate =
      !this.light.cheap && (this.y !== this.shadowY || e < 1 || this.open < 1 || !(this.stats.frames & 1));
    this.shadowY = this.y;
    this.gl.info.reset();
    this.mirror.draw(this.gl, this.scene, cam, this.film.cheap || made.bones ? 0 : e);
    this.film.draw(this.gl, this.scene, cam, made.bones ? 0 : e, now, G);
    if (here === 'made' && !this.boned && this.stats.frames % 30 === 0) {
      const r = this.gl.info.render;
      factsCell.set({ triangles: r.triangles, calls: r.calls, ms: this.stats.ms });
    }
    this.carry();
  }
  /**
   * A mouse wheel scrolls in jumps. The picture follows it like something with weight: it never overshoots, and its speed never jumps.
   * The page itself still scrolls the browser's own way.
   */
  private glide(dt: number, e: number) {
    const to = window.scrollY,
      x = this.y - to;
    if (!dt || e < 1 || stillPlease() || Math.abs(x) > 2.5 * this.H || (Math.abs(x) < 0.05 && Math.abs(this.vy) < 2)) {
      this.y = to;
      this.vy = 0;
      return;
    }
    const w = 19,
      c = this.vy + w * x,
      k = Math.exp(-w * dt);
    this.y = to + (x + c * dt) * k;
    this.vy = (this.vy - w * c * dt) * k;
  }
  /** Flat for a second in the middle, and rolled up at both ends. */
  private unrolled(dt: number) {
    if (!this.bow) return 1;
    this.bow += dt / 5.2;
    if (this.bow >= 1) {
      this.bow = 0;
      return 1;
    }
    return 1 - ease(clamp(Math.min(this.bow, 1 - this.bow) / 0.36));
  }
  /** Seconds since the gate was shut. */
  private shut = 0;
  private signs: Object3D[] = [];
  /** Two signs beside the road can end up on the same spot of the screen. Then the nearer one stays and the other folds away. A sign
   * that would be cut by the side of the window, or lie under the dots there, folds away too. */
  private untangle(k: number) {
    const shown: [number, number, number, number][] = [],
      cam = this.cam.position,
      covers = this.covers(),
      left = -this.W / 2 + (this.W < 900 ? 4 : 46),
      right = this.W / 2 - 4;
    this.names.length = 0;
    const far = new Map(this.signs.map((o) => [o, this.v.setFromMatrixPosition(o.matrixWorld).distanceToSquared(cam)]));
    this.signs.sort((a, b) => far.get(a)! - far.get(b)!);
    for (const o of this.signs) {
      const [w, h, up] = o.userData.sign as [number, number, number],
        size = o.matrixWorld.getMaxScaleOnAxis(),
        v = this.v.set(0, up, 0).applyMatrix4(o.matrixWorld);
      const away = v.distanceTo(cam),
        px = (size * this.cam.projectionMatrix.elements[5]! * this.H) / 2 / away;
      v.project(this.cam);
      const x = (v.x * this.W) / 2,
        y = (v.y * this.H) / 2,
        over = covers.filter(
          ([a, b, c, d, far]) => far < away && Math.abs(x - a) < w * px + c && Math.abs(y - b) < h * px + d,
        ),
        high = y > this.H / 2 - 0.2 * this.H,
        free =
          !over.length &&
          !high &&
          x - w * px > left &&
          x + w * px < right &&
          !shown.some(([a, b, c, d]) => Math.abs(x - a) < w * px + c + 4 && Math.abs(y - b) < h * px + d + 4),
        is = (o.userData.is as number | undefined) ?? 1;
      if (free) {
        shown.push([x, y, w * px, h * px]);
        this.names.push([x, y, w * px, h * px, away]);
      }
      o.userData.is = is + ((free ? 1 : 0) - is) * k;
      o.scale.y *= Math.max(0.01, o.userData.is as number);
      o.visible = (o.userData.is as number) > 0.02;
      // A whole carbon model behind the spokes of a wheel, or up beside the menu, is only clutter, so it lies down with its name.
      const model = o.parent?.userData.name === o ? o.parent : null;
      if (model) {
        const up = (model.userData.up as number | undefined) ?? 1;
        model.userData.up = up + ((high || over.some((c) => c[5]) ? 0 : 1) - up) * k;
        model.scale.y *= Math.max(0.01, model.userData.up as number);
        if ((model.userData.up as number) < 0.02) model.visible = false;
      }
    }
    this.signs.length = 0;
  }
  /** The signs you can read now: middle, half width, half height, and how far away. */
  private names: [number, number, number, number, number][] = [];
  /** The wheels and cards standing in the picture, in the same form. A sign half hidden behind one only looks like a mistake. */
  private covers() {
    const out: [number, number, number, number, number, boolean][] = [];
    for (const i of this.items) {
      if (!i.seen || i.pop < 0.4 || i.kind === 'sign') continue;
      const x: number[] = [],
        y: number[] = [];
      for (const [a, b] of [
        [-0.5, 0],
        [0.5, 0],
        [-0.5, 1],
        [0.5, 1],
      ] as const) {
        this.v
          .set(a * i.w, b * i.h, 0)
          .applyMatrix4(i.group.matrixWorld)
          .project(this.cam);
        x.push((this.v.x * this.W) / 2);
        y.push((this.v.y * this.H) / 2);
      }
      const [l, r, d, t] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
      const away = i.group.position.distanceTo(this.cam.position);
      out.push([(l + r) / 2, (d + t) / 2, (r - l) / 2, (t - d) / 2, away, !!i.wheel]);
    }
    return out;
  }
  /** Whether something here would float in front of a sign. */
  private blocks = (p: Vector3) => {
    if (!this.names.length) return false;
    const away = p.distanceTo(this.cam.position);
    this.v.copy(p).project(this.cam);
    const x = (this.v.x * this.W) / 2,
      y = (this.v.y * this.H) / 2;
    return this.names.some(([a, b, w, h, far]) => away < far && Math.abs(x - a) < w + 16 && Math.abs(y - b) < h + 16);
  };
  /** How far up something should be, for where you are on the road. Far behind you it lies back down, and stays there to be seen. */
  private goal(i: Item, near: number) {
    // A card you picked stands up in full, even if it was just leaving.
    if (i === this.card) return 1;
    const f = (near - i.front) / this.G,
      up = standing(f, i.kind === 'word', !!i.meter, this.W < 600, i.out);
    // Getting up follows your scrolling. What starts to leave goes all the way, or it would lie there half flat when you stop.
    return f > Math.min(0.6, i.out) && up < 0.8 ? 0 : up;
  }
  private raise(i: Item, e: number, dt: number, near: number) {
    const G = this.G,
      foot = lerp(i.ffoot, i.foot, e),
      s = near - foot,
      tall = i.h * i.S;
    // Everything at a stop gets up as its first row comes into the picture, driven by the scrolling. So it goes down the same way too, and
    // nothing ever jumps. A big word lies painted on the road until then, and rises a little after its cards.
    if (i.wait > 0) i.wait -= dt;
    else if (this.on && e === 1) {
      const goal = this.goal(i, near),
        k = goal - i.pop,
        most = stillPlease() ? 1 : dt / 0.42;
      i.pop += clamp(k * (stillPlease() ? 1 : 1 - Math.exp(-dt * 16)), -most, most);
      if (Math.abs(goal - i.pop) < 0.002) i.pop = goal;
    }
    i.hover.step(dt);
    // While the page lies down, a card that starts above the bottom edge must already be there.
    // What you have passed leaves the road, so the next title never stands in front of old cards.
    const past = near - i.front > 0.6 * G && i !== this.card;
    i.seen =
      !(past && e === 1 && i.pop < 0.02) &&
      (i.pop > 0 || e < 1 || s > 0.5 * G || (i.kind === 'word' && this.open > 0.9)) &&
      s > -0.6 * G - (e < 1 ? tall : 0) &&
      s - tall < (e < 1 ? 4.4 : 3.3) * G;
    i.group.visible = i.seen;
    const a = tip(foot),
      up = (e < 1 ? clamp((e - 0.12) / 0.88) : 1) * stand(i.pop),
      lean = i.lean * up + i.hover.x * 0.1 * e,
      S = lerp(1, i.S * (past ? lerp(0.05, 1, Math.sqrt(clamp(i.pop * 1.6))) : 1), e);
    if (!i.seen) return;
    bend(lerp(i.fcx, i.cx, e), lerp(0.4, 1.5, e) + i.lift * e * clamp(i.pop * 1.4), foot, i.group.position);
    i.group.rotation.x = a + lean - Math.PI / 2;
    // Cards float a hair above the ground. Seen from above that makes them a hair too big, so take it off again.
    const f = 1 - (0.4 * (1 - e)) / flatDist(this.H),
      at = i.group.position;
    at.x *= f;
    at.z = (at.z + this.H / 2) * f - this.H / 2;
    i.group.scale.set(S * f, S * f, S * Math.max(i.meter ? 0.012 : 0.004, up));
    if (i.body) i.body.visible = e > 0.015;
    if (i.word) {
      const w = i.word,
        hot = i.stop === HOT ? clamp(this.heat.x) : 0,
        glow = U.uGlow.value;
      // The faces stay plain so they can be read. The sides glow, more after dark, and where waste is shown they flicker like a coal.
      // A title that lies down behind you takes the color of the road, so only one is ever there to read.
      const st = this.stops[i.stop]!,
        gone = near - i.front > 0.5 * G ? clamp((0.7 - i.pop) / 0.6) * clamp((e - 0.8) / 0.2) : 0;
      w.face.color.set(GROUND[STOPS[i.stop]!.ground].word).lerp(PASSED.set(st.color), gone);
      w.face.emissive.copy(w.face.color);
      w.face.emissiveIntensity = 0.5 * glow * e * (1 - gone);
      w.line?.(e);
      w.side.color
        .set(GROUND[STOPS[i.stop]!.ground].word)
        .lerp(PASSED.set(GROUND[STOPS[i.stop]!.ground].side), clamp(e * 2.5));
      // The plate comes once the letters are on their line.
      const plate = clamp((e - 0.62) / 0.3) * clamp((up - 0.12) / 0.3);
      w.plate.visible = plate > 0.01;
      w.plate.scale.set(lerp(0.8, 1, plate), Math.max(0.02, plate), 1);
      const flicker = hot > 0.4 && !stillPlease() ? 0.7 + 0.5 * Math.sin(performance.now() / 70) : 1;
      w.side.emissiveIntensity = (0.35 + 0.4 * glow) * flicker * e * (1 - gone);
      if (hot > 0.01 && !stillPlease()) w.group.rotation.z = Math.sin(performance.now() / 46) * 0.004 * hot;
    }
    if (i.meter) i.meter.set(meter.j, leverCell.get() === 'on' ? 1 : 0, dt, clamp((0.3 - e) / 0.18));
    if (i.wheel) this.turnWheel(i.wheel, dt, up);
  }
  /** A big wheel far behind the first stop, so the first look already has one. Its cabins are the real next 24 hours. */
  private backdrop(e: number, near: number, dt: number) {
    const w = this.far!,
      { G, W, H } = this,
      slim = W < 600,
      y = H - G * (slim ? 1.86 : 1.16),
      s = near - y,
      Q = WHEELS.hours,
      // On a squarer window there's less room beside the title, so it stands further out and is smaller.
      wide = clamp((W / H - 1.15) / 0.45),
      tall = Q.base - Q.top,
      s0 = G * (slim ? 1.86 : 1.16),
      k = (() => {
        let v = (slim ? 0.92 * W : lerp(0.6, 0.72, wide) * G) / Q.box;
        while (v > 0.2 && sightY(s0, tall * v, G, H) < 0.19 * H) v *= 0.97;
        return v;
      })(),
      out = reaches(0.17 * H, 0, tall * k, G, H) / G,
      up =
        stand(clamp(this.open * 1.6 - 0.5)) * (e < 1 ? clamp((e - 0.3) / 0.7) : 1) * clamp((out + 0.24 - s / G) / 0.24);
    w.group.visible = e > 0.1 && s < 4.4 * G && up > 0.01;
    if (!w.group.visible) return;
    bend(slim ? 0 : W * lerp(0.31, 0.3, wide), 2, y, w.group.position);
    w.group.rotation.x = tip(y) + (RIDE.wheel - Math.PI / 2);
    w.group.scale.set(k, k * Math.max(0.01, up), k);
    this.turnWheel(w, dt, up);
  }
  private turnWheel(w: Wheel3, dt: number, up: number) {
    const Q = WHEELS[w.kind],
      far = w === this.far;
    w.turn.rotation.z = -spin.a;
    w.cabs.forEach((c, n) => {
      const [x, y] = cabAt(w.kind, n, spin.a);
      c.position.set(x, Q.base - Q.cy - y, 0);
      c.rotation.z = spin.held ? 0 : Math.sin(spin.a * 11 + n) * 0.045 * up;
      const on =
        (this.hot?.kind === w.kind && this.hot.i === n && !!this.hot.far === far) || (!far && spin.focus[w.kind] === n);
      const z = c.scale.x + ((on ? 1.13 : 1) - c.scale.x) * Math.min(1, dt * 14);
      c.scale.setScalar(z || 1);
      const ring = !far && spin.ring && spin.focus[w.kind] === n;
      for (const o of c.children) if (o.userData.halo) o.visible = ring;
    });
  }
  /** The cart keeps pace with your reading, and its sign says which hour you are riding through. */
  private ride(e: number, pop: number, dt: number) {
    const T = this.track!,
      { G, H } = this,
      h = clamp(this.y / Math.max(1, this.total - H)) * 23,
      foot = clamp(this.y + H - G * 0.95, T.y(0), T.y(23)),
      at = clamp((foot - T.y(0)) / (T.y(23) - T.y(0))) * 23,
      hour = Math.abs(h - at) < 24 ? at : h,
      k = clamp(G / 900, 0.5, 1.2) * (this.W < 600 ? 0.8 : 1.08);
    this.hourAt = clamp(hour, 0, 23);
    const show = e > 0.05 && pop > 0.3;
    for (const m of this.trains.meshes) m.visible = show;
    if (show) {
      // Every train runs on your scrolling and on nothing else: scroll and they go, stop and they stop, scroll back and they back up.
      const to = T.far(foot);
      this.run = this.run < 0 || stillPlease() ? to : this.run + (to - this.run) * (1 - Math.exp(-dt * 11));
      const full = T.length + 300;
      this.trains.put(T, 0, this.run, k, pop, this.nose);
      for (let i = 1; i < TRAINS; i++) this.trains.put(T, i, (this.run + (full * i) / TRAINS) % full, k, pop);
    }
    const n = clamp(Math.round(T.hour(this.run)), 0, 23),
      g = gridCell.get(),
      now = performance.now();
    if (this.told !== `${n}${g.grid.madeAt}${g.fresh}`) {
      this.told = `${n}${g.grid.madeAt}${g.fresh}`;
      this.tell.set([hourName(g.grid, n), `${Math.round(g.grid.next24[n]!.grams)} g per kWh`, aheadLabel(g)], now);
      this.hour(n);
    }
    this.tell.step(now);
    const face = (m: Object3D, x: number, up: number, y: number, ok: boolean) => {
      m.visible = ok;
      if (!ok) return;
      bend(x, up, y, m.position);
      m.quaternion.copy(this.cam.quaternion);
      m.scale.setScalar(clamp(this.G / 900, 0.72, 1.15));
    };
    face(this.tell.mesh, T.x, T.high(hour) * pop + 84, foot, e > 0.9 && this.open > 0.8 && this.W >= 600 && !this.card);
    // The sign floats over the front car, wherever a loop has taken it.
    this.tell.mesh.position.copy(this.nose);
    this.tell.mesh.position.y += 52 * k;
    // On a narrow window the track leaves the picture, but its sign stays in it.
    const seen = this.v.copy(this.tell.mesh.position).project(this.cam),
      most = 1 - (2 * 84 * this.tell.mesh.scale.x) / this.W;
    if (seen.x > most) {
      seen.x = most;
      this.tell.mesh.position.copy(seen.unproject(this.cam));
    }
    // It hangs a little nearer to you than the train, and is that much smaller, so it looks the same but no loop can run through it.
    const near = this.tell.mesh.position.distanceTo(this.cam.position),
      off = clamp((340 * k) / Math.max(1, near), 0, 0.45);
    this.tell.mesh.position.lerp(this.cam.position, off);
    this.tell.mesh.scale.multiplyScalar(1 - off);
    const m = (T.platform.from + T.platform.to) / 2;
    this.go3.set(['Get on here', `${hourName(g.grid, T.platform.from)}, the cleanest`, ''], 0, '#8CBFFF');
    this.go3.step(1e12);
    const py = T.y(Math.min(23, m));
    face(
      this.go3.mesh,
      T.x - 30,
      T.high(Math.min(23, m)) * pop + 60,
      py,
      this.W >= 600 && e > 0.9 && this.open > 0.8 && Math.abs(hour - m) > 1.6 && U.uNear.value - py > -0.1 * G,
    );
  }
  private paintSky(now: number) {
    const s = this.sky;
    s.step(this.light, now, this.y / this.H, stillPlease(), made.bones);
    tint(this.light, this.cam.matrixWorldInverse);
    // The page behind the picture shows when a phone scrolls past the end, so it gets the same color, but not on every frame.
    if (now - this.painted > 0.4) {
      this.painted = now;
      document.documentElement.style.setProperty('--world', `#${s.color.getHexString()}`);
    }
  }
  /** Shows the bones of the world: every triangle as thin lines. For the stop that explains how this is made. */
  private boned = false;
  private wire(on: boolean) {
    if (on === this.boned) return;
    this.boned = on;
    U.uBones.value = on ? 1 : 0;
    this.scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      // The holes stay whole, so the cards can still be read, and so do the sky and the glass.
      for (const x of [m.material].flat())
        if (!('isShaderMaterial' in x)) (x as MeshBasicMaterial).wireframe = on || !!x.userData.bones;
    });
  }
  private told = '';
  /** Puts the real signs and cards exactly where their holes are. */
  private carry() {
    const { W, H } = this,
      vp = this.A.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse),
      M = this.B;
    const n = (v: number) => (Math.abs(v) < 1e-9 ? '0' : v.toPrecision(8));
    this.items.forEach((i, z) => {
      if (i.kind === 'word' || i.kind === 'wheel' || i.kind === 'meter') return;
      const st = i.el.style;
      // A board that's far away can't be seen or clicked, but the Tab key and screen readers still reach it. Focus brings the cart there.
      if (!i.seen) {
        if (!i.el.dataset.away) {
          i.el.dataset.away = '1';
          st.transform = '';
        }
        return;
      }
      if (i.el.dataset.away) delete i.el.dataset.away;
      M.multiplyMatrices(vp, i.group.matrixWorld);
      const m = M.elements,
        w = i.w,
        h = i.h,
        col = (o: number, f = 1): [number, number, number] => [m[o]! * f, m[o + 1]! * f, m[o + 3]! * f],
        X = col(0),
        Y = col(4, -1),
        O: [number, number, number] = [0, 1, 3].map((r) => m[r]! * (-w / 2) + m[4 + r]! * h + m[12 + r]!) as [
          number,
          number,
          number,
        ];
      const scr = ([a, b, c]: [number, number, number]) =>
          [(W / 2) * (a + c) - i.x * c, (H / 2) * (c - b) - i.y * c, c] as const,
        x = scr(X),
        y = scr(Y),
        o = scr(O),
        k = 1 / Math.max(1, Math.abs(o[2]));
      st.transform = `matrix3d(${n(x[0] * k)},${n(x[1] * k)},0,${n(x[2] * k)},${n(y[0] * k)},${n(y[1] * k)},0,${n(y[2] * k)},0,0,1,0,${n(o[0] * k)},${n(o[1] * k)},0,${n(o[2] * k)})`;
      const zi = String(z + 1);
      if (st.zIndex !== zi) st.zIndex = zi;
    });
  }
  debug() {
    return {
      ...this.stats,
      calls: this.gl.info.render.calls,
      triangles: this.gl.info.render.triangles,
      on: this.on,
      t: this.t,
      total: this.total,
      dpr: this.dpr,
      train: this.run,
      stops: this.stops.map((s) => ({ id: s.el.id, at: s.at, y0: s.y0, y1: s.y1 })),
      items: this.items.map((i) => ({
        id: i.el.id || i.kind,
        stop: i.stop,
        foot: i.foot,
        S: +i.S.toFixed(2),
        kind: i.kind,
        top: this.topOf(i),
        pop: i.pop,
      })),
    };
  }
  /** Where its highest point is on the screen, in dots from the top, or null when it isn't standing. */
  private topOf(i: Item) {
    if (!i.seen || i.pop < 0.5) return null;
    this.v.set(0, i.h, 0).applyMatrix4(i.group.matrixWorld).project(this.cam);
    return Math.round(((1 - this.v.y) / 2) * this.H);
  }
  cabin(kind: WheelKind, i: number) {
    const w = this.items.find((x) => x.wheel?.kind === kind)!.wheel!,
      v = new Vector3(0, -30, 40);
    w.cabs[i]!.updateWorldMatrix(true, false);
    w.cabs[i]!.localToWorld(v).project(this.cam);
    return { x: ((v.x + 1) / 2) * this.W, y: ((1 - v.y) / 2) * this.H };
  }
}
