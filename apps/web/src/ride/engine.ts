/**
 * The ride. The road, the letters, the wheels and the coaster are drawn with WebGL. Signs and cards are the page's own elements,
 * carried to their place with the same camera as a CSS matrix, under a canvas that has a hole cut exactly where each of them stands.
 * So text is always sharp, and links, selecting, typing and focus are the browser's own, in every browser. See DECISIONS.md.
 */
import {
  BoxGeometry,
  Color,
  DoubleSide,
  EqualStencilFunc,
  Group,
  IncrementStencilOp,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { bestWindow, cabins } from '@cs/grid';
import { STOPS } from '@/content/stops';
import { clamp, lerp, Spring, stillPlease, store } from '@/lib/env';
import { aheadLabel, giveCell, gridCell, pickedCell, skyLevel } from '@/lib/grid';
import {
  buildCart,
  buildTell,
  buildClouds,
  buildCoaster,
  buildEdges,
  buildPlants,
  buildWheel,
  buildWord,
  easel,
  flat,
  rail,
  hole,
  hourName,
  readWord,
  toss,
  type Lettering,
  type Plant,
  type Track,
  type Wheel3,
} from './build';
import { bend, ease, flatDist, hidden, look, onRoad, poses, RIDE, stand, tip, U, unit, type Pose } from './shape';
import { buildSky } from './sky';
import { rideDo, spin, stopCell, viewCell } from './state';
import { cabAt, WHEELS, type WheelKind } from './wheel-shape';

type Kind = 'word' | 'sign' | 'card' | 'wheel';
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
  S: number;
  lean: number;
  lift: number;
  posts: Mesh[];
  pop: number;
  up: boolean;
  wait: number;
  hover: Spring;
  group: Group;
  body: Group | null;
  words: Map<number, Mesh>;
  lettering: Lettering | null;
  wheel: Wheel3 | null;
  shadows: [Mesh, Mesh][];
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
export const YEARS = [2024, 2014, 2003, 1992, 1979];
const BUTTONS = 'a,button,input,select,textarea,label,summary,[role="slider"],pre,code';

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
  private cart = buildCart();
  private tell = buildTell();
  private go3 = buildTell();
  private edges: ReturnType<typeof buildEdges> | null = null;
  private clouds: Mesh[] = [];
  private sky = buildSky();
  private hourAt = 0;
  private painted = 0;
  private plants: Plant[] = [];
  private t = 1;
  private to = 1;
  private on = false;
  private open = 0;
  private raf = 0;
  private last = 0;
  private y = 0;
  private sway = { x: new Spring(0, 0, 60, 14), y: new Spring(0, 0, 60, 14) };
  private poses = poses(900, 900);
  private dpr = 1;
  private card: Item | null = null;
  private cardK = new Spring(0, 0, 80, 18);
  private cardPose: Pose | null = null;
  private cardY = 0;
  private off: (() => void)[] = [];
  private ray = new Raycaster();
  private hot: { kind: WheelKind; i: number } | null = null;
  private slow = 0;
  private tick = 0;
  private year = 2024;
  private again = 0;
  private dead = false;
  private lastHot = '';
  private popped = 0;
  stats = { fps: 0, frames: 0, ms: 0 };
  private shadowMat = new MeshBasicMaterial({
    color: '#0A1F44',
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    stencilWrite: true,
    stencilFunc: EqualStencilFunc,
    stencilRef: 0,
    stencilZPass: IncrementStencilOp,
  });

  constructor(
    private main: HTMLElement,
    private canvas: HTMLCanvasElement,
    private spacer: HTMLElement,
    private hour: (h: number) => void,
  ) {
    this.gl = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      stencil: true,
      powerPreference: 'high-performance',
    });
    this.scene.add(this.sky.all, this.cart, this.tell.mesh, this.go3.mesh);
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
      for (const [s] of i.shadows) this.scene.remove(s);
      i.el.style.transform = i.el.style.zIndex = '';
      delete i.el.dataset.away;
    }
    for (const s of this.stops) {
      this.scene.remove(s.mesh);
      toss(s.mesh);
    }
    for (const m of [this.track?.mesh, this.edges?.stripes, this.edges?.flags])
      if (m) {
        this.scene.remove(m);
        toss(m);
      }
    for (const c of this.clouds) this.scene.remove(c);
    for (const p of this.plants) {
      this.scene.remove(p.group);
      toss(p.group);
    }
    this.items = [];
    this.stops = [];
    this.byEl.clear();
    this.clouds = [];
    this.plants = [];
    this.track = null;
    this.edges = null;
  }
  measure() {
    const old = new Map(this.items.map((i) => [i.el, i.pop])),
      W = document.documentElement.clientWidth,
      H = window.innerHeight;
    this.clear();
    this.W = W;
    this.H = H;
    const G = (this.G = unit(W, H));
    this.poses = poses(H, G);
    this.sky.fit(W, H, this.poses.ride, RIDE.fov);
    this.dpr = Math.min(window.devicePixelRatio, this.slow > 1 ? 1 : 2);
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(W, H, false);
    this.cam.aspect = W / H;
    this.cam.near = Math.max(6, G * 0.02);
    this.cam.far = H * 14;
    this.cam.updateProjectionMatrix();
    U.uFlat.value = G * RIDE.flat;
    U.uR.value = G * RIDE.radius;
    const box = this.main.getBoundingClientRect(),
      grid = gridCell.get().grid;
    this.main.querySelectorAll<HTMLElement>('[data-stop]').forEach((el, n) => {
      const p = this.place(el),
        color = STOPS[n]!.color,
        mesh = new Mesh(new PlaneGeometry(W, 1, 1, n ? 90 : 260).rotateX(-Math.PI / 2), onRoad(flat(color)));
      mesh.frustumCulled = false;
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
          lift: 0,
          posts: [],
          S: grow,
          lean: kind === 'word' ? RIDE.word : kind === 'wheel' ? RIDE.wheel : RIDE.board,
          pop: old.get(e) ?? 0,
          up: old.has(e),
          wait: 0,
          hover: new Spring(0, 0, 200, 20),
          group,
          body: null,
          words: new Map(),
          lettering: null,
          wheel: null,
          shadows: [],
          seen: true,
        };
        if (kind === 'word') {
          const years = STOPS[n]!.year ? YEARS : [1979];
          for (const y of years) {
            const L = readWord(e, y, box),
              cx = it.lettering ? it.fcx + W / 2 : (L.x0 + L.x1) / 2;
            if (!it.lettering) {
              it.lettering = L;
              it.fcx = cx - W / 2;
              it.w = L.x1 - L.x0;
              it.h = L.base - L.top;
              it.ffoot = L.base;
            }
            const m = buildWord(L, y, cx);
            it.words.set(y, m);
            group.add(m);
          }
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
        stop.items.push(it);
        this.items.push(it);
        this.byEl.set(e, it);
        this.scene.add(group);
      });
    });
    this.room();
    this.flatTotal = this.main.offsetHeight;
    for (const i of this.items) this.shade(i);
    this.edges = buildEdges(W, H, this.total);
    this.scene.add(this.edges.stripes, this.edges.flags);
    this.world();
    if (this.on) this.spacer.style.height = `${this.total}px`;
  }
  private picked() {
    const p = pickedCell.get();
    return p >= 0 ? p : cabins(gridCell.get().grid.next24).find((c) => c.best)!.i;
  }
  /** The parts that follow the numbers. */
  private world() {
    const { W, H } = this,
      grid = gridCell.get().grid,
      best = bestWindow(
        grid.next24.map((h) => h.grams),
        3,
      )!;
    if (this.track) {
      this.scene.remove(this.track.mesh);
      toss(this.track.mesh);
    }
    for (const c of this.clouds) this.scene.remove(c);
    for (const p of this.plants) {
      this.scene.remove(p.group);
      toss(p.group);
    }
    this.track = buildCoaster(grid, W, H, this.total, best);
    this.scene.add(this.track.mesh);
    this.clouds = buildClouds(skyLevel(grid));
    this.scene.add(...this.clouds);
    this.plants = buildPlants(grid, W, H, this.total);
    this.scene.add(...this.plants.map((p) => p.group));
  }
  private shade(i: Item) {
    for (const [s] of i.shadows) this.scene.remove(s);
    i.shadows = [];
    if (i.kind === 'word' || i.kind === 'sign') return; // they are the color of the road, so only slivers of shadow would show beside them
    i.group.traverse((o) => {
      const m = o as Mesh;
      if (!m.geometry || (i.body && m.parent !== i.body)) return;
      const s = new Mesh(m.geometry, this.shadowMat);
      s.matrixAutoUpdate = false;
      s.frustumCulled = false;
      s.renderOrder = 5;
      this.scene.add(s);
      i.shadows.push([s, m]);
    });
  }
  /**
   * Moves things apart for the ride, so nothing standing hides what is behind it. The poster keeps its own, tighter layout.
   * A big word stands on posts right behind its cards and looks over them, like a sign on a hillside.
   */
  private room() {
    const { W, G, H } = this,
      done: Item[] = [],
      sees = (1.107 * G * W * 0.95) / H;
    let start = 0;
    const meet = (a: Item, b: Item) => Math.abs(a.cx - b.cx) < (a.w * a.S + b.w * b.S) / 2 + 8;
    this.stops.forEach((s, n) => {
      const rows: Item[][] = [],
        words = s.items.filter((i) => i.kind === 'word'),
        // On a phone the first wheel stands up the hill behind the name, so the first look already has it.
        hill = !n && W < 600 && W >= 350 && H > W * 1.6 ? s.items.find((i) => i.kind === 'wheel') : undefined;
      for (const i of s.items)
        if (i.kind !== 'word' && i !== hill) {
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
          i.S = Math.min(i.S, row.length > 1 ? room / wide : room / i.w, ((i.kind === 'wheel' ? 0.8 : 0.6) * G) / i.h);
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
        let foot = Math.max(start + G * 0.2, last + G * 0.2);
        if (!k) for (const w of words) this.hang(w, row, G);
        const tall = k ? row : [...row, ...words];
        for (const i of tall) {
          const back = hidden((i.lift + i.h * i.S * Math.sin(i.lean)) / Math.sin(i.lean), i.lean, G);
          for (const o of done)
            if (o.kind !== 'word' && meet(o, i))
              foot = Math.max(foot, o.foot + Math.min(back + (i.kind === 'word' ? -i.foot : 0), G * 2.2) + G * 0.04);
        }
        for (const i of row) i.foot = foot;
        if (!k) for (const w of words) w.foot = foot + w.foot;
        done.push(...row);
        last = foot;
      });
      if (hill) {
        hill.S = Math.min((W * 0.92) / hill.w, G / hill.h);
        hill.cx = 0;
        hill.foot = last - G * lerp(1.52, 1.2, clamp((H / W - 1.7) / 0.46)); // nearer when there is room
      }
      s.y0 = start;
      s.y1 = last + G * 0.16;
      const at = rows[0]![0]!.foot;
      if (n === 0) {
        const shift = H - G * 0.13 - at;
        for (const i of s.items) i.foot += shift;
        s.y0 = -6 * H;
        s.y1 = Math.max(H, s.y1 + shift);
      }
      start = s.y1;
      s.at = n === 0 ? 0 : Math.max(0, at + G * 0.15 - H);
    });
    this.stops.at(-1)!.y1 += G * 0.1;
    this.total = this.stops.at(-1)!.y1;
  }
  /** Puts a word on posts, just high enough to be seen over what stands in front of it. Phones get a margin beside the letters. */
  private hang(w: Item, row: Item[], G: number) {
    const slim = this.W < 600 ? 0.89 : 1,
      sees = Math.min(this.W * 0.94, (1.22 * G * this.W * 0.93) / this.H) * slim;
    w.S = Math.min(w.S, sees / w.w);
    const lim = Math.max(0, sees / 2 - (w.w * w.S) / 2);
    w.cx = clamp(w.fcx, -lim, lim);
    const under = row.filter((o) => Math.abs(o.cx - w.cx) < (o.w * o.S + w.w * w.S) / 2 - 12 && o.kind !== 'wheel');
    let top = 0,
      back = 0;
    for (const o of under) {
      top = Math.max(top, o.h * o.S * Math.sin(o.lean));
      back = Math.max(back, o.h * o.S * Math.cos(o.lean));
    }
    const size = w.lettering!.size * w.S,
      low = /[gpy]/.test(w.el.textContent ?? '') ? 0.2 : 0;
    w.lift = top + size * low + G * 0.012;
    w.foot = -(back + G * 0.05);
    const L = w.lettering!,
      line = L.letters.filter((l) => Math.abs(l.y - L.base) < 2),
      a = Math.min(...line.map((l) => l.x)),
      b = Math.max(...line.map((l) => l.x + l.w)),
      mid = (L.x0 + L.x1) / 2;
    for (const k of [0.16, 0.84]) {
      const m = new Mesh(
        new BoxGeometry(12, 1, 8).translate(a + (b - a) * k - mid, -0.5, -w.lettering!.size * 0.1),
        flat('#FFFFFF'),
      );
      m.scale.y = Math.max(1, w.lift / w.S);
      w.posts.push(m);
      w.group.add(m);
    }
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
  private rideFrom(y: number) {
    if (y < 2) return 0;
    const p = y + this.H * 0.5;
    for (const s of this.stops)
      if (p <= s.fy + s.fh || s === this.stops.at(-1)) {
        const a = Math.max(0, s.y0);
        return clamp(a + clamp((p - s.fy) / s.fh) * (s.y1 - a) - this.H * 0.5, 0, this.total - this.H);
      }
    return 0;
  }

  // ---------- in and out ----------
  /** `opening` builds straight into the riding pose and lets everything stand up. */
  enter(opening: boolean) {
    if (this.on || this.dead) return;
    const y = window.scrollY;
    this.measure();
    this.on = true;
    this.t = opening ? 1 : 0;
    this.to = 1;
    this.open = opening ? 0 : 1;
    this.popped = 0;
    this.y = opening ? y : this.rideFrom(y);
    const order = [...this.items]
      .sort((a, b) => b.foot - a.foot)
      .filter((i) => this.y + this.H - i.foot > -0.05 * this.G && this.y + this.H - i.foot < 3 * this.G);
    for (const i of this.items) {
      i.pop = opening ? 0 : 1;
      i.up = !opening;
      i.wait = 0;
    }
    order.forEach((i, k) => {
      i.up = true;
      i.wait = opening ? 0.08 + k * 0.11 : 0;
    });
    document.documentElement.dataset.view = 'ride';
    this.spacer.style.height = `${this.total}px`;
    window.scrollTo({ top: this.y, behavior: 'instant' });
    this.y = window.scrollY;
    if (!opening) this.fy = y;
    viewCell.set('ride');
    this.draw(0);
    this.wake();
  }
  private fy = 0;
  exit() {
    if (!this.on) return;
    const y = this.flatFrom(window.scrollY);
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
      this.enter(false);
      return;
    }
    this.to = this.to ? 0 : 1;
    store.set('cs-view', this.to ? 'ride' : 'flat');
    this.drop();
    this.wake();
  }
  destroy() {
    this.exit();
    this.dead = true;
    this.off.forEach((f) => f());
    this.clear();
    this.gl.dispose();
    rideDo.go = rideDo.toggle = rideDo.freeze = null;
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
    rideDo.freeze = (y) => {
      this.year = y;
    };
    this.off.push(
      gridCell.on(() => {
        if (this.on) {
          this.world();
          this.rewheel('hours');
        }
      }),
      pickedCell.on(() => this.rewheel('hours')),
      giveCell.on(() => this.rewheel('give')),
    );
    add(window, 'resize', () => {
      if (
        window.innerWidth === this.W &&
        Math.abs(window.innerHeight - this.H) < 130 &&
        matchMedia('(pointer:coarse)').matches
      )
        return;
      this.later();
    });
    const ro = new ResizeObserver(() => this.later());
    this.main.querySelectorAll('[data-stand]').forEach((e) => ro.observe(e));
    this.off.push(() => ro.disconnect());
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
    add(window, 'click', (e: MouseEvent) => {
      if (!this.on || !e.detail || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const el = e.target as Element;
      if (el.closest?.('header,dialog,[data-flat]')) return;
      const c = this.under(e.clientX, e.clientY, el);
      if (c) {
        this.pick(c.kind, c.i);
        return;
      }
      if (el.closest?.(BUTTONS) || !window.getSelection()?.isCollapsed) return;
      if (this.card) {
        this.drop();
        return;
      }
      const it = this.byEl.get(el.closest?.('[data-stand="card"]') as Element);
      if (it) this.lift(it);
    });
    add(window, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.card && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        this.drop();
      }
    });
    add(this.main, 'focusin', (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!this.on || !el.matches(':focus-visible')) return;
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
        this.measure();
        if (W !== this.W && at > 0) window.scrollTo({ top: this.stops[at]!.at + off, behavior: 'instant' });
        this.draw(0);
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
    this.shade(i);
  }
  private pick(kind: WheelKind, i: number) {
    (kind === 'hours' ? pickedCell : giveCell).set(i);
  }
  private under(x: number, y: number, el: Element) {
    if (el.closest?.('[data-stand="card"],[data-stand="sign"],header,[data-flat]')) return null;
    this.ray.setFromCamera(new Vector2((x / this.W) * 2 - 1, 1 - (y / this.H) * 2), this.cam);
    for (const i of this.items)
      if (i.wheel && i.seen) {
        const h = this.ray
          .intersectObjects(i.wheel.cabs as Object3D[], true)
          .find((q) => q.object.userData.cab != null);
        if (h) return { kind: i.wheel.kind, i: h.object.userData.cab as number };
      }
    return null;
  }
  private point(e: PointerEvent) {
    this.hot = this.under(e.clientX, e.clientY, e.target as Element);
    spin.held = !!this.hot;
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
  }
  private loop = (now: number) => {
    this.raf = 0;
    if (!this.on) return;
    const raw = this.last ? now - this.last : 16,
      dt = Math.min(0.05, raw / 1000);
    this.last = now;
    this.stats.fps = this.stats.fps ? this.stats.fps * 0.95 + (1000 / raw) * 0.05 : 60;
    this.stats.frames++;
    if (this.t !== this.to) {
      this.t = this.to > this.t ? Math.min(this.to, this.t + dt / 1.1) : Math.max(this.to, this.t - dt / 1.1);
      if (this.t === 0) {
        this.exit();
        return;
      }
    }
    const a = performance.now();
    this.draw(dt);
    this.stats.ms = this.stats.ms * 0.95 + (performance.now() - a) * 0.05;
    this.pace(raw);
    this.raf = requestAnimationFrame(this.loop);
  };
  /** If the computer can't keep up, draw fewer pixels. If that isn't enough, give the poster back. */
  private pace(ms: number) {
    if (ms > 200 || this.stats.frames < 90) return;
    this.tick = ms > 25 ? this.tick + ms : Math.max(0, this.tick - ms * 1.5);
    if (this.tick < 2500) return;
    this.tick = 0;
    if (this.slow === 0 && this.dpr > 1) {
      this.slow = 2;
      this.dpr = 1;
      this.gl.setPixelRatio(1);
      this.gl.setSize(this.W, this.H, false);
    } else if (!store.get('cs-view') && !location.search.includes('keep')) {
      this.to = 0;
    }
  }

  private K = new Matrix4();
  private A = new Matrix4();
  private B = new Matrix4();
  private v = new Vector3();
  draw(dt: number) {
    const { W, H, G, cam } = this,
      e = ease(clamp(this.t));
    this.y = window.scrollY;
    if (this.card && Math.abs(this.y - this.cardY) > 24) this.drop();
    U.uBend.value = e;
    U.uNear.value = lerp(this.flatFrom(this.y), this.y, e) + H;
    this.open = Math.min(1, this.open + dt / 0.9);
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
      here = this.stops.findLast((s) => s.y0 < this.y + H - G * 0.3)?.el.id ?? 'start';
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
    this.edges!.flags.scale.y = Math.max(0.01, 58 * pop);
    this.edges!.stripes.visible = e > 0.01;
    this.edges!.flags.visible = pop > 0.01;
    this.track!.mesh.scale.y = Math.max(0.004, pop);
    this.track!.mesh.visible = e > 0.02 && pop > 0.005;
    for (const i of this.items) this.raise(i, e, dt, near);
    for (const c of this.clouds) {
      const u = c.userData as { x: number; z: number; s: number; d: number },
        z = (u.z * 6 + (this.y / H) * 0.22 * u.d + spin.a * 0.12 * u.d) % 6;
      c.position.set(u.x * Math.max(W, H * 0.9), -H * u.d, (z - 5) * H);
      c.scale.setScalar(H);
      c.visible = e > 0.02;
    }
    for (const p of this.plants) {
      const s = near - p.y;
      p.group.visible = e > 0.05 && s > -0.4 * G && s < 5 * G;
      if (!p.group.visible) continue;
      bend(p.x, 0, p.y, p.group.position);
      p.group.rotation.x = tip(p.y);
      const c = p.group.children[1]!;
      c.scale.y = Math.max(0.01, pop);
      if (p.rotor) p.rotor.rotation.z -= dt * 0.9;
    }
    this.ride(e, pop);
    this.paintSky(e, dt);
    this.gl.render(this.scene, cam);
    this.carry();
  }
  private raise(i: Item, e: number, dt: number, near: number) {
    const G = this.G,
      foot = lerp(i.ffoot, i.foot, e),
      s = near - foot,
      tall = i.h * i.S;
    if (this.on && e === 1) {
      if (!i.up && s > 0.015 * G) {
        i.up = true;
        i.wait = 0;
      } else if (i.up && s < -0.12 * G) {
        i.up = false;
        i.pop = 0;
      }
    }
    if (i.up && i.pop < 1) {
      if (i.wait > 0) i.wait -= dt;
      else i.pop = Math.min(1, i.pop + dt / (stillPlease() ? 0.001 : 0.5));
    }
    i.hover.step(dt);
    // Up on the curve everything leans together, and a word's posts would cross the card in front of it.
    for (const p of i.posts) p.visible = e > 0.9 && i.pop > 0.3 && tip(foot) < 0.3;
    // While the page lies down, a card that starts above the bottom edge must already be there.
    i.seen = (i.pop > 0 || e < 1) && s > -0.45 * G - (e < 1 ? tall : 0) && s - tall < 4.4 * G;
    i.group.visible = i.seen;
    const a = tip(foot),
      up = (e < 1 ? clamp((e - 0.12) / 0.88) : 1) * stand(i.pop),
      lean = i.lean * up + i.hover.x * 0.1 * e,
      S = lerp(1, i.S, e);
    if (!i.seen) {
      for (const [m] of i.shadows) m.visible = false;
      return;
    }
    bend(lerp(i.fcx, i.cx, e), lerp(0.4, 1.5, e) + i.lift * e * clamp(i.pop * 1.4), foot, i.group.position);
    i.group.rotation.x = a + lean - Math.PI / 2;
    // Cards float a hair above the ground. Seen from above that makes them a hair too big, so take it off again.
    const f = 1 - (0.4 * (1 - e)) / flatDist(this.H),
      at = i.group.position;
    at.x *= f;
    at.z = (at.z + this.H / 2) * f - this.H / 2;
    i.group.scale.set(S * f, S * f, S * Math.max(0.004, up));
    if (i.body) i.body.visible = e > 0.015;
    if (i.lettering) {
      const y = i.words.size > 1 ? this.year : 1979;
      for (const [n, m] of i.words) m.visible = n === y;
    }
    if (i.wheel) {
      const w = i.wheel,
        Q = WHEELS[w.kind];
      w.turn.rotation.z = -spin.a;
      w.cabs.forEach((c, n) => {
        const [x, y] = cabAt(w.kind, n, spin.a);
        c.position.set(x, Q.base - Q.cy - y, 0);
        c.rotation.z = spin.held ? 0 : Math.sin(spin.a * 11 + n) * 0.045 * up;
        const on = (this.hot?.kind === w.kind && this.hot.i === n) || spin.focus[w.kind] === n;
        const z = c.scale.x + ((on ? 1.13 : 1) - c.scale.x) * Math.min(1, dt * 14);
        c.scale.setScalar(z || 1);
      });
    }
    // The shadow is the same shape pressed flat on the road, sliding away from the light.
    i.group.updateMatrixWorld(true);
    const show = up > 0.02 && a < 1.2 && e > 0.02;
    if (show) {
      this.A.makeRotationX(a).setPosition(bend(0, 0, foot, this.v));
      this.B.copy(this.A).invert();
      this.K.set(1, 0.5, 0, 0, 0, 0, 0, 0.8, 0, -0.16, 1, 0, 0, 0, 0, 1).premultiply(this.A).multiply(this.B);
    }
    for (const [m, of] of i.shadows) {
      m.visible = show && of.visible;
      if (m.visible) {
        m.matrix.multiplyMatrices(this.K, of.matrixWorld);
        m.matrixWorld.copy(m.matrix);
        m.matrixWorldNeedsUpdate = false;
      }
    }
  }
  /** The cart keeps pace with your reading, and its sign says which hour you are riding through. */
  private ride(e: number, pop: number) {
    const T = this.track!,
      { G, H } = this,
      h = clamp(this.y / Math.max(1, this.total - H)) * 23,
      foot = clamp(this.y + H - G * 0.95, T.y(0), T.y(23)),
      at = clamp((foot - T.y(0)) / (T.y(23) - T.y(0))) * 23,
      hour = Math.abs(h - at) < 24 ? at : h,
      a = tip(foot);
    this.hourAt = clamp(hour, 0, 23);
    bend(T.x, T.high(hour) * pop + 3, foot, this.cart.position);
    this.cart.rotation.x =
      a - Math.atan2(T.high(hour + 0.2) - T.high(hour - 0.2), T.y(hour + 0.2) - T.y(hour - 0.2)) * -1 * pop;
    this.cart.visible = e > 0.05 && pop > 0.3;
    const n = Math.round(hour),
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
    face(this.tell.mesh, T.x, T.high(hour) * pop + 84, foot, e > 0.9 && this.open > 0.8);
    const m = (T.platform.from + T.platform.to) / 2;
    this.go3.set(['Get on here', `${hourName(g.grid, T.platform.from)}, the cleanest`, ''], 0, '#3ED6A8');
    this.go3.step(1e12);
    const py = T.y(Math.min(23, m));
    face(
      this.go3.mesh,
      T.x - 30,
      T.high(Math.min(23, m)) * pop + 60,
      py,
      e > 0.9 && this.open > 0.8 && Math.abs(hour - m) > 1.6 && U.uNear.value - py > -0.1 * G,
    );
  }
  private paintSky(e: number, dt: number) {
    const now = performance.now(),
      s = this.sky;
    s.step(gridCell.get().grid, this.hourAt, e, clamp(this.open * 1.5), now / 1000, dt, stillPlease());
    this.gl.setClearColor(s.color, 1);
    const c = this.clouds[0];
    if (c) (c.material as MeshBasicMaterial).color.copy(s.cloud);
    // The page behind the picture shows when a phone scrolls past the end, so it gets the same color, but not on every frame.
    if (now - this.painted > 400) {
      this.painted = now;
      document.documentElement.style.setProperty('--world', `#${s.color.getHexString()}`);
    }
  }
  private told = '';
  /** Puts the real signs and cards exactly where their holes are. */
  private carry() {
    const { W, H } = this,
      vp = this.A.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse),
      M = this.B;
    const n = (v: number) => (Math.abs(v) < 1e-9 ? '0' : v.toPrecision(8));
    this.items.forEach((i, z) => {
      if (i.kind === 'word' || i.kind === 'wheel') return;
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
      on: this.on,
      t: this.t,
      total: this.total,
      dpr: this.dpr,
      stops: this.stops.map((s) => ({ id: s.el.id, at: s.at, y0: s.y0, y1: s.y1 })),
      items: this.items.map((i) => ({
        id: i.el.id || i.kind,
        stop: i.stop,
        foot: i.foot,
        S: +i.S.toFixed(2),
        pop: i.pop,
      })),
    };
  }
  cabin(kind: WheelKind, i: number) {
    const w = this.items.find((x) => x.wheel?.kind === kind)!.wheel!,
      v = new Vector3(0, -30, 40);
    w.cabs[i]!.updateWorldMatrix(true, false);
    w.cabs[i]!.localToWorld(v).project(this.cam);
    return { x: ((v.x + 1) / 2) * this.W, y: ((1 - v.y) / 2) * this.H };
  }
}
